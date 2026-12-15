from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .database import Base, SessionLocal, engine
from .routers import (
    accounts,
    attacks,
    auth,
    crypto_lab,
    dashboard,
    math_lab,
    settings,
    transactions,
    verifications,
)
from .seed import seed_database


def _ensure_schema_columns() -> None:
    """Safely add newly introduced columns on existing SQLite databases."""
    with engine.begin() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(transactions)")).fetchall()]
        if cols and "owner_bank" not in cols:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN owner_bank VARCHAR(64) NOT NULL DEFAULT 'Bank A'"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_schema_columns()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="DigiBank – Secure Digital Banking Transaction Verification API",
    version="1.0.0",
    description="Real SHA-256, RSA-PSS (SHA-256), and HMAC-SHA256 verification backend.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(accounts.router)
app.include_router(transactions.router)
app.include_router(transactions.demo_router)
app.include_router(crypto_lab.router)
app.include_router(math_lab.router)
app.include_router(attacks.router)
app.include_router(verifications.router)
app.include_router(settings.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "DigiBank Cryptographic Verification Engine",
        "signature_algorithm": "RSA-PSS-SHA256",
    }
