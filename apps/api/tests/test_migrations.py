from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

API_DIR = Path(__file__).resolve().parent.parent
TABLES = {
    "terms",
    "students",
    "teachers",
    "class_sessions",
    "attendance_records",
    "fee_accounts",
    "attention_items",
    "users",
    "session_tokens",
}


def test_migrations(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'm.db'}"
    monkeypatch.setattr("app.config.settings.database_url", url)
    cfg = Config(str(API_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_DIR / "migrations"))
    engine = create_engine(url)

    command.upgrade(cfg, "head")
    assert TABLES <= set(inspect(engine).get_table_names())

    command.downgrade(cfg, "base")
    assert not TABLES & set(inspect(engine).get_table_names())
