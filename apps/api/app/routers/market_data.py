from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import MarketIndex, MarketSnapshot, WatchlistTicker
from app.schemas import IndexOut, MarketDataOut, TickerOut

router = APIRouter(prefix="/api")


@router.get("/market-data", response_model=MarketDataOut)
def get_market_data(session: Annotated[Session, Depends(get_session)]) -> MarketDataOut:
    snapshot = session.scalars(select(MarketSnapshot).limit(1)).first()
    indices = session.scalars(select(MarketIndex).order_by(MarketIndex.sort_order)).all()
    tickers = session.scalars(
        select(WatchlistTicker).order_by(WatchlistTicker.sort_order)
    ).all()
    return MarketDataOut(
        as_of=snapshot.as_of if snapshot else None,
        indices=[IndexOut.model_validate(i, from_attributes=True) for i in indices],
        watchlist=[TickerOut.model_validate(t, from_attributes=True) for t in tickers],
    )
