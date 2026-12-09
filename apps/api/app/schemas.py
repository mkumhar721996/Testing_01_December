import re

from pydantic import BaseModel, Field, field_validator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _check_email(value: str) -> str:
    value = value.strip().lower()
    if not _EMAIL_RE.match(value):
        raise ValueError("Enter an email address in the format name@example.com.")
    return value


class EmailBody(BaseModel):
    email: str

    _email = field_validator("email")(_check_email)


class RegisterBody(EmailBody):
    name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8, max_length=200)


class LoginBody(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def _lower(cls, value: str) -> str:
        return value.strip().lower()


class TokenBody(BaseModel):
    token: str


class ResendBody(BaseModel):
    email: str | None = None
    token: str | None = None


class ResetBody(TokenBody):
    password: str = Field(min_length=8, max_length=200)


class MeOut(BaseModel):
    id: int
    name: str
    email: str
    emailVerified: bool
    role: str
