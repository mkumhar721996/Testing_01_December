import threading
from collections import OrderedDict

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import MenuCategory, MenuItem, OptionChoice, OptionGroup
from app.schemas import CategoryOut, ChoiceOut, ItemOut, MenuOut, OptionGroupOut

router = APIRouter()

PAGE_SIZE = 50

# Serialized pages keyed by (stamp, limit, offset); LRU-bounded because limit/offset are caller-chosen.
CACHE_MAX_ENTRIES = 256
_page_cache: OrderedDict[tuple[str, int, int], bytes] = OrderedDict()
# get_menu runs in the threadpool, so every cache access holds this lock.
_cache_lock = threading.Lock()


def menu_stamp(session: Session) -> str:
    """One aggregate query over the four menu tables; moves on any edit or delete."""
    parts: list[str] = []
    for model in (MenuCategory, MenuItem, OptionGroup, OptionChoice):
        latest, count = session.execute(
            select(func.max(model.updated_at), func.count()).select_from(model)
        ).one()
        parts.append(f"{count}-{latest.timestamp() if hasattr(latest, 'timestamp') else latest}")
    return ".".join(parts)


def _build_page(session: Session, stamp: str, limit: int, offset: int) -> MenuOut:
    total = session.scalar(select(func.count()).select_from(MenuItem).where(MenuItem.listed))
    items = session.scalars(
        select(MenuItem)
        .join(MenuCategory, MenuCategory.id == MenuItem.category_id)
        .where(MenuItem.listed)
        .order_by(MenuCategory.position, MenuCategory.id, MenuItem.position, MenuItem.id)
        .limit(limit)
        .offset(offset)
    ).all()
    item_ids = [i.id for i in items]
    groups = session.scalars(
        select(OptionGroup)
        .where(OptionGroup.item_id.in_(item_ids))
        .order_by(OptionGroup.position, OptionGroup.id)
    ).all()
    choices = session.scalars(
        select(OptionChoice)
        .where(OptionChoice.group_id.in_([g.id for g in groups]))
        .order_by(OptionChoice.position, OptionChoice.id)
    ).all()
    choices_by_group: dict[int, list[ChoiceOut]] = {}
    for c in choices:
        choices_by_group.setdefault(c.group_id, []).append(
            ChoiceOut(id=c.id, label=c.label, price_delta_cents=c.price_delta_cents)
        )
    groups_by_item: dict[int, list[OptionGroupOut]] = {}
    for g in groups:
        groups_by_item.setdefault(g.item_id, []).append(
            OptionGroupOut(
                id=g.id,
                label=g.label,
                kind=g.kind,
                required=g.required,
                choices=choices_by_group.get(g.id, []),
            )
        )
    category_names = {c.id: c.name for c in session.scalars(select(MenuCategory))}
    categories: dict[int, CategoryOut] = {}
    for i in items:
        cat = categories.setdefault(
            i.category_id,
            CategoryOut(id=i.category_id, name=category_names[i.category_id], items=[]),
        )
        cat.items.append(
            ItemOut(
                id=i.id,
                name=i.name,
                description=i.description,
                price_cents=i.price_cents,
                sold_out=i.sold_out,
                option_groups=groups_by_item.get(i.id, []),
            )
        )
    end = offset + len(items)
    return MenuOut(
        version=stamp,
        total_items=total or 0,
        next_offset=end if end < (total or 0) else None,
        categories=list(categories.values()),
    )


def _matches(if_none_match: str | None, etag: str) -> bool:
    if not if_none_match:
        return False
    tags = [t.strip().removeprefix("W/") for t in if_none_match.split(",")]
    return etag in tags or "*" in tags


@router.get("/menu", response_model=MenuOut)
def get_menu(
    response: Response,
    request: Request,
    limit: int = Query(PAGE_SIZE, ge=1, le=PAGE_SIZE),
    offset: int = Query(0, ge=0),
    session: Session = Depends(get_session),  # noqa: B008
) -> Response:
    stamp = menu_stamp(session)
    etag = f'"{stamp}"'
    headers = {"ETag": etag, "Cache-Control": "no-cache"}
    if _matches(request.headers.get("if-none-match"), etag):
        return Response(status_code=304, headers=headers)
    key = (stamp, limit, offset)
    with _cache_lock:
        body = _page_cache.get(key)
        if body is not None:
            _page_cache.move_to_end(key)
    if body is None:
        body = _build_page(session, stamp, limit, offset).model_dump_json().encode()
        with _cache_lock:
            for old in [k for k in _page_cache if k[0] != stamp]:
                _page_cache.pop(old, None)
            _page_cache[key] = body
            while len(_page_cache) > CACHE_MAX_ENTRIES:
                _page_cache.popitem(last=False)
    return Response(content=body, media_type="application/json", headers=headers)
