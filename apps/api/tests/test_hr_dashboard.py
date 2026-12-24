import socket
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import utc_now
from app.db import get_session
from app.main import app
from app.models import AuthSession, Base, Employee, HrTask, LeaveRequest, User


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine, autoflush=False)() as session:
        yield session


@pytest.fixture
def client(db):
    app.dependency_overrides[get_session] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _signed_in(db, role, token, expires_in=timedelta(hours=1)):
    user = User(email=f"{token}@example.test", name=token, role=role)
    db.add(user)
    db.flush()
    db.add(AuthSession(token=token, user_id=user.id, expires_at=utc_now() + expires_in))
    db.commit()
    return {"session": token}


@pytest.fixture
def hr_cookie(db):
    return _signed_in(db, "hr", "hr-token")


@pytest.fixture
def teacher_cookie(db):
    return _signed_in(db, "teacher", "teacher-token")


def test_hr_user_gets_dashboard(client, hr_cookie):
    response = client.get("/hr/dashboard", cookies=hr_cookie)
    assert response.status_code == 200


def test_non_hr_user_is_refused(client, teacher_cookie):
    response = client.get("/hr/dashboard", cookies=teacher_cookie)
    assert response.status_code == 403
    assert "headcount" not in response.json()


def test_no_session_is_401(client):
    assert client.get("/hr/dashboard").status_code == 401


def test_expired_session_is_401(client, db):
    cookie = _signed_in(db, "hr", "old-token", expires_in=timedelta(seconds=-1))
    assert client.get("/hr/dashboard", cookies=cookie).status_code == 401


def test_headcount_section(client, db, hr_cookie):
    db.add_all(
        [
            Employee(name="A", department="Maths", status="active"),
            Employee(name="B", department="Maths", status="active"),
            Employee(name="C", department="Admin", status="active"),
            Employee(name="D", department="Admin", status="inactive"),
        ]
    )
    db.commit()
    body = client.get("/hr/dashboard", cookies=hr_cookie).json()
    assert body["headcount"]["total"] == 3
    assert body["headcount"]["by_department"] == [
        {"department": "Admin", "count": 1},
        {"department": "Maths", "count": 2},
    ]


def test_leave_section(client, db, hr_cookie):
    today = date.today()
    emp = Employee(name="A", department="Maths", status="active")
    db.add(emp)
    db.flush()

    def leave(start, end, status):
        return LeaveRequest(employee_id=emp.id, start_date=start, end_date=end, status=status)

    db.add_all(
        [
            leave(today - timedelta(days=1), today + timedelta(days=1), "approved"),
            leave(today - timedelta(days=10), today - timedelta(days=5), "approved"),
            leave(today + timedelta(days=3), today + timedelta(days=4), "pending"),
            leave(today + timedelta(days=5), today + timedelta(days=6), "pending"),
            leave(today, today, "rejected"),
        ]
    )
    db.commit()
    body = client.get("/hr/dashboard", cookies=hr_cookie).json()
    assert body["leave"] == {"on_leave_today": 1, "pending_requests": 2}


def test_open_tasks_section(client, db, hr_cookie):
    db.add_all(
        [
            HrTask(title="Onboard teacher", due_date=date(2027, 1, 10), status="open"),
            HrTask(title="Renew contract", due_date=date(2026, 12, 31), status="open"),
            HrTask(title="Done thing", due_date=date(2026, 1, 1), status="done"),
        ]
    )
    db.commit()
    body = client.get("/hr/dashboard", cookies=hr_cookie).json()
    assert [t["title"] for t in body["open_tasks"]] == ["Renew contract", "Onboard teacher"]


def test_dashboard_needs_no_external_system(client, hr_cookie, monkeypatch):
    def boom(*a, **k):
        raise AssertionError("outbound network call")

    monkeypatch.setattr(socket.socket, "connect", boom)
    response = client.get("/hr/dashboard", cookies=hr_cookie)
    assert response.status_code == 200
    assert "error" not in response.json()
