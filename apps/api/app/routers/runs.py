from fastapi import APIRouter, Depends

from app.deps import current_member

router = APIRouter(prefix="/api/runs", tags=["runs"], dependencies=[Depends(current_member)])


@router.get("")
def list_runs() -> list[dict]:
    # No run storage exists yet; the run stories own this data.
    return []
