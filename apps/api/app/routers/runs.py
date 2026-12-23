from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.db import get_session
from app.models import Run
from app.schemas import RunDetail, RunsList, RunSummary

RECENTLY_ENDED_LIMIT = 10
SessionDep = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/runs", tags=["runs"])


def _load(session: Session, run_id: int) -> Run | None:
    session.expire_all()
    return session.scalar(select(Run).where(Run.id == run_id).options(selectinload(Run.tests)))


@router.get("", response_model=RunsList)
def list_runs(session: SessionDep) -> RunsList:
    in_progress = session.scalars(
        select(Run)
        .where(Run.status == "running")
        .order_by(Run.started_at, Run.id)
        .options(selectinload(Run.tests))
    ).all()
    recently_ended = session.scalars(
        select(Run)
        .where(Run.status != "running")
        .order_by(Run.ended_at.desc(), Run.id.desc())
        .limit(RECENTLY_ENDED_LIMIT)
        .options(selectinload(Run.tests))
    ).all()
    return RunsList(
        in_progress=[RunSummary.model_validate(r) for r in in_progress],
        recently_ended=[RunSummary.model_validate(r) for r in recently_ended],
    )


@router.get("/{run_id}", response_model=RunDetail)
def get_run(run_id: int, session: SessionDep) -> Run:
    run = _load(session, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.post("/{run_id}/stop", response_model=RunDetail)
def stop_run(run_id: int, session: SessionDep) -> Run:
    # One conditional UPDATE: a run the executor already ended is never overwritten.
    result = session.execute(
        update(Run)
        .where(Run.id == run_id, Run.status == "running")
        .values(status="stopped_by_user", ended_at=datetime.now(UTC))
    )
    session.commit()
    run = _load(session, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    if result.rowcount == 0:
        raise HTTPException(status_code=409, detail="Run is not in progress")
    return run
