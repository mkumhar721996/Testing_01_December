from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import ProjectMember, User


def get_current_user(
    x_user_id: int | None = Header(default=None), session: Session = Depends(get_session)
) -> User:
    """Temporary stand-in for sign-in: the caller is named by the X-User-Id header.

    The Access epic replaces this dependency with real authentication.
    """
    user = session.get(User, x_user_id) if x_user_id is not None else None
    if user is None:
        raise HTTPException(status_code=401, detail="Unknown caller")
    return user


def require_member(session: Session, user: User, project_id: int) -> ProjectMember:
    """Return the caller's membership, or 404 so a project's existence is not revealed."""
    member = session.get(ProjectMember, (project_id, user.id))
    if member is None:
        raise HTTPException(status_code=404, detail="Not found")
    return member
