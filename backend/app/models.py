from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class BankAccount(Base):
    __tablename__ = "bank_accounts"

    id = Column(Integer, primary_key=True, index=True)
    account_number = Column(String(32), unique=True, index=True, nullable=False)
    account_holder = Column(String(120), nullable=False)
    bank_name = Column(String(120), nullable=False, index=True)
    bank_code = Column(String(24), nullable=False)
    account_type = Column(String(40), nullable=False, default="Corporate Current")
    balance_inr = Column(Float, nullable=False, default=2500000.0)
    status = Column(String(24), nullable=False, default="Active")
    key_id = Column(String(64), ForeignKey("bank_keys.key_id"), nullable=False)
    is_demo = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    key = relationship("BankKey", back_populates="accounts")


class BankKey(Base):
    """Stores RSA-2048 keypairs per bank/institution. Private key PEM is NEVER exposed via API."""

    __tablename__ = "bank_keys"

    id = Column(Integer, primary_key=True, index=True)
    key_id = Column(String(64), unique=True, index=True, nullable=False)
    bank_name = Column(String(120), index=True, nullable=False)
    algorithm = Column(String(40), nullable=False, default="RSA-PSS-SHA256")
    key_size = Column(Integer, nullable=False, default=2048)
    public_key_pem = Column(Text, nullable=False)
    # Strictly server-side custody; never mapped into any response schema.
    private_key_pem = Column(Text, nullable=False)
    fingerprint_sha256 = Column(String(64), nullable=False)
    status = Column(String(24), nullable=False, default="Active")
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    accounts = relationship("BankAccount", back_populates="key")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String(48), unique=True, index=True, nullable=False)
    sender_bank = Column(String(120), nullable=False, index=True)
    receiver_bank = Column(String(120), nullable=False, index=True)
    receiver_account = Column(String(48), nullable=False)
    amount_inr = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False, default="INR")
    description = Column(String(280), nullable=False)
    reference = Column(String(64), nullable=False)
    canonical_payload = Column(Text, nullable=False)
    sha256_hash = Column(String(64), nullable=False, index=True)
    rsa_signature_b64 = Column(Text, nullable=False)
    hmac_digest = Column(String(64), nullable=False)
    public_key_id = Column(String(64), nullable=False)
    sha256_status = Column(String(24), nullable=False)  # Valid / Invalid / Pending
    rsa_status = Column(String(24), nullable=False)     # Valid / Invalid / Pending
    hmac_status = Column(String(24), nullable=False)    # Valid / Invalid / Pending
    final_result = Column(String(24), nullable=False, index=True)  # Verified / Rejected / Pending
    verification_time_ms = Column(Float, nullable=False, default=0.0)
    owner_bank = Column(String(64), nullable=False, default="Bank A")
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    verification_logs = relationship(
        "VerificationLog", back_populates="transaction", cascade="all, delete-orphan"
    )


class VerificationLog(Base):
    __tablename__ = "verification_logs"

    id = Column(Integer, primary_key=True, index=True)
    verification_id = Column(String(48), unique=True, index=True, nullable=False)
    transaction_id = Column(String(48), ForeignKey("transactions.transaction_id"), nullable=False, index=True)
    sender_bank = Column(String(120), nullable=False)
    receiver_bank = Column(String(120), nullable=False)
    amount_inr = Column(Float, nullable=False)
    sha256_result = Column(String(24), nullable=False)
    rsa_result = Column(String(24), nullable=False)
    hmac_result = Column(String(24), nullable=False)
    final_status = Column(String(24), nullable=False, index=True)
    failure_reason = Column(String(400), nullable=True)
    expected_sha256 = Column(String(64), nullable=False)
    computed_sha256 = Column(String(64), nullable=False)
    public_key_id = Column(String(64), nullable=False)
    verification_time_ms = Column(Float, nullable=False)
    event_type = Column(String(48), nullable=False, default="Transaction Verification")
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)

    transaction = relationship("Transaction", back_populates="verification_logs")


class LabKeyPair(Base):
    """Ephemeral/managed RSA keypairs for the interactive Cryptography Lab (private key stays server-side)."""

    __tablename__ = "lab_key_pairs"

    id = Column(Integer, primary_key=True, index=True)
    key_id = Column(String(64), unique=True, index=True, nullable=False)
    label = Column(String(120), nullable=False)
    key_size = Column(Integer, nullable=False, default=2048)
    public_key_pem = Column(Text, nullable=False)
    private_key_pem = Column(Text, nullable=False)
    fingerprint_sha256 = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String(64), primary_key=True)
    value = Column(String(256), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, index=True, nullable=False)
    username = Column(String(64), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    bank_id = Column(String(32), nullable=False)  # "Bank A" or "Bank B"
    role = Column(String(24), nullable=False)     # "sender" or "receiver"
    token_version = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
