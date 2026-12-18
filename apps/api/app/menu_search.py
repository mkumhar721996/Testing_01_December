from sqlalchemy import Select, or_

from app.models import MenuItem


def escape_like(term: str) -> str:
    """Escape LIKE wildcards so the term is matched as a literal substring."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_items(stmt: Select, q: str | None) -> Select:
    """Keep items whose name or description contains `q`, ignoring case."""
    term = (q or "").strip()
    if not term:
        return stmt
    pattern = f"%{escape_like(term)}%"
    return stmt.where(
        or_(
            MenuItem.name.ilike(pattern, escape="\\"),
            MenuItem.description.ilike(pattern, escape="\\"),
        )
    )
