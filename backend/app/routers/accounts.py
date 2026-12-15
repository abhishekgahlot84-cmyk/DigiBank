from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import BankAccount, BankKey
from ..schemas import AccountOut

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountOut])
def list_accounts(db: Session = Depends(get_db)):
    """List institutional banking accounts and their PUBLIC RSA key metadata only."""
    rows = (
        db.query(BankAccount, BankKey)
        .join(BankKey, BankAccount.key_id == BankKey.key_id)
        .order_by(BankAccount.id.asc())
        .all()
    )
    return [
        AccountOut(
            id=acct.id,
            account_number=acct.account_number,
            account_holder=acct.account_holder,
            bank_name=acct.bank_name,
            bank_code=acct.bank_code,
            account_type=acct.account_type,
            balance_inr=round(acct.balance_inr, 2),
            status=acct.status,
            key_id=key.key_id,
            public_key_pem=key.public_key_pem,
            key_algorithm=key.algorithm,
            key_size=key.key_size,
            key_fingerprint=key.fingerprint_sha256,
            is_demo=acct.is_demo,
            created_at=acct.created_at,
        )
        for acct, key in rows
    ]
