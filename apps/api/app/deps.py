from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Account, SessionRecord, aware, utcnow
from app.security import hash_token

SESSION_COOKIE = "session"


def current_user(
    db: Annotated[Session, Depends(get_session)],
    session: Annotated[str | None, Cookie()] = None,
) -> Account:
    unauthenticated = HTTPException(status_code=401, detail="Not signed in.")
    if not session:
        raise unauthenticated
    record = db.scalar(select(SessionRecord).where(SessionRecord.token_hash == hash_token(session)))
    if record is None:
        raise unauthenticated
    if aware(record.expires_at) <= utcnow():
        db.delete(record)
        db.commit()
        raise unauthenticated
    account = db.get(Account, record.account_id)
    if account is None:
        raise unauthenticated
    return account


def require_admin(user: Annotated[Account, Depends(current_user)]) -> Account:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admins only.")
    return user
