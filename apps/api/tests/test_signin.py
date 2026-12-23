from datetime import timedelta

from sqlalchemy import select

from app.models import SessionRecord, utcnow
from tests.conftest import login


def test_signin_right_after_signup(client):
    client.post("/auth/signup", json={"email": "a@example.com", "password": "correct-horse"})
    r = client.post("/auth/signin", json={"email": "a@example.com", "password": "correct-horse"})
    assert r.status_code == 200 and "session" in r.cookies
    assert client.get("/auth/me").json() == {"email": "a@example.com", "role": "customer"}


def test_signin_with_correct_password(client, make_account):
    make_account("a@example.com")
    assert login(client, "A@example.com").status_code == 200
    assert client.get("/auth/me").status_code == 200


def test_wrong_password_and_unknown_email_get_same_generic_refusal(client, make_account):
    make_account("a@example.com")
    wrong = client.post("/auth/signin", json={"email": "a@example.com", "password": "nope-nope"})
    unknown = client.post(
        "/auth/signin", json={"email": "who@example.com", "password": "nope-nope"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert (
        wrong.json() == unknown.json() == {"detail": "The email address or password is incorrect."}
    )
    assert "session" not in wrong.cookies


def test_invited_account_without_password_is_refused_generically(client, make_account):
    make_account("a@example.com", password=None, role="admin")
    r = login(client, "a@example.com", "anything-long")
    assert r.status_code == 401


def test_signout_invalidates_session(client, make_account):
    make_account("a@example.com")
    login(client, "a@example.com")
    assert client.post("/auth/signout").status_code == 204
    assert client.get("/auth/me").status_code == 401


def test_expired_session_is_401(client, db, make_account):
    make_account("a@example.com")
    login(client, "a@example.com")
    record = db.scalar(select(SessionRecord))
    record.expires_at = utcnow() - timedelta(minutes=1)
    db.commit()
    assert client.get("/auth/me").status_code == 401


def test_me_signed_out_is_401(client):
    assert client.get("/auth/me").status_code == 401
