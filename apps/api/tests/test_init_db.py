from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from app.init_db import seed
from app.models import Category, MenuItem


def counts(factory: sessionmaker[Session]) -> tuple[int, int]:
    with factory() as s:
        return (
            s.scalar(select(func.count()).select_from(Category)),
            s.scalar(select(func.count()).select_from(MenuItem)),
        )


def test_seed_is_idempotent(session_factory):
    with session_factory() as s:
        s.query(MenuItem).delete()
        s.query(Category).delete()
        s.commit()
    with session_factory() as s:
        seed(s)
    first = counts(session_factory)
    assert first[1] > 0
    with session_factory() as s:
        seed(s)
    assert counts(session_factory) == first
