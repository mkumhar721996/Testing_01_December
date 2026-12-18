import enum
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class OptionKind(enum.StrEnum):
    size = "size"
    add_on = "add_on"
    required_choice = "required_choice"


class MenuSettings(Base):
    """Single row (id=1): its presence marks the sample menu as seeded."""

    __tablename__ = "menu_settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    sample_replaced: Mapped[bool] = mapped_column(Boolean, default=False)


class Category(Base):
    __tablename__ = "menu_category"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    position: Mapped[int] = mapped_column(Integer, default=0)

    items: Mapped[list["Item"]] = relationship(back_populates="category")


Index("uq_menu_category_name", func.lower(Category.name), unique=True)


class Item(Base):
    __tablename__ = "menu_item"

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("menu_category.id"))
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500), default="")
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    sold_out: Mapped[bool] = mapped_column(Boolean, default=False)
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(UTC))

    category: Mapped[Category] = relationship(back_populates="items")
    options: Mapped[list["ItemOption"]] = relationship(
        back_populates="item",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="ItemOption.id",
    )


class ItemOption(Base):
    __tablename__ = "menu_item_option"

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("menu_item.id", ondelete="CASCADE"))
    kind: Mapped[OptionKind] = mapped_column(Enum(OptionKind, name="option_kind"))
    label: Mapped[str] = mapped_column(String(120))
    price_change: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal(0))

    item: Mapped[Item] = relationship(back_populates="options")


class CartItem(Base):
    """Minimal cart row so deleting a menu item can remove it from carts."""

    __tablename__ = "cart_item"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[str] = mapped_column(String(64), index=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("menu_item.id", ondelete="CASCADE"))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
