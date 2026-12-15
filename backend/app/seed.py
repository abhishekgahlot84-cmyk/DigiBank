from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from .auth_service import hash_password
from .crypto_service import (
    build_canonical_payload,
    compute_hmac_sha256,
    compute_sha256,
    generate_rsa_keypair,
    sign_with_rsa_pss,
    verify_transaction_cryptography,
)
from .models import BankAccount, BankKey, LabKeyPair, SystemSetting, Transaction, User, VerificationLog


DEFAULT_SETTINGS = {
    "monthly_limit_inr": "50000000",
    "enforce_hmac": "true",
    "enforce_rsa_pss": "true",
    "require_sha256_integrity": "true",
}


DEMO_BANKS = [
    {
        "bank_name": "DigiBank India Core",
        "bank_code": "DGBK0001",
        "account_number": "DGBK-1042-8891-01",
        "account_holder": "Aarav Mehta — Corporate Treasury",
        "account_type": "Treasury Settlement",
        "balance_inr": 18450000.0,
    },
    {
        "bank_name": "HDFC Institutional Treasury",
        "bank_code": "HDFC0004",
        "account_number": "HDFC-9920-4418-02",
        "account_holder": "Vihaan Kapoor — Liquidity Pool",
        "account_type": "Institutional Current",
        "balance_inr": 12750000.0,
    },
    {
        "bank_name": "ICICI Clearing Hub",
        "bank_code": "ICIC0009",
        "account_number": "ICIC-5510-3309-07",
        "account_holder": "Ananya Sharma — Merchant Clearing",
        "account_type": "Clearing Account",
        "balance_inr": 9320000.0,
    },
    {
        "bank_name": "SBI Sovereign Custody",
        "bank_code": "SBIN0001",
        "account_number": "SBIN-7781-0024-11",
        "account_holder": "Rohan Iyer — Escrow Operations",
        "account_type": "Escrow Custody",
        "balance_inr": 24100000.0,
    },
    {
        "bank_name": "Axis Enterprise Settlement",
        "bank_code": "UTIB0002",
        "account_number": "AXIS-3390-7120-05",
        "account_holder": "Meera Nair — Payroll Disbursement",
        "account_type": "Enterprise Checking",
        "balance_inr": 6480000.0,
    },
]


def seed_database(db: Session) -> None:
    """Seed initial RSA-2048 keys, demo accounts, settings, and cryptographically real demo transactions."""
    for key, val in DEFAULT_SETTINGS.items():
        if not db.get(SystemSetting, key):
            db.add(SystemSetting(key=key, value=val))
    db.commit()

    if db.query(BankKey).count() == 0:
        for bank in DEMO_BANKS:
            keypair = generate_rsa_keypair(key_size=2048, prefix="DGBK-RSA")
            bank_key = BankKey(
                key_id=keypair.key_id,
                bank_name=bank["bank_name"],
                algorithm="RSA-PSS-SHA256",
                key_size=keypair.key_size,
                public_key_pem=keypair.public_key_pem,
                private_key_pem=keypair.private_key_pem,
                fingerprint_sha256=keypair.fingerprint_sha256,
                status="Active",
            )
            db.add(bank_key)
            db.flush()

            db.add(
                BankAccount(
                    account_number=bank["account_number"],
                    account_holder=bank["account_holder"],
                    bank_name=bank["bank_name"],
                    bank_code=bank["bank_code"],
                    account_type=bank["account_type"],
                    balance_inr=bank["balance_inr"],
                    status="Active",
                    key_id=bank_key.key_id,
                    is_demo=True,
                )
            )
        db.commit()

    if db.query(LabKeyPair).count() == 0:
        lab_kp = generate_rsa_keypair(key_size=2048, prefix="LAB-RSA")
        db.add(
            LabKeyPair(
                key_id=lab_kp.key_id,
                label="Default Lab RSA-PSS Key",
                key_size=lab_kp.key_size,
                public_key_pem=lab_kp.public_key_pem,
                private_key_pem=lab_kp.private_key_pem,
                fingerprint_sha256=lab_kp.fingerprint_sha256,
            )
        )
        db.commit()

    if db.query(User).count() == 0:
        demo_users = [
            User(
                full_name="Aarav Mehta (Bank A)",
                email="alice@banka.example",
                username="banka_sender",
                password_hash=hash_password("DemoBankA!2026"),
                bank_id="Bank A",
                role="sender",
                created_at=datetime.now(timezone.utc),
            ),
            User(
                full_name="Vihaan Kapoor (Bank B)",
                email="bob@bankb.example",
                username="bankb_receiver",
                password_hash=hash_password("DemoBankB!2026"),
                bank_id="Bank B",
                role="receiver",
                created_at=datetime.now(timezone.utc),
            ),
        ]
        db.add_all(demo_users)
        db.commit()

    if db.query(Transaction).count() > 0:
        return

    restore_demo_transactions(db)


def restore_demo_transactions(db: Session) -> int:
    """Recreate simulated demo transactions & verification logs without duplicating existing rows."""
    keys_by_bank = {
        k.bank_name: k for k in db.query(BankKey).filter(BankKey.status == "Active").all()
    }
    if not keys_by_bank:
        keys_by_bank = {k.bank_name: k for k in db.query(BankKey).all()}
    existing_ids = {row[0] for row in db.query(Transaction.transaction_id).all()}
    now = datetime.now(timezone.utc)
    created_count = 0

    # Demo records span multiple months/days so the activity chart & date range filters have rich real data.
    demo_specs = [
        ("TXN-9841A2-101", "DigiBank India Core", "HDFC Institutional Treasury", "HDFC-9920-4418-02", 1450000.0, "Q4 Liquidity Rebalancing", "NEFT-2026-001", 140, "verified"),
        ("TXN-7290B4-102", "ICICI Clearing Hub", "SBI Sovereign Custody", "SBIN-7781-0024-11", 2350000.0, "Escrow Margin Settlement", "RTGS-2026-002", 125, "verified"),
        ("TXN-6120C9-103", "HDFC Institutional Treasury", "Axis Enterprise Settlement", "AXIS-3390-7120-05", 480000.0, "Vendor Invoice #INV-884", "IMPS-2026-003", 110, "tampered"),
        ("TXN-5418D1-104", "SBI Sovereign Custody", "DigiBank India Core", "DGBK-1042-8891-01", 3120000.0, "Treasury Bond Coupon Payout", "RTGS-2026-004", 92, "verified"),
        ("TXN-4309E7-105", "Axis Enterprise Settlement", "ICICI Clearing Hub", "ICIC-5510-3309-07", 890000.0, "Enterprise Payroll Batch #19", "NEFT-2026-005", 74, "verified"),
        ("TXN-3902F5-106", "DigiBank India Core", "ICICI Clearing Hub", "ICIC-5510-3309-07", 675000.0, "Merchant Settlement Batch", "RTGS-2026-006", 58, "bad_sig"),
        ("TXN-2814G8-107", "HDFC Institutional Treasury", "SBI Sovereign Custody", "SBIN-7781-0024-11", 1950000.0, "Sovereign Collateral Top-Up", "RTGS-2026-007", 41, "verified"),
        ("TXN-1940H3-108", "ICICI Clearing Hub", "DigiBank India Core", "DGBK-1042-8891-01", 1180000.0, "Interbank Clearing Cycle B", "NEFT-2026-008", 22, "verified"),
        ("TXN-1522J6-109", "Axis Enterprise Settlement", "HDFC Institutional Treasury", "HDFC-9920-4418-02", 415000.0, "API Gateway Settlement Fee", "IMPS-2026-009", 14, "bad_hmac"),
        ("TXN-1180K2-110", "DigiBank India Core", "SBI Sovereign Custody", "SBIN-7781-0024-11", 2680000.0, "Daily Reserve Transfer", "RTGS-2026-010", 6, "verified"),
        ("TXN-1094L9-111", "SBI Sovereign Custody", "Axis Enterprise Settlement", "AXIS-3390-7120-05", 540000.0, "Dual-Custody Audit Escrow", "NEFT-2026-011", 2, "pending"),
        ("TXN-1041M4-112", "HDFC Institutional Treasury", "DigiBank India Core", "DGBK-1042-8891-01", 1740000.0, "Overnight Repo Settlement", "RTGS-2026-012", 1, "verified"),
    ]

    for idx, (txn_id, sender, receiver, acct, amount, desc, ref, days_ago, mode) in enumerate(demo_specs):
        if txn_id in existing_ids:
            continue
        created_at = now - timedelta(days=days_ago, hours=(idx * 3) % 24)
        timestamp_iso = created_at.isoformat()
        sender_key = keys_by_bank[sender]

        canonical_payload = build_canonical_payload(
            transaction_id=txn_id,
            sender_bank=sender,
            receiver_bank=receiver,
            receiver_account=acct,
            amount_inr=amount,
            description=desc,
            reference=ref,
            timestamp_iso=timestamp_iso,
        )
        sha256_hash = compute_sha256(canonical_payload)
        rsa_sig = sign_with_rsa_pss(sender_key.private_key_pem, canonical_payload)
        hmac_digest = compute_hmac_sha256(canonical_payload)

        if mode == "tampered":
            # Tamper the amount in the stored payload after signing/hashing
            tampered_payload = build_canonical_payload(
                transaction_id=txn_id,
                sender_bank=sender,
                receiver_bank=receiver,
                receiver_account=acct,
                amount_inr=amount + 150000.0,
                description=desc,
                reference=ref,
                timestamp_iso=timestamp_iso,
            )
            verification = verify_transaction_cryptography(
                canonical_payload=tampered_payload,
                expected_sha256=sha256_hash,
                signature_b64=rsa_sig,
                hmac_digest=hmac_digest,
                public_key_pem=sender_key.public_key_pem,
            )
            stored_payload = tampered_payload
            stored_amount = amount + 150000.0
        elif mode == "bad_sig":
            tampered_sig = "A" + rsa_sig[1:] if not rsa_sig.startswith("A") else "B" + rsa_sig[1:]
            verification = verify_transaction_cryptography(
                canonical_payload=canonical_payload,
                expected_sha256=sha256_hash,
                signature_b64=tampered_sig,
                hmac_digest=hmac_digest,
                public_key_pem=sender_key.public_key_pem,
            )
            rsa_sig = tampered_sig
            stored_payload = canonical_payload
            stored_amount = amount
        elif mode == "bad_hmac":
            tampered_hmac = ("0" if hmac_digest[0] != "0" else "f") + hmac_digest[1:]
            verification = verify_transaction_cryptography(
                canonical_payload=canonical_payload,
                expected_sha256=sha256_hash,
                signature_b64=rsa_sig,
                hmac_digest=tampered_hmac,
                public_key_pem=sender_key.public_key_pem,
            )
            hmac_digest = tampered_hmac
            stored_payload = canonical_payload
            stored_amount = amount
        elif mode == "pending":
            verification = {
                "computed_sha256": sha256_hash,
                "expected_sha256": sha256_hash,
                "sha256_status": "Valid",
                "rsa_status": "Pending",
                "hmac_status": "Pending",
                "final_status": "Pending",
                "failure_reason": "Awaiting secondary clearing approval window",
                "verification_time_ms": 0.42,
            }
            stored_payload = canonical_payload
            stored_amount = amount
        else:
            verification = verify_transaction_cryptography(
                canonical_payload=canonical_payload,
                expected_sha256=sha256_hash,
                signature_b64=rsa_sig,
                hmac_digest=hmac_digest,
                public_key_pem=sender_key.public_key_pem,
            )
            stored_payload = canonical_payload
            stored_amount = amount

        txn = Transaction(
            transaction_id=txn_id,
            sender_bank=sender,
            receiver_bank=receiver,
            receiver_account=acct,
            amount_inr=stored_amount,
            currency="INR",
            description=desc,
            reference=ref,
            canonical_payload=stored_payload,
            sha256_hash=sha256_hash,
            rsa_signature_b64=rsa_sig,
            hmac_digest=hmac_digest,
            public_key_id=sender_key.key_id,
            sha256_status=verification["sha256_status"],
            rsa_status=verification["rsa_status"],
            hmac_status=verification["hmac_status"],
            final_result=verification["final_status"],
            verification_time_ms=verification["verification_time_ms"],
            owner_bank="Bank A",
            is_demo=True,
            created_at=created_at,
        )
        db.add(txn)
        db.flush()

        db.add(
            VerificationLog(
                verification_id=f"VRF-DEMO-{idx+1:03d}-{int(now.timestamp()) % 10000}",
                transaction_id=txn_id,
                sender_bank=sender,
                receiver_bank=receiver,
                amount_inr=stored_amount,
                sha256_result=verification["sha256_status"],
                rsa_result=verification["rsa_status"],
                hmac_result=verification["hmac_status"],
                final_status=verification["final_status"],
                failure_reason=verification["failure_reason"],
                expected_sha256=verification["expected_sha256"],
                computed_sha256=verification["computed_sha256"],
                public_key_id=sender_key.key_id,
                verification_time_ms=verification["verification_time_ms"],
                event_type="Demo Seed Verification",
                is_demo=True,
                created_at=created_at,
            )
        )
        created_count += 1

    db.commit()
    return created_count
