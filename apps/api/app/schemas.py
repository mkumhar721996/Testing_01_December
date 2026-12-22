from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, StringConstraints, model_validator

from app.models import OptionKind

# Prices travel as decimal strings: no float rounding ("4.995" is refused, "0.01" is kept).
Money = Annotated[Decimal, PlainSerializer(lambda v: f"{v:.2f}", return_type=str)]
PriceIn = Annotated[Decimal, Field(gt=0, max_digits=8, decimal_places=2)]
PriceChangeIn = Annotated[Decimal, Field(max_digits=8, decimal_places=2)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class _Patch(_In):
    """A field may be left out, but none of them accepts an explicit null."""

    @model_validator(mode="after")
    def _no_explicit_null(self):
        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class CategoryIn(_In):
    name: Name


class CategoryPatch(_Patch):
    name: Name | None = None
    hidden: bool | None = None


class OptionIn(_In):
    kind: OptionKind
    label: Name
    price_change: PriceChangeIn = Decimal(0)


class ItemIn(_In):
    category_id: int
    name: Name
    description: Annotated[str, Field(max_length=500)] = ""
    price: PriceIn
    sold_out: bool = False
    hidden: bool = False
    options: list[OptionIn] = []


class ItemPatch(_Patch):
    category_id: int | None = None
    name: Name | None = None
    description: Annotated[str, Field(max_length=500)] | None = None
    price: PriceIn | None = None
    sold_out: bool | None = None
    hidden: bool | None = None
    options: list[OptionIn] | None = None


class _Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class OptionOut(_Out):
    kind: OptionKind
    label: str
    price_change: Money


class ItemOut(_Out):
    id: int
    category_id: int
    name: str
    description: str
    price: Money
    sold_out: bool
    options: list[OptionOut]


class StaffItemOut(ItemOut):
    hidden: bool


class CategoryOut(_Out):
    id: int
    name: str
    hidden: bool
    item_count: int = 0


class PublicCategory(_Out):
    id: int
    name: str


class StaffMenuPage(BaseModel):
    categories: list[CategoryOut]
    items: list[StaffItemOut]
    total_items: int
    item_limit: int
    sample_replaced: bool
    limit: int
    offset: int


class CustomerMenuPage(BaseModel):
    categories: list[PublicCategory]
    items: list[ItemOut]
    total: int
    limit: int
    offset: int
