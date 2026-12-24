"""Seed one HR user and sample rows. Idempotent; run by hand from apps/api:

    uv run python -m scripts.seed_hr
"""

from datetime import date, timedelta

from sqlalchemy import select

from app.db import SessionLocal, engine
from app.models import Base, Employee, HrTask, LeaveRequest, User


def seed() -> None:
    Base.metadata.create_all(engine)
    today = date.today()
    with SessionLocal() as session:
        if session.scalar(select(User).where(User.email == "hr@example.test")) is None:
            session.add(User(email="hr@example.test", name="HR Admin", role="hr"))
        if session.scalar(select(Employee).limit(1)) is None:
            employees = [
                Employee(name="Asha Rao", department="Maths", status="active"),
                Employee(name="Ben Cole", department="Maths", status="active"),
                Employee(name="Chen Wu", department="Admin", status="active"),
            ]
            session.add_all(employees)
            session.flush()
            session.add_all(
                [
                    LeaveRequest(
                        employee_id=employees[0].id,
                        start_date=today,
                        end_date=today + timedelta(days=2),
                        status="approved",
                    ),
                    LeaveRequest(
                        employee_id=employees[1].id,
                        start_date=today + timedelta(days=7),
                        end_date=today + timedelta(days=9),
                        status="pending",
                    ),
                ]
            )
        if session.scalar(select(HrTask).limit(1)) is None:
            session.add(
                HrTask(title="Renew contract", due_date=today + timedelta(days=14), status="open")
            )
        session.commit()


if __name__ == "__main__":
    seed()
