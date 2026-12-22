from datetime import UTC, datetime
from enum import Enum

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

TEMPLATE_TYPES = ("HomePage", "LandingPage", "ClientWork", "Partner", "services")


class EntryStatus(str, Enum):
    # Deliberately no "skipped" or "deferred": a page is migrated or it is not done.
    PENDING = "pending"
    MIGRATED = "migrated"
    INCOMPLETE = "incomplete"
    FAILED = "failed"
    COMPLETE = "complete"


class ParagraphState(str, Enum):
    MAPPED = "mapped"
    EXCLUDED = "excluded"
    UNMAPPED = "unmapped"


def _now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class InventoryEntry(Base):
    __tablename__ = "inventory_entry"

    id: Mapped[int] = mapped_column(primary_key=True)
    node_id: Mapped[int] = mapped_column(unique=True)
    template_type: Mapped[str] = mapped_column(String(32))
    path: Mapped[str] = mapped_column(String(512), unique=True)
    title: Mapped[str] = mapped_column(String(512))
    status: Mapped[EntryStatus] = mapped_column(
        String(16), default=EntryStatus.PENDING, nullable=False
    )


class MigratedPage(Base):
    __tablename__ = "migrated_page"

    id: Mapped[int] = mapped_column(primary_key=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("inventory_entry.id"), unique=True)
    content: Mapped[dict] = mapped_column(JSON)
    paragraph_types: Mapped[list] = mapped_column(JSON)


class ParagraphTypeMapping(Base):
    __tablename__ = "paragraph_type_mapping"

    id: Mapped[int] = mapped_column(primary_key=True)
    paragraph_type: Mapped[str] = mapped_column(String(128), unique=True)
    state: Mapped[str] = mapped_column(String(16))
    component: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reason: Mapped[str | None] = mapped_column(String(512), nullable=True)


class MigrationFailure(Base):
    __tablename__ = "migration_failure"

    id: Mapped[int] = mapped_column(primary_key=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("inventory_entry.id"))
    message: Mapped[str] = mapped_column(String(2048))
    logged_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class FunctionalDifference(Base):
    __tablename__ = "functional_difference"

    id: Mapped[int] = mapped_column(primary_key=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("inventory_entry.id"))
    description: Mapped[str] = mapped_column(String(2048))
    resolved: Mapped[bool] = mapped_column(default=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class FunctionalCheck(Base):
    __tablename__ = "functional_check"

    id: Mapped[int] = mapped_column(primary_key=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("inventory_entry.id"))
    reviewer: Mapped[str] = mapped_column(String(128))
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class VisualSignoff(Base):
    __tablename__ = "visual_signoff"

    id: Mapped[int] = mapped_column(primary_key=True)
    entry_id: Mapped[int] = mapped_column(ForeignKey("inventory_entry.id"))
    reviewer: Mapped[str] = mapped_column(String(128))
    diff_percent: Mapped[float] = mapped_column(Float)
    signed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
