from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Category, MenuItem


@pytest.fixture
def session_factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as session:
        starters = Category(name="Starters", sort_order=1)
        mains = Category(name="Mains", sort_order=2)
        desserts = Category(name="Desserts", sort_order=3)
        drinks = Category(name="Drinks", sort_order=4)
        session.add_all([starters, mains, desserts, drinks])
        session.flush()
        session.add_all(
            [
                MenuItem(
                    category_id=starters.id,
                    name="Chicken Caesar Salad",
                    description="Grilled chicken, romaine and parmesan.",
                    price_cents=1250,
                    photo_url="/photos/caesar.jpg",
                    available=True,
                    sort_order=1,
                ),
                MenuItem(
                    category_id=mains.id,
                    name="Margherita pizza",
                    description="San Marzano tomato and fresh basil.",
                    price_cents=1300,
                    photo_url=None,
                    available=True,
                    sort_order=1,
                ),
                MenuItem(
                    category_id=mains.id,
                    name="Slow-braised beef ragù",
                    description="Pappardelle with braised beef.",
                    price_cents=1750,
                    photo_url=None,
                    available=False,
                    sort_order=2,
                ),
                MenuItem(
                    category_id=desserts.id,
                    name="Lemon sorbet",
                    description="Made in house.",
                    price_cents=600,
                    photo_url=None,
                    available=False,
                    sort_order=1,
                ),
                MenuItem(
                    category_id=drinks.id,
                    name="Fresh lemonade",
                    description="Pressed to order with mint.",
                    price_cents=450,
                    photo_url=None,
                    available=True,
                    sort_order=1,
                ),
                MenuItem(
                    category_id=starters.id,
                    name="Crispy calamari",
                    description="Squid with lemon aioli.",
                    price_cents=1000,
                    photo_url=None,
                    available=True,
                    sort_order=2,
                ),
            ]
        )
        session.commit()
    return factory


@pytest.fixture
def client(session_factory: sessionmaker[Session]) -> Iterator[TestClient]:
    def override() -> Iterator[Session]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_session] = override
    yield TestClient(app)
    app.dependency_overrides.clear()
