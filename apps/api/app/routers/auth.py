from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.deps import SESSION_COOKIE, current_member, utc
from app.models import AuthSession, SetPasswordToken, TeamMember
from app.security import hash_password, hash_token, new_token, validate_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

SIGN_IN_REFUSED = "We couldn't sign you in. Check your email and password and try again."


class SignInBody(BaseModel):
    email: str
    password: str


class SetPasswordBody(BaseModel):
    token: str
    password: str


class MemberOut(BaseModel):
    id: str
    name: str
    email: str


@router.post("/sign-in", response_model=MemberOut)
def sign_in(
    body: SignInBody, response: Response, session: Annotated[Session, Depends(get_session)]
) -> TeamMember:
    member = session.scalar(
        select(TeamMember).where(TeamMember.email == body.email.strip().lower())
    )
    ok = verify_password(body.password, member.password_hash if member else None)
    if not member or not ok:
        raise HTTPException(status_code=401, detail=SIGN_IN_REFUSED)
    raw, digest = new_token()
    ttl = timedelta(hours=settings.session_ttl_hours)
    session.add(
        AuthSession(token_hash=digest, member_id=member.id, expires_at=datetime.now(UTC) + ttl)
    )
    session.commit()
    response.set_cookie(
        SESSION_COOKIE,
        raw,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )
    return member


@router.post("/sign-out", status_code=204)
def sign_out(request: Request, session: Annotated[Session, Depends(get_session)]) -> Response:
    raw = request.cookies.get(SESSION_COOKIE)
    row = session.get(AuthSession, hash_token(raw)) if raw else None
    if row:
        session.delete(row)
        session.commit()
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return response


@router.get("/me", response_model=MemberOut)
def me(member: Annotated[TeamMember, Depends(current_member)]) -> TeamMember:
    return member


@router.post("/set-password", status_code=204)
def set_password(
    body: SetPasswordBody, session: Annotated[Session, Depends(get_session)]
) -> Response:
    invalid = HTTPException(
        status_code=400, detail="This link has expired or was already used."
    )
    row = session.get(SetPasswordToken, hash_token(body.token))
    if not row or row.used_at or utc(row.expires_at) <= datetime.now(UTC):
        raise invalid
    try:
        validate_password(body.password)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err
    # Claim the token atomically so two concurrent requests cannot both use it.
    claimed = session.execute(
        update(SetPasswordToken)
        .where(SetPasswordToken.token_hash == row.token_hash, SetPasswordToken.used_at.is_(None))
        .values(used_at=datetime.now(UTC))
    )
    if claimed.rowcount != 1:
        session.rollback()
        raise invalid
    member = session.get(TeamMember, row.member_id)
    member.password_hash = hash_password(body.password)
    session.commit()
    return Response(status_code=204)
