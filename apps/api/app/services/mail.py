import logging

from sqlalchemy.orm import Session

from app.models import OutboxEmail

logger = logging.getLogger(__name__)


def send_email(session: Session, to: str, subject: str, body: str, link: str) -> None:
    """Record the message in the outbox; the Web API calls no external mail provider."""
    session.add(OutboxEmail(to_email=to, subject=subject, body=body, link=link))
    logger.info("Outbox email to %s: %s", to, link)
