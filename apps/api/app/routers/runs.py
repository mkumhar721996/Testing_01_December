from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.models import Run
from app.schemas import RunCreate, RunOut
from app.services.launcher import launch_run
from app.services.test_system import test_system_reachable

router = APIRouter()
SessionDep = Annotated[Session, Depends(get_session)]


@router.post("", status_code=201, response_model=RunOut)
def create_run(body: RunCreate, session: SessionDep) -> Run:
    # Check the test system first: when it is unreachable no run is created.
    if not test_system_reachable(settings.test_system_url, settings.test_system_timeout_seconds):
        raise HTTPException(
            503,
            detail={
                "code": "test_system_unreachable",
                "message": "We couldn't reach the test system.",
            },
        )
    run = Run(instructions=body.instructions)
    session.add(run)
    session.commit()
    session.refresh(run)
    launch_run(run.id, {"username": body.username, "password": body.password})
    return run


@router.get("/{run_id}", response_model=RunOut)
def get_run(run_id: int, session: SessionDep) -> Run:
    run = session.get(Run, run_id)
    if run is None:
        raise HTTPException(404, detail="Run not found.")
    return run
