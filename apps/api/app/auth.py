from datetime import UTC, datetime

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import AuthSession, User


def utc_now() -> datetime:
    """Naive UTC, matching the naive `expires_at` column."""
    return datetime.now(UTC).replace(tzinfo=None)


def get_current_user(request: Request, session: Session = Depends(get_session)) -> User:
    token = request.cookies.get("session")
    if token:
        auth_session = session.get(AuthSession, token)
        if auth_session is not None and auth_session.expires_at > utc_now():
            user = session.get(User, auth_session.user_id)
            if user is not None:
                return user
    raise HTTPException(status_code=401, detail="Not signed in")


def require_hr(user: User = Depends(get_current_user)) -> User:
    if user.role != "hr":
        raise HTTPException(status_code=403, detail="HR role required")
    return user
