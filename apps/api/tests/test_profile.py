import pytest
from fastapi.testclient import TestClient

from app.main import app

VALID = {"phone": "+44 7700 900412", "address": "", "emergency_contact": ""}


def test_get_profile_returns_own_fields(client):
    r = client.get("/me/profile")
    assert r.status_code == 200
    body = r.json()
    assert body["name"] == "Priya Raman"
    assert body["work_email"] == "priya.raman@northwind.example"
    assert body["phone"] == "+44 7700 900412"
    assert body["manager"] == "Tomasz Wieczorek"
    assert body["date_of_birth"] == "1991-08-03"


def test_profile_requires_sign_in():
    app.dependency_overrides.clear()
    assert TestClient(app).get("/me/profile").status_code == 401


@pytest.mark.parametrize(
    "field,value",
    [
        ("phone", "+44 7700 900518"),
        ("address", "1 New Rd"),
        ("emergency_contact", "Sam, friend, 07700 900111"),
    ],
)
def test_valid_single_field_change(client, field, value):
    body = VALID | {field: value}
    r = client.patch("/me/profile", json=body)
    assert r.status_code == 200
    assert "errors" not in r.json()
    assert client.get("/me/profile").json()[field] == value


def test_hr_fields_cannot_be_updated(client):
    r = client.patch("/me/profile", json=VALID | {"work_email": "x@y.z"})
    assert r.status_code == 422
    assert client.get("/me/profile").json()["work_email"] == "priya.raman@northwind.example"


def test_malformed_phone_rejected_and_not_saved(client):
    r = client.patch(
        "/me/profile", json={"phone": "07700 abc 412", "address": "new", "emergency_contact": ""}
    )
    assert r.status_code == 422
    assert r.json()["errors"]["phone"].startswith("Enter a valid phone number")
    assert client.get("/me/profile").json()["address"] == "18 Alder Row"


def test_empty_phone_rejected_and_not_saved(client):
    for phone in ["", "   "]:
        r = client.patch("/me/profile", json=VALID | {"phone": phone, "address": "new"})
        assert r.status_code == 422
        assert r.json()["errors"]["phone"].startswith("Enter a phone number")
    body = client.get("/me/profile").json()
    assert body["phone"] == "+44 7700 900412"
    assert body["address"] == "18 Alder Row"


def test_corrected_phone_saves_after_rejection(client):
    assert client.patch("/me/profile", json=VALID | {"phone": ""}).status_code == 422
    r = client.patch("/me/profile", json=VALID | {"phone": "+44 7700 900518"})
    assert r.status_code == 200
    assert r.json()["phone"] == "+44 7700 900518"


def test_values_are_trimmed(client):
    r = client.patch("/me/profile", json=VALID | {"phone": "  +44 7700 900518 ", "address": " 9 Elm "})
    assert r.json()["phone"] == "+44 7700 900518"
    assert r.json()["address"] == "9 Elm"
