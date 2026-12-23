from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import require_admin
from app.db import get_session
from app.main import app
from app.models import Base


@pytest.fixture
def engine():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def session(engine) -> Iterator[Session]:
    with sessionmaker(bind=engine, autoflush=False)(  ) as s:
        yield s


@pytest.fixture
def anon_client(engine) -> Iterator[TestClient]:
    """Client with a working database but the real (fail-closed) admin guard."""
    factory = sessionmaker(bind=engine, autoflush=False)

    def override_session() -> Iterator[Session]:
        with factory() as s:
            yield s

    app.dependency_overrides[get_session] = override_session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def client(anon_client) -> TestClient:
    app.dependency_overrides[require_admin] = lambda: None
    return anon_client
