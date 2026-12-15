from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import BankKey, Transaction, VerificationLog
from ..schemas import TransactionCreateResponse, TransactionOut, VerificationLogOut

router = APIRouter(prefix="/api/verifications", tags=["verifications"])


@router.get("", response_model=list[VerificationLogOut])
def list_verifications(
    status: str = Query(default="All"),
    search: str = Query(default=""),
    db: Session = Depends(get_db),
):
    query = db.query(VerificationLog)
    if status != "All":
        query = query.filter(VerificationLog.final_status == status)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                VerificationLog.verification_id.ilike(term),
                VerificationLog.transaction_id.ilike(term),
                VerificationLog.sender_bank.ilike(term),
                VerificationLog.receiver_bank.ilike(term),
                VerificationLog.event_type.ilike(term),
            )
        )
    return query.order_by(VerificationLog.created_at.desc(), VerificationLog.id.desc()).limit(200).all()


@router.get("/{verification_id}", response_model=TransactionCreateResponse)
def inspect_verification(verification_id: str, db: Session = Depends(get_db)):
    log = db.query(VerificationLog).filter(VerificationLog.verification_id == verification_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Verification record not found.")

    txn = db.query(Transaction).filter(Transaction.transaction_id == log.transaction_id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Associated transaction not found.")

    bank_key = db.query(BankKey).filter(BankKey.key_id == txn.public_key_id).first()
    return TransactionCreateResponse(
        transaction=TransactionOut.model_validate(txn),
        verification_log=VerificationLogOut.model_validate(log),
        public_key_pem=bank_key.public_key_pem if bank_key else "",
    )
