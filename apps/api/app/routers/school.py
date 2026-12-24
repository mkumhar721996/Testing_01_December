from datetime import date, datetime, time

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import TEACHER_OR_ADMIN
from app.db import get_session
from app.schemas import SchoolOverview
from app.services.school_overview import build_overview

router = APIRouter(prefix="/api/school")


def get_today() -> date:
    return date.today()


def get_now() -> time:
    return datetime.now().time()


@router.get("/overview", response_model=SchoolOverview, dependencies=[Depends(TEACHER_OR_ADMIN)])
def overview(
    session: Session = Depends(get_session),
    today: date = Depends(get_today),
    now: time = Depends(get_now),
) -> SchoolOverview:
    return build_overview(session, today, now)
