import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.facebook import FacebookLoginError, FacebookVerifier, get_facebook_verifier
from app.models import Session as LoginSession
from app.models import User

router = APIRouter()

SESSION_COOKIE = "session"


class FacebookLoginRequest(BaseModel):
    access_token: str


class UserOut(BaseModel):
    id: str
    name: str


@router.post("/auth/facebook")
def facebook_login(
    body: FacebookLoginRequest,
    response: Response,
    db: Annotated[Session, Depends(get_session)],
    verify: Annotated[FacebookVerifier, Depends(get_facebook_verifier)],
) -> UserOut:
    if not settings.facebook_app_id:
        raise HTTPException(status_code=503, detail="facebook_not_configured")
    try:
        profile = verify(body.access_token)
    except FacebookLoginError:
        raise HTTPException(status_code=401, detail="facebook_login_failed") from None

    user = db.scalar(select(User).where(User.facebook_id == profile.id))
    if user is None:
        user = User(facebook_id=profile.id, name=profile.name)
        db.add(user)
        db.flush()

    ttl = timedelta(hours=settings.session_ttl_hours)
    session_id = secrets.token_urlsafe(32)
    db.add(LoginSession(id=session_id, user_id=user.id, expires_at=datetime.now(UTC) + ttl))
    db.commit()

    response.set_cookie(
        SESSION_COOKIE,
        session_id,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite="lax",
    )
    return UserOut(id=user.id, name=user.name)
