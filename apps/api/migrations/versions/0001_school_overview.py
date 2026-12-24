"""School overview tables

Revision ID: 0001_school_overview
Revises:
"""
import sqlalchemy as sa
from alembic import op

revision = "0001_school_overview"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "terms",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("starts_on", sa.Date, nullable=False),
        sa.Column("ends_on", sa.Date, nullable=False),
    )
    op.create_table(
        "students",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("full_name", sa.String(200), nullable=False),
        sa.Column("enrolled_on", sa.Date, nullable=False),
        sa.Column("is_enrolled", sa.Boolean, nullable=False),
    )
    op.create_table(
        "teachers",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("full_name", sa.String(200), nullable=False),
    )
    op.create_table(
        "class_sessions",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("term_id", sa.Integer, sa.ForeignKey("terms.id"), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("teacher_id", sa.Integer, sa.ForeignKey("teachers.id"), nullable=False),
        sa.Column("room", sa.String(50), nullable=False),
        sa.Column("weekday", sa.Integer, nullable=False),
        sa.Column("start_time", sa.Time, nullable=False),
    )
    op.create_table(
        "attendance_records",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "class_session_id", sa.Integer, sa.ForeignKey("class_sessions.id"), nullable=False
        ),
        sa.Column("held_on", sa.Date, nullable=False),
        sa.Column("enrolled_count", sa.Integer, nullable=False),
        sa.Column("present_count", sa.Integer, nullable=False),
        sa.UniqueConstraint("class_session_id", "held_on"),
    )
    op.create_table(
        "fee_accounts",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("student_id", sa.Integer, sa.ForeignKey("students.id"), nullable=False),
        sa.Column("amount_pence", sa.Integer, nullable=False),
        sa.Column("due_on", sa.Date, nullable=False),
        sa.Column("paid_on", sa.Date, nullable=True),
    )
    op.create_table(
        "attention_items",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("subject_name", sa.String(200), nullable=False),
        sa.Column("reason", sa.String(300), nullable=False),
        sa.Column("raised_at", sa.DateTime, nullable=False),
        sa.Column("student_id", sa.Integer, sa.ForeignKey("students.id"), nullable=True),
    )
    op.create_table(
        "users",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("display_name", sa.String(200), nullable=False),
        sa.Column("roles", sa.String(200), nullable=False),
    )
    op.create_table(
        "session_tokens",
        sa.Column("token", sa.String(128), primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("expires_at", sa.DateTime, nullable=False),
    )


def downgrade() -> None:
    for table in (
        "session_tokens",
        "users",
        "attention_items",
        "fee_accounts",
        "attendance_records",
        "class_sessions",
        "teachers",
        "students",
        "terms",
    ):
        op.drop_table(table)
