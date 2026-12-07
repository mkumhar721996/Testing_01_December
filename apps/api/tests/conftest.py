import os
from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.db import get_session
from app.main import app
from app.models import Defect, Project, ProjectMember, User

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/app_test"
)


def alembic_config() -> Config:
    config = Config("alembic.ini")
    config.set_main_option("sqlalchemy.url", TEST_DATABASE_URL.replace("%", "%%"))
    return config


def _ensure_database() -> None:
    url = make_url(TEST_DATABASE_URL)
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": url.database}
        ).scalar()
        if not exists:
            conn.execute(text(f'CREATE DATABASE "{url.database}"'))
    admin.dispose()


@pytest.fixture(scope="session")
def engine():
    _ensure_database()
    test_engine = create_engine(TEST_DATABASE_URL)
    with test_engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    command.upgrade(alembic_config(), "head")
    yield test_engine
    test_engine.dispose()


@pytest.fixture(autouse=True)
def _clean_tables(request):
    # Only database tests pay for a connection; test_health and friends do not.
    if "engine" not in request.fixturenames and "client" not in request.fixturenames:
        yield
        return
    test_engine = request.getfixturevalue("engine")
    yield
    with test_engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE defect_history, defects, project_members, projects, users "
                "RESTART IDENTITY CASCADE"
            )
        )


@pytest.fixture
def session(engine) -> Iterator[Session]:
    with sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)() as s:
        yield s


@pytest.fixture
def client(engine) -> Iterator[TestClient]:
    factory = sessionmaker(bind=engine, autoflush=False)

    def override() -> Iterator[Session]:
        with factory() as s:
            yield s

    app.dependency_overrides[get_session] = override
    yield TestClient(app)
    app.dependency_overrides.clear()


def _user(session: Session, name: str) -> User:
    user = User(name=name)
    session.add(user)
    session.commit()
    return user


@pytest.fixture
def project(session) -> Project:
    p = Project(name="Payments API")
    session.add(p)
    session.commit()
    return p


def _member(session: Session, project: Project, name: str, role: str) -> User:
    user = _user(session, name)
    session.add(ProjectMember(project_id=project.id, user_id=user.id, role=role))
    session.commit()
    return user


@pytest.fixture
def manager(session, project) -> User:
    return _member(session, project, "Marcus Webb", "manager")


@pytest.fixture
def reporter(session, project) -> User:
    return _member(session, project, "Priya Nair", "member")


@pytest.fixture
def member(session, project) -> User:
    return _member(session, project, "Jun Park", "member")


@pytest.fixture
def leila(session, project) -> User:
    return _member(session, project, "Leila Haddad", "member")


@pytest.fixture
def tomas(session, project) -> User:
    return _member(session, project, "Tomás Rivera", "member")


@pytest.fixture
def outsider(session) -> User:
    return _user(session, "Dana Whitfield")


def h(user: User) -> dict[str, str]:
    return {"X-User-Id": str(user.id)}


@pytest.fixture
def make_defect(session, project, reporter):
    def make(**kwargs) -> Defect:
        values = {
            "project_id": project.id,
            "title": "Crash",
            "description": "",
            "severity": "Major",
            "priority": "High",
            "reporter_id": reporter.id,
        }
        values.update(kwargs)
        defect = Defect(**values)
        session.add(defect)
        session.commit()
        return defect

    return make
