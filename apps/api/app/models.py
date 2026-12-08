from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Item(Base):
    __tablename__ = "items"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    photo_url: Mapped[str | None] = mapped_column(String(500), default=None)
    base_price_cents: Mapped[int]
    available: Mapped[bool] = mapped_column(default=True)

    sizes: Mapped[list["ItemSize"]] = relationship(order_by="ItemSize.id")
    addons: Mapped[list["ItemAddon"]] = relationship(order_by="ItemAddon.id")
    removals: Mapped[list["ItemRemoval"]] = relationship(order_by="ItemRemoval.id")


class ItemSize(Base):
    __tablename__ = "item_sizes"

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    # The size's own full price; it replaces the item's base price.
    price_cents: Mapped[int]


class ItemAddon(Base):
    __tablename__ = "item_addons"

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    price_cents: Mapped[int]


class ItemRemoval(Base):
    __tablename__ = "item_removals"

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
