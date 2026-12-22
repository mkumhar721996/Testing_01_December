import logging
from collections.abc import Callable
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.clock import Clock
from app.config import settings
from app.emailer import EmailSender
from app.models import PasswordResetToken, UserAccount, UserSession
from app.security import hash_password, hash_token, new_token, verify_password

logger = logging.getLogger(__name__)

_DUMMY_HASH = hash_password("timing-equaliser")
_ip_hits: dict[str, list[datetime]] = {}


class SignInError(Exception):
    def __init__(self, code: str, locked_until: datetime | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.locked_until = locked_until


class SessionError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class ResetError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def _user_by_email(db: Session, email: str) -> UserAccount | None:
    return db.scalar(select(UserAccount).where(UserAccount.email == email.strip().lower()))


def sign_in(db: Session, clock: Clock, email: str, password: str) -> str:
    """Return a new session token, or raise SignInError."""
    now = clock.now()
    user = _user_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise SignInError("invalid_credentials")
    if user.locked_until is not None and now < user.locked_until:
        raise SignInError("account_locked", user.locked_until)
    if not verify_password(password, user.password_hash) or not user.is_active:
        if user.is_active:
            user.failed_attempts += 1
            if user.failed_attempts >= settings.lockout_threshold:
                user.locked_until = now + timedelta(minutes=settings.lockout_minutes)
            db.commit()
        raise SignInError("invalid_credentials")
    user.failed_attempts = 0
    user.locked_until = None
    token = new_token()
    db.add(UserSession(token_hash=hash_token(token), user_id=user.id, created_at=now, last_seen_at=now))
    db.commit()
    return token


def resolve_session(db: Session, clock: Clock, token: str | None) -> UserAccount:
    if not token:
        raise SessionError("missing")
    session = db.scalar(select(UserSession).where(UserSession.token_hash == hash_token(token)))
    if session is None:
        raise SessionError("missing")
    now = clock.now()
    user = db.get(UserAccount, session.user_id)
    if not user.is_active:
        db.delete(session)
        db.commit()
        raise SessionError("account_deactivated")
    if now - session.last_seen_at >= timedelta(minutes=settings.session_idle_minutes):
        db.delete(session)
        db.commit()
        raise SessionError("session_expired")
    session.last_seen_at = now
    db.commit()
    return user


def sign_out(db: Session, token: str | None) -> None:
    if token:
        db.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))
        db.commit()


def deactivate_user(db: Session, user: UserAccount) -> None:
    """Open sessions end on their next request: resolve_session refuses inactive users."""
    user.is_active = False
    db.execute(delete(PasswordResetToken).where(PasswordResetToken.user_id == user.id))
    db.commit()


def reset_request_allowed(clock: Clock, client_id: str) -> bool:
    """Per-client cap on reset requests; callers answer a refused one like any other."""
    now = clock.now()
    window = timedelta(minutes=settings.reset_ip_window_minutes)
    hits = [t for t in _ip_hits.get(client_id, []) if now - t < window]
    allowed = len(hits) < settings.reset_requests_per_ip
    if allowed:
        hits.append(now)
    if hits:
        _ip_hits[client_id] = hits
    else:
        _ip_hits.pop(client_id, None)
    return allowed


def request_reset(
    db: Session, clock: Clock, email: str
) -> Callable[[EmailSender], None] | None:
    """Store a fresh reset token and return the email send to run after the response.

    Sending is left to the caller so the response time does not reveal whether an account exists.
    """
    user = _user_by_email(db, email)
    if user is None or not user.is_active:
        return None
    now = clock.now()
    cooldown = timedelta(minutes=settings.reset_cooldown_minutes)
    issued_after = now + timedelta(hours=settings.reset_token_hours) - cooldown
    recent = db.scalar(
        select(PasswordResetToken.token_hash).where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > issued_after,
        )
    )
    if recent is not None:
        return None
    db.execute(
        delete(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None)
        )
    )
    token = new_token()
    db.add(
        PasswordResetToken(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=now + timedelta(hours=settings.reset_token_hours),
        )
    )
    db.commit()
    body = (
        "Use this link to set a new password. It works once and expires in "
        f"{settings.reset_token_hours} hour.\n\n{settings.app_base_url}/reset/{token}\n"
    )
    recipient = user.email

    def send(sender: EmailSender) -> None:
        try:
            sender.send(recipient, "Reset your Product password", body)
        except Exception:
            logger.exception("Could not send the password reset email")

    return send


def _valid_reset_token(db: Session, clock: Clock, token: str) -> PasswordResetToken:
    row = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(token))
    )
    if row is None or row.used_at is not None or clock.now() >= row.expires_at:
        raise ResetError("link_invalid")
    return row


def check_reset_token(db: Session, clock: Clock, token: str) -> None:
    _valid_reset_token(db, clock, token)


def confirm_reset(db: Session, clock: Clock, token: str, new_password: str) -> None:
    row = _valid_reset_token(db, clock, token)
    if len(new_password) < settings.min_password_length:
        raise ResetError("password_too_short")
    user = db.get(UserAccount, row.user_id)
    user.password_hash = hash_password(new_password)
    user.failed_attempts = 0
    user.locked_until = None
    row.used_at = clock.now()
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    db.commit()
