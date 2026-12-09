import pytest
from app.models import Employee


def test_non_hr_refused(user_client, session, valid):
    before = session.query(Employee).count()
    assert user_client.post("/employees", json=valid).status_code == 403
    assert session.query(Employee).count() == before
    uid = session.query(Employee).filter_by(work_email="user@northwind.example").one().id
    assert user_client.patch(f"/employees/{uid}", json={"name": "X"}).status_code == 403
    assert session.get(Employee, uid).name == "user"


def test_anonymous_refused(anon_client, valid):
    assert anon_client.post("/employees", json=valid).status_code == 401
    assert anon_client.get("/employees/1").status_code == 401


def test_terminated_hidden_from_non_hr(hr_client, user_client, valid):
    eid = hr_client.post("/employees", json=valid).json()["id"]
    assert user_client.get(f"/employees/{eid}").status_code == 200
    hr_client.patch(f"/employees/{eid}", json={"status": "Terminated"})
    assert user_client.get(f"/employees/{eid}").status_code == 404
    assert hr_client.get(f"/employees/{eid}").status_code == 200


def test_non_hr_does_not_see_personal_details(hr_client, user_client, valid):
    eid = hr_client.post("/employees", json={**valid, "phone": "555", "address": "1 High St"}).json()["id"]
    seen = user_client.get(f"/employees/{eid}").json()
    assert seen["phone"] is None and seen["address"] is None
    assert seen["job_title"] == valid["job_title"]
    assert hr_client.get(f"/employees/{eid}").json()["phone"] == "555"
