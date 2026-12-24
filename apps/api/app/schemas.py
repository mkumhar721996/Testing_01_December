from datetime import date

from pydantic import BaseModel


class DepartmentCount(BaseModel):
    department: str
    count: int


class Headcount(BaseModel):
    total: int
    by_department: list[DepartmentCount]


class LeaveSummary(BaseModel):
    on_leave_today: int
    pending_requests: int


class OpenTask(BaseModel):
    id: int
    title: str
    due_date: date


class HrDashboard(BaseModel):
    headcount: Headcount
    leave: LeaveSummary
    open_tasks: list[OpenTask]
