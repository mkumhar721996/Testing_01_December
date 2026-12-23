from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import TeamMember
from app.security import hash_password


def seed_first_member(session: Session) -> None:
    """Create the first account from BOOTSTRAP_* settings; does nothing when it exists."""
    email = settings.bootstrap_email.strip().lower()
    if not email or not settings.bootstrap_password:
        return
    if session.scalar(select(TeamMember).where(TeamMember.email == email)):
        return
    session.add(
        TeamMember(
            name=settings.bootstrap_name or email,
            email=email,
            password_hash=hash_password(settings.bootstrap_password),
        )
    )
    session.commit()
