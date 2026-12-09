from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session as DbSession

from app.db import get_session
from app.deps import current_account, utcnow
from app.models import Account, Employee, EmployeeStatus, Invitation, Session
from app.security import hash_password, hash_token, new_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

SESSION_HOURS = 12


class LoginIn(BaseModel):
    email: str
    password: str


class AcceptIn(BaseModel):
    token: str
    password: str = Field(min_length=8)


def _refused() -> HTTPException:
    return HTTPException(status_code=401, detail="We couldn't sign you in.")


MAX_FAILURES = 5
WINDOW = timedelta(minutes=15)
_failures: dict[str, list[datetime]] = {}
_DUMMY_HASH = hash_password("dummy-password")


def _throttle_keys(email: str, request: Request) -> list[str]:
    # One key per email and IP pair, so an attacker cannot lock the real employee out.
    return [f"{email}|{request.client.host if request.client else ''}"]


def _recent(key: str) -> list[datetime]:
    cutoff = utcnow() - WINDOW
    _failures[key] = [t for t in _failures.get(key, []) if t > cutoff]
    return _failures[key]


@router.post("/login")
def login(body: LoginIn, request: Request, db: DbSession = Depends(get_session)) -> dict:
    email = body.email.strip().lower()
    keys = _throttle_keys(email, request)
    if any(len(_recent(k)) >= MAX_FAILURES for k in keys):
        raise HTTPException(status_code=429, detail="Too many attempts. Try again later.")
    account = db.query(Account).filter_by(email=email).first()
    # Always run one scrypt verification so timing does not reveal whether the email exists.
    stored = account.password_hash if account and account.password_hash else _DUMMY_HASH
    valid = verify_password(body.password, stored)
    if account is None or account.password_hash is None or not valid:
        for k in keys:
            _failures[k].append(utcnow())
        raise _refused()
    employee = db.get(Employee, account.employee_id)
    if employee.status == EmployeeStatus.TERMINATED.value:
        raise _refused()
    token = new_token()
    db.add(
        Session(
            token_hash=hash_token(token),
            account_id=account.id,
            expires_at=utcnow() + timedelta(hours=SESSION_HOURS),
        )
    )
    db.commit()
    return {"token": token, "is_hr": account.is_hr}


@router.post("/accept-invitation")
def accept_invitation(body: AcceptIn, db: DbSession = Depends(get_session)) -> dict:
    inv = db.query(Invitation).filter_by(token_hash=hash_token(body.token)).first()
    if inv is None or inv.used_at is not None or inv.expires_at < utcnow():
        raise HTTPException(status_code=400, detail="This invitation link is no longer valid.")
    account = db.get(Account, inv.account_id)
    employee = db.get(Employee, account.employee_id)
    if employee.status == EmployeeStatus.TERMINATED.value:
        raise HTTPException(status_code=400, detail="This invitation link is no longer valid.")
    account.password_hash = hash_password(body.password)
    inv.used_at = utcnow()
    db.commit()
    return {"status": "ok"}


@router.get("/me")
def me(account: Account = Depends(current_account)) -> dict:
    return {"employee_id": account.employee_id, "email": account.email, "is_hr": account.is_hr}
