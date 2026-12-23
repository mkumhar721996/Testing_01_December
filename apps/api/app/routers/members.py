import logging
import re
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.deps import current_member
from app.mailer import Mailer, get_mailer
from app.models import SetPasswordToken, TeamMember
from app.security import new_token

log = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/members", tags=["members"], dependencies=[Depends(current_member)]
)

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class CreateMemberBody(BaseModel):
    name: str
    email: str

    @field_validator("name")
    @classmethod
    def name_present(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Enter a name.")
        return value

    @field_validator("email")
    @classmethod
    def email_valid(cls, value: str) -> str:
        value = value.strip().lower()
        if not _EMAIL.match(value):
            raise ValueError("Enter a valid email address.")
        return value


class MemberOut(BaseModel):
    id: str
    name: str
    email: str
    created_at: datetime
    status: str


def _out(member: TeamMember) -> MemberOut:
    return MemberOut(
        id=member.id,
        name=member.name,
        email=member.email,
        created_at=member.created_at,
        status="Active" if member.password_hash else "Invited",
    )


@router.get("", response_model=list[MemberOut])
def list_members(session: Annotated[Session, Depends(get_session)]) -> list[MemberOut]:
    rows = session.scalars(select(TeamMember).order_by(TeamMember.created_at, TeamMember.name))
    return [_out(m) for m in rows]


@router.post("", status_code=201, response_model=MemberOut)
def create_member(
    body: CreateMemberBody,
    session: Annotated[Session, Depends(get_session)],
    mailer: Annotated[Mailer, Depends(get_mailer)],
) -> MemberOut:
    if session.scalar(select(TeamMember).where(TeamMember.email == body.email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    member = TeamMember(name=body.name, email=body.email)
    session.add(member)
    try:
        session.flush()
    except IntegrityError as err:
        session.rollback()
        raise HTTPException(
            status_code=409, detail="An account with this email already exists."
        ) from err
    raw, digest = new_token()
    ttl = timedelta(hours=settings.set_password_ttl_hours)
    session.add(
        SetPasswordToken(
            token_hash=digest, member_id=member.id, expires_at=datetime.now(UTC) + ttl
        )
    )
    try:
        mailer(member.email, member.name, f"{settings.web_base_url}/set-password?token={raw}")
    except Exception as err:
        log.exception("Sending the set-password email failed")
        session.rollback()
        raise HTTPException(
            status_code=502, detail="Nothing was saved and no email was sent."
        ) from err
    session.commit()
    return _out(member)
