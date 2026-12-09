from datetime import timedelta

from fastapi import Depends

from app.deps import require_verified_customer
from app.main import app
from app.models import EmailToken, OutboxEmail, User
from app.security import hash_password, verify_password

EMAIL = "maria@example.com"
PASSWORD = "Basil-2481"


def token_from(db, marker):
    mail = db.query(OutboxEmail).filter(OutboxEmail.link.contains(marker)).all()[-1]
    return mail.link.split("token=")[1]


def test_register_creates_unverified_user_and_verification_mail(register, db):
    r = register()
    assert r.status_code == 201
    user = db.query(User).filter_by(email=EMAIL).one()
    assert user.email_verified_at is None
    assert user.password_hash != PASSWORD and verify_password(PASSWORD, user.password_hash)
    mail = db.query(OutboxEmail).one()
    assert mail.to_email == EMAIL and "/verify-email?token=" in mail.link
    raw = mail.link.split("token=")[1]
    assert db.query(EmailToken).one().token_hash != raw


def test_register_invalid_email_422(register):
    r = register(email="maria.lopez@example")
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "email"]


def test_register_duplicate_case_insensitive_409(register):
    register()
    assert register(email="MARIA@example.com").status_code == 409


def test_hash_roundtrip():
    h = hash_password("abc12345")
    assert verify_password("abc12345", h) and not verify_password("nope", h)


def test_login_wrong_password_401(register, login):
    register()
    assert login(password="wrong-pass").status_code == 401
    assert login(email="nobody@example.com").status_code == 401


def test_login_success_sets_cookie_and_me(register, login, client):
    register()
    r = login()
    assert r.status_code == 200 and "session" in r.cookies
    me = client.get("/api/auth/me").json()
    assert me["email"] == EMAIL and me["emailVerified"] is False


def test_lockout_after_five_failures(register, login, fake_clock):
    register()
    for _ in range(5):
        assert login(password="bad-password").status_code in (401, 429)
    assert login().status_code == 429
    fake_clock.t += timedelta(minutes=15)
    assert login().status_code == 200


def test_four_failures_then_success(register, login):
    register()
    for _ in range(4):
        login(password="bad-password")
    assert login().status_code == 200


def test_session_idle_timeout(register, login, client, fake_clock):
    register()
    login()
    fake_clock.t += timedelta(minutes=29)
    assert client.get("/api/auth/me").status_code == 200
    fake_clock.t += timedelta(minutes=29)
    assert client.get("/api/auth/me").status_code == 200
    fake_clock.t += timedelta(minutes=30)
    r = client.get("/api/auth/me")
    assert r.status_code == 401 and r.json()["detail"]["code"] == "session_expired"


def test_me_without_cookie(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401 and r.json()["detail"]["code"] == "not_signed_in"


def test_logout(register, login, client):
    register()
    login()
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_verify_email(register, db, client):
    register()
    tok = token_from(db, "/verify-email")
    r = client.post("/api/auth/verify-email", json={"token": tok})
    assert r.status_code == 200 and r.json()["email"] == EMAIL
    assert db.query(User).one().email_verified_at is not None
    r = client.post("/api/auth/verify-email", json={"token": tok})
    assert r.status_code == 410 and r.json()["detail"]["code"] == "link_used"
    assert client.post("/api/auth/verify-email", json={"token": "zzz"}).status_code == 404


def test_verify_email_expired_and_resend(register, db, client, fake_clock):
    register()
    tok = token_from(db, "/verify-email")
    fake_clock.t += timedelta(minutes=61)
    r = client.post("/api/auth/verify-email", json={"token": tok})
    assert r.status_code == 410 and r.json()["detail"]["code"] == "link_expired"
    r = client.post("/api/auth/verification/resend", json={"token": tok})
    assert r.status_code == 202
    assert db.query(OutboxEmail).count() == 2
    assert client.post("/api/auth/verification/resend", json={"email": "x@y.com"}).status_code == 202
    assert db.query(OutboxEmail).count() == 2


def test_forgot_and_reset(register, login, db, client):
    register()
    r = client.post("/api/auth/password/forgot", json={"email": EMAIL})
    assert r.status_code == 202
    mail = db.query(OutboxEmail).order_by(OutboxEmail.id.desc()).first()
    assert mail.to_email == EMAIL and "/reset-password?token=" in mail.link
    unknown = client.post("/api/auth/password/forgot", json={"email": "no@example.com"})
    assert unknown.status_code == 202 and unknown.json() == r.json()
    assert db.query(OutboxEmail).count() == 2
    tok = mail.link.split("token=")[1]
    assert client.get("/api/auth/password/reset/check", params={"token": tok}).status_code == 204
    r = client.post("/api/auth/password/reset", json={"token": tok, "password": "New-pass-9999"})
    assert r.status_code == 204
    assert login(password="New-pass-9999").status_code == 200
    assert login().status_code == 401
    r = client.post("/api/auth/password/reset", json={"token": tok, "password": "Other-pass-1"})
    assert r.status_code == 410 and r.json()["detail"]["code"] == "link_used"
    r = client.get("/api/auth/password/reset/check", params={"token": tok})
    assert r.status_code == 410


def test_reset_expired(register, db, client, fake_clock):
    register()
    client.post("/api/auth/password/forgot", json={"email": EMAIL})
    tok = token_from(db, "/reset-password")
    fake_clock.t += timedelta(minutes=61)
    r = client.post("/api/auth/password/reset", json={"token": tok, "password": "New-pass-9999"})
    assert r.status_code == 410 and r.json()["detail"]["code"] == "link_expired"


app.get("/_gate", dependencies=[Depends(require_verified_customer)])(lambda: {"ok": True})


def test_order_gate(register, login, db, client):
    assert client.get("/_gate").status_code == 401
    register()
    login()
    r = client.get("/_gate")
    assert r.status_code == 403 and r.json()["detail"]["code"] == "email_not_verified"
    client.post("/api/auth/verify-email", json={"token": token_from(db, "/verify-email")})
    assert client.get("/_gate").status_code == 200


def test_forgot_and_resend_have_a_cooldown(register, db, client, fake_clock):
    register()
    for _ in range(3):
        client.post("/api/auth/password/forgot", json={"email": EMAIL})
        client.post("/api/auth/verification/resend", json={"email": EMAIL})
    assert db.query(OutboxEmail).count() == 2  # register's verify link + one reset link
    fake_clock.t += timedelta(minutes=2)
    client.post("/api/auth/password/forgot", json={"email": EMAIL})
    assert db.query(OutboxEmail).count() == 3


def test_failure_after_lockout_expiry_starts_a_fresh_count(register, login, fake_clock):
    register()
    for _ in range(5):
        login(password="bad-password")
    fake_clock.t += timedelta(minutes=15)
    assert login(password="bad-password").status_code == 401
    assert login().status_code == 200


def test_unknown_email_still_verifies_a_password(register, login, monkeypatch):
    calls = []
    real = verify_password
    monkeypatch.setattr(
        "app.services.auth.verify_password", lambda p, s: calls.append(1) or real(p, s)
    )
    login(email="nobody@example.com")
    assert calls


def test_mail_log_does_not_contain_the_link(register, caplog):
    caplog.set_level("INFO")
    register()
    assert "token=" not in caplog.text
