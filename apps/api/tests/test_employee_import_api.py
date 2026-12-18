import io
from datetime import date
from unittest.mock import ANY

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from sqlalchemy import func, select

from app.auth import CurrentUser, require_hr
from app.db import get_session
from app.mailer import get_email_sender
from app.main import app
from app.models import Account, Department, Employee, JobTitle

HEADER = "Name,Work email,Department,Job title,Manager,Start date,Status\n"


def csv_with(rows: list[str]) -> bytes:
    return (HEADER + "".join(r + "\n" for r in rows)).encode()


def valid_row(i: int) -> str:
    return f"Person {i},u{i}@x.test,Engineering,Developer,boss@x.test,2025-03-01,Active"


@pytest.fixture
def client(session_factory, sender):
    with session_factory() as s:
        dept, title = Department(name="Engineering"), JobTitle(name="Developer")
        s.add_all([dept, title])
        s.flush()
        s.add(
            Employee(
                name="Boss",
                work_email="boss@x.test",
                department_id=dept.id,
                job_title_id=title.id,
                start_date=date(2020, 1, 1),
                status="Active",
            )
        )
        s.commit()

    def override_session():
        with session_factory() as s:
            yield s

    app.dependency_overrides[require_hr] = lambda: CurrentUser("hr@x.test")
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_email_sender] = lambda: sender
    yield TestClient(app)
    app.dependency_overrides.clear()


def post(client, data: bytes, name="f.csv"):
    return client.post("/api/employee-imports", files={"file": (name, data)})


def employee_count(session_factory) -> int:
    with session_factory() as s:
        return s.scalar(select(func.count(Employee.id)))


def test_report_lists_each_skipped_row_with_reason(client):
    response = post(
        client,
        csv_with([valid_row(1), ",k@x.test,Engineering,Developer,boss@x.test,2025-03-01,Active"]),
    )
    body = response.json()
    assert response.status_code == 200
    assert body["created"] == 1 and body["total"] == 2
    assert body["skipped"][0] == {
        "row": 3,
        "name": "",
        "email": "k@x.test",
        "kind": "invalid",
        "reason": "Name is empty.",
    }


def test_file_with_500_rows_is_accepted(client):
    response = post(client, csv_with([valid_row(i) for i in range(500)]))
    assert response.status_code == 200
    assert response.json()["created"] == 500


def test_file_with_501_rows_is_refused(client, session_factory):
    response = post(client, csv_with([valid_row(i) for i in range(501)]))
    assert response.status_code == 422
    assert response.json()["detail"] == {
        "code": "too_many_rows",
        "message": ANY,
        "row_count": 501,
        "limit": 500,
    }
    assert employee_count(session_factory) == 1


def test_non_csv_xlsx_file_is_refused(client):
    response = post(client, b"%PDF", "list.pdf")
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "unsupported_format"


def test_missing_header_column_is_refused(client):
    response = post(client, b"Name,Work email\nAnn,a@x.test\n")
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "missing_columns"


def test_import_requires_hr(session_factory):
    app.dependency_overrides[get_session] = lambda: iter([None])
    try:
        response = post(TestClient(app), csv_with([valid_row(1)]))
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 401
    assert employee_count(session_factory) == 0


def test_template_download_has_seven_headers(client):
    response = client.get("/api/employee-imports/template")
    assert response.status_code == 200
    sheet = load_workbook(io.BytesIO(response.content)).worksheets[0]
    assert [c.value for c in sheet[1]] == [
        "Name",
        "Work email",
        "Department",
        "Job title",
        "Manager",
        "Start date",
        "Status",
    ]
    assert sheet.max_row == 1


def test_import_creates_accounts(client, session_factory):
    post(client, csv_with([valid_row(1)]))
    with session_factory() as s:
        assert s.scalar(select(func.count(Account.id))) == 1


def test_oversized_upload_is_refused_without_importing(client, session_factory, monkeypatch):
    monkeypatch.setattr("app.routers.employee_imports.settings.import_max_bytes", 100)
    response = post(client, csv_with([valid_row(i) for i in range(20)]))
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "unsupported_format"
    assert employee_count(session_factory) == 1


def test_log_email_backend_never_logs_the_message_body(caplog):
    from app.mailer import LogEmailSender

    with caplog.at_level("INFO", logger="app.mailer"):
        LogEmailSender().send("a@x.test", "Welcome", "set it at /set-password?token=fake-token")
    assert "a@x.test" in caplog.text and "Welcome" in caplog.text
    assert "fake-token" not in caplog.text
