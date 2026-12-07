"""defects, history and the user/project stand-in tables

Revision ID: 0001
Revises:
"""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE TABLE users (id SERIAL PRIMARY KEY, name VARCHAR NOT NULL)")
    op.execute("CREATE TABLE projects (id SERIAL PRIMARY KEY, name VARCHAR NOT NULL)")
    op.execute(
        """
        CREATE TABLE project_members (
            project_id INTEGER NOT NULL REFERENCES projects (id),
            user_id INTEGER NOT NULL REFERENCES users (id),
            role VARCHAR NOT NULL,
            PRIMARY KEY (project_id, user_id),
            CONSTRAINT ck_members_role CHECK (role in ('manager','member'))
        )
        """
    )
    op.execute(
        """
        CREATE TABLE defects (
            id SERIAL PRIMARY KEY,
            project_id INTEGER NOT NULL REFERENCES projects (id),
            title VARCHAR NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            severity VARCHAR NOT NULL,
            priority VARCHAR,
            status VARCHAR NOT NULL DEFAULT 'New',
            reporter_id INTEGER NOT NULL REFERENCES users (id),
            assignee_id INTEGER REFERENCES users (id),
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            search_vector TSVECTOR GENERATED ALWAYS AS (
                setweight(to_tsvector('english', title), 'A') ||
                setweight(to_tsvector('english', description), 'B')
            ) STORED,
            CONSTRAINT ck_defects_severity CHECK (severity in ('Critical','Major','Minor','Trivial')),
            CONSTRAINT ck_defects_priority CHECK (priority is null or priority in ('High','Medium','Low'))
        )
        """
    )
    op.execute("CREATE INDEX ix_defects_search_vector ON defects USING gin (search_vector)")
    for column in ("status", "severity", "priority", "assignee_id", "reporter_id"):
        name = f"ix_defects_project_{column.removesuffix('_id')}"
        op.execute(f"CREATE INDEX {name} ON defects (project_id, {column})")
    op.execute("CREATE INDEX ix_defects_project_created ON defects (project_id, created_at DESC)")
    op.execute(
        """
        CREATE TABLE defect_history (
            id SERIAL PRIMARY KEY,
            defect_id INTEGER NOT NULL REFERENCES defects (id),
            actor_id INTEGER NOT NULL REFERENCES users (id),
            at TIMESTAMPTZ NOT NULL DEFAULT now(),
            field VARCHAR,
            old_value TEXT,
            new_value TEXT,
            text TEXT NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX ix_defect_history_defect_id ON defect_history (defect_id)")


def downgrade() -> None:
    for table in ("defect_history", "defects", "project_members", "projects", "users"):
        op.execute(f"DROP TABLE {table}")
