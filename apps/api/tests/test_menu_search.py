import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, MenuCategory, MenuItem

ITEMS = {
    "Starters": [
        ("Tomato bruschetta", "Grilled sourdough, basil, olive oil."),
        ("Arancini", "Risotto balls."),
    ],
    "Pizzas": [
        ("Margherita pizza", "Tomato, fior di latte, BASIL."),
        ("Diavola pizza", "Spicy salami, TOMATO, chilli."),
        ("Funghi pizza", "Mushrooms, mozzarella."),
        ("Tomato special", "Plain base."),
        ("Deal 50% off", "Everything_goes"),
    ],
    "Pasta": [("Trofie al pesto", "Basil pesto, tomato."), ("Carbonara", "Egg yolk.")],
}


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    ids = {}
    with Session(engine) as s:
        for cname, items in ITEMS.items():
            cat = MenuCategory(name=cname)
            s.add(cat)
            s.flush()
            ids[cname] = cat.id
            s.add_all(MenuItem(category_id=cat.id, name=n, description=d) for n, d in items)
        s.commit()

    def override():
        with Session(engine) as s:
            yield s

    app.dependency_overrides[get_session] = override
    c = TestClient(app)
    c.ids = ids
    yield c
    app.dependency_overrides.clear()


def names(r):
    assert r.status_code == 200
    return {i["name"] for i in r.json()["items"]}


def test_category_and_term_ignoring_case(client):
    r = client.get("/api/menu/items", params={"category": client.ids["Pizzas"], "q": "TOMATO"})
    items = r.json()["items"]
    assert items
    assert all(i["category_id"] == client.ids["Pizzas"] for i in items)
    assert all("tomato" in (i["name"] + i["description"]).lower() for i in items)
    assert names(r) == {"Margherita pizza", "Diavola pizza", "Tomato special"}


def test_name_only_and_description_only_match(client):
    r = client.get("/api/menu/items", params={"category": client.ids["Pizzas"], "q": "margherita"})
    assert names(r) == {"Margherita pizza"}
    r = client.get("/api/menu/items", params={"category": client.ids["Pizzas"], "q": "salami"})
    assert names(r) == {"Diavola pizza"}


def test_no_match_returns_empty_list(client):
    r = client.get("/api/menu/items", params={"category": client.ids["Pizzas"], "q": "pesto"})
    assert r.json()["items"] == []


def test_all_categories_when_no_category(client):
    r = client.get("/api/menu/items", params={"q": "basil"})
    items = r.json()["items"]
    assert len({i["category_id"] for i in items}) > 1
    assert all("basil" in (i["name"] + i["description"]).lower() for i in items)


def test_wildcards_match_literally(client):
    assert names(client.get("/api/menu/items", params={"q": "50%"})) == {"Deal 50% off"}
    assert names(client.get("/api/menu/items", params={"q": "_"})) == {"Deal 50% off"}


def test_blank_term_lists_everything(client):
    total = sum(len(v) for v in ITEMS.values())
    assert len(client.get("/api/menu/items", params={"q": "   "}).json()["items"]) == total
    assert len(client.get("/api/menu/items").json()["items"]) == total


def test_term_length_is_capped(client):
    assert client.get("/api/menu/items", params={"q": "x" * 101}).status_code == 422
