from pathlib import Path
import secrets


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = f"sqlite:///{DATA_DIR / 'digibank.db'}"
HMAC_SECRET_FILE = DATA_DIR / ".hmac_master_secret"
SESSION_SECRET_FILE = DATA_DIR / ".session_secret"


def get_or_create_hmac_secret() -> bytes:
    """Load or create a persistent server-managed HMAC secret using CSPRNG."""
    if HMAC_SECRET_FILE.exists():
        raw = HMAC_SECRET_FILE.read_text(encoding="utf-8").strip()
        if len(raw) >= 64:
            return bytes.fromhex(raw)
    secret_bytes = secrets.token_bytes(32)
    HMAC_SECRET_FILE.write_text(secret_bytes.hex(), encoding="utf-8")
    try:
        HMAC_SECRET_FILE.chmod(0o600)
    except OSError:
        pass
    return secret_bytes


def get_or_create_session_secret() -> bytes:
    """Load or create a persistent server-managed session signing key using CSPRNG."""
    if SESSION_SECRET_FILE.exists():
        raw = SESSION_SECRET_FILE.read_text(encoding="utf-8").strip()
        if len(raw) >= 64:
            return bytes.fromhex(raw)
    secret_bytes = secrets.token_bytes(32)
    SESSION_SECRET_FILE.write_text(secret_bytes.hex(), encoding="utf-8")
    try:
        SESSION_SECRET_FILE.chmod(0o600)
    except OSError:
        pass
    return secret_bytes
