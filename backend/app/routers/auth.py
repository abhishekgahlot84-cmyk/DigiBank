from __future__ import annotations

import os
import time
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth_service import (
    BANK_ROLES,
    SESSION_COOKIE_NAME,
    create_session_token,
    hash_password,
    require_session,
    serialize_user,
    verify_password,
)
from ..database import get_db
from ..models import User

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Dummy scrypt hash for constant-time failure when email is unknown
_DUMMY_HASH = hash_password("DummyTimingGuard!2026")
_LOGIN_FAILURES: dict[str, list[float]] = {}


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    username: str = Field(..., pattern=r"^[A-Za-z0-9_.]{3,30}$")
    password: str = Field(..., min_length=10, max_length=128)
    confirm: str
    bank_id: str


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=120)
    password: str = Field(..., max_length=128)
    remember: bool = False


def _validate_password_strength(password: str) -> None:
    if not (any(c.isalpha() for c in password) and any(c.isdigit() for c in password)):
        raise HTTPException(
            status_code=422,
            detail="Password must contain at least one letter and one number.",
        )


@router.post("/register", status_code=201)
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)):
    if payload.password != payload.confirm:
        raise HTTPException(status_code=422, detail="Passwords do not match.")
    if payload.bank_id not in BANK_ROLES:
        raise HTTPException(status_code=422, detail="Select Bank A or Bank B.")
    _validate_password_strength(payload.password)

    email = payload.email.strip().lower()
    username = payload.username.strip().lower()
    existing = db.scalar(select(User).where(or_(User.email == email, User.username == username)))
    if existing:
        raise HTTPException(status_code=409, detail="That email or username is already registered.")

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        username=username,
        password_hash=hash_password(payload.password),
        bank_id=payload.bank_id,
        role=BANK_ROLES[payload.bank_id],
        created_at=datetime.now(timezone.utc),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="That email or username is already registered.")

    return {"ok": True}


@router.post("/login")
def login_user(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    now_ts = time.time()
    recent = [t for t in _LOGIN_FAILURES.get(email, []) if now_ts - t < 300]
    if len(recent) >= 10:
        raise HTTPException(status_code=429, detail="Too many login attempts. Try again shortly.")

    user = db.scalar(select(User).where(User.email == email))
    candidate_hash = user.password_hash if user else _DUMMY_HASH
    password_ok = verify_password(payload.password, candidate_hash) and user is not None

    if not password_ok:
        _LOGIN_FAILURES[email] = recent + [now_ts]
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    _LOGIN_FAILURES.pop(email, None)
    lifetime = timedelta(days=7) if payload.remember else timedelta(hours=8)
    token = create_session_token(user, lifetime)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=os.getenv("DIGIBANK_SECURE") == "1",
        max_age=int(lifetime.total_seconds()),
        path="/",
    )
    return serialize_user(user)


@router.post("/logout")
def logout_user(
    response: Response,
    user: dict = Depends(require_session),
    db: Session = Depends(get_db),
):
    db_user = db.get(User, user["id"])
    if db_user:
        db_user.token_version += 1
        db.commit()
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/me")
def get_me(user: dict = Depends(require_session)):
    return user
