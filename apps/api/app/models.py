from datetime import datetime

from sqlalchemy import JSON, DateTime, Float, Integer, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class MarketSnapshot(Base):
    """Single row: the time of the last market close the stored prices reflect."""

    __tablename__ = "market_snapshot"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    as_of: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MarketIndex(Base):
    __tablename__ = "market_index"

    symbol: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    level: Mapped[float] = mapped_column(Float)
    change_pct: Mapped[float] = mapped_column(Float)
    sort_order: Mapped[int] = mapped_column(Integer)


class WatchlistTicker(Base):
    __tablename__ = "watchlist_ticker"

    symbol: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    price: Mapped[float] = mapped_column(Float)
    change_pct: Mapped[float] = mapped_column(Float)
    currency: Mapped[str] = mapped_column(String)
    sort_order: Mapped[int] = mapped_column(Integer)
    # {"1D": [{"label": "09:30", "price": 189.1}, ...], "1W": [...], "1M": [...], "1Y": [...]}
    series: Mapped[dict] = mapped_column(JSON)
