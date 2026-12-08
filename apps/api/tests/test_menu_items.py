import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Item, ItemAddon, ItemRemoval, ItemSize


@pytest.fixture()
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)

    def override():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override
    yield factory
    app.dependency_overrides.clear()


@pytest.fixture()
def client(session_factory):
    return TestClient(app)


def add_item(factory, *, name, price, available, description="", photo=None):
    with factory() as s:
        item = Item(
            name=name,
            category="Mains",
            description=description,
            photo_url=photo,
            base_price_cents=price,
            available=available,
            sizes=[
                ItemSize(name="Small", price_cents=price - 200),
                ItemSize(name="Large", price_cents=price + 300),
            ],
            addons=[
                ItemAddon(name="Extra cheese", price_cents=200),
                ItemAddon(name="Spicy salami", price_cents=300),
            ],
            removals=[ItemRemoval(name="No basil"), ItemRemoval(name="No onion")],
        )
        s.add(item)
        s.commit()
        return item.id


def test_item_detail_has_description_photo_price_availability(client, session_factory):
    item_id = add_item(
        session_factory,
        name="Margherita pizza",
        price=1300,
        available=True,
        description="San Marzano tomato...",
        photo="/photos/margherita.jpg",
    )
    r = client.get(f"/menu/items/{item_id}")
    assert r.status_code == 200
    body = r.json()
    assert body["description"] == "San Marzano tomato..."
    assert body["photo_url"] == "/photos/margherita.jpg"
    assert body["base_price_cents"] == 1300 and body["currency"] == "USD"
    assert body["available"] is True
    assert [s["price_cents"] for s in body["sizes"]] == [1100, 1600]


def test_unknown_item_is_404(client):
    r = client.get("/menu/items/9999")
    assert r.status_code == 404
    assert r.json() == {"detail": "Item not found"}


def test_sold_out_item_keeps_price_and_options(client, session_factory):
    item_id = add_item(session_factory, name="Ragu", price=1750, available=False)
    body = client.get(f"/menu/items/{item_id}").json()
    assert body["available"] is False
    assert body["base_price_cents"] == 1750
    assert len(body["sizes"]) == 2
    assert len(body["addons"]) == 2
    assert len(body["removals"]) == 2
