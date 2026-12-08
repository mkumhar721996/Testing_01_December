from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.db import get_session
from app.models import MenuCategory

router = APIRouter()


class MenuItemOut(BaseModel):
    id: int
    name: str
    description: str
    price_cents: int
    photo_url: str | None
    available: bool


class MenuCategoryOut(BaseModel):
    id: int
    name: str
    items: list[MenuItemOut]


class MenuResponse(BaseModel):
    currency: str
    categories: list[MenuCategoryOut]


@router.get("/menu", response_model=MenuResponse)
def get_menu(session: Annotated[Session, Depends(get_session)]) -> MenuResponse:
    categories = session.scalars(
        select(MenuCategory)
        .options(selectinload(MenuCategory.items))
        .order_by(MenuCategory.sort_order, MenuCategory.id)
    ).all()
    return MenuResponse(
        currency=settings.menu_currency,
        categories=[
            MenuCategoryOut(
                id=category.id,
                name=category.name,
                items=[
                    MenuItemOut(
                        id=item.id,
                        name=item.name,
                        description=item.description,
                        price_cents=item.price_cents,
                        photo_url=item.photo_url,
                        available=item.is_available,
                    )
                    for item in category.items
                ],
            )
            for category in categories
            if category.items
        ],
    )
