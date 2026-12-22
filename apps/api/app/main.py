from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import SessionLocal, engine
from app.models import Base
from app.routers import health, menu, staff_menu
from app.services.sample_menu import seed_sample_menu


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        seed_sample_menu(session)
    yield


app = FastAPI(title="comp_web_api", lifespan=lifespan)
app.include_router(health.router)
app.include_router(menu.router, prefix="/api")
app.include_router(staff_menu.router, prefix="/api")
