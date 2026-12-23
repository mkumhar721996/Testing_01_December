from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

RUN_STATUSES = ("running", "failed", "stopped_partway", "stopped_by_user", "finished")
TEST_STATES = ("waiting", "running", "passed", "failed")


class Base(DeclarativeBase):
    pass


class Run(Base):
    __tablename__ = "runs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('running', 'failed', 'stopped_partway', 'stopped_by_user', 'finished')",
            name="ck_runs_status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    started_by: Mapped[str] = mapped_column(String)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String)
    stopped_by: Mapped[str | None] = mapped_column(String)
    error_summary: Mapped[str | None] = mapped_column(String)
    current_test: Mapped[str | None] = mapped_column(String)

    tests: Mapped[list["RunTest"]] = relationship(
        back_populates="run", order_by="RunTest.position", cascade="all, delete-orphan"
    )

    @property
    def total(self) -> int:
        return len(self.tests)

    @property
    def done(self) -> int:
        return sum(1 for t in self.tests if t.state in ("passed", "failed"))


class RunTest(Base):
    __tablename__ = "run_tests"
    __table_args__ = (
        CheckConstraint(
            "state IN ('waiting', 'running', 'passed', 'failed')", name="ck_run_tests_state"
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("runs.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String)
    state: Mapped[str] = mapped_column(String)

    run: Mapped[Run] = relationship(back_populates="tests")
