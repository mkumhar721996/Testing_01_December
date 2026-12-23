from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.db import get_session
from app.schemas import CategoryIn, CategoryNode, CategoryOut, CategoryRename
from app.services import categories as service

router = APIRouter(
    prefix="/categories", tags=["categories"], dependencies=[Depends(require_admin)]
)


SessionDep = Annotated[Session, Depends(get_session)]


def _http(error: service.CategoryError) -> HTTPException:
    return HTTPException(
        status_code=error.status_code, detail={"code": error.code, "message": error.message}
    )


@router.get("", response_model=list[CategoryNode])
def list_categories(session: SessionDep):
    return service.list_tree(session)


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(body: CategoryIn, session: SessionDep):
    try:
        return service.create_category(session, body.name, body.parent_id)
    except service.CategoryError as error:
        raise _http(error) from None


@router.patch("/{category_id}", response_model=CategoryOut)
def rename_category(category_id: int, body: CategoryRename, session: SessionDep):
    try:
        return service.rename_category(session, category_id, body.name)
    except service.CategoryError as error:
        raise _http(error) from None


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_category(category_id: int, session: SessionDep) -> Response:
    try:
        service.remove_category(session, category_id)
    except service.CategoryError as error:
        raise _http(error) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)
