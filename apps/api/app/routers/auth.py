from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.deps import SESSION_COOKIE, current_user
from app.models import Account, AccountToken, FailedSignin, SessionRecord, aware, utcnow
from app.schemas import FirstPasswordIn, FirstPasswordLinkOut, SigninIn, SignupIn, UserOut
from app.security import (
    DUMMY_HASH,
    hash_password,
    hash_token,
    new_token,
    validate_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

SIGNUP_REFUSED = (
    "We couldn't create an account with those details. "
    "Check them and try again, or sign in if you have an account."
)
SIGNIN_REFUSED = "The email address or password is incorrect."
SIGNIN_LOCKED = "Too many failed sign-in attempts. Try again in 15 minutes."
LINK_GONE = "This link has expired or was already used."
MAX_FAILURES = 5
FAILURE_WINDOW = timedelta(minutes=15)

Db = Annotated[Session, Depends(get_session)]


@router.post("/signup", status_code=201, response_model=UserOut)
def signup(body: SignupIn, db: Db) -> Account:
    validate_password(body.password)
    account = Account(email=body.email, password_hash=hash_password(body.password), role="customer")
    db.add(account)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail=SIGNUP_REFUSED) from None
    return account


def _is_locked(db: Session, email: str) -> bool:
    recent = db.scalar(
        select(func.count())
        .select_from(FailedSignin)
        .where(FailedSignin.email == email, FailedSignin.attempted_at > utcnow() - FAILURE_WINDOW)
    )
    return recent >= MAX_FAILURES


@router.post("/signin", response_model=UserOut)
def signin(body: SigninIn, response: Response, db: Db) -> Account:
    if _is_locked(db, body.email):
        raise HTTPException(status_code=429, detail=SIGNIN_LOCKED)
    account = db.scalar(select(Account).where(Account.email == body.email))
    stored = account.password_hash if account and account.password_hash else DUMMY_HASH
    valid = verify_password(body.password, stored)
    if account is None or not account.password_hash or not valid:
        db.add(FailedSignin(email=body.email))
        db.commit()
        raise HTTPException(status_code=401, detail=SIGNIN_REFUSED)
    db.execute(delete(FailedSignin).where(FailedSignin.email == body.email))
    raw, hashed = new_token()
    ttl = timedelta(hours=settings.session_ttl_hours)
    db.add(SessionRecord(token_hash=hashed, account_id=account.id, expires_at=utcnow() + ttl))
    db.commit()
    response.set_cookie(
        SESSION_COOKIE,
        raw,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )
    return account


@router.post("/signout", status_code=204)
def signout(response: Response, db: Db, session: Annotated[str | None, Cookie()] = None) -> None:
    if session:
        db.execute(delete(SessionRecord).where(SessionRecord.token_hash == hash_token(session)))
        db.commit()
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=UserOut)
def me(user: Annotated[Account, Depends(current_user)]) -> Account:
    return user


def _open_token(db: Session, raw: str) -> AccountToken:
    token = db.scalar(
        select(AccountToken).where(
            AccountToken.token_hash == hash_token(raw), AccountToken.purpose == "first_password"
        )
    )
    if token is None or token.used_at is not None or aware(token.expires_at) <= utcnow():
        raise HTTPException(status_code=410, detail=LINK_GONE)
    return token


@router.get("/first-password/{token}", response_model=FirstPasswordLinkOut)
def first_password_link(token: str, db: Db) -> Account:
    return db.get(Account, _open_token(db, token).account_id)


@router.post("/first-password")
def set_first_password(body: FirstPasswordIn, db: Db) -> dict[str, str]:
    token = _open_token(db, body.token)
    validate_password(body.password)
    account = db.get(Account, token.account_id)
    account.password_hash = hash_password(body.password)
    token.used_at = utcnow()
    db.commit()
    return {"status": "password_set"}
