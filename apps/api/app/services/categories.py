from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Category
from app.schemas import CategoryNode, ChildNode

MAX_NAME_LENGTH = 120


class CategoryError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _name_required() -> CategoryError:
    return CategoryError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "name_required",
        f"Enter a name for the category (1 to {MAX_NAME_LENGTH} characters).",
    )


def _name_taken(name: str) -> CategoryError:
    return CategoryError(
        status.HTTP_409_CONFLICT,
        "name_taken",
        f"“{name}” is already used at this level. Choose a different name.",
    )


def _has_children_error(name: str) -> CategoryError:
    return CategoryError(
        status.HTTP_409_CONFLICT,
        "has_children",
        f"“{name}” still has sub-categories. Remove them first.",
    )


def count_products(session: Session, category_id: int) -> int:
    """Products in a category. Returns 0 until the products table exists (STORY-100)."""
    return 0


def _clean_name(name: str) -> str:
    name = name.strip()
    if not name or len(name) > MAX_NAME_LENGTH:
        raise _name_required()
    return name


def _get(session: Session, category_id: int) -> Category:
    category = session.get(Category, category_id)
    if category is None:
        raise CategoryError(status.HTTP_404_NOT_FOUND, "not_found", "Category not found.")
    return category


def _sibling_exists(
    session: Session, name: str, parent_id: int | None, exclude_id: int | None = None
) -> bool:
    query = select(Category.id).where(func.lower(Category.name) == name.lower())
    if parent_id is None:
        query = query.where(Category.parent_id.is_(None))
    else:
        query = query.where(Category.parent_id == parent_id)
    if exclude_id is not None:
        query = query.where(Category.id != exclude_id)
    return session.scalar(query.limit(1)) is not None


def _has_children(session: Session, category_id: int) -> bool:
    query = select(Category.id).where(Category.parent_id == category_id).limit(1)
    return session.scalar(query) is not None


def list_tree(session: Session) -> list[CategoryNode]:
    rows = session.scalars(select(Category).order_by(func.lower(Category.name), Category.id)).all()
    children: dict[int, list[ChildNode]] = {}
    for row in rows:
        if row.parent_id is not None:
            node = ChildNode(id=row.id, name=row.name, product_count=count_products(session, row.id))
            children.setdefault(row.parent_id, []).append(node)
    return [
        CategoryNode(
            id=row.id,
            name=row.name,
            product_count=count_products(session, row.id),
            children=children.get(row.id, []),
        )
        for row in rows
        if row.parent_id is None
    ]


def create_category(session: Session, name: str, parent_id: int | None) -> Category:
    name = _clean_name(name)
    if parent_id is not None:
        parent = _get(session, parent_id)
        if parent.parent_id is not None:
            raise CategoryError(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "too_deep",
                "Sub-categories can’t have their own sub-categories; categories go two levels deep.",
            )
    if _sibling_exists(session, name, parent_id):
        raise _name_taken(name)
    category = Category(name=name, parent_id=parent_id)
    session.add(category)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise _name_taken(name) from None
    return category


def rename_category(session: Session, category_id: int, name: str) -> Category:
    name = _clean_name(name)
    category = _get(session, category_id)
    if _sibling_exists(session, name, category.parent_id, exclude_id=category.id):
        raise _name_taken(name)
    category.name = name
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise _name_taken(name) from None
    return category


def remove_category(session: Session, category_id: int) -> None:
    category = _get(session, category_id)
    if _has_children(session, category.id):
        raise _has_children_error(category.name)
    if count_products(session, category.id) > 0:
        raise CategoryError(
            status.HTTP_409_CONFLICT,
            "has_products",
            f"“{category.name}” still has products. Move them to another category first.",
        )
    session.delete(category)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise _has_children_error(category.name) from None
