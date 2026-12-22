from dataclasses import asdict
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.migration.completion import closeout_report
from app.migration.inventory import normalize_path
from app.migration.models import EntryStatus, InventoryEntry, MigratedPage

router = APIRouter()

SERVED_STATUSES = (EntryStatus.MIGRATED, EntryStatus.COMPLETE)


@router.get("/api/migration/closeout")
def closeout(session: Annotated[Session, Depends(get_session)]) -> dict:
    return asdict(closeout_report(session))


@router.get("/api/pages/{path:path}")
def get_page(path: str, session: Annotated[Session, Depends(get_session)]) -> dict:
    row = session.execute(
        select(InventoryEntry, MigratedPage)
        .join(MigratedPage, MigratedPage.entry_id == InventoryEntry.id)
        .where(
            InventoryEntry.path == normalize_path(path),
            InventoryEntry.status.in_(SERVED_STATUSES),
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="page not found")
    entry, page = row
    return {
        "template_type": entry.template_type,
        "title": entry.title,
        "path": entry.path,
        "content": page.content,
    }
