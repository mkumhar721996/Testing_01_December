import logging
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.deps import require_admin
from app.mailer import Mailer, get_mailer
from app.models import Account, AccountToken, utcnow
from app.schemas import AccountOut, AdminAccountCreatedOut, AdminAccountIn
from app.security import new_token

log = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

Db = Annotated[Session, Depends(get_session)]
MailerDep = Annotated[Mailer, Depends(get_mailer)]


def _status(account: Account) -> str:
    return "active" if account.password_hash else "invitation_sent"


def _out(account: Account) -> dict:
    return {
        "id": account.id,
        "email": account.email,
        "role": account.role,
        "status": _status(account),
        "created_at": account.created_at,
    }


def _send_link(db: Session, mailer: Mailer, account: Account) -> bool:
    """Issue a fresh first-password link (voiding unused ones) and email it."""
    db.execute(
        delete(AccountToken).where(
            AccountToken.account_id == account.id,
            AccountToken.purpose == "first_password",
            AccountToken.used_at.is_(None),
        )
    )
    raw, hashed = new_token()
    expires = utcnow() + timedelta(hours=settings.first_password_ttl_hours)
    db.add(
        AccountToken(
            token_hash=hashed, account_id=account.id, purpose="first_password", expires_at=expires
        )
    )
    db.commit()
    link = f"{settings.app_base_url}/set-password?token={raw}"
    try:
        mailer.send(
            account.email,
            "Set your password",
            f"An admin created an account for you. Set your first password with this link:\n{link}",
        )
    except Exception:
        log.exception("Could not send first-password link")
        return False
    return True


@router.post("/accounts", status_code=201, response_model=AdminAccountCreatedOut)
def create_admin_account(body: AdminAccountIn, db: Db, mailer: MailerDep) -> dict:
    account = Account(email=body.email, role="admin")
    db.add(account)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email exists.") from None
    return {**_out(account), "email_sent": _send_link(db, mailer, account)}


@router.post("/accounts/{account_id}/resend", response_model=AdminAccountCreatedOut)
def resend_link(account_id: int, db: Db, mailer: MailerDep) -> dict:
    account = db.get(Account, account_id)
    if account is None:
        raise HTTPException(status_code=404, detail="No such account.")
    if account.password_hash:
        raise HTTPException(status_code=409, detail="This account already has a password.")
    return {**_out(account), "email_sent": _send_link(db, mailer, account)}


@router.get("/accounts", response_model=list[AccountOut])
def list_accounts(db: Db) -> list[dict]:
    rows = db.scalars(select(Account).order_by(Account.created_at.desc(), Account.id.desc()))
    return [_out(a) for a in rows]
