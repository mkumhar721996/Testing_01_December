import pytest

from app.models import Account, Employee


def test_create_and_read(hr_client, valid):
    r = hr_client.post("/employees", json=valid)
    assert r.status_code == 201
    got = hr_client.get(f"/employees/{r.json()['id']}").json()
    assert got["work_email"] == valid["work_email"]


@pytest.mark.parametrize(
    "field", ["name", "work_email", "department", "job_title", "manager_id", "start_date", "status"]
)
@pytest.mark.parametrize("blank", ["", None, "MISSING"])
def test_required_fields(hr_client, session, valid, field, blank):
    before = session.query(Employee).count()
    body = dict(valid)
    if blank == "MISSING":
        del body[field]
    else:
        body[field] = blank
    assert hr_client.post("/employees", json=body).status_code == 422
    assert session.query(Employee).count() == before


def test_optional_details_empty(hr_client, valid):
    body = hr_client.post("/employees", json=valid).json()
    for f in ["phone", "address", "date_of_birth", "emergency_contact_name",
              "emergency_contact_phone"]:
        assert body[f] is None


def test_account_created(hr_client, session, valid):
    hr_client.post("/employees", json=valid)
    acc = session.query(Account).filter_by(email=valid["work_email"]).one()
    assert acc.password_hash is None and acc.is_hr is False


def test_invitation_sent_and_usable(hr_client, anon_client, fake_mailer, valid):
    r = hr_client.post("/employees", json=valid)
    assert r.json()["invitation_sent"] is True
    assert len(fake_mailer.sent) == 1
    assert fake_mailer.sent[0].to == valid["work_email"]
    token = fake_mailer.sent[0].token
    ok = anon_client.post(
        "/auth/accept-invitation", json={"token": token, "password": "correct horse"}
    )
    assert ok.status_code == 200
    login = anon_client.post(
        "/auth/login", json={"email": valid["work_email"], "password": "correct horse"}
    )
    assert login.status_code == 200
    reuse = anon_client.post("/auth/accept-invitation", json={"token": token, "password": "x" * 9})
    assert reuse.status_code == 400


def test_mail_failure_keeps_record(hr_client, session, fake_mailer, valid):
    fake_mailer.fail = True
    r = hr_client.post("/employees", json=valid)
    assert r.status_code == 201 and r.json()["invitation_sent"] is False
    assert session.query(Employee).filter_by(work_email=valid["work_email"]).count() == 1


def test_duplicate_refused_and_existing_unchanged(hr_client, fake_mailer, session, valid):
    eid = hr_client.post("/employees", json=valid).json()["id"]
    before = hr_client.get(f"/employees/{eid}").json()
    r = hr_client.post(
        "/employees", json={**valid, "name": "Other", "work_email": valid["work_email"].upper()}
    )
    assert r.status_code == 409
    assert "already" in r.json()["detail"]
    assert hr_client.get(f"/employees/{eid}").json() == before
    assert len(fake_mailer.sent) == 1
    assert session.query(Employee).count() == 2


def test_options(hr_client, hr):
    body = hr_client.get("/employees/options").json()
    assert "Engineering" in body["departments"]
    assert {"id": hr.id, "name": hr.name} in body["managers"]
