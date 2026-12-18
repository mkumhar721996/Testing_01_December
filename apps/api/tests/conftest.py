from collections.abc import Iterator

import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import Role, get_current_role
from app.db import get_session
from app.main import app
from app.models import Base, Item, MenuSettings


@pytest.fixture
def engine():
    eng = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(eng, "connect")
    def _fk_on(dbapi_conn, _record):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def session(engine) -> Iterator[Session]:
    with sessionmaker(bind=engine, autoflush=False)() as s:
        yield s


def _client(engine, role: Role | None) -> Iterator[TestClient]:
    """One app override per test; each client names its role in X-Test-Role, so several
    clients (staff and anon) can be used in the same test."""
    factory = sessionmaker(bind=engine, autoflush=False)

    def _session() -> Iterator[Session]:
        with factory() as s:
            yield s

    def _role(request: Request) -> Role | None:
        value = request.headers.get("X-Test-Role")
        return Role(value) if value else None

    app.dependency_overrides[get_session] = _session
    app.dependency_overrides[get_current_role] = _role
    headers = {"X-Test-Role": role.value} if role else {}
    yield TestClient(app, headers=headers)
    app.dependency_overrides.clear()


@pytest.fixture
def staff(engine):
    yield from _client(engine, Role.staff)


@pytest.fixture
def customer(engine):
    yield from _client(engine, Role.customer)


@pytest.fixture
def anon(engine):
    yield from _client(engine, None)


@pytest.fixture
def seed(session):
    from app.services.sample_menu import seed_sample_menu

    seed_sample_menu(session)
    return session


@pytest.fixture
def blank(session):
    """A menu already replaced by staff: settings row present, no sample content."""
    session.add(MenuSettings(id=1, sample_replaced=True))
    session.commit()
    return session


@pytest.fixture
def category_id(staff, blank) -> int:
    return staff.post("/api/staff/menu/categories", json={"name": "Mains"}).json()["id"]


@pytest.fixture
def item_id(staff, category_id) -> int:
    r = staff.post(
        "/api/staff/menu/items",
        json={"category_id": category_id, "name": "Soup", "description": "", "price": "5.00"},
    )
    return r.json()["id"]


def bulk_items(session: Session, category_id: int, n: int) -> None:
    session.add_all(
        Item(category_id=category_id, name=f"Item {i}", description="", price=1) for i in range(n)
    )
    session.commit()


def staff_item(staff, item_id: int) -> dict:
    items = staff.get("/api/staff/menu?limit=50").json()["items"]
    return next(i for i in items if i["id"] == item_id)
