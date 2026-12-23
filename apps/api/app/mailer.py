import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from app.config import settings

log = logging.getLogger(__name__)


class Mailer(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...


class LogMailer:
    """Used when no SMTP host is configured: nothing is sent, the message is logged."""

    def send(self, to: str, subject: str, body: str) -> None:
        log.info("Email not sent (SMTP_HOST unset). To: %s Subject: %s\n%s", to, subject, body)


class SmtpMailer:
    def send(self, to: str, subject: str, body: str) -> None:
        msg = EmailMessage()
        msg["From"] = settings.smtp_from
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_username:
                smtp.starttls()
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(msg)


def get_mailer() -> Mailer:
    return SmtpMailer() if settings.smtp_host else LogMailer()
