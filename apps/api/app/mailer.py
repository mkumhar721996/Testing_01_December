import smtplib
from email.message import EmailMessage
from typing import Protocol

from app.config import settings


class Mailer(Protocol):
    def send_invitation(self, to_email: str, name: str, link: str) -> None: ...


class SmtpMailer:
    def send_invitation(self, to_email: str, name: str, link: str) -> None:
        msg = EmailMessage()
        msg["Subject"] = "Set your password"
        msg["From"] = settings.smtp_from
        msg["To"] = to_email
        msg.set_content(
            f"Hello {name},\n\nYour employee account is ready. "
            f"Set your password here:\n{link}\n"
        )
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            smtp.send_message(msg)


def get_mailer() -> Mailer:
    return SmtpMailer()
