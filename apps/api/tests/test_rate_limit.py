from datetime import timedelta

from app.models import FailedSignin, utcnow
from tests.conftest import login


def add_failures(db, email, count, minutes_ago):
    for _ in range(count):
        db.add(FailedSignin(email=email, attempted_at=utcnow() - timedelta(minutes=minutes_ago)))
    db.commit()


def test_four_recent_failures_do_not_limit(client, db, make_account):
    make_account("a@example.com")
    add_failures(db, "a@example.com", 4, 5)
    assert login(client, "a@example.com").status_code == 200


def test_five_recent_failures_refuse_correct_password(client, db, make_account):
    make_account("a@example.com")
    add_failures(db, "a@example.com", 5, 5)
    r = login(client, "a@example.com")
    assert r.status_code == 429
    assert r.json()["detail"] == "Too many failed sign-in attempts. Try again in 15 minutes."
    assert "session" not in r.cookies


def test_five_wrong_attempts_then_correct_password_refused(client, make_account):
    make_account("a@example.com")
    for _ in range(5):
        assert login(client, "a@example.com", "wrong-wrong").status_code == 401
    assert login(client, "a@example.com").status_code == 429


def test_failures_older_than_15_minutes_do_not_limit(client, db, make_account):
    make_account("a@example.com")
    add_failures(db, "a@example.com", 5, 16)
    assert login(client, "a@example.com").status_code == 200


def test_unknown_email_is_limited_too(client):
    for _ in range(5):
        assert login(client, "who@example.com", "wrong-wrong").status_code == 401
    assert login(client, "who@example.com", "wrong-wrong").status_code == 429


def test_success_clears_failures(client, db, make_account):
    make_account("a@example.com")
    add_failures(db, "a@example.com", 4, 1)
    login(client, "a@example.com")
    assert login(client, "a@example.com", "wrong-wrong").status_code == 401
    assert login(client, "a@example.com").status_code == 200
