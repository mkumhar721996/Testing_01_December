from typing import get_args

from fastapi import APIRouter

from app.schemas import DefectOptions, Priority, Severity

router = APIRouter()


@router.get("/meta/defect-options", response_model=DefectOptions)
def defect_options() -> DefectOptions:
    return DefectOptions(severities=list(get_args(Severity)), priorities=list(get_args(Priority)))
