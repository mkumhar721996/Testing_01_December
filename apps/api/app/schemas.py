from pydantic import BaseModel, ConfigDict


class SizeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    price_cents: int


class AddonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    price_cents: int


class RemovalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class ItemDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    description: str
    photo_url: str | None
    base_price_cents: int
    currency: str
    available: bool
    sizes: list[SizeOut]
    addons: list[AddonOut]
    removals: list[RemovalOut]
