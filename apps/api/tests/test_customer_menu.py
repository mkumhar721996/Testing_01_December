from sqlalchemy import func, select

from app.models import CartItem, Item
from app.services.sample_menu import seed_sample_menu

STAFF = "/api/staff/menu"


def public(anon):
    return anon.get("/api/menu").json()


def test_hidden_item_and_category_not_shown(staff, anon, seed):
    items = staff.get(STAFF).json()["items"]
    hidden_item = items[0]
    staff.patch(f"{STAFF}/items/{hidden_item['id']}", json={"hidden": True})
    cats = staff.get(STAFF).json()["categories"]
    hidden_cat = next(c for c in cats if c["id"] != hidden_item["category_id"])
    staff.patch(f"{STAFF}/categories/{hidden_cat['id']}", json={"hidden": True})
    body = public(anon)
    assert hidden_item["name"] not in [i["name"] for i in body["items"]]
    assert hidden_cat["id"] not in [c["id"] for c in body["categories"]]
    assert all(i["category_id"] != hidden_cat["id"] for i in body["items"])


def test_customer_sees_staff_changes(staff, anon, item_id):
    staff.patch(
        f"{STAFF}/items/{item_id}",
        json={
            "price": "20.00",
            "sold_out": True,
            "options": [{"kind": "size", "label": "Large", "price_change": "2.00"}],
        },
    )
    item = next(i for i in public(anon)["items"] if i["id"] == item_id)
    assert item["price"] == "20.00"
    assert item["options"][0]["label"] == "Large"
    assert item["sold_out"] is True


def test_sample_menu_shown_until_replaced(anon, seed, session):
    names = [i["name"] for i in public(anon)["items"]]
    assert "Tomato bruschetta" in names
    seed_sample_menu(session)
    assert public(anon)["total"] == 10
    arancini = next(i for i in public(anon)["items"] if i["name"] == "Mushroom arancini")
    assert arancini["sold_out"] is True


def test_replaced_menu_shows_only_staff_content(staff, anon, seed, session):
    margherita = session.scalar(select(Item).where(Item.name == "Margherita pizza"))
    session.add(CartItem(customer_id="c1", item_id=margherita.id, quantity=1))
    session.commit()
    assert staff.post(f"{STAFF}/replace-sample").status_code == 204
    cat = staff.post(f"{STAFF}/categories", json={"name": "Brunch"}).json()
    new = {"category_id": cat["id"], "name": "Shakshuka", "description": "", "price": "11.50"}
    staff.post(f"{STAFF}/items", json=new)
    body = public(anon)
    assert [i["name"] for i in body["items"]] == ["Shakshuka"]
    assert [c["name"] for c in body["categories"]] == ["Brunch"]
    session.expire_all()
    assert session.scalar(select(func.count(CartItem.id))) == 0
    assert staff.get(STAFF).json()["sample_replaced"] is True


def test_replace_keeps_staff_item_in_sample_category(staff, anon, seed):
    pizzas = next(c for c in staff.get(STAFF).json()["categories"] if c["name"] == "Pizzas")
    new = {"category_id": pizzas["id"], "name": "Quattro", "description": "", "price": "13.00"}
    staff.post(f"{STAFF}/items", json=new)
    staff.post(f"{STAFF}/replace-sample")
    body = public(anon)
    assert [i["name"] for i in body["items"]] == ["Quattro"]
    assert [c["name"] for c in body["categories"]] == ["Pizzas"]


def test_public_menu_is_paginated(anon, seed):
    body = anon.get("/api/menu?limit=4&offset=8").json()
    assert (body["total"], body["limit"], body["offset"], len(body["items"])) == (10, 4, 8, 2)
    assert anon.get("/api/menu?limit=51").status_code == 422
