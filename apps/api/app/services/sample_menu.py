from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Category, Item, ItemOption, MenuSettings, OptionKind

S, A, R = OptionKind.size, OptionKind.add_on, OptionKind.required_choice

# (category, [(name, description, price, sold_out, [(kind, label, price_change)])])
SAMPLE = [
    (
        "Starters",
        [
            (
                "Tomato bruschetta",
                "Grilled sourdough, vine tomatoes, basil, olive oil.",
                "7.50",
                False,
                [],
            ),
            ("Mushroom arancini", "Four crisp risotto balls with truffle mayo.", "8.50", True, []),
        ],
    ),
    (
        "Pizzas",
        [
            (
                "Margherita pizza",
                "Tomato, fior di latte, basil.",
                "12.00",
                False,
                [
                    (S, "Small, 9 in", "0"),
                    (S, "Medium, 12 in", "3.00"),
                    (S, "Large, 15 in", "6.00"),
                    (R, "Gluten-free crust", "2.50"),
                    (A, "Extra mozzarella", "1.50"),
                ],
            ),
            (
                "Diavola pizza",
                "Spicy salami, tomato, mozzarella, chilli.",
                "14.00",
                False,
                [
                    (S, "Medium, 12 in", "3.00"),
                    (A, "Hot honey drizzle", "1.00"),
                ],
            ),
        ],
    ),
    (
        "Pasta",
        [
            (
                "Spaghetti carbonara",
                "Guanciale, pecorino, egg yolk, black pepper.",
                "15.00",
                False,
                [],
            ),
            (
                "Trofie al pesto",
                "Basil pesto, green beans, potato, pine nuts.",
                "13.50",
                False,
                [
                    (R, "Large portion", "4.00"),
                ],
            ),
        ],
    ),
    (
        "Desserts",
        [
            ("Tiramisu", "Espresso-soaked sponge, mascarpone, cocoa.", "7.00", False, []),
            ("Panna cotta", "Vanilla cream with berry compote.", "6.50", False, []),
        ],
    ),
    (
        "Drinks",
        [
            (
                "Sicilian lemonade",
                "Fresh lemon, sparkling water.",
                "3.50",
                False,
                [
                    (S, "Large, 500 ml", "1.50"),
                ],
            ),
            ("Sparkling water", "750 ml bottle.", "4.00", False, []),
        ],
    ),
    ("Specials", []),
]


def seed_sample_menu(session: Session) -> None:
    """Create the starting sample menu once; later calls leave the menu untouched."""
    if session.get(MenuSettings, 1) is not None:
        return
    session.add(MenuSettings(id=1, sample_replaced=False))
    for position, (cat_name, items) in enumerate(SAMPLE):
        category = Category(name=cat_name, is_sample=True, position=position)
        session.add(category)
        for name, description, price, sold_out, options in items:
            category.items.append(
                Item(
                    name=name,
                    description=description,
                    price=Decimal(price),
                    sold_out=sold_out,
                    is_sample=True,
                    options=[
                        ItemOption(kind=k, label=label, price_change=Decimal(pc))
                        for k, label, pc in options
                    ],
                )
            )
    session.commit()
