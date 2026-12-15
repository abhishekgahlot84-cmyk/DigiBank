"""Authentication, session cookie signing, and role enforcement for DigiBank."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import get_or_create_session_secret
from .database import get_db
from .models import User

SESSION_COOKIE_NAME = "digibank_session"
BANK_ROLES: dict[str, str] = {
    "Bank A": "sender",
    "Bank B": "receiver",
}


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310000)
    return f"pbkdf2_sha256$310000${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, iters_str, salt_hex, digest_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iters_str))
        return hmac.compare_digest(candidate, expected)
    except (ValueError, TypeError):
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def create_session_token(user: User, lifetime: timedelta) -> str:
    exp = int((datetime.now(timezone.utc) + lifetime).timestamp())
    payload = {
        "sub": user.id,
        "ver": user.token_version,
        "exp": exp,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(get_or_create_session_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def decode_session_token(token: str) -> Optional[dict[str, Any]]:
    if not token or "." not in token:
        return None
    try:
        payload_b64, sig_b64 = token.split(".", 1)
        expected_sig = hmac.new(
            get_or_create_session_secret(),
            payload_b64.encode("ascii"),
            hashlib.sha256,
        ).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
            return None
        return payload
    except (ValueError, TypeError, json.JSONDecodeError):
        return None


def serialize_user(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "username": user.username,
        "bank_id": user.bank_id,
        "role": user.role,
        "created_at": user.created_at.isoformat(),
    }


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> Optional[dict[str, Any]]:
    raw_token = request.cookies.get(SESSION_COOKIE_NAME, "")
    if not raw_token:
        auth_header = request.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            raw_token = auth_header[7:].strip()
    claims = decode_session_token(raw_token)
    if not claims:
        return None
    user = db.get(User, int(claims["sub"]))
    if not user or user.token_version != claims.get("ver"):
        return None
    return serialize_user(user)


def require_session(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    user = get_optional_user(request, db)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required. Sign in to continue.")
    return user


def require_sender_role(user: dict[str, Any] = Depends(require_session)) -> dict[str, Any]:
    if user["role"] != "sender" or user["bank_id"] != "Bank A":
        raise HTTPException(status_code=403, detail="Only Bank A (sender role) can delete or reset transactions.")
    return user
