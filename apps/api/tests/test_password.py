import pytest

from app.passwords import validate_new_password, verify_password
from tests.conftest import OLD_PASSWORD

NEW = "NewPassword-456"


def stored_hash(session, employee):
    session.refresh(employee)
    return employee.password_hash


@pytest.mark.parametrize("bad", ["short1A", "alllowercase123", "NoNumbersHereAtAll", "ALLUPPERCASE123"])
def test_rules_reject(bad):
    assert validate_new_password(bad) is not None


def test_rules_accept():
    assert validate_new_password(NEW) is None


def test_correct_current_password_changes_password(client, session, employee):
    r = client.post("/me/password", json={"current_password": OLD_PASSWORD, "new_password": NEW})
    assert r.status_code == 204
    assert verify_password(NEW, stored_hash(session, employee))


def test_wrong_current_password_message_on_field(client):
    r = client.post("/me/password", json={"current_password": "wrong", "new_password": NEW})
    assert r.status_code == 422
    assert r.json()["errors"]["current_password"] == (
        "Current password is incorrect. Your password has not changed."
    )


def test_wrong_current_password_leaves_hash_unchanged(client, session, employee):
    before = stored_hash(session, employee)
    client.post("/me/password", json={"current_password": "wrong", "new_password": NEW})
    assert stored_hash(session, employee) == before
    assert verify_password(OLD_PASSWORD, before)


def test_rule_failure_returns_field_error_and_keeps_hash(client, session, employee):
    before = stored_hash(session, employee)
    r = client.post("/me/password", json={"current_password": OLD_PASSWORD, "new_password": "short1A"})
    assert r.status_code == 422
    assert "new_password" in r.json()["errors"]
    assert stored_hash(session, employee) == before
