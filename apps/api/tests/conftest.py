import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.migration.models import Base


def node(nid, type_, status=1, path=None, title=None, paragraphs=None, fields=None):
    return {
        "nid": nid,
        "type": type_,
        "status": status,
        "path_alias": path or f"/node-{nid}",
        "title": title or f"Node {nid}",
        "paragraphs": paragraphs or [],
        "fields": fields or {"body": f"body {nid}"},
    }


@pytest.fixture
def engine():
    eng = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(eng)
    return eng


@pytest.fixture
def session(engine):
    with Session(engine) as s:
        yield s
