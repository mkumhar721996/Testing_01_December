from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.bootstrap import seed_first_member
from app.db import SessionLocal, engine
from app.models import Base
from app.routers import auth, health, members, runs


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # No migration tool exists yet; the schema is new, so create_all is enough.
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        seed_first_member(session)
    yield


app = FastAPI(title="comp_web_api", lifespan=lifespan)
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(members.router)
app.include_router(runs.router)
