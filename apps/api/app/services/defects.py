import re

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import Defect, DefectHistory, Project, ProjectMember, User
from app.schemas import (
    DefectCreate,
    DefectDetail,
    DefectPatch,
    DefectSummary,
    HistoryEntry,
    Permissions,
)
from app.services.permissions import can_edit_text, can_triage

KEY_PATTERN = re.compile(r"^DEF-(\d+)$", re.IGNORECASE)
TEXT_FIELDS = ("title", "description")
TRIAGE_FIELDS = ("severity", "priority", "assignee_id")


def defect_key(defect_id: int) -> str:
    return f"DEF-{defect_id}"


def summary(defect: Defect) -> DefectSummary:
    return DefectSummary.model_validate(
        {
            "id": defect.id,
            "key": defect_key(defect.id),
            "title": defect.title,
            "status": defect.status,
            "severity": defect.severity,
            "priority": defect.priority,
            "reporter": defect.reporter,
            "assignee": defect.assignee,
            "created_at": defect.created_at,
        },
        from_attributes=True,
    )


def detail(session: Session, defect: Defect, user: User, member: ProjectMember) -> DefectDetail:
    history = session.scalars(
        select(DefectHistory)
        .where(DefectHistory.defect_id == defect.id)
        .options(joinedload(DefectHistory.actor))
        .order_by(DefectHistory.at.desc(), DefectHistory.id.desc())
    ).all()
    return DefectDetail(
        **summary(defect).model_dump(),
        project_id=defect.project_id,
        project_name=defect.project.name,
        description=defect.description,
        permissions=Permissions(
            can_edit_text=can_edit_text(user, defect), can_triage=can_triage(member)
        ),
        history=[HistoryEntry.model_validate(row, from_attributes=True) for row in history],
    )


def _log(session: Session, defect: Defect, actor: User, field: str, old, new, text: str) -> None:
    session.add(
        DefectHistory(
            defect_id=defect.id,
            actor_id=actor.id,
            field=field,
            old_value=None if old is None else str(old),
            new_value=None if new is None else str(new),
            text=text,
        )
    )


def create_defect(session: Session, project: Project, user: User, payload: DefectCreate) -> Defect:
    defect = Defect(
        project_id=project.id,
        title=payload.title,
        description=payload.description,
        severity=payload.severity,
        priority=payload.priority,
        status="New",
        reporter_id=user.id,
        assignee_id=None,
    )
    session.add(defect)
    session.flush()
    _log(session, defect, user, "created", None, None, "Reported this defect")
    session.commit()
    return defect


def list_defects(
    session: Session,
    project_id: int,
    *,
    q: str | None,
    status: str | None,
    severity: str | None,
    priority: str | None,
    assignee: str | None,
    reporter: int | None,
    limit: int,
    offset: int,
) -> tuple[list[Defect], int]:
    conditions = [Defect.project_id == project_id]
    for column, value in (
        (Defect.status, status),
        (Defect.severity, severity),
        (Defect.priority, priority),
        (Defect.reporter_id, reporter),
    ):
        if value:
            conditions.append(column == value)
    if assignee == "none":
        conditions.append(Defect.assignee_id.is_(None))
    elif assignee:
        if not assignee.isdigit():
            raise HTTPException(status_code=422, detail="assignee must be an id or 'none'")
        conditions.append(Defect.assignee_id == int(assignee))

    order = [Defect.created_at.desc(), Defect.id.desc()]
    q = (q or "").strip()
    if q:
        key = KEY_PATTERN.match(q)
        if key:
            conditions.append(Defect.id == int(key.group(1)))
        else:
            query = func.websearch_to_tsquery("english", q)
            conditions.append(Defect.search_vector.op("@@")(query))
            order = [func.ts_rank(Defect.search_vector, query).desc(), Defect.id.desc()]

    total = session.scalar(select(func.count()).select_from(Defect).where(*conditions))
    items = session.scalars(
        select(Defect)
        .where(*conditions)
        .options(joinedload(Defect.reporter), joinedload(Defect.assignee))
        .order_by(*order)
        .limit(limit)
        .offset(offset)
    ).all()
    return list(items), total or 0


def _label(value) -> str:
    return "Not set" if value is None else str(value)


def apply_patch(
    session: Session, defect: Defect, user: User, member: ProjectMember, payload: DefectPatch
) -> None:
    """Apply a PATCH all-or-nothing: any field outside the caller's rights rejects the request."""
    changes = payload.model_dump(exclude_unset=True)
    if any(f in changes for f in TEXT_FIELDS) and not can_edit_text(user, defect):
        raise HTTPException(status_code=403, detail="Only the reporter can change this")
    if any(f in changes for f in TRIAGE_FIELDS) and not can_triage(member):
        raise HTTPException(status_code=403, detail="Only a project manager can change this")

    new_owner = None
    if changes.get("assignee_id") is not None:
        new_owner = session.get(User, changes["assignee_id"])
        owner_member = session.get(ProjectMember, (defect.project_id, changes["assignee_id"]))
        if new_owner is None or owner_member is None:
            raise HTTPException(status_code=422, detail="The owner must be a project member")

    if "title" in changes and changes["title"] != defect.title:
        old = defect.title
        text = f'Changed the title from "{old}" to "{changes["title"]}"'
        _log(session, defect, user, "title", old, changes["title"], text)
        defect.title = changes["title"]
    if "description" in changes and changes["description"] != defect.description:
        _log(session, defect, user, "description", None, None, "Edited the description")
        defect.description = changes["description"]
    for field, label in (("severity", "Severity"), ("priority", "Priority")):
        if field in changes and changes[field] != getattr(defect, field):
            old, new = getattr(defect, field), changes[field]
            text = f"{label} changed from {_label(old)} to {_label(new)}"
            _log(session, defect, user, field, old, new, text)
            setattr(defect, field, new)
    if "assignee_id" in changes and changes["assignee_id"] != defect.assignee_id:
        old = defect.assignee.name if defect.assignee else None
        new = new_owner.name if new_owner else None
        text = f"Owner changed from {old or 'Unassigned'} to {new or 'Unassigned'}"
        _log(session, defect, user, "assignee", old, new, text)
        defect.assignee_id = changes["assignee_id"]
    defect.updated_at = func.now()
    session.commit()
