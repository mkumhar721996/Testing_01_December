from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base
from app.models import MenuCategory, MenuItem
from app.seed import seed_sample_menu


def test_seed_is_idempotent():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine)() as s:
        seed_sample_menu(s)
        seed_sample_menu(s)
        assert s.query(MenuCategory).count() == 5
        assert s.query(MenuItem).filter_by(sold_out=True).count() == 2
