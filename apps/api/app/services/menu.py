from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models import CartItem, Category, Item, ItemOption, MenuSettings
from app.schemas import (
    CategoryIn,
    CategoryOut,
    CategoryPatch,
    CustomerMenuPage,
    ItemIn,
    ItemOut,
    ItemPatch,
    OptionIn,
    PublicCategory,
    StaffItemOut,
    StaffMenuPage,
)


class MenuError(Exception):
    code = "menu_error"


class MenuFull(MenuError):
    code = "menu_full"


class CategoryNotEmpty(MenuError):
    code = "category_not_empty"


class DuplicateCategory(MenuError):
    code = "duplicate_category"


class NotFound(MenuError):
    code = "not_found"


def _options(options: list[OptionIn]) -> list[ItemOption]:
    return [ItemOption(kind=o.kind, label=o.label, price_change=o.price_change) for o in options]


def _category(session: Session, category_id: int) -> Category:
    category = session.get(Category, category_id)
    if category is None:
        raise NotFound
    return category


def _item(session: Session, item_id: int) -> Item:
    item = session.get(Item, item_id)
    if item is None:
        raise NotFound
    return item


def _commit_category(session: Session) -> None:
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise DuplicateCategory from None


MENU_ITEM_LOCK_KEY = 46_500


def create_category(session: Session, data: CategoryIn) -> Category:
    position = session.scalar(select(func.coalesce(func.max(Category.position), -1) + 1))
    category = Category(name=data.name, position=position)
    session.add(category)
    _commit_category(session)
    return category


def update_category(session: Session, category_id: int, data: CategoryPatch) -> Category:
    category = _category(session, category_id)
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(category, field, value)
    _commit_category(session)
    return category


def delete_category(session: Session, category_id: int) -> None:
    category = _category(session, category_id)
    if session.scalar(select(func.count(Item.id)).where(Item.category_id == category_id)):
        raise CategoryNotEmpty
    session.delete(category)
    session.commit()


def create_item(session: Session, data: ItemIn, limit: int) -> Item:
    # Serialise adds so two concurrent ones cannot both pass at limit - 1. The advisory
    # lock does not depend on the settings row existing; SQLite has no concurrent writers.
    if session.get_bind().dialect.name == "postgresql":
        session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": MENU_ITEM_LOCK_KEY})
    _category(session, data.category_id)
    if session.scalar(select(func.count(Item.id))) >= limit:
        session.rollback()
        raise MenuFull
    item = Item(**data.model_dump(exclude={"options"}), options=_options(data.options))
    session.add(item)
    session.commit()
    return item


def update_item(session: Session, item_id: int, data: ItemPatch) -> Item:
    item = _item(session, item_id)
    changes = data.model_dump(exclude_none=True, exclude={"options"})
    if "category_id" in changes:
        _category(session, changes["category_id"])
    for field, value in changes.items():
        setattr(item, field, value)
    if data.options is not None:
        item.options = _options(data.options)
    session.commit()
    return item


def delete_item(session: Session, item_id: int) -> None:
    item = _item(session, item_id)
    session.execute(delete(CartItem).where(CartItem.item_id == item_id))
    session.delete(item)
    session.commit()


def replace_sample_menu(session: Session) -> None:
    sample_ids = select(Item.id).where(Item.is_sample)
    session.execute(delete(CartItem).where(CartItem.item_id.in_(sample_ids)))
    session.execute(delete(ItemOption).where(ItemOption.item_id.in_(sample_ids)))
    session.execute(delete(Item).where(Item.is_sample))
    has_items = select(Item.id).where(Item.category_id == Category.id).exists()
    session.execute(delete(Category).where(Category.is_sample, ~has_items))
    session.execute(Category.__table__.update().where(Category.is_sample).values(is_sample=False))
    settings_row = session.get(MenuSettings, 1)
    if settings_row is None:
        session.add(MenuSettings(id=1, sample_replaced=True))
    else:
        settings_row.sample_replaced = True
    session.commit()


def _ordered_items():
    return (
        select(Item)
        .join(Category)
        .options(selectinload(Item.options))
        .order_by(Category.position, Category.id, Item.id)
    )


def staff_page(session: Session, limit: int, offset: int, item_limit: int) -> StaffMenuPage:
    rows = session.execute(select(Item.category_id, func.count(Item.id)).group_by(Item.category_id))
    counts = {category_id: n for category_id, n in rows.all()}
    categories = session.scalars(select(Category).order_by(Category.position, Category.id))
    settings_row = session.get(MenuSettings, 1)
    items = session.scalars(_ordered_items().limit(limit).offset(offset))
    return StaffMenuPage(
        categories=[
            CategoryOut(id=c.id, name=c.name, hidden=c.hidden, item_count=counts.get(c.id, 0))
            for c in categories
        ],
        items=[StaffItemOut.model_validate(i) for i in items],
        total_items=sum(counts.values()),
        item_limit=item_limit,
        sample_replaced=bool(settings_row and settings_row.sample_replaced),
        limit=limit,
        offset=offset,
    )


def customer_page(session: Session, limit: int, offset: int) -> CustomerMenuPage:
    visible = (~Category.hidden) & (~Item.hidden)
    total = session.scalar(select(func.count(Item.id)).join(Category).where(visible))
    items = session.scalars(_ordered_items().where(visible).limit(limit).offset(offset))
    categories = session.scalars(
        select(Category).where(~Category.hidden).order_by(Category.position, Category.id)
    )
    return CustomerMenuPage(
        categories=[PublicCategory.model_validate(c) for c in categories],
        items=[ItemOut.model_validate(i) for i in items],
        total=total,
        limit=limit,
        offset=offset,
    )
