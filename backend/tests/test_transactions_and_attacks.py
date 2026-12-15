def test_create_and_sign_transaction_verified(client):
    payload = {
        "sender_bank": "DigiBank India Core",
        "receiver_bank": "HDFC Institutional Treasury",
        "receiver_account": "HDFC-9920-4418-02",
        "amount_inr": 250000.0,
        "description": "Treasury test settlement",
        "reference": "TEST-REF-900",
    }
    resp = client.post("/api/transactions", json=payload)
    assert resp.status_code == 201
    data = resp.json()

    txn = data["transaction"]
    log = data["verification_log"]
    assert txn["final_result"] == "Verified"
    assert txn["sha256_status"] == "Valid"
    assert txn["rsa_status"] == "Valid"
    assert txn["hmac_status"] == "Valid"
    assert txn["is_demo"] is False
    assert log["final_status"] == "Verified"
    assert "BEGIN PUBLIC KEY" in data["public_key_pem"]
    # Private key must NEVER appear anywhere in API output
    assert "PRIVATE KEY" not in resp.text

    # Re-verify endpoint should also verify cleanly
    reverify = client.post(f"/api/transactions/{txn['transaction_id']}/reverify")
    assert reverify.status_code == 200
    assert reverify.json()["transaction"]["final_result"] == "Verified"


def test_attack_simulator_message_tampering_rejected(client):
    resp = client.post(
        "/api/attacks/simulate",
        json={
            "attack_type": "message_tampering",
            "original_amount_inr": 50000,
            "tampered_amount_inr": 500000,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["final_result"] == "Rejected"
    assert data["security_checks"]["sha256"] == "Invalid"
    assert data["security_checks"]["rsa_pss"] == "Invalid"
    assert data["security_checks"]["hmac_sha256"] == "Invalid"
    assert "PRIVATE KEY" not in resp.text


def test_attack_simulator_invalid_signature_rejected(client):
    resp = client.post(
        "/api/attacks/simulate",
        json={"attack_type": "invalid_signature", "original_amount_inr": 75000},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["final_result"] == "Rejected"
    assert data["security_checks"]["sha256"] == "Valid"
    assert data["security_checks"]["rsa_pss"] == "Invalid"
    assert data["security_checks"]["hmac_sha256"] == "Valid"


def test_attack_simulator_invalid_hmac_rejected(client):
    resp = client.post(
        "/api/attacks/simulate",
        json={"attack_type": "invalid_hmac", "original_amount_inr": 75000},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["final_result"] == "Rejected"
    assert data["security_checks"]["sha256"] == "Valid"
    assert data["security_checks"]["rsa_pss"] == "Valid"
    assert data["security_checks"]["hmac_sha256"] == "Invalid"
