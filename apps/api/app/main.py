from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import create_tables
from app.routers import health, menu


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    create_tables()
    yield


app = FastAPI(title="comp_web_api", lifespan=lifespan)
app.include_router(health.router)
app.include_router(menu.router)
