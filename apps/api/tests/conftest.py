from datetime import date, datetime, time, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import (
    AttendanceRecord,
    AttentionItem,
    Base,
    ClassSession,
    FeeAccount,
    SessionToken,
    Student,
    Teacher,
    Term,
    User,
)
from app.auth import utc_now
from app.routers.school import get_now, get_today

TODAY = date(2026, 12, 24)  # a Thursday
NOW = time(11, 0)


@pytest.fixture
def session():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        yield s


def add_term(session):
    session.add(Term(name="Autumn term", starts_on=date(2026, 9, 21), ends_on=date(2027, 1, 8)))


@pytest.fixture
def seeded_session(session):
    add_term(session)
    teacher = Teacher(full_name="Amara Okafor")
    session.add(teacher)
    session.flush()
    session.add_all(
        Student(full_name=f"Student {i}", enrolled_on=date(2026, 9, 1), is_enrolled=True)
        for i in range(476)
    )
    session.add_all(
        Student(full_name=f"New {i}", enrolled_on=date(2026, 10, 1), is_enrolled=True)
        for i in range(6)
    )
    session.add(Student(full_name="Left", enrolled_on=date(2026, 10, 1), is_enrolled=False))
    term_id = session.query(Term).one().id
    sessions = [
        ClassSession(
            term_id=term_id,
            name=f"Class {i}",
            teacher_id=teacher.id,
            room="B12",
            weekday=TODAY.weekday(),
            start_time=time(7 + i // 2, 30 if i % 2 else 0),
        )
        for i in range(18)
    ]
    # a class on another weekday is not counted
    sessions.append(
        ClassSession(
            term_id=term_id, name="Other day", teacher_id=teacher.id, room="A1",
            weekday=1, start_time=time(9, 0),
        )
    )
    session.add_all(sessions)
    session.flush()
    # 16 classes have attendance; the two without a record have started by 11:00
    for i, cs in enumerate(sessions[:16]):
        enrolled, present = (5, 2) if i == 0 else (3, 3)
        session.add(
            AttendanceRecord(
                class_session_id=cs.id, held_on=TODAY, enrolled_count=enrolled,
                present_count=present,
            )
        )
    # the unmarked ones: i=16 starts 15:00, i=17 starts 15:30 -> make them early instead
    sessions[16].start_time = time(8, 15)
    sessions[17].start_time = time(10, 45)
    student = session.query(Student).first()
    for days_ago in (12, 9, 8, 7, 5, 3, 1):
        session.add(
            FeeAccount(
                student_id=student.id, amount_pence=42000, due_on=TODAY - timedelta(days_ago)
            )
        )
    session.add(
        FeeAccount(
            student_id=student.id, amount_pence=100, due_on=TODAY - timedelta(30), paid_on=TODAY
        )
    )
    session.add(FeeAccount(student_id=student.id, amount_pence=100, due_on=TODAY))
    session.commit()
    return session


@pytest.fixture
def session_with_unordered_classes(session):
    add_term(session)
    t = Teacher(full_name="T")
    session.add(t)
    session.flush()
    term_id = session.query(Term).one().id
    for name, start in (("C", time(13, 0)), ("A", time(8, 30)), ("B", time(10, 0))):
        session.add(
            ClassSession(
                term_id=term_id, name=name, teacher_id=t.id, room="R",
                weekday=TODAY.weekday(), start_time=start,
            )
        )
    session.commit()
    return session


@pytest.fixture
def session_with_items(session):
    for name, day in (("Newest", 23), ("Oldest", 1), ("Middle", 10)):
        session.add(
            AttentionItem(
                subject_name=name, reason="Absent", raised_at=datetime(2026, 12, day, 9, 0)
            )
        )
    session.commit()
    return session


@pytest.fixture
def client(seeded_session):
    app.dependency_overrides[get_session] = lambda: seeded_session
    app.dependency_overrides[get_today] = lambda: TODAY
    app.dependency_overrides[get_now] = lambda: NOW
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_session_cookie(seeded_session):
    def make(roles: str, expired: bool = False) -> str:
        user = User(display_name="U", roles=roles)
        seeded_session.add(user)
        seeded_session.flush()
        delta = timedelta(hours=-1 if expired else 1)
        token = f"fake-token-{user.id}-{roles}-{expired}"
        seeded_session.add(
            SessionToken(token=token, user_id=user.id, expires_at=utc_now() + delta)
        )
        seeded_session.commit()
        return token

    return make


@pytest.fixture
def teacher_cookie(client, make_session_cookie):
    client.cookies.set("session", make_session_cookie("teacher"))
