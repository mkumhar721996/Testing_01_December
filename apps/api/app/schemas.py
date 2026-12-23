from datetime import datetime

from pydantic import BaseModel


class IndexOut(BaseModel):
    symbol: str
    name: str
    level: float
    change_pct: float


class SeriesPoint(BaseModel):
    label: str
    price: float


class TickerOut(BaseModel):
    symbol: str
    name: str
    price: float
    change_pct: float
    currency: str
    series: dict[str, list[SeriesPoint]]


class MarketDataOut(BaseModel):
    as_of: datetime | None
    indices: list[IndexOut]
    watchlist: list[TickerOut]
