from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

API_DIR = Path(__file__).resolve().parent.parent


def test_runs_migration_upgrades_and_downgrades(tmp_path: Path, monkeypatch) -> None:
    url = f"sqlite:///{tmp_path / 'm.db'}"
    monkeypatch.setattr("app.config.settings.database_url", url)
    cfg = Config(str(API_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_DIR / "migrations"))
    engine = create_engine(url)

    command.upgrade(cfg, "head")
    assert "runs" in inspect(engine).get_table_names()

    command.downgrade(cfg, "base")
    assert "runs" not in inspect(engine).get_table_names()
