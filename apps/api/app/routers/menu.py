from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Category, MenuItem
from app.schemas import MenuSearchResult

router = APIRouter()


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


@router.get("/menu/search")
def search_menu(
    session: Annotated[Session, Depends(get_session)],
    q: Annotated[str, Query(max_length=100)] = "",
) -> list[MenuSearchResult]:
    term = q.strip()
    if not term:
        return []
    pattern = f"%{_escape_like(term.lower())}%"
    in_name = func.lower(MenuItem.name).like(pattern, escape="\\")
    in_description = func.lower(MenuItem.description).like(pattern, escape="\\")
    rows = session.execute(
        select(MenuItem, Category.name, in_name)
        .join(Category, MenuItem.category_id == Category.id)
        .where(or_(in_name, in_description))
        .order_by(
            case((in_name, 0), else_=1),
            Category.sort_order,
            MenuItem.sort_order,
            MenuItem.name,
        )
    ).all()
    return [
        MenuSearchResult(
            id=item.id,
            name=item.name,
            description=item.description,
            price_cents=item.price_cents,
            photo_url=item.photo_url,
            available=item.available,
            category=category,
            matched_in="name" if by_name else "description",
        )
        for item, category, by_name in rows
    ]
