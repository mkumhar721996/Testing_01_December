from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, Field

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


def _normalise(value: object) -> object:
    return value.strip().lower() if isinstance(value, str) else value


Email = Annotated[str, BeforeValidator(_normalise), Field(pattern=EMAIL_PATTERN, max_length=320)]


class SignupIn(BaseModel):
    email: Email
    password: str = Field(max_length=1024)


class SigninIn(BaseModel):
    email: Annotated[str, BeforeValidator(_normalise), Field(max_length=320)]
    password: str = Field(max_length=1024)


class UserOut(BaseModel):
    email: str
    role: str


class FirstPasswordIn(BaseModel):
    token: str = Field(max_length=256)
    password: str = Field(max_length=1024)


class FirstPasswordLinkOut(BaseModel):
    email: str


class AdminAccountIn(BaseModel):
    email: Email


class AccountOut(BaseModel):
    id: int
    email: str
    role: str
    status: str
    created_at: datetime


class AdminAccountCreatedOut(AccountOut):
    email_sent: bool
