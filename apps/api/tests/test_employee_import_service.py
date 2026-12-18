import csv
import io
from datetime import UTC, date, datetime

import pytest
from openpyxl import Workbook
from sqlalchemy import func, select

from app.models import Account, Department, Employee, JobTitle
from app.services.employee_import import (
    ImportRefused,
    SkippedRow,
    parse_upload,
    run_import,
)

HEADER = ["Name", "Work email", "Department", "Job title", "Manager", "Start date", "Status"]
NOW = datetime(2026, 1, 5, tzinfo=UTC)


def make_csv(*rows: list[str], header: list[str] = HEADER) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue().encode()


def row(
    name="Ann",
    email="a@x.test",
    dept="Engineering",
    title="Developer",
    manager="boss@x.test",
    start="2025-03-01",
    status="Active",
) -> list[str]:
    return [name, email, dept, title, manager, start, status]


@pytest.fixture(autouse=True)
def seeded(session):
    dept = Department(name="Engineering")
    title = JobTitle(name="Developer")
    session.add_all([dept, title])
    session.flush()
    session.add(
        Employee(
            name="Boss",
            work_email="boss@x.test",
            department_id=dept.id,
            job_title_id=title.id,
            manager_id=None,
            start_date=date(2020, 1, 1),
            status="Active",
        )
    )
    session.commit()


def do_import(session, sender, data: bytes, filename="f.csv"):
    return run_import(session, parse_upload(filename, data), sender, NOW)


def count(session, model):
    return session.scalar(select(func.count(model.id)))


THREE = [row("Ann", "a@x.test"), row("Bob", "b@x.test"), row("Cy", "c@x.test")]


def test_all_valid_rows_create_employee_records(session, sender):
    before = count(session, Employee)
    result = do_import(session, sender, make_csv(*THREE))
    assert result.created == 3
    assert count(session, Employee) == before + 3
    ann = session.scalar(select(Employee).where(Employee.work_email == "a@x.test"))
    boss = session.scalar(select(Employee).where(Employee.work_email == "boss@x.test"))
    assert ann.name == "Ann"
    assert session.get(Department, ann.department_id).name == "Engineering"
    assert session.get(JobTitle, ann.job_title_id).name == "Developer"
    assert ann.manager_id == boss.id
    assert ann.start_date == date(2025, 3, 1)
    assert ann.status == "Active"


def test_xlsx_upload_creates_records(session, sender):
    wb = Workbook()
    ws = wb.active
    ws.append(HEADER)
    ws.append(
        ["Ann", "a@x.test", "Engineering", "Developer", "boss@x.test", date(2025, 3, 1), "Active"]
    )
    buffer = io.BytesIO()
    wb.save(buffer)
    result = do_import(session, sender, buffer.getvalue(), "f.xlsx")
    assert result.created == 1
    ann = session.scalar(select(Employee).where(Employee.work_email == "a@x.test"))
    assert ann.start_date == date(2025, 3, 1)


def test_each_valid_row_gets_sign_in_account(session, sender):
    do_import(session, sender, make_csv(*THREE))
    accounts = session.scalars(select(Account)).all()
    assert {a.email for a in accounts} == {"a@x.test", "b@x.test", "c@x.test"}
    for account in accounts:
        assert session.get(Employee, account.employee_id).work_email == account.email
        assert account.password_hash is None
        assert account.invitation_token_hash


def test_each_valid_row_is_sent_invitation(session, sender):
    result = do_import(session, sender, make_csv(*THREE))
    assert [m.to for m in sender.sent] == ["a@x.test", "b@x.test", "c@x.test"]
    assert "set-password?token=" in sender.sent[0].body
    assert result.invitations_sent == 3
    assert all(a.invitation_sent_at for a in session.scalars(select(Account)))


def test_email_failure_keeps_records_and_is_counted(session, sender):
    sender.fail = True
    result = do_import(session, sender, make_csv(*THREE))
    assert result.created == 3 and result.invitations_failed == 3
    assert count(session, Employee) == 4
    assert count(session, Account) == 3


INVALID_CASES = [
    (row(name=""), "Name"),
    (row(email="not-an-email"), "Work email"),
    (row(dept="Logistics"), "Department"),
    (row(title="Wizard"), "Job title"),
    (row(manager="nobody@x.test"), "Manager"),
    (row(start="31/02/2025"), "Start date"),
    (row(status="Retired"), "Status"),
    (row(manager=""), "Manager"),
    (row(dept=""), "Department"),
    (row(title=""), "Job title"),
    (row(start=""), "Start date"),
    (row(status=""), "Status"),
]


@pytest.mark.parametrize("bad_row,field_name", INVALID_CASES)
def test_invalid_row_creates_nothing(session, sender, bad_row, field_name):
    result = do_import(session, sender, make_csv(bad_row))
    assert count(session, Employee) == 1
    assert count(session, Account) == 0
    assert sender.sent == []
    assert len(result.skipped) == 1
    assert result.skipped[0].kind == "invalid"
    assert field_name in result.skipped[0].reason


def test_row_with_existing_work_email_is_skipped(session, sender):
    result = do_import(session, sender, make_csv(row(email="BOSS@x.test")))
    assert count(session, Employee) == 1
    assert count(session, Account) == 0
    assert result.skipped[0].kind == "duplicate"
    assert "EMP-0001" in result.skipped[0].reason


def test_same_email_twice_in_file_second_is_duplicate(session, sender):
    result = do_import(
        session, sender, make_csv(row(email="a@x.test"), row(name="Dup", email="A@x.test"))
    )
    assert result.created == 1
    assert [s.kind for s in result.skipped] == ["duplicate"]
    assert result.skipped[0].row == 3


def test_manager_can_be_earlier_row(session, sender):
    result = do_import(
        session,
        sender,
        make_csv(row(email="a@x.test"), row(name="Bob", email="b@x.test", manager="a@x.test")),
    )
    assert result.created == 2


def test_valid_rows_imported_alongside_skipped_rows(session, sender):
    data = make_csv(
        row("Ann", "a@x.test"),
        row(name="", email="k@x.test"),
        row("Dup", "boss@x.test"),
        row("Bob", "b@x.test"),
    )
    result = do_import(session, sender, data)
    assert result.created == 2 and len(result.skipped) == 2
    emails = set(session.scalars(select(Employee.work_email)))
    assert {"a@x.test", "b@x.test"} <= emails


def test_existing_record_is_unchanged_by_import(session, sender):
    def snapshot():
        session.expire_all()
        e = session.scalar(select(Employee).where(Employee.work_email == "boss@x.test"))
        return {c.name: getattr(e, c.name) for c in Employee.__table__.columns}

    before = snapshot()
    do_import(session, sender, make_csv(row(name="Changed", email="boss@x.test", status="Former")))
    assert snapshot() == before
    assert count(session, Account) == 0


def test_report_lists_each_skipped_row_with_reason(session, sender):
    data = make_csv(row("Ann", "a@x.test"), row(name="", email="k@x.test"))
    result = do_import(session, sender, data)
    assert result.skipped == [
        SkippedRow(row=3, name="", email="k@x.test", kind="invalid", reason="Name is empty.")
    ]


def test_500_rows_are_accepted_and_501_refused():
    ok = make_csv(*[row(email=f"u{i}@x.test") for i in range(500)])
    assert len(parse_upload("f.csv", ok)) == 500
    too_many = make_csv(*[row(email=f"u{i}@x.test") for i in range(501)])
    with pytest.raises(ImportRefused) as err:
        parse_upload("f.csv", too_many)
    assert err.value.code == "too_many_rows" and err.value.row_count == 501


def test_unsupported_and_missing_columns_refused():
    with pytest.raises(ImportRefused) as err:
        parse_upload("f.pdf", b"x")
    assert err.value.code == "unsupported_format"
    with pytest.raises(ImportRefused) as err:
        parse_upload("f.xlsx", b"not a workbook")
    assert err.value.code == "unsupported_format"
    with pytest.raises(ImportRefused) as err:
        parse_upload("f.csv", make_csv(header=HEADER[:-1]))
    assert err.value.code == "missing_columns"


def test_blank_rows_ignored_and_headers_case_insensitive():
    data = make_csv(row(), [""] * 7, header=[h.upper() for h in HEADER])
    assert len(parse_upload("f.csv", data)) == 1


def test_blank_row_padding_beyond_the_scan_cap_is_refused(monkeypatch):
    monkeypatch.setattr("app.services.employee_import.settings.import_max_rows", 2)
    padding = make_csv(row(), *[",,,,,," for _ in range(100)])
    with pytest.raises(ImportRefused) as refused:
        parse_upload("f.csv", padding)
    assert refused.value.code == "too_many_rows"
