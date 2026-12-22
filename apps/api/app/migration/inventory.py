from collections.abc import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.migration.models import TEMPLATE_TYPES, EntryStatus, InventoryEntry


class InventoryAlreadyTaken(Exception):
    """The kickoff inventory exists; Drupal content is frozen after it."""


class InvalidInventory(ValueError):
    """The export holds duplicate node ids or paths; nothing was inserted."""


def normalize_path(path: str) -> str:
    return path.strip("/")


def take_inventory(session: Session, nodes: Iterable[dict]) -> dict[str, int]:
    """Insert published nodes of TEMPLATE_TYPES and return the count per type."""
    if session.scalars(select(InventoryEntry.id).limit(1)).first() is not None:
        raise InventoryAlreadyTaken("the kickoff inventory was already taken")
    counts = {t: 0 for t in TEMPLATE_TYPES}
    selected = [n for n in nodes if n["type"] in TEMPLATE_TYPES and n["status"]]
    seen_nids: set = set()
    seen_paths: set[str] = set()
    for n in selected:
        path = normalize_path(n["path_alias"])
        if n["nid"] in seen_nids:
            raise InvalidInventory(f"duplicate node id {n['nid']} in the export")
        if path in seen_paths:
            raise InvalidInventory(f"duplicate path '{path}' in the export")
        seen_nids.add(n["nid"])
        seen_paths.add(path)
    for n in selected:
        session.add(
            InventoryEntry(
                node_id=n["nid"],
                template_type=n["type"],
                path=normalize_path(n["path_alias"]),
                title=n["title"],
                status=EntryStatus.PENDING,
            )
        )
        counts[n["type"]] += 1
    session.commit()
    return counts


def read_inventory(session: Session) -> list[InventoryEntry]:
    return list(session.scalars(select(InventoryEntry).order_by(InventoryEntry.node_id)))
