import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError

API_DIR = Path(__file__).resolve().parent.parent


def _upgrade(url: str, monkeypatch) -> None:
    from app.config import settings

    monkeypatch.setattr(settings, "database_url", url)
    command.upgrade(Config(str(API_DIR / "alembic.ini")), "head")


def test_migration_upgrade_creates_categories(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'm.db'}"
    _upgrade(url, monkeypatch)
    insp = inspect(create_engine(url))
    assert "categories" in insp.get_table_names()
    cols = {c["name"] for c in insp.get_columns("categories")}
    assert {"id", "name", "parent_id", "created_at"} <= cols


@pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"), reason="needs TEST_DATABASE_URL (real PostgreSQL)"
)
def test_unique_indexes_on_postgres(monkeypatch):
    url = os.environ["TEST_DATABASE_URL"]
    _upgrade(url, monkeypatch)
    engine = create_engine(url)
    try:
        with engine.begin() as conn:
            conn.execute(text("INSERT INTO categories (name) VALUES ('Clothing')"))
        with pytest.raises(IntegrityError), engine.begin() as conn:
            conn.execute(text("INSERT INTO categories (name) VALUES ('clothing')"))
        with engine.begin() as conn:
            pid = conn.execute(text("SELECT id FROM categories")).scalar_one()
            conn.execute(
                text("INSERT INTO categories (name, parent_id) VALUES ('Jackets', :p)"), {"p": pid}
            )
        with pytest.raises(IntegrityError), engine.begin() as conn:
            conn.execute(
                text("INSERT INTO categories (name, parent_id) VALUES ('jackets', :p)"), {"p": pid}
            )
    finally:
        with engine.begin() as conn:
            conn.execute(text("DROP TABLE IF EXISTS categories"))
            conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
