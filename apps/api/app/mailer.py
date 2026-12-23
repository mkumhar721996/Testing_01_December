import smtplib
from collections.abc import Callable
from email.message import EmailMessage

from app.config import settings

Mailer = Callable[[str, str, str], None]


def send_set_password_email(to_email: str, name: str, link: str) -> None:
    if not settings.smtp_host:
        raise RuntimeError("No SMTP relay is configured")
    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to_email
    message["Subject"] = "Set your password for the Test Run Dashboard"
    message.set_content(
        f"Hello {name},\n\nA team member account was created for you. "
        f"Use this link to set your own password:\n\n{link}\n\n"
        f"The link works once and expires in {settings.set_password_ttl_hours} hours."
    )
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
        if settings.smtp_username:
            smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


def get_mailer() -> Mailer:
    return send_set_password_email
