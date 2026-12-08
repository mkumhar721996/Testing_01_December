"""Create the menu tables and insert the sample dishes. Safe to re-run.

Usage: python -m app.seed
"""

from sqlalchemy import select

from app.db import SessionLocal, engine
from app.models import Base, Item, ItemAddon, ItemRemoval, ItemSize


def _samples() -> list[Item]:
    return [
        Item(
            name="Margherita pizza",
            category="Pizza",
            description="San Marzano tomato, fresh mozzarella and basil on a thin, blistered crust.",
            base_price_cents=1300,
            available=True,
            sizes=[
                ItemSize(name="Small", price_cents=1100),
                ItemSize(name="Medium", price_cents=1300),
                ItemSize(name="Large", price_cents=1600),
            ],
            addons=[
                ItemAddon(name="Extra mozzarella", price_cents=200),
                ItemAddon(name="Spicy salami", price_cents=300),
                ItemAddon(name="Roasted peppers", price_cents=150),
            ],
            removals=[ItemRemoval(name="No basil"), ItemRemoval(name="No olive oil")],
        ),
        Item(
            name="Slow-braised beef ragu",
            category="Pasta",
            description="Beef braised for six hours with red wine and tomato, served over fresh pappardelle.",
            base_price_cents=1750,
            available=False,
            sizes=[
                ItemSize(name="Regular", price_cents=1750),
                ItemSize(name="Large", price_cents=2100),
            ],
            addons=[
                ItemAddon(name="Shaved parmesan", price_cents=200),
                ItemAddon(name="Garlic bread", price_cents=350),
            ],
            removals=[ItemRemoval(name="No parmesan"), ItemRemoval(name="No parsley")],
        ),
    ]


def seed() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        for item in _samples():
            exists = session.scalars(select(Item).where(Item.name == item.name)).first()
            if exists is None:
                session.add(item)
        session.commit()


if __name__ == "__main__":
    seed()
