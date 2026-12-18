from dataclasses import dataclass, field

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import Base


@dataclass
class Sent:
    to: str
    subject: str
    body: str


@dataclass
class FakeSender:
    fail: bool = False
    sent: list[Sent] = field(default_factory=list)

    def send(self, to: str, subject: str, body: str) -> None:
        if self.fail:
            raise RuntimeError("mail relay down")
        self.sent.append(Sent(to, subject, body))


@pytest.fixture
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture
def session(session_factory) -> Session:
    with session_factory() as s:
        yield s


@pytest.fixture
def sender() -> FakeSender:
    return FakeSender()
