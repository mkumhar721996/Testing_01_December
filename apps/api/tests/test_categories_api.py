import pytest
from sqlalchemy.exc import IntegrityError

from app.models import Category
from app.services import categories as svc

URL = "/api/categories"


def make(client, name, parent_id=None):
    body = {"name": name}
    if parent_id is not None:
        body["parent_id"] = parent_id
    r = client.post(URL, json=body)
    assert r.status_code == 201, r.text
    return r.json()


def names(client):
    return [c["name"] for c in client.get(URL).json()]


def test_create_parent_appears_in_list(client):
    r = client.post(URL, json={"name": "Clothing"})
    assert r.status_code == 201
    assert names(client) == ["Clothing"]


def test_create_sub_nested_under_parent(client):
    p = make(client, "Clothing")
    r = client.post(URL, json={"name": "Jackets", "parent_id": p["id"]})
    assert r.status_code == 201
    tree = client.get(URL).json()
    assert tree[0]["children"][0]["name"] == "Jackets"
    assert tree[0]["children"][0]["product_count"] == 0


def test_rename_parent_and_sub(client):
    p = make(client, "Clothing")
    s = make(client, "Jackets", p["id"])
    assert client.patch(f"{URL}/{p['id']}", json={"name": "Apparel"}).status_code == 200
    assert client.patch(f"{URL}/{s['id']}", json={"name": "Coats"}).status_code == 200
    tree = client.get(URL).json()
    assert tree[0]["name"] == "Apparel"
    assert tree[0]["children"][0]["name"] == "Coats"
    # own name with different case: self is excluded from the sibling check
    assert client.patch(f"{URL}/{p['id']}", json={"name": "APPAREL"}).status_code == 200


def test_remove_empty_parent(client):
    p = make(client, "Clothing")
    assert client.delete(f"{URL}/{p['id']}").status_code == 204
    assert client.get(URL).json() == []


def test_remove_empty_sub_leaves_parent(client):
    p = make(client, "Clothing")
    s = make(client, "Jackets", p["id"])
    assert client.delete(f"{URL}/{s['id']}").status_code == 204
    tree = client.get(URL).json()
    assert tree[0]["name"] == "Clothing"
    assert tree[0]["children"] == []


def test_no_product_assignment_route(client):
    p = make(client, "Clothing")
    assert client.post(f"{URL}/{p['id']}/products", json={}).status_code == 404


def test_remove_with_children_refused(client):
    p = make(client, "Clothing")
    make(client, "Jackets", p["id"])
    r = client.delete(f"{URL}/{p['id']}")
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "has_children"
    tree = client.get(URL).json()
    assert [c["name"] for c in tree] == ["Clothing"]
    assert [c["name"] for c in tree[0]["children"]] == ["Jackets"]


def test_remove_with_products_refused(client, monkeypatch):
    p = make(client, "Clothing")
    monkeypatch.setattr(svc, "count_products", lambda session, category_id: 2)
    r = client.delete(f"{URL}/{p['id']}")
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "has_products"
    assert names(client) == ["Clothing"]


def test_sub_of_sub_refused(client):
    p = make(client, "Clothing")
    s = make(client, "Jackets", p["id"])
    r = client.post(URL, json={"name": "X", "parent_id": s["id"]})
    assert r.status_code == 422
    assert r.json()["detail"]["code"] == "too_deep"
    assert client.get(URL).json()[0]["children"][0]["name"] == "Jackets"
    assert len(client.get(URL).json()[0]["children"]) == 1


def test_unknown_ids(client):
    assert client.delete(f"{URL}/999").status_code == 404
    assert client.patch(f"{URL}/999", json={"name": "A"}).status_code == 404
    assert client.post(URL, json={"name": "A", "parent_id": 999}).status_code == 404


@pytest.mark.parametrize("bad", ["", "   "])
def test_empty_name_refused_on_create_and_rename(client, bad):
    r = client.post(URL, json={"name": bad})
    assert r.status_code == 422
    assert r.json()["detail"]["code"] == "name_required"
    p = make(client, "Clothing")
    r = client.patch(f"{URL}/{p['id']}", json={"name": bad})
    assert r.status_code == 422
    assert r.json()["detail"]["code"] == "name_required"
    assert names(client) == ["Clothing"]


def test_duplicate_sibling_name_refused(client):
    a = make(client, "Clothing")
    r = client.post(URL, json={"name": "clothing"})
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "name_taken"
    # same name under a different parent is fine
    other = make(client, "Shoes")
    assert client.post(URL, json={"name": "Clothing", "parent_id": other["id"]}).status_code == 201
    # sibling rename collision
    b = make(client, "Footwear")
    r = client.patch(f"{URL}/{b['id']}", json={"name": "CLOTHING"})
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "name_taken"
    assert a["name"] in names(client)


def test_unique_index_backstop(session):
    session.add_all([Category(name="Clothing"), Category(name="clothing")])
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()
    p = Category(name="P")
    session.add(p)
    session.commit()
    session.add_all([Category(name="A", parent_id=p.id), Category(name="a", parent_id=p.id)])
    with pytest.raises(IntegrityError):
        session.commit()


def test_commit_boundary_rolls_back_on_conflict(client, session):
    make(client, "Clothing")
    assert client.post(URL, json={"name": "Clothing"}).status_code == 409
    assert names(client) == ["Clothing"]
    assert session.query(Category).count() == 1
    assert client.post(URL, json={"name": "Shoes"}).status_code == 201


def test_create_race_maps_integrity_error_to_409(client, monkeypatch):
    make(client, "Clothing")
    monkeypatch.setattr(svc, "_sibling_exists", lambda *a, **k: False)
    r = client.post(URL, json={"name": "clothing"})
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "name_taken"
    assert names(client) == ["Clothing"]


def test_remove_race_maps_fk_violation_to_409(engine, client, monkeypatch):
    with engine.connect() as conn:  # StaticPool: same connection as the app's sessions
        conn.exec_driver_sql("PRAGMA foreign_keys=ON")
    p = make(client, "Clothing")
    make(client, "Jackets", p["id"])
    monkeypatch.setattr(svc, "_has_children", lambda *a, **k: False)
    r = client.delete(f"{URL}/{p['id']}")
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "has_children"
    assert names(client) == ["Clothing"]
