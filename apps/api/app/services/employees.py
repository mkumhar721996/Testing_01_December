import logging
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession

from app.config import settings
from app.deps import utcnow
from app.mailer import Mailer
from app.models import Account, Employee, EmployeeStatus, Invitation, Session
from app.schemas import EmployeeCreate, EmployeeUpdate
from app.security import hash_token, new_token

log = logging.getLogger(__name__)

INVITATION_DAYS = 7
DEPARTMENTS = ["Engineering", "Finance", "People operations", "Sales", "Customer support"]


class DuplicateEmail(Exception):
    def __init__(self, existing: Employee | None):
        self.existing = existing
        if existing is None:
            super().__init__("An employee with that work email already exists.")
        else:
            super().__init__(
                f"{existing.work_email} already belongs to {existing.name} "
                f"({existing.employee_number})."
            )


class UnknownManager(Exception):
    pass


def _existing_by_email(db: DbSession, email: str) -> Employee | None:
    return db.query(Employee).filter(Employee.work_email == email).first()


def _account_taken(db: DbSession, email: str) -> bool:
    return db.query(Account).filter(Account.email == email).first() is not None


def _check_manager(db: DbSession, manager_id: int) -> None:
    if db.get(Employee, manager_id) is None:
        raise UnknownManager()


def invitation_link(token: str) -> str:
    return f"{settings.app_base_url}/#/sign-in?token={token}"


def new_invitation(db: DbSession, account: Account) -> str:
    token = new_token()
    db.add(
        Invitation(
            token_hash=hash_token(token),
            account_id=account.id,
            expires_at=utcnow() + timedelta(days=INVITATION_DAYS),
        )
    )
    return token


def create_employee(
    db: DbSession, data: EmployeeCreate, mailer: Mailer
) -> tuple[Employee, bool]:
    email = data.work_email.lower()
    existing = _existing_by_email(db, email)
    if existing is not None or _account_taken(db, email):
        raise DuplicateEmail(existing)
    _check_manager(db, data.manager_id)
    employee = Employee(
        **data.model_dump(exclude={"work_email", "status"}),
        work_email=email,
        status=data.status.value,
    )
    try:
        db.add(employee)
        db.flush()
        account = Account(employee_id=employee.id, email=email, is_hr=False)
        db.add(account)
        db.flush()
        token = new_invitation(db, account)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DuplicateEmail(_existing_by_email(db, email))
    try:
        mailer.send_invitation(email, employee.name, invitation_link(token))
        sent = True
    except Exception:
        log.exception("Invitation email to %s failed", email)
        sent = False
    return employee, sent


def update_employee(db: DbSession, employee: Employee, data: EmployeeUpdate) -> Employee:
    changes = data.model_dump(exclude_unset=True)
    if "work_email" in changes:
        email = changes["work_email"].lower()
        other = _existing_by_email(db, email)
        if (other is not None and other.id != employee.id) or (
            email != employee.work_email and _account_taken(db, email)
        ):
            raise DuplicateEmail(other)
        changes["work_email"] = email
    if "manager_id" in changes:
        _check_manager(db, changes["manager_id"])
    if "status" in changes:
        changes["status"] = changes["status"].value
    for key, value in changes.items():
        setattr(employee, key, value)
    account = db.query(Account).filter_by(employee_id=employee.id).first()
    if account is not None and "work_email" in changes:
        account.email = changes["work_email"]
    if employee.status == EmployeeStatus.TERMINATED.value and account is not None:
        db.query(Session).filter_by(account_id=account.id).delete()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DuplicateEmail(None)
    return employee
