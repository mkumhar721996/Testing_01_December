from conftest import bulk_items

from app.models import Item

URL = "/api/staff/menu/items"


def payload(category_id):
    return {"category_id": category_id, "name": "One more", "description": "", "price": "2.00"}


def test_add_item_at_499_reaches_500(staff, session, category_id):
    bulk_items(session, category_id, 499)
    assert staff.post(URL, json=payload(category_id)).status_code == 201
    assert staff.get("/api/staff/menu").json()["total_items"] == 500


def test_add_item_at_500_refused(staff, session, category_id):
    bulk_items(session, category_id, 500)
    r = staff.post(URL, json=payload(category_id))
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "menu_full"
    assert staff.get("/api/staff/menu").json()["total_items"] == 500


def test_hidden_and_sold_out_count_toward_limit(staff, session, category_id):
    bulk_items(session, category_id, 500)
    first, second = session.query(Item).limit(2).all()
    first.hidden = True
    second.sold_out = True
    session.commit()
    assert staff.post(URL, json=payload(category_id)).status_code == 409
