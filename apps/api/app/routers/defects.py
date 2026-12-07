from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_member
from app.db import get_session
from app.models import Defect, Project, User
from app.schemas import DefectCreate, DefectDetail, DefectList, DefectPatch
from app.services import defects as service

router = APIRouter()


def _load(session: Session, user: User, defect_id: int):
    defect = session.get(Defect, defect_id)
    if defect is None:
        raise HTTPException(status_code=404, detail="Not found")
    return defect, require_member(session, user, defect.project_id)


@router.post("/projects/{project_id}/defects", status_code=201, response_model=DefectDetail)
def create_defect(
    project_id: int,
    payload: DefectCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DefectDetail:
    member = require_member(session, user, project_id)
    defect = service.create_defect(session, session.get(Project, project_id), user, payload)
    return service.detail(session, defect, user, member)


@router.get("/projects/{project_id}/defects", response_model=DefectList)
def list_defects(
    project_id: int,
    q: str | None = None,
    status: str | None = None,
    severity: str | None = None,
    priority: str | None = None,
    assignee: str | None = None,
    reporter: int | None = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DefectList:
    require_member(session, user, project_id)
    items, total = service.list_defects(
        session,
        project_id,
        q=q,
        status=status,
        severity=severity,
        priority=priority,
        assignee=assignee,
        reporter=reporter,
        limit=limit,
        offset=offset,
    )
    return DefectList(items=[service.summary(d) for d in items], total=total)


@router.get("/defects/{defect_id}", response_model=DefectDetail)
def get_defect(
    defect_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DefectDetail:
    defect, member = _load(session, user, defect_id)
    return service.detail(session, defect, user, member)


@router.patch("/defects/{defect_id}", response_model=DefectDetail)
def patch_defect(
    defect_id: int,
    payload: DefectPatch,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DefectDetail:
    defect, member = _load(session, user, defect_id)
    service.apply_patch(session, defect, user, member, payload)
    session.refresh(defect)
    return service.detail(session, defect, user, member)
