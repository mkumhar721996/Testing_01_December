from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import require_hr
from app.db import get_session
from app.schemas import HrDashboard
from app.services.hr_dashboard import build_hr_dashboard

router = APIRouter()


@router.get("/hr/dashboard", response_model=HrDashboard, dependencies=[Depends(require_hr)])
def hr_dashboard(session: Session = Depends(get_session)) -> HrDashboard:
    return build_hr_dashboard(session, date.today())
