from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException


@dataclass(frozen=True)
class Principal:
    employee_id: int
    is_hr: bool


def get_current_principal() -> Principal:
    """Identify the caller. Sign-in (STORY-038) will supply this; until then nobody is signed in."""
    raise HTTPException(status_code=401, detail="Sign in to continue.")


def require_hr(principal: Annotated[Principal, Depends(get_current_principal)]) -> Principal:
    if not principal.is_hr:
        raise HTTPException(status_code=403, detail="Only HR can do this.")
    return principal
