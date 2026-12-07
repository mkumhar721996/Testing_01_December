import pytest
from alembic import command
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from tests.conftest import alembic_config


def test_upgrade_downgrade_upgrade(engine):
    config = alembic_config()
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    with engine.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM defects")).scalar() == 0


@pytest.mark.parametrize("severity,priority", [("Blocker", "High"), ("Minor", "Urgent")])
def test_check_constraints_reject_unknown_values(engine, severity, priority):
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO users (id, name) VALUES (1, 'A')"))
        conn.execute(text("INSERT INTO projects (id, name) VALUES (1, 'P')"))
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO defects (project_id, title, severity, priority, reporter_id) "
                "VALUES (1, 't', :s, :p, 1)"
            ),
            {"s": severity, "p": priority},
        )
