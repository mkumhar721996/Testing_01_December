import pytest
from sqlalchemy import func, select

from app.cli import create_first_admin
from app.models import Account
from tests.conftest import login


def test_create_first_admin_then_signin(client, db):
    create_first_admin(db, "root@example.com", "correct-horse")
    assert login(client, "root@example.com").status_code == 200
    assert client.get("/auth/me").json()["role"] == "admin"


def test_create_first_admin_refuses_second_run(db):
    create_first_admin(db, "root@example.com", "correct-horse")
    with pytest.raises(ValueError):
        create_first_admin(db, "other@example.com", "correct-horse")
    assert db.scalar(select(func.count()).select_from(Account)) == 1


def test_create_first_admin_enforces_minimum_password(db):
    with pytest.raises(ValueError):
        create_first_admin(db, "root@example.com", "1234567")
