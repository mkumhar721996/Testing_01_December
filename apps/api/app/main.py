from fastapi import FastAPI

from app.routers import categories, health

app = FastAPI(title="comp_web_api")
app.include_router(health.router)
app.include_router(categories.router, prefix="/api")
