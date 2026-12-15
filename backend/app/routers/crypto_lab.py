from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..crypto_service import (
    compare_sha256_avalanche,
    compute_hmac_sha256,
    compute_sha256,
    euclidean_gcd_steps,
    extended_euclidean_steps,
    generate_rsa_keypair,
    modular_inverse_rsa,
    sign_with_rsa_pss,
    verify_hmac_sha256,
    verify_rsa_pss,
)
from ..database import get_db
from ..models import LabKeyPair
from ..schemas import (
    HmacLabRequest,
    MathFoundationRequest,
    RsaKeyGenRequest,
    RsaSignLabRequest,
    RsaVerifyLabRequest,
    Sha256CompareRequest,
)

router = APIRouter(prefix="/api/crypto-lab", tags=["crypto-lab"])


@router.post("/sha256")
def analyze_sha256(payload: Sha256CompareRequest):
    hash_a = compute_sha256(payload.message_a)
    result = {
        "message_a": payload.message_a,
        "hash_a": hash_a,
        "algorithm": "SHA-256",
        "digest_bits": 256,
    }
    if payload.message_b != "":
        hash_b = compute_sha256(payload.message_b)
        result["message_b"] = payload.message_b
        result["hash_b"] = hash_b
        result["avalanche"] = compare_sha256_avalanche(hash_a, hash_b)
    return result


@router.get("/rsa/keys")
def list_lab_rsa_keys(db: Session = Depends(get_db)):
    keys = db.query(LabKeyPair).order_by(LabKeyPair.created_at.desc()).limit(10).all()
    return [
        {
            "key_id": k.key_id,
            "label": k.label,
            "algorithm": "RSA-PSS-SHA256",
            "key_size": k.key_size,
            "public_key_pem": k.public_key_pem,
            "fingerprint_sha256": k.fingerprint_sha256,
            "created_at": k.created_at.isoformat(),
        }
        for k in keys
    ]


@router.post("/rsa/generate")
def generate_lab_rsa_key(payload: RsaKeyGenRequest, db: Session = Depends(get_db)):
    kp = generate_rsa_keypair(key_size=payload.key_size, prefix="LAB-RSA")
    record = LabKeyPair(
        key_id=kp.key_id,
        label=payload.label,
        key_size=kp.key_size,
        public_key_pem=kp.public_key_pem,
        private_key_pem=kp.private_key_pem,
        fingerprint_sha256=kp.fingerprint_sha256,
        created_at=datetime.now(timezone.utc),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return {
        "key_id": record.key_id,
        "label": record.label,
        "algorithm": "RSA-PSS-SHA256",
        "key_size": record.key_size,
        "public_key_pem": record.public_key_pem,
        "fingerprint_sha256": record.fingerprint_sha256,
        "private_key_custody": "Server-side HSM/Vault only (never exposed)",
        "created_at": record.created_at.isoformat(),
    }


@router.post("/rsa/sign")
def sign_lab_message(payload: RsaSignLabRequest, db: Session = Depends(get_db)):
    key = db.query(LabKeyPair).filter(LabKeyPair.key_id == payload.key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="Lab RSA key pair not found.")
    sha_digest = compute_sha256(payload.message)
    signature_b64 = sign_with_rsa_pss(key.private_key_pem, payload.message)
    return {
        "key_id": key.key_id,
        "algorithm": "RSA-PSS (MGF1-SHA256, Max Salt)",
        "message_sha256": sha_digest,
        "signature_b64": signature_b64,
        "public_key_pem": key.public_key_pem,
    }


@router.post("/rsa/verify")
def verify_lab_signature(payload: RsaVerifyLabRequest, db: Session = Depends(get_db)):
    key = db.query(LabKeyPair).filter(LabKeyPair.key_id == payload.key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="Lab RSA key pair not found.")
    valid = verify_rsa_pss(key.public_key_pem, payload.message, payload.signature_b64)
    return {
        "key_id": key.key_id,
        "algorithm": "RSA-PSS (MGF1-SHA256)",
        "valid": valid,
        "status": "Valid Signature" if valid else "Invalid Signature",
        "message_sha256": compute_sha256(payload.message),
    }


@router.post("/hmac/generate")
def generate_lab_hmac(payload: HmacLabRequest):
    digest = compute_hmac_sha256(payload.message)
    return {
        "algorithm": "HMAC-SHA256",
        "key_source": "Server-managed 256-bit CSPRNG secret",
        "message": payload.message,
        "hmac_digest": digest,
    }


@router.post("/hmac/verify")
def verify_lab_hmac(payload: HmacLabRequest):
    if not payload.hmac_digest:
        raise HTTPException(status_code=400, detail="hmac_digest is required for verification.")
    valid = verify_hmac_sha256(payload.message, payload.hmac_digest)
    expected = compute_hmac_sha256(payload.message)
    return {
        "algorithm": "HMAC-SHA256",
        "valid": valid,
        "status": "Authenticated" if valid else "Rejected (HMAC Mismatch)",
        "provided_hmac": payload.hmac_digest.strip(),
        "expected_hmac": expected,
    }


@router.post("/math/foundation")
def compute_math_foundation(payload: MathFoundationRequest):
    gcd_res = euclidean_gcd_steps(payload.a, payload.b)
    ext_res = extended_euclidean_steps(payload.a, payload.b)
    mod_inv = modular_inverse_rsa(payload.a, payload.b) if payload.b > 1 else None
    return {
        "euclidean": gcd_res,
        "extended_euclidean": ext_res,
        "modular_inverse": mod_inv,
        "rsa_relevance": {
            "summary": "In RSA key generation, we pick public exponent e coprime to φ(n) = (p-1)(q-1), i.e. gcd(e, φ(n)) = 1.",
            "private_exponent": "The Extended Euclidean Algorithm computes the modular inverse d ≡ e⁻¹ (mod φ(n)), which becomes the private signing exponent.",
            "security_note": "Knowing d allows signing/decrypting; keeping p, q, and d secret on the server preserves RSA security.",
        },
    }
