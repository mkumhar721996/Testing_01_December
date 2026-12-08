"""Create the menu tables and seed a sample menu: ``python -m app.init_db``."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal, engine
from app.models import Base, Category, MenuItem

# (name, description, price in cents, available); photos are supplied later via photo_url.
SAMPLE_MENU: dict[str, list[tuple[str, str, int, bool]]] = {
    "Starters": [
        (
            "Burrata with roasted tomatoes",
            "Creamy burrata, slow-roasted tomatoes, basil oil and grilled sourdough.",
            1150,
            True,
        ),
        ("Crispy calamari", "Lightly floured squid with lemon aioli.", 1000, True),
        (
            "Chicken Caesar Salad",
            "Grilled chicken, romaine, shaved parmesan and anchovy dressing.",
            1250,
            True,
        ),
        ("Soup of the day", "Ask staff in the restaurant; served with a bread roll.", 750, True),
    ],
    "Mains": [
        (
            "Margherita pizza",
            "San Marzano tomato, fior di latte and fresh basil on a 48-hour dough.",
            1300,
            True,
        ),
        (
            "Slow-braised beef ragù",
            "Pappardelle with beef braised for six hours and aged pecorino.",
            1750,
            False,
        ),
        ("Grilled sea bass", "Fillet with charred fennel, capers and salsa verde.", 2100, True),
        ("Wild mushroom risotto", "Carnaroli rice, porcini and thyme. Vegetarian.", 1500, True),
    ],
    "Desserts": [
        ("Tiramisu", "Espresso-soaked sponge, mascarpone and cocoa.", 800, False),
        ("Lemon sorbet", "Made in house, served with a shortbread biscuit.", 600, False),
    ],
    "Drinks": [
        ("Fresh lemonade", "Pressed to order with mint.", 450, True),
        ("Sparkling water, 750 ml", "Chilled bottle for the table.", 400, True),
    ],
}


def seed(session: Session) -> None:
    """Insert the sample menu, only when no category exists yet."""
    if session.scalar(select(Category.id).limit(1)) is not None:
        return
    for category_order, (category_name, items) in enumerate(SAMPLE_MENU.items(), start=1):
        category = Category(name=category_name, sort_order=category_order)
        session.add(category)
        session.flush()
        for item_order, (name, description, price_cents, available) in enumerate(items, start=1):
            session.add(
                MenuItem(
                    category_id=category.id,
                    name=name,
                    description=description,
                    price_cents=price_cents,
                    photo_url=None,
                    available=available,
                    sort_order=item_order,
                )
            )
    session.commit()


def main() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        seed(session)


if __name__ == "__main__":
    main()
