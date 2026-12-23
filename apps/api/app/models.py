from datetime import datetime

from sqlalchemy import DateTime, String, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Run(Base):
    """A test run. ARC's test credentials are deliberately not a column: they are never stored."""

    __tablename__ = "runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    instructions: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="starting")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
