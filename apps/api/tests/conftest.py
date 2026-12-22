from collections.abc import Iterator
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import get_current_employee
from app.db import get_session
from app.main import app
from app.models import Base, Employee
from app.passwords import hash_password

OLD_PASSWORD = "Old-password-123"


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, autoflush=False)() as s:
        manager = Employee(
            name="Tomasz Wieczorek",
            work_email="tomasz.wieczorek@northwind.example",
            department="Finance operations",
            job_title="Head of finance",
            start_date=date(2019, 1, 7),
            status="Active",
            date_of_birth=date(1980, 5, 2),
            phone="+44 7700 900001",
            address="",
            emergency_contact="",
            password_hash=hash_password("Manager-password-1"),
        )
        s.add(manager)
        s.flush()
        s.add(
            Employee(
                name="Priya Raman",
                work_email="priya.raman@northwind.example",
                department="Finance operations",
                job_title="Senior payroll analyst",
                manager_id=manager.id,
                start_date=date(2022, 3, 14),
                status="Active",
                date_of_birth=date(1991, 8, 3),
                phone="+44 7700 900412",
                address="18 Alder Row",
                emergency_contact="Daniel Raman (spouse), +44 7700 900877",
                password_hash=hash_password(OLD_PASSWORD),
            )
        )
        s.commit()
        yield s


@pytest.fixture
def employee(session: Session) -> Employee:
    return session.query(Employee).filter_by(name="Priya Raman").one()


@pytest.fixture
def client(session: Session, employee: Employee) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_current_employee] = lambda: employee
    yield TestClient(app)
    app.dependency_overrides.clear()
