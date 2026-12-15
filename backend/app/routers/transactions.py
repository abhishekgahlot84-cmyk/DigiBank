from __future__ import annotations

import csv
import io
import math
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth_service import get_optional_user, require_sender_role
from ..crypto_service import (
    build_canonical_payload,
    compute_hmac_sha256,
    compute_sha256,
    generate_transaction_id,
    generate_verification_id,
    sign_with_rsa_pss,
    verify_transaction_cryptography,
)
from ..database import get_db
from ..models import BankAccount, BankKey, SystemSetting, Transaction, VerificationLog
from ..seed import restore_demo_transactions
from ..schemas import (
    PaginatedTransactionsOut,
    TransactionCreate,
    TransactionCreateResponse,
    TransactionOut,
    VerificationLogOut,
)

router = APIRouter(prefix="/api/transactions", tags=["transactions"])
demo_router = APIRouter(tags=["transactions"])


def _apply_filters(
    query,
    *,
    status: str,
    search: str,
    sender_bank: str,
    date_range: str,
):
    if status and status != "All":
        query = query.filter(Transaction.final_result == status)
    if sender_bank and sender_bank != "All":
        query = query.filter(
            (Transaction.sender_bank == sender_bank) | (Transaction.receiver_bank == sender_bank)
        )
    if date_range and date_range != "all":
        now = datetime.now(timezone.utc)
        days = {"7d": 7, "30d": 30, "90d": 90}.get(date_range)
        if days:
            query = query.filter(Transaction.created_at >= now - timedelta(days=days))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transaction.transaction_id.ilike(term),
                Transaction.sender_bank.ilike(term),
                Transaction.receiver_bank.ilike(term),
                Transaction.receiver_account.ilike(term),
                Transaction.description.ilike(term),
                Transaction.reference.ilike(term),
                Transaction.sha256_hash.ilike(term),
            )
        )
    return query


@router.get("", response_model=PaginatedTransactionsOut)
def list_transactions(
    status: str = Query(default="All"),
    search: str = Query(default=""),
    sender_bank: str = Query(default="All"),
    date_range: str = Query(default="all", pattern="^(7d|30d|90d|all)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=8, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = _apply_filters(
        db.query(Transaction),
        status=status,
        search=search,
        sender_bank=sender_bank,
        date_range=date_range,
    )
    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    offset = (page - 1) * page_size
    items = (
        query.order_by(Transaction.created_at.desc(), Transaction.id.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )
    return PaginatedTransactionsOut(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/export")
def export_transactions_csv(
    status: str = Query(default="All"),
    search: str = Query(default=""),
    sender_bank: str = Query(default="All"),
    date_range: str = Query(default="all", pattern="^(7d|30d|90d|all)$"),
    db: Session = Depends(get_db),
):
    query = _apply_filters(
        db.query(Transaction),
        status=status,
        search=search,
        sender_bank=sender_bank,
        date_range=date_range,
    )
    rows = query.order_by(Transaction.created_at.desc()).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Transaction ID",
            "Sender Bank",
            "Receiver Bank",
            "Receiver Account",
            "Amount (INR)",
            "Reference",
            "SHA-256 Status",
            "RSA Signature Status",
            "HMAC Status",
            "Final Result",
            "SHA-256 Hash",
            "Public Key ID",
            "Demo Data",
            "Timestamp (UTC)",
        ]
    )
    for t in rows:
        writer.writerow(
            [
                t.transaction_id,
                t.sender_bank,
                t.receiver_bank,
                t.receiver_account,
                f"{t.amount_inr:.2f}",
                t.reference,
                t.sha256_status,
                t.rsa_status,
                t.hmac_status,
                t.final_result,
                t.sha256_hash,
                t.public_key_id,
                "Yes (Simulated)" if t.is_demo else "No (Live)",
                t.created_at.isoformat(),
            ]
        )

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="digibank-transactions-report.csv"'},
    )


@router.post("", response_model=TransactionCreateResponse, status_code=201)
def create_and_sign_transaction(
    payload: TransactionCreate,
    user: Optional[dict] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if payload.sender_bank == payload.receiver_bank:
        raise HTTPException(
            status_code=400,
            detail="Sender bank and receiver bank must be distinct institutions.",
        )

    sender_key = (
        db.query(BankKey)
        .filter(BankKey.bank_name == payload.sender_bank, BankKey.status == "Active")
        .first()
    )
    if not sender_key:
        raise HTTPException(status_code=404, detail=f"No active RSA key registered for {payload.sender_bank}.")

    limit_setting = db.get(SystemSetting, "monthly_limit_inr")
    monthly_limit = float(limit_setting.value) if limit_setting else 50000000.0
    if payload.amount_inr > monthly_limit:
        raise HTTPException(
            status_code=400,
            detail=f"Amount ₹{payload.amount_inr:,.2f} exceeds configured limit ₹{monthly_limit:,.2f}.",
        )

    now = datetime.now(timezone.utc)
    txn_id = generate_transaction_id()
    canonical_payload = build_canonical_payload(
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        receiver_account=payload.receiver_account,
        amount_inr=payload.amount_inr,
        description=payload.description,
        reference=payload.reference,
        timestamp_iso=now.isoformat(),
    )

    sha256_hash = compute_sha256(canonical_payload)
    rsa_signature_b64 = sign_with_rsa_pss(sender_key.private_key_pem, canonical_payload)
    hmac_digest = compute_hmac_sha256(canonical_payload)

    verification = verify_transaction_cryptography(
        canonical_payload=canonical_payload,
        expected_sha256=sha256_hash,
        signature_b64=rsa_signature_b64,
        hmac_digest=hmac_digest,
        public_key_pem=sender_key.public_key_pem,
    )

    txn = Transaction(
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        receiver_account=payload.receiver_account,
        amount_inr=round(payload.amount_inr, 2),
        currency="INR",
        description=payload.description,
        reference=payload.reference,
        canonical_payload=canonical_payload,
        sha256_hash=sha256_hash,
        rsa_signature_b64=rsa_signature_b64,
        hmac_digest=hmac_digest,
        public_key_id=sender_key.key_id,
        sha256_status=verification["sha256_status"],
        rsa_status=verification["rsa_status"],
        hmac_status=verification["hmac_status"],
        final_result=verification["final_status"],
        verification_time_ms=verification["verification_time_ms"],
        owner_bank=user["bank_id"] if user else "Bank A",
        is_demo=False,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    if verification["final_status"] == "Verified":
        sender_acct = db.query(BankAccount).filter(BankAccount.bank_name == payload.sender_bank).first()
        receiver_acct = db.query(BankAccount).filter(BankAccount.bank_name == payload.receiver_bank).first()
        if sender_acct:
            sender_acct.balance_inr = round(sender_acct.balance_inr - payload.amount_inr, 2)
        if receiver_acct:
            receiver_acct.balance_inr = round(receiver_acct.balance_inr + payload.amount_inr, 2)

    log_entry = VerificationLog(
        verification_id=generate_verification_id(),
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        amount_inr=round(payload.amount_inr, 2),
        sha256_result=verification["sha256_status"],
        rsa_result=verification["rsa_status"],
        hmac_result=verification["hmac_status"],
        final_status=verification["final_status"],
        failure_reason=verification["failure_reason"],
        expected_sha256=verification["expected_sha256"],
        computed_sha256=verification["computed_sha256"],
        public_key_id=sender_key.key_id,
        verification_time_ms=verification["verification_time_ms"],
        event_type="Create & Sign Transaction",
        is_demo=False,
        created_at=now,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(txn)
    db.refresh(log_entry)

    return TransactionCreateResponse(
        transaction=TransactionOut.model_validate(txn),
        verification_log=VerificationLogOut.model_validate(log_entry),
        public_key_pem=sender_key.public_key_pem,
    )


@router.get("/{transaction_id}", response_model=TransactionCreateResponse)
def get_transaction_detail(transaction_id: str, db: Session = Depends(get_db)):
    txn = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    bank_key = db.query(BankKey).filter(BankKey.key_id == txn.public_key_id).first()
    latest_log = (
        db.query(VerificationLog)
        .filter(VerificationLog.transaction_id == transaction_id)
        .order_by(VerificationLog.created_at.desc())
        .first()
    )
    if not latest_log:
        raise HTTPException(status_code=404, detail="Verification log missing for transaction.")

    return TransactionCreateResponse(
        transaction=TransactionOut.model_validate(txn),
        verification_log=VerificationLogOut.model_validate(latest_log),
        public_key_pem=bank_key.public_key_pem if bank_key else "",
    )


@router.post("/{transaction_id}/reverify", response_model=TransactionCreateResponse)
def reverify_transaction(transaction_id: str, db: Session = Depends(get_db)):
    """Re-run real SHA-256, RSA-PSS, and HMAC-SHA256 verification against stored payload and key."""
    txn = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    bank_key = db.query(BankKey).filter(BankKey.key_id == txn.public_key_id).first()
    if not bank_key:
        raise HTTPException(status_code=404, detail="Public key not found for transaction.")

    verification = verify_transaction_cryptography(
        canonical_payload=txn.canonical_payload,
        expected_sha256=txn.sha256_hash,
        signature_b64=txn.rsa_signature_b64,
        hmac_digest=txn.hmac_digest,
        public_key_pem=bank_key.public_key_pem,
    )

    txn.sha256_status = verification["sha256_status"]
    txn.rsa_status = verification["rsa_status"]
    txn.hmac_status = verification["hmac_status"]
    txn.final_result = verification["final_status"]
    txn.verification_time_ms = verification["verification_time_ms"]

    now = datetime.now(timezone.utc)
    log_entry = VerificationLog(
        verification_id=generate_verification_id(),
        transaction_id=txn.transaction_id,
        sender_bank=txn.sender_bank,
        receiver_bank=txn.receiver_bank,
        amount_inr=txn.amount_inr,
        sha256_result=verification["sha256_status"],
        rsa_result=verification["rsa_status"],
        hmac_result=verification["hmac_status"],
        final_status=verification["final_status"],
        failure_reason=verification["failure_reason"],
        expected_sha256=verification["expected_sha256"],
        computed_sha256=verification["computed_sha256"],
        public_key_id=txn.public_key_id,
        verification_time_ms=verification["verification_time_ms"],
        event_type="Manual Re-verification",
        is_demo=txn.is_demo,
        created_at=now,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(txn)
    db.refresh(log_entry)

    return TransactionCreateResponse(
        transaction=TransactionOut.model_validate(txn),
        verification_log=VerificationLogOut.model_validate(log_entry),
        public_key_pem=bank_key.public_key_pem,
    )


@router.delete("/{transaction_id}")
def delete_transaction(
    transaction_id: str,
    user: dict = Depends(require_sender_role),
    db: Session = Depends(get_db),
):
    txn = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).first()
    if not txn or txn.owner_bank != user["bank_id"]:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    db.query(VerificationLog).filter(VerificationLog.transaction_id == transaction_id).delete(
        synchronize_session=False
    )
    db.delete(txn)
    db.commit()
    return {"deleted": 1, "transaction_id": transaction_id}


@router.delete("")
def reset_all_transactions(
    user: dict = Depends(require_sender_role),
    db: Session = Depends(get_db),
):
    accessible_ids = [
        row[0]
        for row in db.query(Transaction.transaction_id)
        .filter(Transaction.owner_bank == user["bank_id"])
        .all()
    ]
    if accessible_ids:
        db.query(VerificationLog).filter(VerificationLog.transaction_id.in_(accessible_ids)).delete(
            synchronize_session=False
        )
        db.query(Transaction).filter(Transaction.transaction_id.in_(accessible_ids)).delete(
            synchronize_session=False
        )
    # Also clear any orphan verification logs when resetting the workspace
    db.query(VerificationLog).delete(synchronize_session=False)
    db.commit()
    return {"deleted": len(accessible_ids)}


@demo_router.post("/api/demo")
def restore_demo_data(
    _user: dict = Depends(require_sender_role),
    db: Session = Depends(get_db),
):
    restored = restore_demo_transactions(db)
    return {"ok": True, "restored": restored}
