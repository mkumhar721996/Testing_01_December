import pytest

BASE = "/api/staff/menu"

STAFF_ROUTES = [
    ("get", BASE, None),
    ("post", f"{BASE}/categories", {"name": "X"}),
    ("patch", f"{BASE}/categories/1", {"name": "X"}),
    ("delete", f"{BASE}/categories/1", None),
    ("post", f"{BASE}/items", {"category_id": 1, "name": "X", "price": "1.00"}),
    ("patch", f"{BASE}/items/1", {"name": "X"}),
    ("delete", f"{BASE}/items/1", None),
    ("post", f"{BASE}/replace-sample", None),
]


@pytest.mark.parametrize(("method", "url", "body"), STAFF_ROUTES)
def test_customer_is_refused_everywhere(customer, method, url, body):
    assert getattr(customer, method)(url, **({"json": body} if body else {})).status_code == 403


@pytest.mark.parametrize(("method", "url", "body"), STAFF_ROUTES)
def test_anonymous_is_unauthorised(anon, method, url, body):
    assert getattr(anon, method)(url, **({"json": body} if body else {})).status_code == 401


def test_public_menu_needs_no_sign_in(anon):
    assert anon.get("/api/menu").status_code == 200


def test_explicit_null_in_a_patch_is_refused(staff):
    assert staff.patch(f"{BASE}/items/1", json={"price": None}).status_code == 422
    assert staff.patch(f"{BASE}/categories/1", json={"name": None}).status_code == 422
