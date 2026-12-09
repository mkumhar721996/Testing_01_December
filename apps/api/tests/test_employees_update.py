import pytest


@pytest.fixture
def eid(hr_client, valid):
    return hr_client.post("/employees", json=valid).json()["id"]


@pytest.mark.parametrize(
    "field,value",
    [
        ("name", "New Name"), ("work_email", "new@northwind.example"),
        ("department", "Finance"), ("job_title", "Staff engineer"),
        ("start_date", "2025-02-03"), ("phone", "+44 7700 900999"),
        ("address", "1 High St"), ("date_of_birth", "1990-05-06"),
        ("emergency_contact_name", "Sam"), ("emergency_contact_phone", "555"),
    ],
)
def test_edit_field(hr_client, eid, field, value):
    assert hr_client.patch(f"/employees/{eid}", json={field: value}).status_code == 200
    assert hr_client.get(f"/employees/{eid}").json()[field] == value


def test_edit_manager(hr_client, hr, eid):
    other = hr_client.patch(f"/employees/{eid}", json={"manager_id": eid})
    assert other.json()["manager_id"] == eid


def test_status_values(hr_client, eid):
    for s in ["Active", "On leave", "Terminated", "Active"]:
        r = hr_client.patch(f"/employees/{eid}", json={"status": s})
        assert r.json()["status"] == s
    assert hr_client.patch(f"/employees/{eid}", json={"status": "Retired"}).status_code == 422


def test_edit_cannot_blank_required(hr_client, eid):
    assert hr_client.patch(f"/employees/{eid}", json={"name": " "}).status_code == 422


def test_edit_duplicate_email(hr_client, hr, eid):
    r = hr_client.patch(f"/employees/{eid}", json={"work_email": hr.work_email})
    assert r.status_code == 409


def test_edit_missing(hr_client):
    assert hr_client.patch("/employees/9999", json={"name": "X"}).status_code == 404
