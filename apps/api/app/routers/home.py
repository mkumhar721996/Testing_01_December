from typing import Annotated

from fastapi import APIRouter, Depends

from app.deps import current_user
from app.models import UserAccount

router = APIRouter(prefix="/api")

_VIEWS = {"employee": "employee", "manager": "manager"}


@router.get("/home")
def home(user: Annotated[UserAccount, Depends(current_user)]) -> dict[str, str]:
    return {"role": user.role, "view": _VIEWS.get(user.role, "admin")}
