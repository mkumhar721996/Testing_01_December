from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import MenuCategory, MenuItem, OptionChoice, OptionGroup

_SIZE = (
    "Size",
    "single",
    True,
    [("Small, 9 in", 0), ("Medium, 12 in", 300), ("Large, 15 in", 600)],
)
_CRUST = ("Crust", "single", True, [("Classic", 0), ("Gluten-free", 250)])
_PORTION = ("Portion", "single", True, [("Regular", 0), ("Large", 400)])
_DRINK_SIZE = ("Size", "single", True, [("Regular, 330 ml", 0), ("Large, 500 ml", 150)])


def _extras(*choices: tuple[str, int]):
    return ("Add-ons", "multi", False, list(choices))


_MOZZ = ("Extra mozzarella", 150)

# (category, [(name, description, price_cents, sold_out, option groups)])
_MENU = [
    (
        "Starters",
        [
            (
                "Tomato bruschetta",
                "Grilled sourdough, vine tomatoes, basil, olive oil.",
                750,
                False,
                [],
            ),
            ("Garlic bread", "Baked with parsley butter.", 500, False, []),
            ("Mushroom arancini", "Four crisp risotto balls with truffle mayo.", 850, True, []),
        ],
    ),
    (
        "Pizzas",
        [
            (
                "Margherita pizza",
                "Tomato, fior di latte, basil.",
                1200,
                False,
                [_SIZE, _CRUST, _extras(_MOZZ, ("Black olives", 100), ("Chilli oil", 50))],
            ),
            (
                "Funghi pizza",
                "Roasted mushrooms, mozzarella, thyme, garlic oil.",
                1300,
                False,
                [_SIZE, _extras(_MOZZ, ("Chilli oil", 50))],
            ),
            (
                "Quattro formaggi pizza",
                "Mozzarella, gorgonzola, fontina, parmesan.",
                1500,
                False,
                [_SIZE, _CRUST],
            ),
            (
                "Diavola pizza",
                "Spicy salami, tomato, mozzarella, chilli.",
                1400,
                False,
                [_SIZE, _extras(_MOZZ, ("Hot honey drizzle", 100))],
            ),
        ],
    ),
    (
        "Pasta",
        [
            (
                "Spaghetti carbonara",
                "Guanciale, pecorino, egg yolk, black pepper.",
                1500,
                False,
                [],
            ),
            (
                "Trofie al pesto",
                "Basil pesto, green beans, potato, pine nuts.",
                1350,
                False,
                [_PORTION],
            ),
            ("Penne arrabbiata", "Tomato, garlic, dried chilli, parsley.", 1200, False, []),
            (
                "Lasagne al forno",
                "Slow-cooked beef ragù, béchamel, parmesan.",
                1400,
                False,
                [_PORTION],
            ),
        ],
    ),
    (
        "Desserts",
        [
            ("Tiramisu", "Espresso-soaked sponge, mascarpone, cocoa.", 700, False, []),
            ("Panna cotta", "Vanilla cream with berry compote.", 650, True, []),
        ],
    ),
    (
        "Drinks",
        [
            ("Sicilian lemonade", "Fresh lemon, sparkling water.", 350, False, [_DRINK_SIZE]),
            ("Sparkling water", "750 ml bottle.", 400, False, []),
        ],
    ),
]


def seed_sample_menu(session: Session) -> None:
    """Insert the sample menu, only when no category exists yet."""
    if session.scalar(select(MenuCategory.id).limit(1)) is not None:
        return
    for c_pos, (cat_name, items) in enumerate(_MENU, start=1):
        category = MenuCategory(name=cat_name, position=c_pos)
        session.add(category)
        session.flush()
        for i_pos, (name, desc, price, sold_out, groups) in enumerate(items, start=1):
            item = MenuItem(
                category_id=category.id,
                name=name,
                description=desc,
                price_cents=price,
                sold_out=sold_out,
                position=i_pos,
            )
            session.add(item)
            session.flush()
            for g_pos, (label, kind, required, choices) in enumerate(groups, start=1):
                group = OptionGroup(
                    item_id=item.id, label=label, kind=kind, required=required, position=g_pos
                )
                session.add(group)
                session.flush()
                session.add_all(
                    OptionChoice(group_id=group.id, label=cl, price_delta_cents=d, position=n)
                    for n, (cl, d) in enumerate(choices, start=1)
                )
    session.commit()
