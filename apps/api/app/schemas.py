from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

# Keeps the generated tsvector column far below PostgreSQL's ~1MB limit.
TITLE_MAX = 200
DESCRIPTION_MAX = 20000
Severity = Literal["Critical", "Major", "Minor", "Trivial"]
Priority = Literal["High", "Medium", "Low"]


def _clean_title(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Title must not be blank")
    return value


class Person(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class Member(Person):
    role: str


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class DefectCreate(BaseModel):
    title: str = Field(max_length=TITLE_MAX)
    description: str = Field(default="", max_length=DESCRIPTION_MAX)
    severity: Severity
    priority: Priority | None = None

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        return _clean_title(value)


class DefectPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, max_length=TITLE_MAX)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX)
    severity: Severity | None = None
    priority: Priority | None = None
    assignee_id: int | None = None

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Title must not be blank")
        return _clean_title(value)

    @field_validator("description", "severity")
    @classmethod
    def _not_null(cls, value):
        if value is None:
            raise ValueError("This field cannot be cleared")
        return value


class DefectSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    key: str
    title: str
    status: str
    severity: str
    priority: str | None
    reporter: Person
    assignee: Person | None
    created_at: datetime


class DefectList(BaseModel):
    items: list[DefectSummary]
    total: int


class Permissions(BaseModel):
    can_edit_text: bool
    can_triage: bool


class HistoryEntry(BaseModel):
    at: datetime
    actor: Person
    field: str | None
    text: str


class DefectDetail(DefectSummary):
    project_id: int
    project_name: str
    description: str
    permissions: Permissions
    history: list[HistoryEntry]


class DefectOptions(BaseModel):
    severities: list[str]
    priorities: list[str]
