from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models import Transaction
from app.seed import seed_database


def _login(client: TestClient, email: str, password: str) -> None:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200


def test_math_endpoints_require_authentication(client: TestClient):
    assert client.post("/api/math/gcd", json={"a": "3120", "b": "17"}).status_code == 401
    assert client.post("/api/math/inverse", json={"a": "17", "n": "3120"}).status_code == 401
    assert (
        client.post("/api/math/power", json={"base": "65", "exponent": "17", "n": "3233"}).status_code
        == 401
    )


def test_math_gcd_example_and_large_numbers(client: TestClient):
    _login(client, "alice@banka.example", "DemoBankA!2026")

    res = client.post("/api/math/gcd", json={"a": "3120", "b": "17"})
    assert res.status_code == 200
    data = res.json()
    assert data["gcd"] == "1"
    assert len(data["step_lines"]) >= 3
    assert any("×" in line and "+" in line for line in data["step_lines"])
    x, y = int(data["x"]), int(data["y"])
    assert 3120 * x + 17 * y == 1

    # 200-digit string precision check
    big_a = "9" * 200
    big_b = "3" * 200
    big_res = client.post("/api/math/gcd", json={"a": big_a, "b": big_b})
    assert big_res.status_code == 200
    assert big_res.json()["gcd"] == big_b


def test_math_modular_inverse_examples_and_missing(client: TestClient):
    _login(client, "bob@bankb.example", "DemoBankB!2026")

    ex1 = client.post("/api/math/inverse", json={"a": "17", "n": "3120"})
    assert ex1.status_code == 200
    d1 = ex1.json()
    assert d1["exists"] is True
    assert d1["inverse"] == "2753"
    assert "17 × 2753 mod 3120 = 1" == d1["check_line"]

    ex2 = client.post("/api/math/inverse", json={"a": "7", "n": "40"})
    assert ex2.status_code == 200
    d2 = ex2.json()
    assert d2["exists"] is True
    assert d2["inverse"] == "23"
    assert "7 × 23 mod 40 = 1" == d2["check_line"]

    missing = client.post("/api/math/inverse", json={"a": "12", "n": "18"})
    assert missing.status_code == 200
    dm = missing.json()
    assert dm["exists"] is False
    assert dm["inverse"] is None
    assert dm["gcd"] == "6"
    assert "No inverse exists" in dm["reason"]


def test_math_modular_power_and_negative_exponent(client: TestClient):
    _login(client, "alice@banka.example", "DemoBankA!2026")

    ex = client.post("/api/math/power", json={"base": "65", "exponent": "17", "n": "3233"})
    assert ex.status_code == 200
    data = ex.json()
    assert data["exists"] is True
    assert data["result"] == "2790"
    assert len(data["bit_table"]) == 5  # 17 in binary is 10001 (5 bits)

    # Negative exponent with valid inverse: 3^(-2) mod 7 = 5^2 mod 7 = 4
    neg_ok = client.post("/api/math/power", json={"base": "3", "exponent": "-2", "n": "7"})
    assert neg_ok.status_code == 200
    neg_data = neg_ok.json()
    assert neg_data["exists"] is True
    assert neg_data["inverse_used"] == "5"
    assert neg_data["result"] == "4"

    # Negative exponent where inverse does not exist
    neg_bad = client.post("/api/math/power", json={"base": "6", "exponent": "-2", "n": "9"})
    assert neg_bad.status_code == 200
    neg_bad_data = neg_bad.json()
    assert neg_bad_data["exists"] is False
    assert neg_bad_data["result"] is None
    assert "no modular inverse" in neg_bad_data["reason"].lower()


def test_math_invalid_inputs_rejected(client: TestClient):
    _login(client, "alice@banka.example", "DemoBankA!2026")

    assert client.post("/api/math/gcd", json={"a": "12.5", "b": "3"}).status_code == 422
    assert client.post("/api/math/gcd", json={"a": "0", "b": "5"}).status_code == 422
    assert client.post("/api/math/gcd", json={"a": "1" * 301, "b": "5"}).status_code == 422
    assert client.post("/api/math/inverse", json={"a": "abc", "n": "11"}).status_code == 422
    assert client.post("/api/math/inverse", json={"a": "5", "n": "1"}).status_code == 422
    assert (
        client.post("/api/math/power", json={"base": "5", "exponent": "2.1", "n": "11"}).status_code
        == 422
    )
    assert (
        client.post("/api/math/power", json={"base": "5", "exponent": "2", "n": "1"}).status_code
        == 422
    )


def test_bank_a_delete_inaccessible_404_and_bank_b_403(tmp_path):
    db_file = tmp_path / "rbac_test.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    try:
        seed_database(db)
        # Insert a transaction owned by another isolated bank to verify 404 on inaccessible rows
        first_txn = db.query(Transaction).first()
        assert first_txn is not None
        hidden_txn = Transaction(
            transaction_id="TXN-EXTERNAL-999",
            sender_bank="External Clearing",
            receiver_bank="Other Bank",
            receiver_account="EXT-0001",
            amount_inr=1000.0,
            currency="INR",
            description="Isolated tenant transfer",
            reference="EXT-REF-999",
            canonical_payload=first_txn.canonical_payload,
            sha256_hash=first_txn.sha256_hash,
            rsa_signature_b64=first_txn.rsa_signature_b64,
            hmac_digest=first_txn.hmac_digest,
            public_key_id=first_txn.public_key_id,
            sha256_status="Valid",
            rsa_status="Valid",
            hmac_status="Valid",
            final_result="Verified",
            verification_time_ms=1.0,
            owner_bank="Bank C",
            is_demo=False,
        )
        db.add(hidden_txn)
        db.commit()
    finally:
        db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as c:
            # Unauthenticated gets 401
            assert c.delete("/api/transactions/TXN-9841A2-101").status_code == 401
            assert c.delete("/api/transactions").status_code == 401
            assert c.post("/api/demo").status_code == 401

            # Bank B (receiver) gets 403 for delete, reset, restore
            _login(c, "bob@bankb.example", "DemoBankB!2026")
            assert c.delete("/api/transactions/TXN-9841A2-101").status_code == 403
            assert c.delete("/api/transactions").status_code == 403
            assert c.post("/api/demo").status_code == 403

            # Bank A (sender) can delete its own transaction
            _login(c, "alice@banka.example", "DemoBankA!2026")
            del_ok = c.delete("/api/transactions/TXN-9841A2-101")
            assert del_ok.status_code == 200
            assert del_ok.json()["deleted"] == 1
            assert c.get("/api/transactions/TXN-9841A2-101").status_code == 404

            # Bank A gets 404 for non-existent or inaccessible transaction
            assert c.delete("/api/transactions/TXN-MISSING-000").status_code == 404
            assert c.delete("/api/transactions/TXN-EXTERNAL-999").status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_bank_a_reset_all_and_restore_demo_data(client: TestClient):
    _login(client, "alice@banka.example", "DemoBankA!2026")

    before = client.get("/api/transactions?page=1&page_size=50").json()
    assert before["total"] >= 12

    reset_res = client.delete("/api/transactions")
    assert reset_res.status_code == 200
    assert reset_res.json()["deleted"] >= 12

    after_reset = client.get("/api/transactions?page=1&page_size=50").json()
    assert after_reset["total"] == 0
    logs_after_reset = client.get("/api/verifications").json()
    assert len(logs_after_reset) == 0

    restore_res = client.post("/api/demo")
    assert restore_res.status_code == 200
    assert restore_res.json()["ok"] is True
    assert restore_res.json()["restored"] == 12

    after_restore = client.get("/api/transactions?page=1&page_size=50").json()
    assert after_restore["total"] == 12
    logs_after_restore = client.get("/api/verifications").json()
    assert len(logs_after_restore) == 12
