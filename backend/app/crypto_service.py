"""Core cryptographic primitives for DigiBank.

Strict algorithm policy:
- Hash: SHA-256 via hashlib
- Digital signature: RSA-PSS with SHA-256 ONLY via PyCA cryptography (no DSA, ECDSA, or ElGamal)
- Message authentication: HMAC-SHA256 via hmac + secrets
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from dataclasses import dataclass
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

from .config import get_or_create_hmac_secret


def generate_transaction_id() -> str:
    return f"TXN-{secrets.token_hex(4).upper()}-{secrets.token_hex(3).upper()}"


def generate_verification_id() -> str:
    return f"VRF-{secrets.token_hex(4).upper()}"


def generate_key_id(prefix: str = "RSA") -> str:
    return f"{prefix}-{secrets.token_hex(4).upper()}"


def build_canonical_payload(
    *,
    transaction_id: str,
    sender_bank: str,
    receiver_bank: str,
    receiver_account: str,
    amount_inr: float,
    description: str,
    reference: str,
    timestamp_iso: str,
    currency: str = "INR",
) -> str:
    """Create a deterministic canonical JSON representation of a banking transaction."""
    payload = {
        "amount_inr": round(float(amount_inr), 2),
        "currency": currency,
        "description": description.strip(),
        "receiver_account": receiver_account.strip(),
        "receiver_bank": receiver_bank.strip(),
        "reference": reference.strip(),
        "sender_bank": sender_bank.strip(),
        "timestamp": timestamp_iso,
        "transaction_id": transaction_id.strip(),
    }
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_sha256(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def compare_sha256_avalanche(hash_a: str, hash_b: str) -> dict[str, Any]:
    """Compare two 64-char hex SHA-256 digests bit-by-bit to demonstrate the avalanche effect."""
    bytes_a = bytes.fromhex(hash_a)
    bytes_b = bytes.fromhex(hash_b)
    differing_bits = 0
    for ba, bb in zip(bytes_a, bytes_b):
        differing_bits += bin(ba ^ bb).count("1")
    total_bits = len(bytes_a) * 8
    differing_hex_chars = sum(1 for ca, cb in zip(hash_a, hash_b) if ca != cb)
    return {
        "total_bits": total_bits,
        "differing_bits": differing_bits,
        "avalanche_percent": round((differing_bits / total_bits) * 100, 2) if total_bits else 0.0,
        "differing_hex_chars": differing_hex_chars,
    }


@dataclass
class RSAKeyPairMaterial:
    key_id: str
    public_key_pem: str
    private_key_pem: str
    fingerprint_sha256: str
    key_size: int


def generate_rsa_keypair(key_size: int = 2048, prefix: str = "RSA") -> RSAKeyPairMaterial:
    """Generate a fresh RSA keypair (2048 or 3072 bit). Private key never leaves server."""
    if key_size not in (2048, 3072):
        raise ValueError("RSA key size must be 2048 or 3072 bits.")

    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=key_size,
    )
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    public_pem = private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("utf-8")
    fingerprint = hashlib.sha256(public_pem.encode("utf-8")).hexdigest()
    return RSAKeyPairMaterial(
        key_id=generate_key_id(prefix),
        public_key_pem=public_pem,
        private_key_pem=private_pem,
        fingerprint_sha256=fingerprint,
        key_size=key_size,
    )


def sign_with_rsa_pss(private_key_pem: str, message: str) -> str:
    """Sign message bytes with RSA-PSS + SHA-256, returning base64 signature."""
    private_key = serialization.load_pem_private_key(
        private_key_pem.encode("utf-8"),
        password=None,
    )
    if not isinstance(private_key, rsa.RSAPrivateKey):
        raise ValueError("Only RSA private keys are permitted.")

    signature = private_key.sign(
        message.encode("utf-8"),
        padding.PSS(
            mgf=padding.MGF1(hashes.SHA256()),
            salt_length=padding.PSS.MAX_LENGTH,
        ),
        hashes.SHA256(),
    )
    return base64.b64encode(signature).decode("ascii")


def verify_rsa_pss(public_key_pem: str, message: str, signature_b64: str) -> bool:
    """Verify an RSA-PSS + SHA-256 signature against message using public key PEM."""
    try:
        public_key = serialization.load_pem_public_key(public_key_pem.encode("utf-8"))
        if not isinstance(public_key, rsa.RSAPublicKey):
            return False
        signature = base64.b64decode(signature_b64.encode("ascii"), validate=True)
        public_key.verify(
            signature,
            message.encode("utf-8"),
            padding.PSS(
                mgf=padding.MGF1(hashes.SHA256()),
                salt_length=padding.PSS.MAX_LENGTH,
            ),
            hashes.SHA256(),
        )
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False


def compute_hmac_sha256(message: str, custom_secret: bytes | None = None) -> str:
    secret = custom_secret if custom_secret is not None else get_or_create_hmac_secret()
    return hmac.new(secret, message.encode("utf-8"), hashlib.sha256).hexdigest()


def verify_hmac_sha256(message: str, provided_digest: str, custom_secret: bytes | None = None) -> bool:
    if not provided_digest:
        return False
    expected = compute_hmac_sha256(message, custom_secret=custom_secret)
    return hmac.compare_digest(expected.lower(), provided_digest.strip().lower())


def verify_transaction_cryptography(
    *,
    canonical_payload: str,
    expected_sha256: str,
    signature_b64: str,
    hmac_digest: str,
    public_key_pem: str,
) -> dict[str, Any]:
    """Perform full SHA-256, RSA-PSS, and HMAC-SHA256 verification and time the execution."""
    start = time.perf_counter()

    computed_sha256 = compute_sha256(canonical_payload)
    sha256_valid = hmac.compare_digest(computed_sha256, expected_sha256.lower())
    rsa_valid = verify_rsa_pss(public_key_pem, canonical_payload, signature_b64)
    hmac_valid = verify_hmac_sha256(canonical_payload, hmac_digest)

    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 3)

    reasons: list[str] = []
    if not sha256_valid:
        reasons.append("SHA-256 digest mismatch: payload integrity compromised")
    if not rsa_valid:
        reasons.append("RSA-PSS signature verification failed")
    if not hmac_valid:
        reasons.append("HMAC-SHA256 authentication tag mismatch")

    final_status = "Verified" if (sha256_valid and rsa_valid and hmac_valid) else "Rejected"

    return {
        "computed_sha256": computed_sha256,
        "expected_sha256": expected_sha256,
        "sha256_status": "Valid" if sha256_valid else "Invalid",
        "rsa_status": "Valid" if rsa_valid else "Invalid",
        "hmac_status": "Valid" if hmac_valid else "Invalid",
        "final_status": final_status,
        "failure_reason": "; ".join(reasons) if reasons else None,
        "verification_time_ms": elapsed_ms,
    }


def euclidean_gcd_steps(a: int, b: int) -> dict[str, Any]:
    """Compute GCD(a, b) with step-by-step division trace."""
    x, y = abs(a), abs(b)
    steps: list[dict[str, int]] = []
    while y != 0:
        q = x // y
        r = x % y
        steps.append({"dividend": x, "divisor": y, "quotient": q, "remainder": r})
        x, y = y, r
    return {"a": a, "b": b, "gcd": x, "steps": steps}


def extended_euclidean_steps(a: int, b: int) -> dict[str, Any]:
    """Compute Extended Euclidean Algorithm: a*x + b*y = gcd(a, b)."""
    old_r, r = a, b
    old_s, s = 1, 0
    old_t, t = 0, 1
    steps: list[dict[str, int]] = []

    while r != 0:
        q = old_r // r
        new_r = old_r - q * r
        new_s = old_s - q * s
        new_t = old_t - q * t
        steps.append(
            {
                "quotient": q,
                "remainder": new_r,
                "s": new_s,
                "t": new_t,
            }
        )
        old_r, r = r, new_r
        old_s, s = s, new_s
        old_t, t = t, new_t

    return {
        "a": a,
        "b": b,
        "gcd": old_r,
        "x": old_s,
        "y": old_t,
        "steps": steps,
    }


def modular_inverse_rsa(e: int, phi: int) -> dict[str, Any]:
    """Compute d = e^(-1) mod phi using the Extended Euclidean Algorithm."""
    if phi <= 1:
        raise ValueError("Modulus phi(n) must be greater than 1.")
    ext = extended_euclidean_steps(e, phi)
    if ext["gcd"] != 1:
        return {
            "e": e,
            "phi": phi,
            "exists": False,
            "gcd": ext["gcd"],
            "modular_inverse": None,
            "steps": ext["steps"],
            "message": f"Modular inverse does not exist because gcd({e}, {phi}) = {ext['gcd']} != 1.",
        }
    d = ext["x"] % phi
    return {
        "e": e,
        "phi": phi,
        "exists": True,
        "gcd": 1,
        "modular_inverse": d,
        "verification": f"({e} * {d}) mod {phi} = {(e * d) % phi}",
        "steps": ext["steps"],
        "message": f"Private exponent d = {d} satisfies e * d ≡ 1 (mod φ(n)).",
    }
