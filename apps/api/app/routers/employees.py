from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DbSession

from app.db import get_session
from app.deps import current_account, require_hr
from app.mailer import Mailer, get_mailer
from app.models import Account, Employee, EmployeeStatus
from app.schemas import EmployeeCreate, EmployeeCreated, EmployeeOut, EmployeeUpdate, PersonalDetails
from app.services import employees as service

router = APIRouter(prefix="/employees", tags=["employees"])


def _handle(exc: Exception) -> HTTPException:
    if isinstance(exc, service.DuplicateEmail):
        return HTTPException(status_code=409, detail=str(exc))
    return HTTPException(status_code=422, detail="Manager must be an existing employee.")


@router.get("/options")
def options(_: Account = Depends(current_account), db: DbSession = Depends(get_session)) -> dict:
    managers = (
        db.query(Employee)
        .filter(Employee.status != EmployeeStatus.TERMINATED.value)
        .order_by(Employee.name)
        .all()
    )
    return {
        "departments": service.DEPARTMENTS,
        "managers": [{"id": m.id, "name": m.name} for m in managers],
    }


@router.post("", status_code=201, response_model=EmployeeCreated)
def create(
    body: EmployeeCreate,
    _: Account = Depends(require_hr),
    db: DbSession = Depends(get_session),
    mailer: Mailer = Depends(get_mailer),
) -> dict:
    try:
        employee, sent = service.create_employee(db, body, mailer)
    except (service.DuplicateEmail, service.UnknownManager) as exc:
        raise _handle(exc)
    return {**EmployeeOut.model_validate(employee).model_dump(), "invitation_sent": sent}


@router.get("/{employee_id}", response_model=EmployeeOut)
def read(
    employee_id: int,
    account: Account = Depends(current_account),
    db: DbSession = Depends(get_session),
) -> EmployeeOut:
    employee = db.get(Employee, employee_id)
    hidden = employee is not None and (
        employee.status == EmployeeStatus.TERMINATED.value and not account.is_hr
    )
    if employee is None or hidden:
        raise HTTPException(status_code=404, detail="Employee not found.")
    out = EmployeeOut.model_validate(employee)
    if account.is_hr or account.employee_id == employee.id:
        return out
    # Everyone else gets the job details only, never the personal details.
    return out.model_copy(update={f: None for f in PersonalDetails.model_fields})


@router.patch("/{employee_id}", response_model=EmployeeOut)
def update(
    employee_id: int,
    body: EmployeeUpdate,
    _: Account = Depends(require_hr),
    db: DbSession = Depends(get_session),
) -> Employee:
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found.")
    try:
        return service.update_employee(db, employee, body)
    except (service.DuplicateEmail, service.UnknownManager) as exc:
        raise _handle(exc)
