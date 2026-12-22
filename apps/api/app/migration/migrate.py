from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.migration.completion import reevaluate_entries, resolve_paragraph_type
from app.migration.models import (
    EntryStatus,
    FunctionalCheck,
    InventoryEntry,
    MigratedPage,
    MigrationFailure,
    ParagraphState,
    VisualSignoff,
)


def migrate_entry(session: Session, entry: InventoryEntry, node: dict | None) -> None:
    """Store the node's real content; a re-run is a full reset of the entry."""
    entry_id = entry.id
    try:
        if node is None:
            raise LookupError("node is missing from the Drupal export")
        paragraphs = node.get("paragraphs", [])
        types = sorted({p["type"] for p in paragraphs})
        unmapped = [
            t for t in types if resolve_paragraph_type(session, t).state == ParagraphState.UNMAPPED
        ]
        for model in (MigrationFailure, MigratedPage, FunctionalCheck, VisualSignoff):
            session.execute(delete(model).where(model.entry_id == entry_id))
        session.add(
            MigratedPage(
                entry_id=entry_id,
                content={**node.get("fields", {}), "paragraphs": paragraphs},
                paragraph_types=types,
            )
        )
        entry.status = EntryStatus.INCOMPLETE if unmapped else EntryStatus.MIGRATED
        session.commit()
    except Exception as exc:  # noqa: BLE001 - any page error is logged, the run continues
        session.rollback()
        session.execute(delete(MigratedPage).where(MigratedPage.entry_id == entry_id))
        session.add(MigrationFailure(entry_id=entry_id, message=f"{type(exc).__name__}: {exc}"))
        session.get(InventoryEntry, entry_id).status = EntryStatus.FAILED
        session.commit()
    else:
        reevaluate_entries(session)


def migrate_all(session: Session, nodes_by_id: dict[int, dict]) -> dict[str, int]:
    """Migrate every inventory entry; a failing page is logged and the run continues."""
    summary = {s.value: 0 for s in EntryStatus}
    for entry in session.scalars(select(InventoryEntry).order_by(InventoryEntry.node_id)).all():
        migrate_entry(session, entry, nodes_by_id.get(entry.node_id))
        summary[entry.status] += 1
    return summary
