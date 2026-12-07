from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Defect, DefectHistory, ProjectMember, User


def remove_member(session: Session, project_id: int, user_id: int, actor_id: int) -> None:
    """Remove a member and clear them as owner of the project's defects, in one transaction."""
    member = session.get(ProjectMember, (project_id, user_id))
    if member is None:
        return
    name = session.get(User, user_id).name
    owned = session.scalars(
        select(Defect).where(Defect.project_id == project_id, Defect.assignee_id == user_id)
    ).all()
    for defect in owned:
        defect.assignee_id = None
        session.add(
            DefectHistory(
                defect_id=defect.id,
                actor_id=actor_id,
                field="assignee",
                old_value=name,
                text=f"{name} removed from the project; owner cleared",
            )
        )
    session.delete(member)
    session.commit()
