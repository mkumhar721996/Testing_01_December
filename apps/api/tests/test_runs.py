import logging
from collections.abc import Iterator

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Run
from app.services import test_system

BODY = {"instructions": "Check checkout", "username": "arc", "password": "s3cret"}


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as s:
        yield s


@pytest.fixture
def client(session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def reachable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.routers.runs.test_system_reachable", lambda url, timeout: True)


def test_create_run_starts_run(client: TestClient, session: Session, reachable: None) -> None:
    r = client.post("/api/runs", json=BODY)
    assert r.status_code == 201
    assert r.json()["status"] == "starting" and r.json()["key"].startswith("RUN-")
    assert r.json()["instructions"] == "Check checkout"
    assert session.query(Run).count() == 1


def test_unreachable_creates_no_run(
    client: TestClient, session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.routers.runs.test_system_reachable", lambda url, timeout: False)
    r = client.post("/api/runs", json=BODY)
    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "test_system_unreachable"
    assert session.query(Run).count() == 0


def test_credentials_never_stored_returned_or_logged(
    client: TestClient, session: Session, reachable: None, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        r = client.post("/api/runs", json=BODY)
    assert r.status_code == 201
    assert "s3cret" not in r.text
    assert "s3cret" not in client.get(f"/api/runs/{r.json()['id']}").text
    assert "s3cret" not in caplog.text
    assert {c.name for c in Run.__table__.columns} == {"id", "instructions", "status", "created_at"}
    row = session.query(Run).one()
    assert "s3cret" not in f"{row.instructions}{row.status}"


def test_get_unknown_run_is_404(client: TestClient) -> None:
    assert client.get("/api/runs/999").status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"instructions": "   ", "username": "arc", "password": "s3cret"},
        {"username": "arc", "password": "s3cret"},
    ],
)
def test_validation_error_does_not_echo_credentials(
    client: TestClient, session: Session, reachable: None, body: dict[str, str]
) -> None:
    r = client.post("/api/runs", json=body)
    assert r.status_code == 422
    assert "s3cret" not in r.text
    assert "input" not in r.text
    assert session.query(Run).count() == 0


def test_reachable_false_for_empty_url() -> None:
    assert test_system.test_system_reachable("", 1.0) is False


def test_reachable_false_on_connect_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def boom(*args: object, **kwargs: object) -> None:
        raise httpx.ConnectError("down")

    monkeypatch.setattr(test_system.httpx, "get", boom)
    assert test_system.test_system_reachable("http://x", 1.0) is False


@pytest.mark.parametrize("status", [200, 404])
def test_reachable_true_on_any_response(monkeypatch: pytest.MonkeyPatch, status: int) -> None:
    monkeypatch.setattr(
        test_system.httpx,
        "get",
        lambda *a, **k: httpx.Response(status, request=httpx.Request("GET", "http://x")),
    )
    assert test_system.test_system_reachable("http://x", 1.0) is True
