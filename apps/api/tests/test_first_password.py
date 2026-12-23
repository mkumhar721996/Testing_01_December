from datetime import timedelta

from sqlalchemy import select

from app.models import Account, AccountToken, utcnow
from tests.conftest import login


def invite(client, make_account, mailer, email="new@example.com"):
    make_account("root@example.com", role="admin")
    login(client, "root@example.com")
    client.post("/admin/accounts", json={"email": email})
    client.post("/auth/signout")
    return mailer.sent[-1].body.split("token=")[1].split()[0]


def test_seven_character_first_password_refused(client, db, make_account, mailer):
    token = invite(client, make_account, mailer)
    r = client.post("/auth/first-password", json={"token": token, "password": "1234567"})
    assert r.status_code == 422
    assert (
        db.scalar(select(Account).where(Account.email == "new@example.com")).password_hash is None
    )


def test_eight_character_first_password_sets_password_and_token_is_single_use(
    client, make_account, mailer
):
    token = invite(client, make_account, mailer)
    assert client.get(f"/auth/first-password/{token}").json() == {"email": "new@example.com"}
    r = client.post("/auth/first-password", json={"token": token, "password": "12345678"})
    assert r.status_code == 200
    assert "session" not in r.cookies
    again = client.post("/auth/first-password", json={"token": token, "password": "87654321"})
    assert again.status_code == 410
    assert login(client, "new@example.com", "12345678").json()["role"] == "admin"


def test_expired_token_is_410(client, db, make_account, mailer):
    token = invite(client, make_account, mailer)
    row = db.scalar(select(AccountToken))
    row.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()
    assert client.get(f"/auth/first-password/{token}").status_code == 410
    r = client.post("/auth/first-password", json={"token": token, "password": "12345678"})
    assert r.status_code == 410


def test_unknown_token_is_410(client):
    assert client.get("/auth/first-password/nope").status_code == 410
