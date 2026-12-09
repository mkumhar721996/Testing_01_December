from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import clock
from app.db import get_session
from app.main import app
from app.models import Base


class FakeClock:
    def __init__(self):
        self.t = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)

    def __call__(self):
        return self.t


@pytest.fixture
def fake_clock(monkeypatch):
    c = FakeClock()
    monkeypatch.setattr(clock, "now", c)
    return c


@pytest.fixture
def db(monkeypatch):
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    monkeypatch.setattr("app.main.engine", engine)
    Base.metadata.create_all(engine)
    maker = sessionmaker(bind=engine, autoflush=False)
    with maker() as s:
        yield s


@pytest.fixture
def client(db, fake_clock):
    def override():
        yield db

    app.dependency_overrides[get_session] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


EMAIL = "maria@example.com"
PASSWORD = "Basil-2481"


@pytest.fixture
def register(client):
    def _register(email=EMAIL, password=PASSWORD, name="Maria"):
        return client.post(
            "/api/auth/register", json={"name": name, "email": email, "password": password}
        )

    return _register


@pytest.fixture
def login(client):
    def _login(email=EMAIL, password=PASSWORD):
        return client.post("/api/auth/login", json={"email": email, "password": password})

    return _login
