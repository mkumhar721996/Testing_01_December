from fastapi import FastAPI

from app.routers import auth, health

app = FastAPI(title="comp_web_api")
app.include_router(auth.router)
app.include_router(health.router)
