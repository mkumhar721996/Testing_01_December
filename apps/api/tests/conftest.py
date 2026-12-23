from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Run, RunTest

DEFAULT_TESTS = ["passed", "passed", "running", "waiting"]


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, autoflush=False)() as s:
        yield s


@pytest.fixture
def client(session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_run(session: Session) -> Callable[..., Run]:
    def _make(
        status: str = "running",
        tests: list[str] | None = None,
        ended_minutes_ago: int | None = None,
        **fields: object,
    ) -> Run:
        now = datetime.now(UTC)
        ended = status != "running"
        run = Run(
            name="Checkout flow",
            started_by="Priya Raman",
            started_at=now - timedelta(hours=1),
            ended_at=now - timedelta(minutes=ended_minutes_ago or 1) if ended else None,
            status=status,
            **fields,
        )
        for position, state in enumerate(DEFAULT_TESTS if tests is None else tests):
            run.tests.append(RunTest(position=position, name=f"Test {position}", state=state))
        session.add(run)
        session.commit()
        return run

    return _make
