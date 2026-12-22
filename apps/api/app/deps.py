from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.db import get_session
from app.models import UserAccount
from app.services.auth import SessionError, resolve_session


def current_user(
    db: Annotated[Session, Depends(get_session)],
    clock: Annotated[Clock, Depends(get_clock)],
    session: Annotated[str | None, Cookie()] = None,
) -> UserAccount:
    try:
        return resolve_session(db, clock, session)
    except SessionError as error:
        raise HTTPException(status_code=401, detail={"code": error.code}) from error
