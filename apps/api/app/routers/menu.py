from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.db import get_session
from app.models import Item
from app.schemas import ItemDetailOut

router = APIRouter(prefix="/menu")


@router.get("/items/{item_id}", response_model=ItemDetailOut)
def get_item(item_id: int, session: Session = Depends(get_session)) -> ItemDetailOut:
    item = session.scalars(
        select(Item)
        .where(Item.id == item_id)
        .options(
            selectinload(Item.sizes),
            selectinload(Item.addons),
            selectinload(Item.removals),
        )
    ).one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    out = ItemDetailOut.model_validate(
        {
            "id": item.id,
            "name": item.name,
            "category": item.category,
            "description": item.description,
            "photo_url": item.photo_url,
            "base_price_cents": item.base_price_cents,
            "currency": settings.currency,
            "available": item.available,
            "sizes": item.sizes,
            "addons": item.addons,
            "removals": item.removals,
        }
    )
    return out
