from collections.abc import Callable, Coroutine
from contextlib import AsyncExitStack
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Form, HTTPException, Request, Response, UploadFile
from fastapi.dependencies.utils import get_dependant, solve_dependencies
from fastapi.routing import APIRoute
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.types import Message

from app.auth import Principal, get_current_principal, require_hr
from app.db import get_session
from app.models import EmployeeDocument
from app.schemas import DocumentOut, HrDocumentOut, HrOnlyUpdate

ALLOWED_TYPES = ("Contract", "ID copy", "Certificate", "Offer letter")
MAX_BYTES = 10 * 1024 * 1024
# Multipart framing adds a little to the file itself.
MAX_BODY_BYTES = MAX_BYTES + 64 * 1024

SIGNATURES = {
    "pdf": (b"%PDF",),
    "doc": (bytes.fromhex("D0CF11E0"),),
    "docx": (b"PK\x03\x04",),
    "jpg": (bytes.fromhex("FFD8FF"),),
    "jpeg": (bytes.fromhex("FFD8FF"),),
    "png": (b"\x89PNG\r\n\x1a\n",),
}


TOO_BIG = "The file is over the 10 MB limit. Choose a smaller file."


def _hr_only(_: Annotated[Principal, Depends(require_hr)]) -> None:
    """Stands in for the route's own HR check, which solve_dependencies runs for its sub-dependencies."""


class SizeLimitedRoute(APIRoute):
    """Authenticates an upload and bounds its body before the body is parsed or spooled.

    FastAPI parses the multipart body before it solves the route's dependencies, so for POST the
    caller is checked first here, and the bytes actually received are counted, whether or not
    the request declares a Content-Length.
    """

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()
        auth = get_dependant(path=self.path_format, call=_hr_only)

        async def limited(request: Request) -> Response:
            if request.method != "POST":
                return await handler(request)
            async with AsyncExitStack() as stack:
                solved = await solve_dependencies(
                    request=request,
                    dependant=auth,
                    dependency_overrides_provider=request.app,
                    async_exit_stack=stack,
                    embed_body_fields=False,
                )
            if solved.errors:
                raise HTTPException(422, "Invalid request.")
            length = request.headers.get("content-length", "")
            if length.isdigit() and int(length) > MAX_BODY_BYTES:
                raise HTTPException(413, TOO_BIG)
            received = 0
            receive = request.receive

            async def counting_receive() -> Message:
                nonlocal received
                message = await receive()
                received += len(message.get("body", b""))
                if received > MAX_BODY_BYTES:
                    raise HTTPException(413, TOO_BIG)
                return message

            return await handler(Request(request.scope, counting_receive))

        return limited


router = APIRouter(
    prefix="/employees/{employee_id}/documents", tags=["documents"], route_class=SizeLimitedRoute
)


def _has_allowed_content(file_name: str, head: bytes) -> bool:
    extension = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    return any(head.startswith(sig) for sig in SIGNATURES.get(extension, ()))


@router.post("", status_code=201, response_model=HrDocumentOut)
def attach_document(
    employee_id: int,
    doc_type: Annotated[str, Form()],
    file: UploadFile,
    session: Annotated[Session, Depends(get_session)],
    _: Annotated[Principal, Depends(require_hr)],
    hr_only: Annotated[bool, Form()] = False,
) -> EmployeeDocument:
    if doc_type not in ALLOWED_TYPES:
        raise HTTPException(422, f"Document type must be one of: {', '.join(ALLOWED_TYPES)}.")
    name = file.filename or "file"
    head = file.file.read(16)
    if not _has_allowed_content(name, head):
        raise HTTPException(
            415,
            f"“{name}” can’t be attached. Choose a PDF, Word document (.doc, .docx) "
            "or a JPEG or PNG image.",
        )
    file.file.seek(0, 2)
    size = file.file.tell()
    if size > MAX_BYTES:
        raise HTTPException(
            413, f"“{name}” is over the 10 MB limit. Choose a smaller file or compress it."
        )
    file.file.seek(0)
    document = EmployeeDocument(
        employee_id=employee_id,
        doc_type=doc_type,
        file_name=name,
        content_type=file.content_type or "application/octet-stream",
        size_bytes=size,
        content=file.file.read(),
        hr_only=hr_only,
    )
    session.add(document)
    session.commit()
    session.refresh(document)
    return document


@router.get("")
def list_documents(
    employee_id: int,
    session: Annotated[Session, Depends(get_session)],
    principal: Annotated[Principal, Depends(get_current_principal)],
) -> dict:
    if not principal.is_hr and principal.employee_id != employee_id:
        raise HTTPException(403, "Documents are private to the employee and HR.")
    query = select(EmployeeDocument).where(EmployeeDocument.employee_id == employee_id)
    if not principal.is_hr:
        query = query.where(EmployeeDocument.hr_only.is_(False))
    rows = session.scalars(
        query.order_by(EmployeeDocument.created_at.desc(), EmployeeDocument.id.desc())
    ).all()
    if principal.is_hr:
        documents = [HrDocumentOut.model_validate(r, from_attributes=True) for r in rows]
    else:
        documents = [DocumentOut.model_validate(r, from_attributes=True) for r in rows]
    return {
        "viewer_role": "hr" if principal.is_hr else "self",
        "documents": [d.model_dump(mode="json") for d in documents],
    }


@router.patch("/{document_id}", response_model=HrDocumentOut)
def set_hr_only(
    employee_id: int,
    document_id: int,
    body: HrOnlyUpdate,
    session: Annotated[Session, Depends(get_session)],
    _: Annotated[Principal, Depends(require_hr)],
) -> EmployeeDocument:
    document = session.get(EmployeeDocument, document_id)
    if document is None or document.employee_id != employee_id:
        raise HTTPException(404, "Document not found.")
    document.hr_only = body.hr_only
    session.commit()
    session.refresh(document)
    return document
