import pytest
from conftest import staff_item
from sqlalchemy import func, select

from app.models import CartItem

BASE = "/api/staff/menu"


def names(staff, key):
    return [x["name"] for x in staff.get(BASE).json()[key]]


def test_add_category_is_listed(staff, blank):
    r = staff.post(f"{BASE}/categories", json={"name": "Brunch"})
    assert r.status_code == 201
    assert "Brunch" in names(staff, "categories")


def test_duplicate_category_refused(staff, category_id):
    r = staff.post(f"{BASE}/categories", json={"name": "mains"})
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "duplicate_category"


def test_rename_category_and_item(staff, category_id, item_id):
    assert (
        staff.patch(f"{BASE}/categories/{category_id}", json={"name": "Big plates"}).status_code
        == 200
    )
    assert staff.patch(f"{BASE}/items/{item_id}", json={"name": "Stew"}).status_code == 200
    assert "Big plates" in names(staff, "categories")
    assert "Stew" in names(staff, "items")


def test_delete_item_not_in_cart(staff, item_id):
    assert staff.delete(f"{BASE}/items/{item_id}").status_code == 204
    assert item_id not in [i["id"] for i in staff.get(BASE).json()["items"]]


def test_set_price(staff, item_id):
    assert staff.patch(f"{BASE}/items/{item_id}", json={"price": "9.50"}).status_code == 200
    assert staff_item(staff, item_id)["price"] == "9.50"


def test_add_options(staff, item_id):
    options = [
        {"kind": "size", "label": "Large", "price_change": "3.00"},
        {"kind": "add_on", "label": "Cheese", "price_change": "1.00"},
        {"kind": "required_choice", "label": "Gluten-free", "price_change": "2.00"},
    ]
    assert staff.patch(f"{BASE}/items/{item_id}", json={"options": options}).status_code == 200
    item = staff_item(staff, item_id)
    assert [o["kind"] for o in item["options"]] == ["size", "add_on", "required_choice"]


@pytest.mark.parametrize("kind", ["size", "add_on", "required_choice"])
def test_option_price_change_each_kind(staff, item_id, kind):
    options = [{"kind": kind, "label": "Choice", "price_change": "1.50"}]
    staff.patch(f"{BASE}/items/{item_id}", json={"options": options})
    assert staff_item(staff, item_id)["options"][0]["price_change"] == "1.50"


def test_mark_sold_out(staff, item_id):
    assert staff_item(staff, item_id)["sold_out"] is False
    staff.patch(f"{BASE}/items/{item_id}", json={"sold_out": True})
    assert staff_item(staff, item_id)["sold_out"] is True


def test_delete_empty_category(staff, category_id):
    assert staff.delete(f"{BASE}/categories/{category_id}").status_code == 204
    assert category_id not in [c["id"] for c in staff.get(BASE).json()["categories"]]


def test_delete_category_with_items_blocked(staff, category_id, item_id):
    r = staff.delete(f"{BASE}/categories/{category_id}")
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "category_not_empty"
    assert category_id in [c["id"] for c in staff.get(BASE).json()["categories"]]


def test_delete_category_with_only_hidden_item_blocked(staff, category_id, item_id):
    staff.patch(f"{BASE}/items/{item_id}", json={"hidden": True})
    assert staff.delete(f"{BASE}/categories/{category_id}").status_code == 409


def test_delete_item_removes_it_from_carts(staff, session, item_id):
    session.add(CartItem(customer_id="c1", item_id=item_id, quantity=1))
    session.commit()
    assert staff.delete(f"{BASE}/items/{item_id}").status_code == 204
    session.expire_all()
    count = session.scalar(select(func.count(CartItem.id)).where(CartItem.customer_id == "c1"))
    assert count == 0
