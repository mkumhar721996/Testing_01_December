from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.menu_search import search_items
from app.models import MenuCategory, MenuItem

router = APIRouter(prefix="/api/menu")

PAGE_SIZE = 50


@router.get("/items")
def list_items(
    session: Annotated[Session, Depends(get_session)],
    category: int | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
) -> dict[str, list[dict[str, object]]]:
    stmt = select(MenuItem)
    if category is not None:
        stmt = stmt.where(MenuItem.category_id == category)
    stmt = search_items(stmt, q).order_by(MenuItem.category_id, MenuItem.id).limit(PAGE_SIZE)
    return {
        "items": [
            {
                "id": i.id,
                "category_id": i.category_id,
                "name": i.name,
                "description": i.description,
            }
            for i in session.scalars(stmt)
        ]
    }


@router.get("/categories")
def list_categories(
    session: Annotated[Session, Depends(get_session)],
) -> dict[str, list[dict[str, object]]]:
    rows = session.scalars(select(MenuCategory).order_by(MenuCategory.id))
    return {"categories": [{"id": c.id, "name": c.name} for c in rows]}
