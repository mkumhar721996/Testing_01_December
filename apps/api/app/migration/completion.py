from dataclasses import dataclass, field

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.migration.mapping import MAPPED_COMPONENTS
from app.migration.models import (
    EntryStatus,
    FunctionalCheck,
    FunctionalDifference,
    InventoryEntry,
    MigratedPage,
    MigrationFailure,
    ParagraphState,
    ParagraphTypeMapping,
    VisualSignoff,
)

MAX_VISUAL_DIFF_PERCENT = 2.0


class NotCompletable(Exception):
    def __init__(self, reasons: list[str]):
        super().__init__("; ".join(reasons))
        self.reasons = reasons


@dataclass
class CloseoutReport:
    inventory_count: int = 0
    complete_count: int = 0
    skipped_or_deferred: int = 0
    unresolved_paragraph_types: list[str] = field(default_factory=list)
    failures_open: int = 0
    ok: bool = False


def get_mapping(session: Session, paragraph_type: str) -> ParagraphTypeMapping | None:
    return session.scalars(
        select(ParagraphTypeMapping).where(ParagraphTypeMapping.paragraph_type == paragraph_type)
    ).first()


def resolve_paragraph_type(session: Session, paragraph_type: str) -> ParagraphTypeMapping:
    """Return the type's mapping, registering it (seeded or unmapped) when first seen."""
    mapping = get_mapping(session, paragraph_type)
    if mapping is None:
        component = MAPPED_COMPONENTS.get(paragraph_type)
        mapping = ParagraphTypeMapping(
            paragraph_type=paragraph_type,
            state=ParagraphState.MAPPED if component else ParagraphState.UNMAPPED,
            component=component,
        )
        session.add(mapping)
        session.flush()
    return mapping


def _set_mapping(
    session: Session, paragraph_type: str, state: ParagraphState, component, reason
) -> None:
    mapping = resolve_paragraph_type(session, paragraph_type)
    mapping.state, mapping.component, mapping.reason = state, component, reason
    session.commit()
    reevaluate_entries(session)


def map_paragraph_type(session: Session, paragraph_type: str, component: str) -> None:
    if not component.strip():
        raise ValueError("a component name is required")
    _set_mapping(session, paragraph_type, ParagraphState.MAPPED, component, None)


def exclude_paragraph_type(session: Session, paragraph_type: str, reason: str) -> None:
    if not reason.strip():
        raise ValueError("a reason is required to exclude a paragraph type")
    _set_mapping(session, paragraph_type, ParagraphState.EXCLUDED, None, reason)


def _unmapped_types(session: Session) -> list[str]:
    return list(
        session.scalars(
            select(ParagraphTypeMapping.paragraph_type)
            .where(ParagraphTypeMapping.state == ParagraphState.UNMAPPED)
            .order_by(ParagraphTypeMapping.paragraph_type)
        )
    )


def reevaluate_entries(session: Session) -> None:
    """Move incomplete entries whose paragraph types are all resolved back to migrated."""
    unmapped = set(_unmapped_types(session))
    rows = session.execute(
        select(InventoryEntry, MigratedPage)
        .join(MigratedPage, MigratedPage.entry_id == InventoryEntry.id)
        .where(InventoryEntry.status == EntryStatus.INCOMPLETE)
    )
    for entry, page in rows:
        if unmapped.isdisjoint(page.paragraph_types):
            entry.status = EntryStatus.MIGRATED
    session.commit()


def record_functional_difference(session: Session, entry_id: int, description: str) -> None:
    """Record a difference from production; it invalidates any earlier functional check."""
    session.add(FunctionalDifference(entry_id=entry_id, description=description))
    session.execute(delete(FunctionalCheck).where(FunctionalCheck.entry_id == entry_id))
    session.commit()


def resolve_functional_differences(session: Session, entry_id: int) -> None:
    for diff in session.scalars(
        select(FunctionalDifference).where(FunctionalDifference.entry_id == entry_id)
    ):
        diff.resolved = True
    session.commit()


def record_functional_check(session: Session, entry_id: int, reviewer: str) -> None:
    session.add(FunctionalCheck(entry_id=entry_id, reviewer=reviewer))
    session.commit()


def record_visual_signoff(
    session: Session, entry_id: int, reviewer: str, diff_percent: float
) -> None:
    if not 0 <= diff_percent <= 100:
        raise ValueError("diff_percent must be between 0 and 100")
    session.add(VisualSignoff(entry_id=entry_id, reviewer=reviewer, diff_percent=diff_percent))
    session.commit()


def _exists(session: Session, query) -> bool:
    return session.scalars(query.limit(1)).first() is not None


def mark_complete(session: Session, entry_id: int) -> None:
    entry = session.get(InventoryEntry, entry_id)
    if entry is None:
        raise LookupError(f"no inventory entry {entry_id}")
    reasons = []
    if entry.status != EntryStatus.MIGRATED:
        reasons.append(f"status is {entry.status}, not migrated")
    if _exists(session, select(MigrationFailure.id).where(MigrationFailure.entry_id == entry_id)):
        reasons.append("migration failure logged")
    page = session.scalars(select(MigratedPage).where(MigratedPage.entry_id == entry_id)).first()
    if page is None:
        reasons.append("page not migrated")
    elif not set(page.paragraph_types).isdisjoint(_unmapped_types(session)):
        reasons.append("page has a paragraph type with no mapped component")
    if not _exists(session, select(FunctionalCheck.id).where(FunctionalCheck.entry_id == entry_id)):
        reasons.append("no valid functional check against production")
    if _exists(
        session,
        select(FunctionalDifference.id).where(
            FunctionalDifference.entry_id == entry_id, FunctionalDifference.resolved.is_(False)
        ),
    ):
        reasons.append("unresolved functional difference")
    latest_diff = session.scalars(
        select(VisualSignoff.diff_percent)
        .where(VisualSignoff.entry_id == entry_id)
        .order_by(VisualSignoff.id.desc())
        .limit(1)
    ).first()
    if latest_diff is None or latest_diff > MAX_VISUAL_DIFF_PERCENT:
        reasons.append("no visual sign-off with at most 2% of pixels differing")
    if reasons:
        raise NotCompletable(reasons)
    entry.status = EntryStatus.COMPLETE
    session.commit()


def closeout_report(session: Session) -> CloseoutReport:

    def count(*where) -> int:
        return session.scalar(select(func.count()).select_from(InventoryEntry).where(*where))

    allowed = [s.value for s in EntryStatus]
    report = CloseoutReport(
        inventory_count=count(),
        complete_count=count(InventoryEntry.status == EntryStatus.COMPLETE),
        skipped_or_deferred=count(InventoryEntry.status.not_in(allowed)),
        unresolved_paragraph_types=_unmapped_types(session),
        failures_open=count(InventoryEntry.status == EntryStatus.FAILED),
    )
    report.ok = (
        report.inventory_count > 0
        and report.complete_count == report.inventory_count
        and report.skipped_or_deferred == 0
        and not report.unresolved_paragraph_types
        and report.failures_open == 0
    )
    return report
