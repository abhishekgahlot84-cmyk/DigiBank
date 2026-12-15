from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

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
from ..models import BankKey, Transaction, VerificationLog
from ..schemas import AttackSimulationRequest

router = APIRouter(prefix="/api/attacks", tags=["attacks"])


@router.post("/simulate")
def simulate_attack(payload: AttackSimulationRequest, db: Session = Depends(get_db)):
    """Run a controlled local cryptographic attack simulation and verify with real crypto primitives."""
    sender_key = (
        db.query(BankKey)
        .filter(BankKey.bank_name == payload.sender_bank, BankKey.status == "Active")
        .first()
    )
    if not sender_key:
        raise HTTPException(status_code=404, detail=f"Sender bank key not found for {payload.sender_bank}.")

    now = datetime.now(timezone.utc)
    txn_id = generate_transaction_id()
    timestamp_iso = now.isoformat()

    original_payload = build_canonical_payload(
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        receiver_account=payload.receiver_account,
        amount_inr=payload.original_amount_inr,
        description=payload.description,
        reference=payload.reference,
        timestamp_iso=timestamp_iso,
    )
    original_sha256 = compute_sha256(original_payload)
    original_rsa_sig = sign_with_rsa_pss(sender_key.private_key_pem, original_payload)
    original_hmac = compute_hmac_sha256(original_payload)

    modified_payload = original_payload
    submitted_amount = payload.original_amount_inr
    submitted_rsa_sig = original_rsa_sig
    submitted_hmac = original_hmac

    if payload.attack_type == "message_tampering":
        tampered_amount = payload.tampered_amount_inr or (payload.original_amount_inr + 250000.0)
        if round(tampered_amount, 2) == round(payload.original_amount_inr, 2):
            tampered_amount = round(payload.original_amount_inr + 100000.0, 2)
        submitted_amount = round(tampered_amount, 2)
        modified_payload = build_canonical_payload(
            transaction_id=txn_id,
            sender_bank=payload.sender_bank,
            receiver_bank=payload.receiver_bank,
            receiver_account=payload.receiver_account,
            amount_inr=submitted_amount,
            description=payload.description,
            reference=payload.reference,
            timestamp_iso=timestamp_iso,
        )
        attack_title = "Message Tampering (Post-Signing Amount Alteration)"
        explanation = (
            f"The attacker intercepted the signed payload and altered the transaction amount from "
            f"₹{payload.original_amount_inr:,.2f} to ₹{submitted_amount:,.2f} without possessing the server's RSA private key or HMAC secret. "
            f"Because the payload bytes changed, SHA-256, RSA-PSS signature verification, and HMAC-SHA256 all fail simultaneously."
        )
    elif payload.attack_type == "invalid_signature":
        # Corrupt the RSA-PSS signature while leaving payload and HMAC intact
        first_char = "B" if original_rsa_sig[0] != "B" else "C"
        submitted_rsa_sig = first_char + original_rsa_sig[1:20] + ("X" if original_rsa_sig[20] != "X" else "Y") + original_rsa_sig[21:]
        attack_title = "Invalid RSA-PSS Signature Forgery"
        explanation = (
            "The attacker submitted a forged or corrupted RSA-PSS signature alongside an otherwise unaltered payload. "
            "Even though the SHA-256 digest and HMAC match the payload, RSA-PSS verification against the sender bank's public key fails, "
            "preventing unauthorized transaction execution."
        )
    else:  # invalid_hmac
        first_hex = "f" if original_hmac[0] != "f" else "0"
        submitted_hmac = first_hex + original_hmac[1:]
        attack_title = "Invalid HMAC-SHA256 Authentication Tag"
        explanation = (
            "The request arrived with an incorrect HMAC-SHA256 authentication tag. "
            "Constant-time hmac.compare_digest detects the mismatch immediately, rejecting unauthenticated or replayed channel traffic."
        )

    verification = verify_transaction_cryptography(
        canonical_payload=modified_payload,
        expected_sha256=original_sha256,
        signature_b64=submitted_rsa_sig,
        hmac_digest=submitted_hmac,
        public_key_pem=sender_key.public_key_pem,
    )

    # Persist controlled simulation in SQLite so Verification History captures every audit test
    sim_txn = Transaction(
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        receiver_account=payload.receiver_account,
        amount_inr=submitted_amount,
        currency="INR",
        description=f"[SIMULATION] {payload.description}",
        reference=payload.reference,
        canonical_payload=modified_payload,
        sha256_hash=original_sha256,
        rsa_signature_b64=submitted_rsa_sig,
        hmac_digest=submitted_hmac,
        public_key_id=sender_key.key_id,
        sha256_status=verification["sha256_status"],
        rsa_status=verification["rsa_status"],
        hmac_status=verification["hmac_status"],
        final_result=verification["final_status"],
        verification_time_ms=verification["verification_time_ms"],
        is_demo=True,
        created_at=now,
    )
    db.add(sim_txn)
    db.flush()

    log_entry = VerificationLog(
        verification_id=generate_verification_id(),
        transaction_id=txn_id,
        sender_bank=payload.sender_bank,
        receiver_bank=payload.receiver_bank,
        amount_inr=submitted_amount,
        sha256_result=verification["sha256_status"],
        rsa_result=verification["rsa_status"],
        hmac_result=verification["hmac_status"],
        final_status=verification["final_status"],
        failure_reason=verification["failure_reason"],
        expected_sha256=verification["expected_sha256"],
        computed_sha256=verification["computed_sha256"],
        public_key_id=sender_key.key_id,
        verification_time_ms=verification["verification_time_ms"],
        event_type=f"Attack Simulator: {payload.attack_type.replace('_', ' ').title()}",
        is_demo=True,
        created_at=now,
    )
    db.add(log_entry)
    db.commit()

    return {
        "attack_type": payload.attack_type,
        "attack_title": attack_title,
        "transaction_id": txn_id,
        "verification_id": log_entry.verification_id,
        "original_transaction": {
            "sender_bank": payload.sender_bank,
            "receiver_bank": payload.receiver_bank,
            "receiver_account": payload.receiver_account,
            "amount_inr": round(payload.original_amount_inr, 2),
            "canonical_payload": original_payload,
            "sha256_hash": original_sha256,
            "rsa_signature_preview": original_rsa_sig[:48] + "...",
            "hmac_digest": original_hmac,
        },
        "modified_transaction": {
            "sender_bank": payload.sender_bank,
            "receiver_bank": payload.receiver_bank,
            "receiver_account": payload.receiver_account,
            "amount_inr": submitted_amount,
            "canonical_payload": modified_payload,
            "computed_sha256": verification["computed_sha256"],
            "submitted_rsa_signature_preview": submitted_rsa_sig[:48] + "...",
            "submitted_hmac": submitted_hmac,
        },
        "verification_process": [
            {
                "step": "1. Canonical Payload Reconstruction",
                "detail": "Server serializes incoming transaction fields in deterministic JSON key order.",
                "status": "Completed",
            },
            {
                "step": "2. SHA-256 Digest Comparison",
                "detail": f"Expected {original_sha256[:16]}... vs Computed {verification['computed_sha256'][:16]}...",
                "status": verification["sha256_status"],
            },
            {
                "step": "3. RSA-PSS (SHA-256) Signature Check",
                "detail": f"Verified against public key {sender_key.key_id}",
                "status": verification["rsa_status"],
            },
            {
                "step": "4. HMAC-SHA256 Constant-Time Tag Check",
                "detail": "Validated via hmac.compare_digest against server-managed secret.",
                "status": verification["hmac_status"],
            },
        ],
        "security_checks": {
            "sha256": verification["sha256_status"],
            "rsa_pss": verification["rsa_status"],
            "hmac_sha256": verification["hmac_status"],
        },
        "final_result": verification["final_status"],
        "failure_reason": verification["failure_reason"],
        "verification_time_ms": verification["verification_time_ms"],
        "explanation": explanation,
    }
