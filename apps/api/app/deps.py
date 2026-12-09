from fastapi import Cookie, Depends

from app.db import get_session
from app.models import User
from app.services import auth as service


def current_user(
    session: str | None = Cookie(default=None), db=Depends(get_session)
) -> User:
    return service.user_for_session(db, session)


def require_verified_customer(user: User = Depends(current_user)) -> User:
    if user.email_verified_at is None:
        raise service.err(403, "email_not_verified")
    return user
