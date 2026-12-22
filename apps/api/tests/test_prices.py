from conftest import staff_item


def url(item_id):
    return f"/api/staff/menu/items/{item_id}"


def test_zero_price_refused(staff, item_id, category_id):
    assert staff.patch(url(item_id), json={"price": "0"}).status_code == 422
    new = {"category_id": category_id, "name": "X", "description": "", "price": "0"}
    assert staff.post("/api/staff/menu/items", json=new).status_code == 422
    assert staff_item(staff, item_id)["price"] == "5.00"


def test_negative_price_refused(staff, item_id):
    assert staff.patch(url(item_id), json={"price": "-1.00"}).status_code == 422


def test_three_decimals_refused(staff, item_id):
    assert staff.patch(url(item_id), json={"price": "4.995"}).status_code == 422
    assert staff.patch(url(item_id), json={"price": 4.995}).status_code == 422
    assert staff_item(staff, item_id)["price"] == "5.00"


def test_one_cent_accepted(staff, item_id):
    assert staff.patch(url(item_id), json={"price": "0.01"}).status_code == 200
    assert staff_item(staff, item_id)["price"] == "0.01"
