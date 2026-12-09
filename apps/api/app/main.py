from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.db import engine
from app.models import Base
from app.routers import auth, employees, health


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="comp_web_api", lifespan=lifespan)
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(employees.router)
