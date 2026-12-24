from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import SessionToken, User


def utc_now() -> datetime:
    """Naive UTC, matching the naive `expires_at` column (always stored in UTC)."""
    return datetime.now(UTC).replace(tzinfo=None)


@dataclass(frozen=True)
class CurrentUser:
    id: int
    display_name: str
    roles: frozenset[str]


def get_current_user(request: Request, session: Session = Depends(get_session)) -> CurrentUser:
    token = request.cookies.get("session")
    row = (
        session.execute(
            select(User)
            .join(SessionToken, SessionToken.user_id == User.id)
            .where(SessionToken.token == token, SessionToken.expires_at > utc_now())
        ).scalar_one_or_none()
        if token
        else None
    )
    if row is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    roles = frozenset(r.strip() for r in row.roles.split(",") if r.strip())
    return CurrentUser(id=row.id, display_name=row.display_name, roles=roles)


def require_roles(*roles: str) -> Callable[..., CurrentUser]:
    def dependency(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.roles.intersection(roles):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not allowed")
        return user

    return dependency


TEACHER_OR_ADMIN = require_roles("teacher", "admin")
