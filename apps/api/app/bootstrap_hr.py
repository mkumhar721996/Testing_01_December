"""Create the first HR employee: python -m app.bootstrap_hr --email EMAIL --name NAME."""

import argparse
from datetime import date

from sqlalchemy.orm import Session as DbSession

from app.models import Account, Employee, EmployeeStatus
from app.services.employees import invitation_link, new_invitation


def bootstrap_hr(db: DbSession, email: str, name: str) -> str | None:
    """Return the invitation link, or None when the email already has a record."""
    email = email.strip().lower()
    if db.query(Employee).filter_by(work_email=email).first() is not None:
        return None
    employee = Employee(
        name=name, work_email=email, department="People operations", job_title="HR",
        start_date=date.today(), status=EmployeeStatus.ACTIVE.value,
    )
    db.add(employee)
    db.flush()
    employee.manager_id = employee.id
    account = Account(employee_id=employee.id, email=email, is_hr=True)
    db.add(account)
    db.flush()
    token = new_invitation(db, account)
    db.commit()
    return invitation_link(token)


def main() -> None:
    from app.db import SessionLocal

    parser = argparse.ArgumentParser()
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True)
    args = parser.parse_args()
    with SessionLocal() as db:
        link = bootstrap_hr(db, args.email, args.name)
    print(link or "That email already has a record; nothing changed.")


if __name__ == "__main__":
    main()
