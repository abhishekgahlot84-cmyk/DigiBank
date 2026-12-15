from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class AccountOut(BaseModel):
    id: int
    account_number: str
    account_holder: str
    bank_name: str
    bank_code: str
    account_type: str
    balance_inr: float
    status: str
    key_id: str
    public_key_pem: str
    key_algorithm: str
    key_size: int
    key_fingerprint: str
    is_demo: bool
    created_at: datetime


class TransactionCreate(BaseModel):
    sender_bank: str = Field(..., min_length=2, max_length=120)
    receiver_bank: str = Field(..., min_length=2, max_length=120)
    receiver_account: str = Field(..., min_length=4, max_length=48)
    amount_inr: float = Field(..., gt=0, le=50000000)
    description: str = Field(..., min_length=2, max_length=280)
    reference: str = Field(..., min_length=2, max_length=64)

    @field_validator("sender_bank", "receiver_bank", "receiver_account", "description", "reference")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class TransactionOut(BaseModel):
    id: int
    transaction_id: str
    sender_bank: str
    receiver_bank: str
    receiver_account: str
    amount_inr: float
    currency: str
    description: str
    reference: str
    canonical_payload: str
    sha256_hash: str
    rsa_signature_b64: str
    hmac_digest: str
    public_key_id: str
    sha256_status: str
    rsa_status: str
    hmac_status: str
    final_result: str
    verification_time_ms: float
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class VerificationLogOut(BaseModel):
    id: int
    verification_id: str
    transaction_id: str
    sender_bank: str
    receiver_bank: str
    amount_inr: float
    sha256_result: str
    rsa_result: str
    hmac_result: str
    final_status: str
    failure_reason: Optional[str] = None
    expected_sha256: str
    computed_sha256: str
    public_key_id: str
    verification_time_ms: float
    event_type: str
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TransactionCreateResponse(BaseModel):
    transaction: TransactionOut
    verification_log: VerificationLogOut
    public_key_pem: str


class PaginatedTransactionsOut(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class DashboardOverviewOut(BaseModel):
    date_range: str
    transaction_value_overview: dict[str, Any]
    transaction_activity: list[dict[str, Any]]
    security_overview: dict[str, Any]
    monthly_transaction_limit: dict[str, Any]
    security_performance: dict[str, Any]
    transaction_activity_score: dict[str, Any]
    notifications: list[dict[str, Any]]


class Sha256CompareRequest(BaseModel):
    message_a: str = Field(..., min_length=1, max_length=10000)
    message_b: str = Field(default="", max_length=10000)


class RsaKeyGenRequest(BaseModel):
    label: str = Field(default="Lab RSA Signing Key", min_length=2, max_length=80)
    key_size: Literal[2048, 3072] = 2048


class RsaSignLabRequest(BaseModel):
    key_id: str = Field(..., min_length=3, max_length=64)
    message: str = Field(..., min_length=1, max_length=10000)


class RsaVerifyLabRequest(BaseModel):
    key_id: str = Field(..., min_length=3, max_length=64)
    message: str = Field(..., min_length=1, max_length=10000)
    signature_b64: str = Field(..., min_length=1, max_length=4096)


class HmacLabRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=10000)
    hmac_digest: Optional[str] = Field(default=None, max_length=256)


class MathFoundationRequest(BaseModel):
    a: int = Field(..., ge=1, le=1000000000)
    b: int = Field(..., ge=1, le=1000000000)


class AttackSimulationRequest(BaseModel):
    attack_type: Literal["message_tampering", "invalid_signature", "invalid_hmac"]
    sender_bank: str = Field(default="DigiBank India Core", min_length=2, max_length=120)
    receiver_bank: str = Field(default="HDFC Institutional Treasury", min_length=2, max_length=120)
    receiver_account: str = Field(default="HDFC-9920-4418-02", min_length=4, max_length=48)
    original_amount_inr: float = Field(default=50000.0, gt=0, le=50000000)
    tampered_amount_inr: Optional[float] = Field(default=500000.0, gt=0, le=50000000)
    description: str = Field(default="Controlled local cryptographic audit transfer", min_length=2, max_length=280)
    reference: str = Field(default="SIM-CTRL-001", min_length=2, max_length=64)


class SettingsUpdateRequest(BaseModel):
    monthly_limit_inr: Optional[float] = Field(default=None, ge=100000, le=500000000)
    enforce_hmac: Optional[bool] = None
    enforce_rsa_pss: Optional[bool] = None
    require_sha256_integrity: Optional[bool] = None
