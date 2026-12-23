"""Seed the market data tables with sample data: `python -m app.seed_market_data`."""

import random
from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models import MarketIndex, MarketSnapshot, WatchlistTicker

# 4:00 pm New York time on 23 Dec (the last close).
AS_OF = datetime(2026, 12, 23, 16, 0, tzinfo=ZoneInfo("America/New_York"))

INDICES = [
    ("SPX", "S&P 500", 5412.30, 0.84),
    ("IXIC", "NASDAQ", 17108.55, 1.12),
    ("DJI", "Dow Jones", 39281.07, -0.21),
    ("VIX", "VIX", 14.62, -3.40),
    ("NIFTY", "Nifty 50", 22147.80, 0.67),
    ("QQQ", "QQQ", 462.18, 1.05),
]

_INR = {"RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "SBIN", "BHARTIARTL"}

TICKERS = [
    ("AAPL", "Apple", 189.84, 1.2),
    ("MSFT", "Microsoft", 415.10, 0.6),
    ("NVDA", "NVIDIA", 121.37, -0.9),
    ("TSLA", "Tesla", 174.02, -2.3),
    ("AMZN", "Amazon", 183.45, 0.9),
    ("GOOGL", "Alphabet", 172.60, 0.4),
    ("JPM", "JPMorgan Chase", 201.33, -0.3),
    ("XOM", "Exxon Mobil", 112.45, -1.8),
    ("AMD", "AMD", 158.27, 4.1),
    ("META", "Meta Platforms", 494.12, 2.7),
    ("RELIANCE", "Reliance Industries", 2915.40, 0.5),
    ("TCS", "Tata Consultancy", 3842.10, -0.4),
    ("HDFCBANK", "HDFC Bank", 1468.75, 0.8),
    ("INFY", "Infosys", 1512.30, -0.6),
    ("ICICIBANK", "ICICI Bank", 1098.60, 1.1),
    ("SBIN", "State Bank of India", 812.45, 1.9),
    ("BHARTIARTL", "Bharti Airtel", 1621.05, -0.2),
]

# range -> (points, volatility per step)
RANGES = {"1D": (48, 0.004), "1W": (35, 0.008), "1M": (30, 0.012), "1Y": (52, 0.02)}


def _label(range_key: str, i: int, n: int) -> str:
    if range_key == "1D":
        minutes = 570 + round(i * 390 / (n - 1))
        return f"{minutes // 60}:{minutes % 60:02d}"
    return f"Wk {i + 1}" if range_key == "1Y" else f"Day {i + 1}"


def _series(symbol: str, price: float) -> dict[str, list[dict]]:
    """Deterministic walk per range, ending at the ticker's price."""
    result = {}
    for range_key, (n, vol) in RANGES.items():
        rnd = random.Random(f"{symbol}{range_key}")
        values = [price]
        for _ in range(n - 1):
            values.insert(0, values[0] / (1 + (rnd.random() - 0.5) * 2 * vol))
        result[range_key] = [
            {"label": _label(range_key, i, n), "price": round(v, 2)} for i, v in enumerate(values)
        ]
    return result


def seed(session: Session) -> None:
    """Replace the market data rows in one transaction; safe to re-run."""
    session.execute(delete(MarketSnapshot))
    session.execute(delete(MarketIndex))
    session.execute(delete(WatchlistTicker))
    session.add(MarketSnapshot(id=1, as_of=AS_OF))
    for order, (symbol, name, level, change) in enumerate(INDICES):
        session.add(
            MarketIndex(
                symbol=symbol, name=name, level=level, change_pct=change, sort_order=order
            )
        )
    for order, (symbol, name, price, change) in enumerate(TICKERS):
        session.add(
            WatchlistTicker(
                symbol=symbol,
                name=name,
                price=price,
                change_pct=change,
                currency="INR" if symbol in _INR else "USD",
                sort_order=order,
                series=_series(symbol, price),
            )
        )
    session.commit()


if __name__ == "__main__":
    from app.db import SessionLocal, engine
    from app.models import Base

    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        seed(session)
