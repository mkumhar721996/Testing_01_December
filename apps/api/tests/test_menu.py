import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_session
from app.main import app
from app.models import MenuCategory, MenuItem, OptionChoice, OptionGroup


@pytest.fixture
def session():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    maker = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with maker() as s:
        yield s


@pytest.fixture
def client(session: Session):
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


def seed_basic(s: Session) -> None:
    starters = MenuCategory(name="Starters", position=1)
    pizzas = MenuCategory(name="Pizzas", position=2)
    s.add_all([starters, pizzas])
    s.flush()
    s.add_all(
        [
            MenuItem(
                category_id=starters.id, name="Tomato bruschetta", price_cents=750, position=1
            ),
            MenuItem(
                category_id=starters.id,
                name="Mushroom arancini",
                price_cents=850,
                sold_out=True,
                position=2,
            ),
            MenuItem(
                category_id=starters.id,
                name="Sicilian lemonade",
                price_cents=350,
                position=3,
            ),
        ]
    )
    margherita = MenuItem(
        category_id=pizzas.id, name="Margherita pizza", price_cents=1200, position=1
    )
    s.add(margherita)
    s.flush()
    size = OptionGroup(
        item_id=margherita.id, label="Size", kind="single", required=True, position=1
    )
    crust = OptionGroup(
        item_id=margherita.id, label="Crust", kind="single", required=True, position=2
    )
    extras = OptionGroup(
        item_id=margherita.id, label="Add-ons", kind="multi", required=False, position=3
    )
    s.add_all([size, crust, extras])
    s.flush()
    s.add_all(
        [
            OptionChoice(group_id=size.id, label="Small", price_delta_cents=0, position=1),
            OptionChoice(group_id=size.id, label="Medium", price_delta_cents=300, position=2),
            OptionChoice(group_id=crust.id, label="Classic", price_delta_cents=0, position=1),
            OptionChoice(group_id=crust.id, label="Gluten-free", price_delta_cents=250, position=2),
            OptionChoice(group_id=extras.id, label="Olives", price_delta_cents=100, position=1),
        ]
    )
    s.commit()


def items_by_name(body: dict) -> dict:
    return {i["name"]: i for c in body["categories"] for i in c["items"]}


def test_menu_is_anonymous(client, session):
    seed_basic(session)
    r = client.get("/menu")
    assert r.status_code == 200


def test_items_grouped_by_category_with_name_and_price(client, session):
    seed_basic(session)
    body = client.get("/menu").json()
    assert [c["name"] for c in body["categories"]] == ["Starters", "Pizzas"]
    assert body["categories"][1]["items"][0]["name"] == "Margherita pizza"
    assert body["categories"][1]["items"][0]["price_cents"] == 1200
    assert "Margherita pizza" not in [i["name"] for i in body["categories"][0]["items"]]


def test_options_and_price_deltas(client, session):
    seed_basic(session)
    item = items_by_name(client.get("/menu").json())["Margherita pizza"]
    groups = item["option_groups"]
    assert {g["label"] for g in groups} == {"Size", "Crust", "Add-ons"}
    crust = next(g for g in groups if g["label"] == "Crust")
    assert crust["required"] is True
    gf = {k: v for k, v in crust["choices"][1].items() if k != "id"}
    assert {"label": "Gluten-free", "price_delta_cents": 250}.items() <= gf.items()
    extras = next(g for g in groups if g["label"] == "Add-ons")
    assert extras["required"] is False and extras["kind"] == "multi"


def test_sold_out_item_is_still_returned(client, session):
    seed_basic(session)
    arancini = items_by_name(client.get("/menu").json())["Mushroom arancini"]
    assert arancini["sold_out"] is True


def _change_price(s, item):
    item.price_cents = 1300


def _change_sold_out(s, item):
    item.sold_out = True


def _change_listed(s, item):
    item.listed = False


@pytest.mark.parametrize(
    "name,change,check",
    [
        ("Margherita pizza", _change_price, lambda n: n["Margherita pizza"]["price_cents"] == 1300),
        ("Margherita pizza", _change_sold_out, lambda n: n["Margherita pizza"]["sold_out"] is True),
        ("Sicilian lemonade", _change_listed, lambda n: "Sicilian lemonade" not in n),
    ],
)
def test_staff_change_shows_on_next_request(client, session, name, change, check):
    seed_basic(session)
    first = client.get("/menu")
    item = session.query(MenuItem).filter_by(name=name).one()
    change(session, item)
    session.commit()
    second = client.get("/menu", headers={"If-None-Match": first.headers["etag"]})
    assert second.status_code == 200
    assert check(items_by_name(second.json()))


def test_delete_changes_etag(client, session):
    seed_basic(session)
    first = client.get("/menu")
    session.query(MenuItem).filter_by(name="Sicilian lemonade").delete()
    session.commit()
    assert client.get("/menu").headers["etag"] != first.headers["etag"]


def test_cache_headers_and_304(client, session):
    seed_basic(session)
    r = client.get("/menu")
    assert r.headers["cache-control"] == "no-cache"
    assert r.headers["etag"]
    r2 = client.get("/menu", headers={"If-None-Match": r.headers["etag"]})
    assert r2.status_code == 304 and r2.content == b""


def seed_many(s: Session, n: int) -> None:
    cat = MenuCategory(name="Pizzas", position=1)
    s.add(cat)
    s.flush()
    s.add_all(
        MenuItem(category_id=cat.id, name=f"Item {i}", price_cents=100 + i, position=i)
        for i in range(n)
    )
    s.commit()


def test_pagination(client, session):
    seed_many(session, 120)
    p1 = client.get("/menu?limit=50&offset=0").json()
    assert sum(len(c["items"]) for c in p1["categories"]) == 50
    assert p1["total_items"] == 120
    assert p1["next_offset"] == 50
    p3 = client.get("/menu?offset=100").json()
    assert sum(len(c["items"]) for c in p3["categories"]) == 20
    assert p3["next_offset"] is None
    assert client.get("/menu?limit=51").status_code == 422
    assert client.get("/menu?offset=-1").status_code == 422


def test_unlisted_excluded_from_total(client, session):
    seed_basic(session)
    session.query(MenuItem).filter_by(name="Sicilian lemonade").update({"listed": False})
    session.commit()
    body = client.get("/menu").json()
    assert body["total_items"] == 3
    assert body["version"] == client.get("/menu").headers["etag"].strip('"')


def test_page_cache_is_bounded(client):
    from app.routers import menu as menu_router

    for offset in range(menu_router.CACHE_MAX_ENTRIES + 20):
        assert client.get(f"/menu?limit=1&offset={offset}").status_code == 200
    assert len(menu_router._page_cache) <= menu_router.CACHE_MAX_ENTRIES
