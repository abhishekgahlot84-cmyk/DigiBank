from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from ..auth_service import require_session
from ..math_service import (
    compute_gcd_lab,
    compute_modular_inverse_lab,
    compute_modular_power_lab,
)

router = APIRouter(prefix="/api/math", tags=["math"], dependencies=[Depends(require_session)])

_INT_RE = re.compile(r"^-?\d{1,300}$")
_POS_INT_RE = re.compile(r"^\d{1,300}$")


def _parse_whole_number(raw: str, *, allow_negative: bool, label: str) -> int:
    cleaned = raw.strip()
    pattern = _INT_RE if allow_negative else _POS_INT_RE
    if not pattern.fullmatch(cleaned):
        if allow_negative:
            raise ValueError(f"{label} must be a whole number with up to 300 digits.")
        raise ValueError(f"{label} must be a positive whole number with up to 300 digits.")
    return int(cleaned)


class MathGcdRequest(BaseModel):
    a: str
    b: str

    @field_validator("a")
    @classmethod
    def validate_a(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=False, label="a")
        if val < 1:
            raise ValueError("a must be a positive whole number (>= 1).")
        return str(val)

    @field_validator("b")
    @classmethod
    def validate_b(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=False, label="b")
        if val < 1:
            raise ValueError("b must be a positive whole number (>= 1).")
        return str(val)


class MathInverseRequest(BaseModel):
    a: str
    n: str

    @field_validator("a")
    @classmethod
    def validate_a(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=True, label="a")
        return str(val)

    @field_validator("n")
    @classmethod
    def validate_n(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=False, label="Modulus n")
        if val < 2:
            raise ValueError("Modulus n must be at least 2.")
        return str(val)


class MathPowerRequest(BaseModel):
    base: str
    exponent: str
    n: str

    @field_validator("base")
    @classmethod
    def validate_base(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=True, label="Base")
        return str(val)

    @field_validator("exponent")
    @classmethod
    def validate_exponent(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=True, label="Exponent")
        return str(val)

    @field_validator("n")
    @classmethod
    def validate_n(cls, v: str) -> str:
        val = _parse_whole_number(v, allow_negative=False, label="Modulus n")
        if val < 2:
            raise ValueError("Modulus n must be at least 2.")
        return str(val)


@router.post("/gcd")
def math_gcd(payload: MathGcdRequest):
    return compute_gcd_lab(int(payload.a), int(payload.b))


@router.post("/inverse")
def math_inverse(payload: MathInverseRequest):
    return compute_modular_inverse_lab(int(payload.a), int(payload.n))


@router.post("/power")
def math_power(payload: MathPowerRequest):
    return compute_modular_power_lab(int(payload.base), int(payload.exponent), int(payload.n))
