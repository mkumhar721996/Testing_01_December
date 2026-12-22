from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.auth import require_staff
from app.config import settings
from app.db import get_session
from app.schemas import (
    CategoryIn,
    CategoryOut,
    CategoryPatch,
    ItemIn,
    ItemPatch,
    StaffItemOut,
    StaffMenuPage,
)
from app.services import menu
from app.services.menu import MenuError

router = APIRouter(prefix="/staff/menu", tags=["staff menu"], dependencies=[Depends(require_staff)])

SessionDep = Annotated[Session, Depends(get_session)]
STATUS = {
    "menu_full": 409,
    "category_not_empty": 409,
    "duplicate_category": 409,
    "not_found": 404,
}


def _fail(error: MenuError) -> HTTPException:
    return HTTPException(status_code=STATUS[error.code], detail={"code": error.code})


def _category_out(session: Session, category_id: int) -> CategoryOut:
    page = menu.staff_page(session, 1, 0, settings.menu_item_limit)
    return next(c for c in page.categories if c.id == category_id)


@router.get("")
def get_menu(
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=50)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> StaffMenuPage:
    return menu.staff_page(session, limit, offset, settings.menu_item_limit)


@router.post("/categories", status_code=201)
def add_category(data: CategoryIn, session: SessionDep) -> CategoryOut:
    try:
        category = menu.create_category(session, data)
    except MenuError as e:
        raise _fail(e) from e
    return _category_out(session, category.id)


@router.patch("/categories/{category_id}")
def edit_category(category_id: int, data: CategoryPatch, session: SessionDep) -> CategoryOut:
    try:
        category = menu.update_category(session, category_id, data)
    except MenuError as e:
        raise _fail(e) from e
    return _category_out(session, category.id)


@router.delete("/categories/{category_id}", status_code=204)
def remove_category(category_id: int, session: SessionDep) -> Response:
    try:
        menu.delete_category(session, category_id)
    except MenuError as e:
        raise _fail(e) from e
    return Response(status_code=204)


@router.post("/items", status_code=201)
def add_item(data: ItemIn, session: SessionDep) -> StaffItemOut:
    try:
        return StaffItemOut.model_validate(
            menu.create_item(session, data, settings.menu_item_limit)
        )
    except MenuError as e:
        raise _fail(e) from e


@router.patch("/items/{item_id}")
def edit_item(item_id: int, data: ItemPatch, session: SessionDep) -> StaffItemOut:
    try:
        return StaffItemOut.model_validate(menu.update_item(session, item_id, data))
    except MenuError as e:
        raise _fail(e) from e


@router.delete("/items/{item_id}", status_code=204)
def remove_item(item_id: int, session: SessionDep) -> Response:
    try:
        menu.delete_item(session, item_id)
    except MenuError as e:
        raise _fail(e) from e
    return Response(status_code=204)


@router.post("/replace-sample", status_code=204)
def replace_sample(session: SessionDep) -> Response:
    menu.replace_sample_menu(session)
    return Response(status_code=204)
