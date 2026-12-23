import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, MarketIndex, MarketSnapshot, WatchlistTicker
from app.seed_market_data import seed

RANGES = {"1D", "1W", "1M", "1Y"}


@pytest.fixture
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture
def session(session_factory):
    with session_factory() as s:
        yield s


def _client(session_factory):
    def override():
        with session_factory() as s:
            yield s

    app.dependency_overrides[get_session] = override
    return TestClient(app)


@pytest.fixture
def client_empty(session_factory):
    yield _client(session_factory)
    app.dependency_overrides.clear()


@pytest.fixture
def client_with_seed(session_factory, session):
    seed(session)
    yield _client(session_factory)
    app.dependency_overrides.clear()


def test_seed_is_idempotent(session: Session):
    seed(session)
    seed(session)
    assert session.scalar(select(func.count()).select_from(MarketIndex)) == 6
    assert session.scalar(select(func.count()).select_from(WatchlistTicker)) == 17
    assert session.scalar(select(func.count()).select_from(MarketSnapshot)) == 1


def test_market_data_returns_indices_and_every_ticker(client_with_seed):
    body = client_with_seed.get("/api/market-data").json()
    assert body["as_of"] is not None
    assert [i["name"] for i in body["indices"]] == [
        "S&P 500",
        "NASDAQ",
        "Dow Jones",
        "VIX",
        "Nifty 50",
        "QQQ",
    ]
    assert body["indices"][0]["level"] == 5412.30
    assert len(body["watchlist"]) == 17
    first = body["watchlist"][0]
    assert first["symbol"] == "AAPL"
    assert first["price"] == 189.84
    assert first["currency"] == "USD"
    assert set(first["series"]) == RANGES
    assert {len(v) for v in first["series"].values()} == {48, 35, 30, 52}
    assert first["series"]["1D"][-1]["price"] == 189.84


@pytest.mark.parametrize("count", [3, 25])
def test_market_data_lists_every_ticker_without_cap(session_factory, session, count):
    session.add(MarketSnapshot(id=1, as_of=None))
    for n in range(count):
        session.add(
            WatchlistTicker(
                symbol=f"T{n:02d}",
                name=f"Company {n}",
                price=10.0 + n,
                change_pct=0.5,
                currency="USD",
                sort_order=n,
                series={r: [{"label": "x", "price": 1.0}] for r in RANGES},
            )
        )
    session.commit()
    body = _client(session_factory).get("/api/market-data").json()
    app.dependency_overrides.clear()
    assert [t["symbol"] for t in body["watchlist"]] == [f"T{n:02d}" for n in range(count)]


def test_market_data_empty(client_empty):
    assert client_empty.get("/api/market-data").json() == {
        "as_of": None,
        "indices": [],
        "watchlist": [],
    }
