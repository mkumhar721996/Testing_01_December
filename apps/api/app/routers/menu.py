from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.db import get_session
from app.schemas import CustomerMenuPage
from app.services import menu

router = APIRouter(tags=["menu"])


@router.get("/menu")
def customer_menu(
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=50)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> CustomerMenuPage:
    # Staff changes must show on the next load, so the browser always revalidates.
    response.headers["Cache-Control"] = "no-cache"
    return menu.customer_page(session, limit, offset)
