from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator

from app.models import EmployeeStatus

Required = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]

REQUIRED_FIELDS = ("name", "work_email", "department", "job_title", "manager_id", "start_date",
                   "status")


class PersonalDetails(BaseModel):
    phone: str | None = None
    address: str | None = None
    date_of_birth: date | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None

    @field_validator("phone", "address", "emergency_contact_name", "emergency_contact_phone")
    @classmethod
    def blank_is_none(cls, v: str | None) -> str | None:
        return v.strip() or None if v is not None else None


class EmployeeCreate(PersonalDetails):
    name: Required
    work_email: Email
    department: Required
    job_title: Required
    manager_id: int
    start_date: date
    status: EmployeeStatus


class EmployeeUpdate(PersonalDetails):
    name: Required | None = None
    work_email: Email | None = None
    department: Required | None = None
    job_title: Required | None = None
    manager_id: int | None = None
    start_date: date | None = None
    status: EmployeeStatus | None = None

    @field_validator(*REQUIRED_FIELDS, mode="before")
    @classmethod
    def required_not_null(cls, v):
        if v is None:
            raise ValueError("This field cannot be empty.")
        return v


class EmployeeOut(PersonalDetails):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_number: str
    name: str
    work_email: str
    department: str
    job_title: str
    manager_id: int | None
    start_date: date
    status: EmployeeStatus


class EmployeeCreated(EmployeeOut):
    invitation_sent: bool
