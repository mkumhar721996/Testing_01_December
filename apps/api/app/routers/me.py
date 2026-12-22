import re
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.auth import get_current_employee
from app.db import get_session
from app.models import Employee
from app.passwords import hash_password, validate_new_password, verify_password
from app.schemas import PasswordChange, ProfileOut, ProfileUpdate

router = APIRouter(prefix="/me")

CurrentEmployee = Annotated[Employee, Depends(get_current_employee)]
DbSession = Annotated[Session, Depends(get_session)]

PHONE_REQUIRED = "Enter a phone number. It is required, so nothing was saved."
PHONE_INVALID = "Enter a valid phone number, for example +44 7700 900412. Nothing was saved."
PASSWORD_WRONG = "Current password is incorrect. Your password has not changed."


def _errors(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse(status_code=422, content={"errors": errors})


def _profile(employee: Employee) -> ProfileOut:
    return ProfileOut(
        name=employee.name,
        work_email=employee.work_email,
        department=employee.department,
        job_title=employee.job_title,
        manager=employee.manager.name if employee.manager else None,
        start_date=employee.start_date,
        status=employee.status,
        date_of_birth=employee.date_of_birth,
        phone=employee.phone,
        address=employee.address,
        emergency_contact=employee.emergency_contact,
    )


def _phone_error(phone: str) -> str | None:
    if not phone:
        return PHONE_REQUIRED
    digits = len(re.sub(r"\D", "", phone))
    if not re.fullmatch(r"\+?[\d\s().-]+", phone) or not 7 <= digits <= 15:
        return PHONE_INVALID
    return None


@router.get("/profile", response_model=ProfileOut)
def get_profile(employee: CurrentEmployee) -> ProfileOut:
    return _profile(employee)


@router.patch("/profile", response_model=ProfileOut)
def update_profile(body: ProfileUpdate, employee: CurrentEmployee, session: DbSession):
    phone = body.phone.strip()
    error = _phone_error(phone)
    if error:
        return _errors({"phone": error})
    employee.phone = phone
    employee.address = body.address.strip()
    employee.emergency_contact = body.emergency_contact.strip()
    session.add(employee)
    session.commit()
    return _profile(employee)


@router.post("/password", status_code=204)
def change_password(body: PasswordChange, employee: CurrentEmployee, session: DbSession):
    if not verify_password(body.current_password, employee.password_hash):
        return _errors({"current_password": PASSWORD_WRONG})
    rule_error = validate_new_password(body.new_password)
    if rule_error:
        return _errors({"new_password": rule_error})
    employee.password_hash = hash_password(body.new_password)
    session.add(employee)
    session.commit()
    return Response(status_code=204)
