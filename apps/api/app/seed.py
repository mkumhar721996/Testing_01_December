"""Load a sample menu for local use: `uv run python -m app.seed`.

Does nothing when any category already exists.
"""

from sqlalchemy import select

from app.db import SessionLocal, create_tables
from app.models import MenuCategory, MenuItem

# (category, [(name, description, price_cents, photo_url, is_available)])
SAMPLE_MENU = [
    (
        "Starters",
        [
            (
                "Burrata with roasted tomatoes",
                "Creamy burrata, slow-roasted tomatoes, basil oil and grilled sourdough.",
                1150,
                "https://placehold.co/192x192?text=Burrata",
                True,
            ),
            ("Soup of the day", "Served with a bread roll.", 750, None, True),
        ],
    ),
    (
        "Mains",
        [
            (
                "Margherita pizza",
                "San Marzano tomato, fior di latte and fresh basil.",
                1300,
                "https://placehold.co/192x192?text=Pizza",
                True,
            ),
            (
                "Slow-braised beef ragù",
                "Pappardelle with beef braised for six hours and aged pecorino.",
                1750,
                "https://placehold.co/192x192?text=Ragu",
                False,
            ),
        ],
    ),
    ("Seasonal specials", []),
]


def seed() -> bool:
    create_tables()
    with SessionLocal() as session:
        if session.scalar(select(MenuCategory.id).limit(1)) is not None:
            return False
        for cat_order, (cat_name, items) in enumerate(SAMPLE_MENU):
            category = MenuCategory(name=cat_name, sort_order=cat_order)
            for item_order, (name, desc, cents, photo, available) in enumerate(items):
                category.items.append(
                    MenuItem(
                        name=name,
                        description=desc,
                        price_cents=cents,
                        photo_url=photo,
                        is_available=available,
                        sort_order=item_order,
                    )
                )
            session.add(category)
        session.commit()
        return True


if __name__ == "__main__":
    print("Seeded sample menu." if seed() else "Menu already has categories; nothing to do.")
