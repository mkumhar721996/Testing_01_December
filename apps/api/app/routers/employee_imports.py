import io
from dataclasses import asdict
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from openpyxl import Workbook
from sqlalchemy.orm import Session

from app.auth import require_hr
from app.config import settings
from app.db import get_session
from app.mailer import EmailSender, get_email_sender
from app.services.employee_import import COLUMNS, ImportRefused, parse_upload, run_import

router = APIRouter(prefix="/api/employee-imports", dependencies=[Depends(require_hr)])

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.post("")
def import_employees(  # plain def: FastAPI runs the blocking parse, DB and SMTP work in a thread
    file: UploadFile,
    session: Annotated[Session, Depends(get_session)],
    sender: Annotated[EmailSender, Depends(get_email_sender)],
) -> dict:
    max_bytes = settings.import_max_bytes
    data = file.file.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise HTTPException(
            422,
            detail={
                "code": "unsupported_format",
                "message": f"The file is larger than {max_bytes // (1024 * 1024)} MB.",
                "row_count": None,
                "limit": settings.import_max_rows,
            },
        )
    try:
        rows = parse_upload(file.filename or "", data)
    except ImportRefused as refused:
        raise HTTPException(
            422,
            detail={
                "code": refused.code,
                "message": refused.message,
                "row_count": refused.row_count,
                "limit": settings.import_max_rows,
            },
        ) from refused
    result = run_import(session, rows, sender, datetime.now(UTC))
    return asdict(result)


@router.get("/template")
def download_template() -> Response:
    workbook = Workbook()
    workbook.active.append(list(COLUMNS))
    buffer = io.BytesIO()
    workbook.save(buffer)
    return Response(
        buffer.getvalue(),
        media_type=XLSX_MEDIA_TYPE,
        headers={"Content-Disposition": 'attachment; filename="employee-import-template.xlsx"'},
    )
