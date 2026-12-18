import csv
import hashlib
import io
import logging
import re
import secrets
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Literal

from openpyxl import load_workbook
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.mailer import EmailSender
from app.models import EMPLOYEE_STATUSES, Account, Department, Employee, JobTitle

logger = logging.getLogger(__name__)

COLUMNS = ("Name", "Work email", "Department", "Job title", "Manager", "Start date", "Status")
_UNREADABLE = "The file could not be read as Excel (.xlsx) or CSV (.csv)."
_SCAN_CAP_FACTOR = 20
_EMAIL_RE =re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ImportRefused(Exception):
    def __init__(
        self,
        code: Literal["unsupported_format", "missing_columns", "too_many_rows"],
        message: str,
        row_count: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.row_count = row_count


@dataclass(frozen=True)
class RawRow:
    row: int  # row number in the file, the header being row 1
    values: dict[str, str]  # keyed by the canonical column names


@dataclass(frozen=True)
class SkippedRow:
    row: int
    name: str
    email: str
    kind: Literal["invalid", "duplicate"]
    reason: str


@dataclass
class ImportResult:
    total: int = 0
    created: int = 0
    invitations_sent: int = 0
    invitations_failed: int = 0
    skipped: list[SkippedRow] = field(default_factory=list)


def _cell_text(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return str(value).strip()


def _read_records(filename: str, data: bytes) -> Iterable[list[str]]:
    """Lazily yield the file's records, so a caller can stop reading early."""
    name = filename.lower()
    if name.endswith(".csv"):
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise ImportRefused("unsupported_format", _UNREADABLE) from exc
        return ([c.strip() for c in rec] for rec in csv.reader(io.StringIO(text)))
    if name.endswith(".xlsx"):
        try:
            workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
            sheet = workbook.worksheets[0]
        except Exception as exc:
            raise ImportRefused("unsupported_format", _UNREADABLE) from exc
        return ([_cell_text(c) for c in rec] for rec in sheet.iter_rows(values_only=True))
    raise ImportRefused("unsupported_format", "Upload an Excel (.xlsx) or CSV (.csv) file.")


def parse_upload(filename: str, data: bytes) -> list[RawRow]:
    limit = settings.import_max_rows
    scan_cap = limit * _SCAN_CAP_FACTOR + 1  # bounds blank-row padding, e.g. a zip bomb
    records = iter(_read_records(filename, data))
    try:
        header = [h.strip().lower() for h in next(records, [])]
        missing = [c for c in COLUMNS if c.lower() not in header]
        if missing:
            raise ImportRefused(
                "missing_columns",
                "The first row must contain the columns: " + ", ".join(COLUMNS) + ".",
            )
        index = {c: header.index(c.lower()) for c in COLUMNS}
        rows: list[RawRow] = []
        row_count = 0  # counted past the limit, but only the first `limit` rows are kept
        for number, record in enumerate(records, start=2):
            if number > scan_cap:
                raise ImportRefused(
                    "too_many_rows",
                    f"This file has too many rows, and the limit is {limit}.",
                )
            if not any(cell for cell in record):
                continue
            row_count += 1
            if row_count <= limit:
                rows.append(
                    RawRow(
                        number,
                        {c: record[i] if i < len(record) else "" for c, i in index.items()},
                    )
                )
    except ImportRefused:
        raise
    except Exception as exc:
        raise ImportRefused("unsupported_format", _UNREADABLE) from exc
    if row_count > limit:
        raise ImportRefused(
            "too_many_rows",
            f"This file has {row_count} employee rows, and the limit is {limit}.",
            row_count=row_count,
        )
    return rows


def _parse_date(text: str) -> date | None:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _duplicate_reason(code: str) -> str:
    return f"Work email already belongs to {code}. The existing record was not changed."


def run_import(
    session: Session, rows: list[RawRow], sender: EmailSender, now: datetime
) -> ImportResult:
    result = ImportResult(total=len(rows))
    departments = {d.name.lower(): d for d in session.scalars(select(Department))}
    titles = {t.name.lower(): t for t in session.scalars(select(JobTitle))}
    # work email -> employee, for existing and newly created employees alike
    employees = {e.work_email: e for e in session.scalars(select(Employee))}
    created: list[tuple[Employee, Account, str]] = []

    def skip(raw: RawRow, kind: Literal["invalid", "duplicate"], reason: str) -> None:
        values = raw.values
        result.skipped.append(
            SkippedRow(raw.row, values["Name"], values["Work email"], kind, reason)
        )

    for raw in rows:
        v = raw.values
        email = v["Work email"].lower()
        if not v["Name"]:
            skip(raw, "invalid", "Name is empty.")
            continue
        if not email:
            skip(raw, "invalid", "Work email is empty.")
            continue
        if not _EMAIL_RE.match(email):
            skip(raw, "invalid", "Work email is not a valid address.")
            continue
        if email in employees:
            skip(raw, "duplicate", _duplicate_reason(employees[email].code))
            continue
        problem = _row_problem(v, departments, titles, employees, email)
        if problem:
            skip(raw, "invalid", problem)
            continue

        token = secrets.token_urlsafe(32)
        try:
            with session.begin_nested():
                employee = Employee(
                    name=v["Name"],
                    work_email=email,
                    department_id=departments[v["Department"].lower()].id,
                    job_title_id=titles[v["Job title"].lower()].id,
                    manager_id=employees[v["Manager"].lower()].id,
                    start_date=_parse_date(v["Start date"]),
                    status=_canonical_status(v["Status"]),
                )
                session.add(employee)
                session.flush()
                account = Account(
                    employee_id=employee.id,
                    email=email,
                    password_hash=None,
                    invitation_token_hash=_hash_token(token),
                    invitation_expires_at=now + timedelta(hours=settings.invitation_ttl_hours),
                )
                session.add(account)
                session.flush()
        except IntegrityError:
            other = session.scalar(select(Employee).where(Employee.work_email == email))
            code = other.code if other else "an existing employee"
            skip(raw, "duplicate", _duplicate_reason(code))
            continue
        employees[email] = employee
        created.append((employee, account, token))

    session.commit()
    result.created = len(created)

    for employee, account, token in created:
        try:
            sender.send(
                employee.work_email,
                "You have been invited to set your password",
                _invitation_body(employee.name, token),
            )
        except Exception:
            logger.exception("Invitation email to %s failed", employee.work_email)
            result.invitations_failed += 1
            continue
        account.invitation_sent_at = now
        result.invitations_sent += 1
    session.commit()
    return result


def _canonical_status(text: str) -> str | None:
    return next((s for s in EMPLOYEE_STATUSES if s.lower() == text.lower()), None)


def _row_problem(
    v: dict[str, str],
    departments: dict[str, Department],
    titles: dict[str, JobTitle],
    employees: dict[str, Employee],
    email: str,
) -> str | None:
    if not v["Department"]:
        return "Department is empty."
    if v["Department"].lower() not in departments:
        valid = ", ".join(d.name for d in departments.values())
        return f"Department “{v['Department']}” does not exist. Use {valid}."
    if not v["Job title"]:
        return "Job title is empty."
    if v["Job title"].lower() not in titles:
        return f"Job title “{v['Job title']}” does not exist."
    if not v["Manager"]:
        return "Manager is empty."
    manager = v["Manager"].lower()
    if manager == email or manager not in employees:
        return (
            f"Manager “{v['Manager']}” is not an existing employee or an earlier row in this file."
        )
    if not v["Start date"]:
        return "Start date is empty."
    if _parse_date(v["Start date"]) is None:
        return f"Start date “{v['Start date']}” is not a real date. Use YYYY-MM-DD."
    if not v["Status"]:
        return "Status is empty."
    if _canonical_status(v["Status"]) is None:
        return f"Status “{v['Status']}” is not allowed. Use {', '.join(EMPLOYEE_STATUSES)}."
    return None


def _invitation_body(name: str, token: str) -> str:
    link = f"{settings.web_base_url}/set-password?token={token}"
    return (
        f"Hello {name},\n\n"
        "An account has been created for you. Set your password using this link:\n"
        f"{link}\n\n"
        f"The link expires in {settings.invitation_ttl_hours // 24} days.\n"
    )
