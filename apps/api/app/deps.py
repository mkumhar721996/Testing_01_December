from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import AuthSession, TeamMember
from app.security import hash_token

SESSION_COOKIE = "session"


def utc(value: datetime) -> datetime:
    """SQLite returns naive datetimes; treat them as UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def current_member(
    request: Request, session: Annotated[Session, Depends(get_session)]
) -> TeamMember:
    """The signed-in member. No role check: every member has the same access."""
    raw = request.cookies.get(SESSION_COOKIE)
    if raw:
        row = session.get(AuthSession, hash_token(raw))
        if row and utc(row.expires_at) > datetime.now(UTC):
            member = session.get(TeamMember, row.member_id)
            if member:
                return member
    raise HTTPException(status_code=401, detail="Sign in to continue.")
