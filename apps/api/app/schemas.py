from datetime import date

from pydantic import BaseModel, ConfigDict


class ProfileOut(BaseModel):
    name: str
    work_email: str
    department: str
    job_title: str
    manager: str | None
    start_date: date
    status: str
    date_of_birth: date
    phone: str
    address: str
    emergency_contact: str


class ProfileUpdate(BaseModel):
    # HR-managed fields can never be sent.
    model_config = ConfigDict(extra="forbid")

    phone: str
    address: str = ""
    emergency_contact: str = ""


class PasswordChange(BaseModel):
    current_password: str
    new_password: str
