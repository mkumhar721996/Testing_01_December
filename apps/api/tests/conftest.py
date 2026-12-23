from dataclasses import dataclass, field

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.mailer import get_mailer
from app.main import app
from app.models import Base, TeamMember
from app.security import hash_password

PASSWORD = "correct-horse-1"


@dataclass
class SentMessage:
    to: str
    name: str
    link: str


@dataclass
class FakeMailer:
    sent: list[SentMessage] = field(default_factory=list)
    fail: bool = False

    def __call__(self, to_email: str, name: str, link: str) -> None:
        if self.fail:
            raise OSError("relay down")
        self.sent.append(SentMessage(to_email, name, link))


@pytest.fixture
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture
def mailer():
    return FakeMailer()


@pytest.fixture
def make_client(session_factory, mailer):
    def override_session():
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_mailer] = lambda: mailer
    yield lambda: TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def add_member(session_factory):
    def add(name: str, email: str, password: str | None = PASSWORD) -> None:
        with session_factory() as session:
            session.add(
                TeamMember(
                    name=name,
                    email=email,
                    password_hash=hash_password(password) if password else None,
                )
            )
            session.commit()

    return add


@pytest.fixture
def client(make_client, add_member):
    add_member("Priya Raman", "priya@example.com")
    return make_client()


@pytest.fixture
def signed_in_client(client):
    r = client.post("/api/auth/sign-in", json={"email": "priya@example.com", "password": PASSWORD})
    assert r.status_code == 200
    return client
