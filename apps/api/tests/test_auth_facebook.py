from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.db import get_session
from app.facebook import FacebookLoginError, FacebookProfile, get_facebook_verifier
from app.main import app
from app.models import Base, User
from app.models import Session as LoginSession


@pytest.fixture
def db() -> Iterator[sessionmaker[Session]]:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False)
    engine.dispose()


@pytest.fixture
def client(db: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setattr(settings, "facebook_app_id", "fake-app-id")

    def override_session() -> Iterator[Session]:
        with db() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_facebook_verifier] = lambda: (
        lambda token: FacebookProfile(id="fb-1", name="Jane")
    )
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_facebook_login_creates_user_and_session(client: TestClient, db):
    response = client.post("/auth/facebook", json={"access_token": "t"})
    assert response.status_code == 200
    assert "session" in response.cookies
    assert "httponly" in response.headers["set-cookie"].lower()
    body = response.json()
    assert body["name"] == "Jane"
    with db() as session:
        assert session.scalar(select(func.count()).select_from(User)) == 1
        assert session.scalar(select(func.count()).select_from(LoginSession)) == 1

    again = client.post("/auth/facebook", json={"access_token": "t"})
    assert again.json()["id"] == body["id"]
    with db() as session:
        assert session.scalar(select(func.count()).select_from(User)) == 1


def test_session_cookie_is_secure_by_default(client: TestClient):
    response = client.post("/auth/facebook", json={"access_token": "t"})
    assert "secure" in response.headers["set-cookie"].lower().split("; ")


def test_session_cookie_secure_can_be_disabled_for_local_dev(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(settings, "session_cookie_secure", False)
    response = client.post("/auth/facebook", json={"access_token": "t"})
    assert "secure" not in response.headers["set-cookie"].lower().split("; ")


def test_facebook_login_failure_sets_no_session(client: TestClient, db):
    def failing(token: str) -> FacebookProfile:
        raise FacebookLoginError("bad token")

    app.dependency_overrides[get_facebook_verifier] = lambda: failing
    response = client.post("/auth/facebook", json={"access_token": "bad"})
    assert response.status_code == 401
    assert response.json() == {"detail": "facebook_login_failed"}
    assert "session" not in response.cookies
    with db() as session:
        assert session.scalar(select(func.count()).select_from(User)) == 0


def test_facebook_login_not_configured(client: TestClient, monkeypatch):
    monkeypatch.setattr(settings, "facebook_app_id", "")
    response = client.post("/auth/facebook", json={"access_token": "t"})
    assert response.status_code == 503
    assert response.json() == {"detail": "facebook_not_configured"}
