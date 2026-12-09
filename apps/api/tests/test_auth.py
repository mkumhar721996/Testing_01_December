from app.security import hash_password, verify_password
from tests.conftest import PASSWORD


def test_password_hash():
    h = hash_password("a-password")
    assert verify_password("a-password", h)
    assert not verify_password("other", h)


def test_terminated_cannot_sign_in(hr_client, anon_client, fake_mailer, valid):
    eid = hr_client.post("/employees", json=valid).json()["id"]
    anon_client.post(
        "/auth/accept-invitation", json={"token": fake_mailer.sent[0].token, "password": PASSWORD}
    )
    creds = {"email": valid["work_email"], "password": PASSWORD}
    ok = anon_client.post("/auth/login", json=creds)
    assert ok.status_code == 200
    emp = {"Authorization": f"Bearer {ok.json()['token']}"}
    assert anon_client.get("/auth/me", headers=emp).status_code == 200

    hr_client.patch(f"/employees/{eid}", json={"status": "Terminated"})
    refused = anon_client.post("/auth/login", json=creds)
    wrong = anon_client.post("/auth/login", json={**creds, "password": "wrong-password"})
    assert refused.status_code == 401
    assert refused.json() == wrong.json()
    assert anon_client.get("/auth/me", headers=emp).status_code == 401


def test_no_password_yet(hr_client, anon_client, valid):
    hr_client.post("/employees", json=valid)
    r = anon_client.post("/auth/login", json={"email": valid["work_email"], "password": "x"})
    assert r.status_code == 401


def test_login_throttled_after_repeated_failures(anon_client, hr):
    creds = {"email": hr.work_email, "password": "wrong-password"}
    for _ in range(5):
        assert anon_client.post("/auth/login", json=creds).status_code == 401
    assert anon_client.post("/auth/login", json={**creds, "password": PASSWORD}).status_code == 429


def test_throttle_does_not_lock_out_other_addresses(anon_client, hr):
    from fastapi.testclient import TestClient

    from app.main import app

    creds = {"email": hr.work_email, "password": "wrong-password"}
    for _ in range(5):
        anon_client.post("/auth/login", json=creds)
    other = TestClient(app, client=("203.0.113.9", 50000))
    ok = other.post("/auth/login", json={**creds, "password": PASSWORD})
    assert ok.status_code == 200


def test_password_spraying_from_one_address_is_throttled(anon_client, hr):
    for i in range(30):
        r = anon_client.post(
            "/auth/login", json={"email": f"nobody{i}@northwind.example", "password": "x"}
        )
        assert r.status_code == 401
    r = anon_client.post("/auth/login", json={"email": hr.work_email, "password": PASSWORD})
    assert r.status_code == 429


def test_failure_store_is_bounded(monkeypatch):
    from app.routers import auth

    monkeypatch.setattr(auth, "MAX_TRACKED_KEYS", 10)
    for i in range(50):
        auth._record_failure(f"k{i}")
    assert len(auth._failures) <= 10


def test_terminated_cannot_accept_invitation(hr_client, anon_client, fake_mailer, valid):
    eid = hr_client.post("/employees", json=valid).json()["id"]
    hr_client.patch(f"/employees/{eid}", json={"status": "Terminated"})
    r = anon_client.post(
        "/auth/accept-invitation", json={"token": fake_mailer.sent[0].token, "password": PASSWORD}
    )
    assert r.status_code == 400
