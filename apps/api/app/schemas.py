from datetime import datetime

from pydantic import BaseModel


class DocumentOut(BaseModel):
    id: int
    doc_type: str
    file_name: str
    size_bytes: int
    created_at: datetime


class HrDocumentOut(DocumentOut):
    hr_only: bool


class DocumentList(BaseModel):
    viewer_role: str
    documents: list[DocumentOut | HrDocumentOut]


class HrOnlyUpdate(BaseModel):
    hr_only: bool
