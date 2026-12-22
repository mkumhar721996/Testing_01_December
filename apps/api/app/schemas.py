from typing import Literal

from pydantic import BaseModel


class MenuSearchResult(BaseModel):
    id: int
    name: str
    description: str
    price_cents: int
    photo_url: str | None
    available: bool
    category: str
    matched_in: Literal["name", "description"]
