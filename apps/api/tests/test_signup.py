from sqlalchemy import func, select

from app.models import Account

GENERIC = "We couldn't create an account with those details."


def signup(client, email="a@example.com", password="correct-horse"):
    return client.post("/auth/signup", json={"email": email, "password": password})


def test_signup_creates_customer(client, db):
    r = signup(client)
    assert r.status_code == 201
    assert db.scalar(select(Account).where(Account.email == "a@example.com")).role == "customer"


def test_duplicate_email_refused_generically(client, make_account):
    make_account("a@example.com")
    r = signup(client)
    assert r.status_code == 400
    assert "already" not in r.text.lower() and "registered" not in r.text.lower()
    assert r.json()["detail"].startswith(GENERIC)


def test_duplicate_email_ignores_case(client, make_account):
    make_account("a@example.com")
    assert signup(client, "A@Example.com").status_code == 400


def test_seven_character_password_refused(client, db):
    r = signup(client, password="1234567")
    assert r.status_code == 422
    assert r.json()["detail"] == "password_too_short"
    assert db.scalar(select(func.count()).select_from(Account)) == 0


def test_eight_character_password_accepted(client):
    assert signup(client, password="12345678").status_code == 201


def test_invalid_email_refused(client, db):
    assert signup(client, email="nope").status_code == 422
