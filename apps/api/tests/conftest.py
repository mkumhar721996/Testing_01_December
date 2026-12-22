from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.clock import get_clock
from app.db import get_session
from app.emailer import get_email_sender
from app.main import app
from app.models import Base, UserAccount
from app.security import hash_password

PASSWORD = "correct-horse"


class FakeClock:
    def __init__(self) -> None:
        self.current = datetime(2026, 12, 22, 9, 0, tzinfo=UTC)

    def now(self) -> datetime:
        return self.current

    def advance(self, minutes: int = 0) -> None:
        self.current += timedelta(minutes=minutes)


class FakeEmailSender:
    def __init__(self) -> None:
        self.sent: list[tuple[str, str, str]] = []

    def send(self, to: str, subject: str, body: str) -> None:
        self.sent.append((to, subject, body))


@pytest.fixture(autouse=True)
def clear_reset_throttle():
    from app.services import auth

    auth._ip_hits.clear()


@pytest.fixture
def engine():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    return engine


@pytest.fixture
def db(engine):
    with Session(engine) as session:
        yield session


@pytest.fixture
def clock():
    return FakeClock()


@pytest.fixture
def sender():
    return FakeEmailSender()


@pytest.fixture
def make_client(engine, clock, sender):
    factory = sessionmaker(bind=engine, autoflush=False)

    def override_session():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_clock] = lambda: clock
    app.dependency_overrides[get_email_sender] = lambda: sender
    yield lambda: TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def client(make_client):
    return make_client()


@pytest.fixture
def make_user(db):
    def make(email, password=PASSWORD, role="employee", is_active=True):
        user = UserAccount(
            email=email.lower(),
            password_hash=hash_password(password),
            role=role,
            is_active=is_active,
        )
        db.add(user)
        db.commit()
        return user

    return make


@pytest.fixture
def user(make_user):
    return make_user("a@x.com")


@pytest.fixture
def sign_in(client):
    def go(email, password):
        return client.post("/api/auth/sign-in", json={"email": email, "password": password})

    return go
