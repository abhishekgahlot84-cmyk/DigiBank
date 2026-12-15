from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..crypto_service import generate_rsa_keypair
from ..database import get_db
from ..models import BankAccount, BankKey, SystemSetting
from ..schemas import SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["settings"])


def _read_settings(db: Session) -> dict:
    rows = {r.key: r.value for r in db.query(SystemSetting).all()}
    return {
        "monthly_limit_inr": float(rows.get("monthly_limit_inr", "50000000")),
        "enforce_hmac": rows.get("enforce_hmac", "true") == "true",
        "enforce_rsa_pss": rows.get("enforce_rsa_pss", "true") == "true",
        "require_sha256_integrity": rows.get("require_sha256_integrity", "true") == "true",
        "signature_algorithm": "RSA-PSS-SHA256 (Only Permitted Signature Algorithm)",
        "hash_algorithm": "SHA-256",
        "mac_algorithm": "HMAC-SHA256",
    }


@router.get("")
def get_settings(db: Session = Depends(get_db)):
    keys = (
        db.query(BankKey)
        .filter(BankKey.status == "Active")
        .order_by(BankKey.bank_name.asc())
        .all()
    )
    return {
        "policy": _read_settings(db),
        "bank_keys": [
            {
                "key_id": k.key_id,
                "bank_name": k.bank_name,
                "algorithm": k.algorithm,
                "key_size": k.key_size,
                "fingerprint_sha256": k.fingerprint_sha256,
                "public_key_pem": k.public_key_pem,
                "status": k.status,
                "created_at": k.created_at.isoformat(),
            }
            for k in keys
        ],
    }


@router.put("")
def update_settings(payload: SettingsUpdateRequest, db: Session = Depends(get_db)):
    updates = {}
    if payload.monthly_limit_inr is not None:
        updates["monthly_limit_inr"] = str(round(payload.monthly_limit_inr, 2))
    if payload.enforce_hmac is not None:
        updates["enforce_hmac"] = "true" if payload.enforce_hmac else "false"
    if payload.enforce_rsa_pss is not None:
        updates["enforce_rsa_pss"] = "true" if payload.enforce_rsa_pss else "false"
    if payload.require_sha256_integrity is not None:
        updates["require_sha256_integrity"] = "true" if payload.require_sha256_integrity else "false"

    for key, value in updates.items():
        row = db.get(SystemSetting, key)
        if row:
            row.value = value
        else:
            db.add(SystemSetting(key=key, value=value))
    db.commit()
    return {"policy": _read_settings(db)}


@router.post("/rotate-key/{bank_name}")
def rotate_bank_key(bank_name: str, db: Session = Depends(get_db)):
    bank_key = (
        db.query(BankKey)
        .filter(BankKey.bank_name == bank_name, BankKey.status == "Active")
        .first()
    )
    if not bank_key:
        raise HTTPException(status_code=404, detail=f"Bank '{bank_name}' not found.")

    old_key_id = bank_key.key_id
    fresh = generate_rsa_keypair(key_size=2048, prefix="DGBK-RSA")

    # Preserve historical key record as Rotated so past transaction verifications remain auditable
    bank_key.status = "Rotated"
    new_key = BankKey(
        key_id=fresh.key_id,
        bank_name=bank_name,
        algorithm="RSA-PSS-SHA256",
        key_size=fresh.key_size,
        public_key_pem=fresh.public_key_pem,
        private_key_pem=fresh.private_key_pem,
        fingerprint_sha256=fresh.fingerprint_sha256,
        status="Active",
    )
    db.add(new_key)
    db.flush()

    for acct in db.query(BankAccount).filter(BankAccount.key_id == old_key_id).all():
        acct.key_id = fresh.key_id

    db.commit()
    db.refresh(new_key)
    return {
        "bank_name": new_key.bank_name,
        "key_id": new_key.key_id,
        "algorithm": new_key.algorithm,
        "key_size": new_key.key_size,
        "fingerprint_sha256": new_key.fingerprint_sha256,
        "public_key_pem": new_key.public_key_pem,
    }
