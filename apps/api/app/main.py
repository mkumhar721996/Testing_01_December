from fastapi import FastAPI

from app.routers import defects, health, meta, projects

app = FastAPI(title="comp_web_api")
app.include_router(health.router)
app.include_router(meta.router)
app.include_router(projects.router)
app.include_router(defects.router)
