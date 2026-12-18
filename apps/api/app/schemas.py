from pydantic import BaseModel


class ChoiceOut(BaseModel):
    id: int
    label: str
    price_delta_cents: int


class OptionGroupOut(BaseModel):
    id: int
    label: str
    kind: str
    required: bool
    choices: list[ChoiceOut]


class ItemOut(BaseModel):
    id: int
    name: str
    description: str
    price_cents: int
    sold_out: bool
    option_groups: list[OptionGroupOut]


class CategoryOut(BaseModel):
    id: int
    name: str
    items: list[ItemOut]


class MenuOut(BaseModel):
    version: str
    total_items: int
    next_offset: int | None
    categories: list[CategoryOut]
