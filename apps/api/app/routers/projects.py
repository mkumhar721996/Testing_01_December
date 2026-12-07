from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_member
from app.db import get_session
from app.models import Project, ProjectMember, User
from app.schemas import Member, ProjectOut

router = APIRouter()


@router.get("/projects", response_model=list[ProjectOut])
def my_projects(
    user: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> list[Project]:
    return list(
        session.scalars(
            select(Project)
            .join(ProjectMember, ProjectMember.project_id == Project.id)
            .where(ProjectMember.user_id == user.id)
            .order_by(Project.id)
        )
    )


@router.get("/projects/{project_id}/members", response_model=list[Member])
def members(
    project_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Member]:
    require_member(session, user, project_id)
    rows = session.scalars(
        select(ProjectMember).where(ProjectMember.project_id == project_id)
    ).all()
    people = [Member(id=r.user.id, name=r.user.name, role=r.role) for r in rows]
    return sorted(people, key=lambda p: p.name)
