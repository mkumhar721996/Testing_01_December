import enum
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from app.config import settings


class Role(enum.StrEnum):
    customer = "customer"
    staff = "staff"
    admin = "admin"


def get_current_role(request: Request) -> Role | None:
    """Seam for the Accounts epic: no sessions exist yet, so callers are anonymous.

    With AUTH_DEV_ROLE_HEADER on (development only) the X-Dev-Role header names the role.
    """
    if settings.auth_dev_role_header:
        try:
            return Role(request.headers.get("X-Dev-Role", ""))
        except ValueError:
            return None
    return None


def require_staff(role: Annotated[Role | None, Depends(get_current_role)]) -> Role:
    if role is None:
        raise HTTPException(status_code=401, detail={"code": "not_signed_in"})
    if role is Role.customer:
        raise HTTPException(status_code=403, detail={"code": "staff_only"})
    return role
