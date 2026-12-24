from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Employee, HrTask, LeaveRequest
from app.schemas import (
    DepartmentCount,
    Headcount,
    HrDashboard,
    LeaveSummary,
    OpenTask,
)


def build_hr_dashboard(session: Session, today: date) -> HrDashboard:
    rows = session.execute(
        select(Employee.department, func.count())
        .where(Employee.status == "active")
        .group_by(Employee.department)
        .order_by(Employee.department)
    ).all()
    by_department = [DepartmentCount(department=d, count=c) for d, c in rows]

    on_leave_today = session.scalar(
        select(func.count())
        .select_from(LeaveRequest)
        .where(
            LeaveRequest.status == "approved",
            LeaveRequest.start_date <= today,
            LeaveRequest.end_date >= today,
        )
    )
    pending = session.scalar(
        select(func.count()).select_from(LeaveRequest).where(LeaveRequest.status == "pending")
    )

    tasks = session.scalars(
        select(HrTask).where(HrTask.status == "open").order_by(HrTask.due_date, HrTask.id)
    ).all()

    return HrDashboard(
        headcount=Headcount(total=sum(c.count for c in by_department), by_department=by_department),
        leave=LeaveSummary(on_leave_today=on_leave_today or 0, pending_requests=pending or 0),
        open_tasks=[OpenTask(id=t.id, title=t.title, due_date=t.due_date) for t in tasks],
    )
