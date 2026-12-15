def test_dashboard_and_accounts_never_expose_private_keys(client):
    dash = client.get("/api/dashboard/overview?date_range=all")
    assert dash.status_code == 200
    body = dash.json()
    assert body["transaction_value_overview"]["total_value"] > 0
    assert body["security_performance"]["total_requests"] >= 10
    assert "PRIVATE KEY" not in dash.text

    accounts = client.get("/api/accounts")
    assert accounts.status_code == 200
    acct_list = accounts.json()
    assert len(acct_list) == 5
    for acct in acct_list:
        assert "BEGIN PUBLIC KEY" in acct["public_key_pem"]
    assert "PRIVATE KEY" not in accounts.text


def test_transactions_filter_search_and_csv_export(client):
    verified = client.get("/api/transactions?status=Verified&page=1&page_size=20")
    assert verified.status_code == 200
    for item in verified.json()["items"]:
        assert item["final_result"] == "Verified"

    rejected = client.get("/api/transactions?status=Rejected&page=1&page_size=20")
    assert rejected.status_code == 200
    assert rejected.json()["total"] >= 1

    csv_resp = client.get("/api/transactions/export")
    assert csv_resp.status_code == 200
    assert "Transaction ID,Sender Bank" in csv_resp.text


def test_crypto_lab_endpoints(client):
    sha = client.post(
        "/api/crypto-lab/sha256",
        json={"message_a": "DigiBank", "message_b": "Digibank"},
    )
    assert sha.status_code == 200
    assert sha.json()["avalanche"]["differing_bits"] > 0

    gen = client.post("/api/crypto-lab/rsa/generate", json={"label": "Pytest Key", "key_size": 2048})
    assert gen.status_code == 200
    assert "PRIVATE KEY" not in gen.text
    key_id = gen.json()["key_id"]

    signed = client.post("/api/crypto-lab/rsa/sign", json={"key_id": key_id, "message": "hello lab"})
    assert signed.status_code == 200
    sig = signed.json()["signature_b64"]

    verified_ok = client.post(
        "/api/crypto-lab/rsa/verify",
        json={"key_id": key_id, "message": "hello lab", "signature_b64": sig},
    )
    assert verified_ok.status_code == 200
    assert verified_ok.json()["valid"] is True

    verified_bad = client.post(
        "/api/crypto-lab/rsa/verify",
        json={"key_id": key_id, "message": "hello lab!", "signature_b64": sig},
    )
    assert verified_bad.status_code == 200
    assert verified_bad.json()["valid"] is False

    hmac_gen = client.post("/api/crypto-lab/hmac/generate", json={"message": "auth-check"})
    assert hmac_gen.status_code == 200
    digest = hmac_gen.json()["hmac_digest"]

    hmac_ok = client.post(
        "/api/crypto-lab/hmac/verify",
        json={"message": "auth-check", "hmac_digest": digest},
    )
    assert hmac_ok.json()["valid"] is True

    hmac_bad = client.post(
        "/api/crypto-lab/hmac/verify",
        json={"message": "auth-check", "hmac_digest": "deadbeef" * 8},
    )
    assert hmac_bad.json()["valid"] is False

    math_res = client.post("/api/crypto-lab/math/foundation", json={"a": 17, "b": 3120})
    assert math_res.status_code == 200
    assert math_res.json()["modular_inverse"]["modular_inverse"] == 2753


def test_settings_and_verifications(client):
    get_s = client.get("/api/settings")
    assert get_s.status_code == 200
    assert "PRIVATE KEY" not in get_s.text

    upd = client.put("/api/settings", json={"monthly_limit_inr": 75000000})
    assert upd.status_code == 200
    assert upd.json()["policy"]["monthly_limit_inr"] == 75000000.0

    logs = client.get("/api/verifications")
    assert logs.status_code == 200
    assert len(logs.json()) >= 10
    first_id = logs.json()[0]["verification_id"]
    inspect_resp = client.get(f"/api/verifications/{first_id}")
    assert inspect_resp.status_code == 200
    assert "PRIVATE KEY" not in inspect_resp.text


def test_key_rotation_preserves_historical_transaction_verification(client):
    # Create a transaction before rotating key
    created = client.post(
        "/api/transactions",
        json={
            "sender_bank": "Axis Enterprise Settlement",
            "receiver_bank": "DigiBank India Core",
            "receiver_account": "DGBK-1042-8891-01",
            "amount_inr": 42000.0,
            "description": "Pre-rotation settlement",
            "reference": "ROT-TEST-01",
        },
    )
    assert created.status_code == 201
    txn_id = created.json()["transaction"]["transaction_id"]

    # Rotate Axis Enterprise Settlement's RSA key
    rot = client.post("/api/settings/rotate-key/Axis%20Enterprise%20Settlement")
    assert rot.status_code == 200
    assert "PRIVATE KEY" not in rot.text

    # Historical transaction can still be re-verified using its original key_id
    reverify = client.post(f"/api/transactions/{txn_id}/reverify")
    assert reverify.status_code == 200
    assert reverify.json()["transaction"]["final_result"] == "Verified"
