from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, computed_field

RunStatus = Literal["running", "failed", "stopped_partway", "stopped_by_user", "finished"]
TestState = Literal["waiting", "running", "passed", "failed"]


class RunTestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    position: int
    name: str
    state: TestState


class RunSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    started_by: str
    started_at: datetime
    ended_at: datetime | None
    status: RunStatus
    done: int
    total: int

    @computed_field  # type: ignore[prop-decorator]
    @property
    def key(self) -> str:
        return f"RUN-{self.id}"


class RunDetail(RunSummary):
    stopped_by: str | None
    error_summary: str | None
    current_test: str | None
    tests: list[RunTestOut]


class RunsList(BaseModel):
    in_progress: list[RunSummary]
    recently_ended: list[RunSummary]
