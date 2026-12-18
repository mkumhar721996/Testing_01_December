BASE = "/api/staff/menu"


def test_customer_is_refused_everywhere(customer, category_id=1):
    assert customer.get(BASE).status_code == 403
    assert customer.post(f"{BASE}/categories", json={"name": "X"}).status_code == 403
    assert customer.patch(f"{BASE}/categories/1", json={"name": "X"}).status_code == 403
    assert customer.delete(f"{BASE}/categories/1").status_code == 403
    assert customer.post(f"{BASE}/replace-sample").status_code == 403
    assert customer.delete(f"{BASE}/items/1").status_code == 403


def test_anonymous_is_unauthorised(anon):
    assert anon.get(BASE).status_code == 401


def test_public_menu_needs_no_sign_in(anon):
    assert anon.get("/api/menu").status_code == 200
