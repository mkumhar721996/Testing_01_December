from datetime import datetime, timezone

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session as DbSession

from app.db import get_session
from app.models import Account, Employee, EmployeeStatus, Session
from app.security import hash_token


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def current_account(
    authorization: str | None = Header(default=None),
    db: DbSession = Depends(get_session),
) -> Account:
    unauthorised = HTTPException(status_code=401, detail="Sign in to continue.")
    if not authorization or not authorization.startswith("Bearer "):
        raise unauthorised
    token_hash = hash_token(authorization[len("Bearer "):])
    row = db.query(Session).filter_by(token_hash=token_hash).first()
    if row is None or row.expires_at < utcnow():
        raise unauthorised
    account = db.get(Account, row.account_id)
    employee = db.get(Employee, account.employee_id) if account else None
    if employee is None or employee.status == EmployeeStatus.TERMINATED.value:
        raise unauthorised
    return account


def require_hr(account: Account = Depends(current_account)) -> Account:
    if not account.is_hr:
        raise HTTPException(status_code=403, detail="Only HR can do this.")
    return account
