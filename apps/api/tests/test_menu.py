from unittest.mock import ANY

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, MenuCategory, MenuItem


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    with factory() as session:
        starters = MenuCategory(name="Starters", sort_order=1)
        mains = MenuCategory(name="Mains", sort_order=2)
        session.add_all([starters, mains, MenuCategory(name="Seasonal specials", sort_order=3)])
        session.flush()
        session.add_all(
            [
                MenuItem(
                    category_id=starters.id,
                    name="Soup",
                    description="Daily soup",
                    price_cents=750,
                    photo_url="https://x/soup.jpg",
                    sort_order=1,
                ),
                MenuItem(
                    category_id=mains.id,
                    name="Pizza",
                    description="Margherita",
                    price_cents=1150,
                    sort_order=1,
                ),
                MenuItem(
                    category_id=mains.id,
                    name="Ragu",
                    description="Beef",
                    price_cents=1750,
                    is_available=False,
                    sort_order=2,
                ),
            ]
        )
        session.commit()

    def override():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_categories_with_items(client):
    body = client.get("/menu").json()
    assert body["currency"] == "USD"
    assert [c["name"] for c in body["categories"]] == ["Starters", "Mains"]
    assert body["categories"][0]["items"][0] == {
        "id": ANY,
        "name": "Soup",
        "description": "Daily soup",
        "price_cents": 750,
        "photo_url": "https://x/soup.jpg",
        "available": True,
    }


def test_available_flag_and_unavailable_listed(client):
    mains = client.get("/menu").json()["categories"][1]
    assert [i["available"] for i in mains["items"]] == [True, False]
    assert [i["name"] for i in mains["items"]] == ["Pizza", "Ragu"]


def test_price_is_exact_and_photo_may_be_null(client):
    item = client.get("/menu").json()["categories"][1]["items"][0]
    assert item["price_cents"] == 1150
    assert item["photo_url"] is None


def test_empty_category_omitted(client):
    body = client.get("/menu").json()
    assert "Seasonal specials" not in [c["name"] for c in body["categories"]]


def test_anonymous_and_read_only(client):
    assert client.get("/menu").status_code == 200
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)("/menu").status_code == 405
