from dataclasses import dataclass, field

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.mailer import get_mailer
from app.main import app
from app.models import Account, Base, Employee
from app.security import hash_password

PASSWORD = "test-password"


@dataclass
class Sent:
    to: str
    name: str
    link: str

    @property
    def token(self) -> str:
        return self.link.split("token=")[-1]


@dataclass
class FakeMailer:
    sent: list[Sent] = field(default_factory=list)
    fail: bool = False

    def send_invitation(self, to_email: str, name: str, link: str) -> None:
        if self.fail:
            raise OSError("relay down")
        self.sent.append(Sent(to_email, name, link))


@pytest.fixture
def session():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, autoflush=False)() as s:
        yield s


@pytest.fixture
def fake_mailer():
    return FakeMailer()


@pytest.fixture(autouse=True)
def overrides(session, fake_mailer):
    from app.routers import auth

    auth._failures.clear()
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_mailer] = lambda: fake_mailer
    yield
    app.dependency_overrides.clear()


def make_user(session, email, is_hr=False, status="Active"):
    emp = Employee(
        name=email.split("@")[0], work_email=email, department="Engineering",
        job_title="Tester", start_date="2024-01-01", status=status,
    )
    emp.start_date = __import__("datetime").date(2024, 1, 1)
    session.add(emp)
    session.flush()
    emp.manager_id = emp.id
    session.add(
        Account(employee_id=emp.id, email=email, is_hr=is_hr, password_hash=hash_password(PASSWORD))
    )
    session.commit()
    return emp


def login_client(email):
    c = TestClient(app)
    r = c.post("/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    c.headers["Authorization"] = f"Bearer {r.json()['token']}"
    return c


@pytest.fixture
def hr(session):
    return make_user(session, "hr@northwind.example", is_hr=True)


@pytest.fixture
def hr_client(hr):
    return login_client(hr.work_email)


@pytest.fixture
def user_client(session):
    make_user(session, "user@northwind.example")
    return login_client("user@northwind.example")


@pytest.fixture
def anon_client():
    return TestClient(app)


@pytest.fixture
def valid(hr):
    return {
        "name": "Daniel Kowalski",
        "work_email": "daniel.kowalski@northwind.example",
        "department": "Engineering",
        "job_title": "Software engineer",
        "manager_id": hr.id,
        "start_date": "2026-01-12",
        "status": "Active",
    }
