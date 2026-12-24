from fastapi import FastAPI

from app.routers import health, school

app = FastAPI(title="comp_web_api")
app.include_router(health.router)
app.include_router(school.router)
