from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import models  # noqa: F401  (registers the tables on Base)
from app.db import Base, SessionLocal, engine
from app.routers import health, menu
from app.seed import seed_sample_menu


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        seed_sample_menu(session)
    yield


app = FastAPI(title="comp_web_api", lifespan=lifespan)
app.include_router(health.router)
app.include_router(menu.router)
