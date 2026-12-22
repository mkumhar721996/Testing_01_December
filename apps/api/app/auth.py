from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Employee


def get_current_employee(session: Annotated[Session, Depends(get_session)]) -> Employee:
    """Resolve the signed-in employee.

    Sessions belong to the Sign-in and Roles epic; until it lands no one can be
    resolved, so every caller is rejected. Tests override this dependency.
    """
    raise HTTPException(status_code=401, detail="Not signed in")
