import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.requests import Request

from app.auth import Principal, get_current_principal
from app.db import get_session
from app.main import app
from app.models import Base

MB10 = 10 * 1024 * 1024
PDF = b"%PDF-1.4 x"
PNG = b"\x89PNG\r\n\x1a\n" + b"x"
JPG = b"\xff\xd8\xff\xe0" + b"x"
DOC = bytes.fromhex("D0CF11E0A1B11AE1") + b"x"
DOCX = b"PK\x03\x04" + b"x"


@pytest.fixture
def make_client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)

    def override_session():
        with factory() as session:
            yield session

    app.dependency_overrides[get_session] = override_session

    def make(employee_id: int, is_hr: bool) -> TestClient:
        client = TestClient(app)
        client.headers["x-test-who"] = f"{employee_id}:{int(is_hr)}"
        return client

    # One principal per request, chosen by a header the test client sets.
    from fastapi import Header

    def principal(x_test_who: str = Header()) -> Principal:
        emp, hr = x_test_who.split(":")
        return Principal(employee_id=int(emp), is_hr=hr == "1")

    app.dependency_overrides[get_current_principal] = principal
    yield make
    app.dependency_overrides.clear()


@pytest.fixture
def hr_client(make_client):
    return make_client(1, True)


def attach(client, emp=7, name="c.pdf", body=PDF, doc_type="Contract", **data):
    return client.post(
        f"/employees/{emp}/documents",
        data={"doc_type": doc_type, **data},
        files={"file": (name, body, "application/octet-stream")},
    )


def names(client, emp=7):
    return [d["file_name"] for d in client.get(f"/employees/{emp}/documents").json()["documents"]]


@pytest.mark.parametrize("doc_type", ["Contract", "ID copy", "Certificate", "Offer letter"])
def test_hr_attach_lists_document(hr_client, doc_type):
    r = attach(hr_client, doc_type=doc_type)
    assert r.status_code == 201
    assert "content" not in r.json()
    listed = hr_client.get("/employees/7/documents").json()["documents"]
    assert [d["file_name"] for d in listed] == ["c.pdf"]
    assert listed[0]["doc_type"] == doc_type


def test_unknown_doc_type_refused(hr_client):
    assert attach(hr_client, doc_type="Payslip").status_code == 422


def test_non_hr_attach_refused(hr_client, make_client):
    assert attach(make_client(7, False)).status_code == 403
    assert attach(make_client(8, False)).status_code == 403
    assert hr_client.get("/employees/7/documents").json()["documents"] == []


def test_hr_marks_document_hr_only(hr_client):
    doc_id = attach(hr_client).json()["id"]
    r = hr_client.patch(f"/employees/7/documents/{doc_id}", json={"hr_only": True})
    assert r.status_code == 200
    docs = hr_client.get("/employees/7/documents").json()["documents"]
    assert docs[0]["hr_only"] is True


def test_toggle_unknown_document_404(hr_client):
    doc_id = attach(hr_client, emp=7).json()["id"]
    r = hr_client.patch(f"/employees/8/documents/{doc_id}", json={"hr_only": True})
    assert r.status_code == 404


def test_non_hr_cannot_toggle(hr_client, make_client):
    doc_id = attach(hr_client).json()["id"]
    r = make_client(7, False).patch(f"/employees/7/documents/{doc_id}", json={"hr_only": True})
    assert r.status_code == 403


def test_employee_sees_own_visible_document(hr_client, make_client):
    attach(hr_client)
    r = make_client(7, False).get("/employees/7/documents").json()
    assert r["viewer_role"] == "self"
    assert len(r["documents"]) == 1
    assert "hr_only" not in r["documents"][0]


def test_employee_does_not_see_hr_only_document(hr_client, make_client):
    attach(hr_client, name="id.jpg", body=JPG, hr_only="true")
    assert make_client(7, False).get("/employees/7/documents").json()["documents"] == []


def test_hr_sees_hr_only_document(hr_client):
    attach(hr_client, name="id.jpg", body=JPG, hr_only="true")
    r = hr_client.get("/employees/7/documents").json()
    assert r["viewer_role"] == "hr"
    assert [d["file_name"] for d in r["documents"]] == ["id.jpg"]
    assert r["documents"][0]["hr_only"] is True


def test_other_employee_cannot_list(hr_client, make_client):
    attach(hr_client, name="secret-name.pdf")
    r = make_client(8, False).get("/employees/7/documents")
    assert r.status_code == 403
    assert "secret-name.pdf" not in r.text


@pytest.mark.parametrize(
    "name,body",
    [
        ("a.pdf", PDF),
        ("a.doc", DOC),
        ("a.docx", DOCX),
        ("a.jpg", JPG),
        ("a.jpeg", JPG),
        ("a.png", PNG),
    ],
)
def test_accepts_allowed_types(hr_client, name, body):
    assert attach(hr_client, name=name, body=body).status_code == 201
    assert names(hr_client) == [name]


def test_accepts_exactly_10mb(hr_client):
    body = PDF + b"0" * (MB10 - len(PDF))
    assert attach(hr_client, body=body).status_code == 201
    assert names(hr_client) == ["c.pdf"]


@pytest.mark.parametrize(
    "name,body",
    [
        ("payroll.xlsx", b"PK\x03\x04x"),
        ("notes.txt", b"hello"),
        ("run.exe", b"MZ"),
        ("fake.pdf", b"not a pdf"),
    ],
)
def test_rejects_other_types(hr_client, name, body):
    r = attach(hr_client, name=name, body=body)
    assert r.status_code == 415
    assert name in r.json()["detail"]
    assert names(hr_client) == []


@pytest.mark.parametrize("name,header", [("a.pdf", PDF), ("a.docx", DOCX), ("a.png", PNG)])
def test_rejects_over_10mb(hr_client, name, header):
    body = header + b"0" * (MB10 + 1 - len(header))
    r = attach(hr_client, name=name, body=body)
    assert r.status_code == 413
    assert names(hr_client) == []


def test_huge_content_length_refused_before_parsing(hr_client):
    r = hr_client.post(
        "/employees/7/documents",
        content=b"x",
        headers={"content-length": str(MB10 + 1024 * 1024), "content-type": "multipart/form-data"},
    )
    assert r.status_code == 413


BOUNDARY = "testboundary"


@pytest.fixture
def parsed(monkeypatch):
    """Records every time the app starts parsing a multipart body."""
    calls = []
    original = Request.form

    def spy(self, *args, **kwargs):
        calls.append(1)
        return original(self, *args, **kwargs)

    monkeypatch.setattr(Request, "form", spy)
    return calls


def chunked_upload(chunks, consumed):
    head = (
        f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="doc_type"\r\n\r\nContract\r\n'
        f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="c.pdf"\r\n'
        "Content-Type: application/pdf\r\n\r\n"
    ).encode()

    def body():
        yield head + PDF
        for _ in range(chunks):
            consumed.append(1)
            yield b"0" * (1024 * 1024)
        yield f"\r\n--{BOUNDARY}--\r\n".encode()

    return body()


def test_chunked_oversize_body_refused_without_content_length(hr_client):
    consumed = []
    r = hr_client.post(
        "/employees/7/documents",
        content=chunked_upload(40, consumed),
        headers={"content-type": f"multipart/form-data; boundary={BOUNDARY}"},
    )
    assert r.status_code == 413
    assert names(hr_client) == []


def test_unauthenticated_upload_refused_before_body_is_read(parsed):
    consumed = []
    r = TestClient(app).post(
        "/employees/7/documents",
        content=chunked_upload(5, consumed),
        headers={"content-type": f"multipart/form-data; boundary={BOUNDARY}"},
    )
    assert r.status_code == 401
    assert parsed == []


def test_non_hr_upload_refused_before_body_is_read(make_client, parsed):
    consumed = []
    r = make_client(7, False).post(
        "/employees/7/documents",
        content=chunked_upload(5, consumed),
        headers={"content-type": f"multipart/form-data; boundary={BOUNDARY}"},
    )
    assert r.status_code == 403
    assert parsed == []


@pytest.mark.postgres
def test_documents_roundtrip_on_postgres():
    from app.db import SessionLocal, init_db
    from app.models import EmployeeDocument

    init_db()
    with SessionLocal() as s:
        for size in (1024, MB10):
            doc = EmployeeDocument(
                employee_id=999001,
                doc_type="Contract",
                file_name="big.pdf",
                content_type="application/pdf",
                size_bytes=size,
                content=PDF + b"0" * (size - len(PDF)),
            )
            s.add(doc)
            s.commit()
            s.refresh(doc)
            assert len(doc.content) == size
            s.delete(doc)
            s.commit()
