from app.crypto_service import (
    compare_sha256_avalanche,
    compute_hmac_sha256,
    compute_sha256,
    euclidean_gcd_steps,
    extended_euclidean_steps,
    generate_rsa_keypair,
    modular_inverse_rsa,
    sign_with_rsa_pss,
    verify_hmac_sha256,
    verify_rsa_pss,
)


def test_sha256_deterministic_and_avalanche():
    h1 = compute_sha256("Transfer 10000 INR to HDFC")
    h2 = compute_sha256("Transfer 10001 INR to HDFC")
    assert len(h1) == 64
    assert h1 == compute_sha256("Transfer 10000 INR to HDFC")
    assert h1 != h2

    avalanche = compare_sha256_avalanche(h1, h2)
    assert avalanche["total_bits"] == 256
    assert avalanche["differing_bits"] > 80
    assert avalanche["avalanche_percent"] > 30.0


def test_rsa_pss_sign_and_verify_only_rsa():
    kp = generate_rsa_keypair(key_size=2048, prefix="TEST")
    assert "BEGIN PUBLIC KEY" in kp.public_key_pem
    assert "BEGIN PRIVATE KEY" in kp.private_key_pem

    msg = "canonical-transaction-payload-v1"
    sig = sign_with_rsa_pss(kp.private_key_pem, msg)
    assert verify_rsa_pss(kp.public_key_pem, msg, sig) is True
    assert verify_rsa_pss(kp.public_key_pem, msg + "!", sig) is False

    corrupted_sig = ("A" if sig[0] != "A" else "B") + sig[1:]
    assert verify_rsa_pss(kp.public_key_pem, msg, corrupted_sig) is False


def test_hmac_sha256_authentication():
    secret = b"0123456789abcdef0123456789abcdef"
    msg = "digibank-hmac-payload"
    digest = compute_hmac_sha256(msg, custom_secret=secret)
    assert len(digest) == 64
    assert verify_hmac_sha256(msg, digest, custom_secret=secret) is True
    assert verify_hmac_sha256(msg + "tamper", digest, custom_secret=secret) is False
    assert verify_hmac_sha256(msg, "0" * 64, custom_secret=secret) is False


def test_euclidean_extended_and_modular_inverse():
    gcd_res = euclidean_gcd_steps(252, 105)
    assert gcd_res["gcd"] == 21
    assert len(gcd_res["steps"]) >= 2

    ext = extended_euclidean_steps(17, 3120)
    assert ext["gcd"] == 1
    assert 17 * ext["x"] + 3120 * ext["y"] == 1

    inv = modular_inverse_rsa(17, 3120)
    assert inv["exists"] is True
    assert inv["modular_inverse"] == 2753
    assert (17 * inv["modular_inverse"]) % 3120 == 1

    no_inv = modular_inverse_rsa(14, 28)
    assert no_inv["exists"] is False
    assert no_inv["modular_inverse"] is None
