from datetime import UTC, datetime


def now() -> datetime:
    return datetime.now(UTC)


def as_utc(value: datetime) -> datetime:
    """Treat a naive datetime read back from the database as UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)
