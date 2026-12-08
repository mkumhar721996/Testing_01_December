from fastapi import FastAPI

from app.routers import health, menu

app = FastAPI(title="comp_web_api")
app.include_router(health.router)
app.include_router(menu.router)
