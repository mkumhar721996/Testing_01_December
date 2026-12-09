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
