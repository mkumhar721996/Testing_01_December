from collections.abc import Iterator
from dataclasses import dataclass, field

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.mailer import get_mailer
from app.main import app
from app.models import Account, Base
from app.security import hash_password


@dataclass
class Sent:
    to: str
    subject: str
    body: str


@dataclass
class FakeMailer:
    sent: list[Sent] = field(default_factory=list)
    fail: bool = False

    def send(self, to: str, subject: str, body: str) -> None:
        if self.fail:
            raise OSError("relay down")
        self.sent.append(Sent(to, subject, body))


@pytest.fixture
def db() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, autoflush=False)() as session:
        yield session


@pytest.fixture
def mailer() -> FakeMailer:
    return FakeMailer()


@pytest.fixture
def client(db: Session, mailer: FakeMailer) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: db
    app.dependency_overrides[get_mailer] = lambda: mailer
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def make_account(db: Session):
    def make(email: str, password: str | None = "correct-horse", role: str = "customer"):
        account = Account(
            email=email,
            password_hash=hash_password(password) if password else None,
            role=role,
        )
        db.add(account)
        db.commit()
        return account

    return make


def login(client: TestClient, email: str, password: str = "correct-horse"):
    return client.post("/auth/signin", json={"email": email, "password": password})
