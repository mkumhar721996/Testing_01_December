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


WINDOW = timedelta(minutes=15)
MAX_TRACKED_KEYS = 10_000
_failures: dict[str, list[datetime]] = {}
_DUMMY_HASH = hash_password("dummy-password")


def _throttle_limits(email: str, request: Request) -> dict[str, int]:
    """Failed-attempt limits per window. The pair limit is low; the IP limit stops password
    spraying across emails; the email limit stops guessing across IPs but is high, so an
    attacker cannot cheaply lock the real employee out."""
    ip = request.client.host if request.client else ""
    return {f"pair:{email}|{ip}": 5, f"ip:{ip}": 30, f"email:{email}": 50}


def _recent(key: str) -> list[datetime]:
    cutoff = utcnow() - WINDOW
    return [t for t in _failures.get(key, []) if t > cutoff]


def _record_failure(key: str) -> None:
    if key not in _failures and len(_failures) >= MAX_TRACKED_KEYS:
        for stale in [k for k in _failures if not _recent(k)]:
            del _failures[stale]
        if len(_failures) >= MAX_TRACKED_KEYS:
            # Full of live keys: never evict them, or flooding distinct emails would reset
            # other users' counters. The new key goes untracked until old ones expire.
            return
    _failures[key] = [*_recent(key), utcnow()]


@router.post("/login")
def login(body: LoginIn, request: Request, db: DbSession = Depends(get_session)) -> dict:
    email = body.email.strip().lower()
    limits = _throttle_limits(email, request)
    if any(len(_recent(k)) >= limit for k, limit in limits.items()):
        raise HTTPException(status_code=429, detail="Too many attempts. Try again later.")
    account = db.query(Account).filter_by(email=email).first()
    # Always run one scrypt verification so timing does not reveal whether the email exists.
    stored = account.password_hash if account and account.password_hash else _DUMMY_HASH
    valid = verify_password(body.password, stored)
    if account is None or account.password_hash is None or not valid:
        for k in limits:
            _record_failure(k)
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
