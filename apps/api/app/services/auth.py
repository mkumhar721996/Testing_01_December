from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession

from app import clock
from app.config import settings
from app.models import EmailToken, LoginThrottle, Session, User
from app.security import hash_password, hash_token, new_token, verify_password
from app.services.mail import send_email

LINK_COOLDOWN_SECONDS = 60
# Checked for unknown emails so a sign-in takes as long whether or not the account exists.
_DUMMY_HASH = hash_password("not-a-real-password")


def err(status: int, code: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"code": code})


def issue_link(db: DbSession, user: User, purpose: str) -> None:
    now = clock.now()
    recent = (
        db.query(EmailToken)
        .filter_by(user_id=user.id, purpose=purpose, used_at=None)
        .filter(EmailToken.created_at > now - timedelta(seconds=LINK_COOLDOWN_SECONDS))
        .first()
    )
    if recent:
        return
    raw, hashed = new_token()
    db.add(
        EmailToken(
            user_id=user.id,
            purpose=purpose,
            token_hash=hashed,
            expires_at=now + timedelta(minutes=settings.link_ttl_minutes),
        )
    )
    path = "verify-email" if purpose == "verify" else "reset-password"
    link = f"{settings.web_base_url}/{path}?token={raw}"
    if purpose == "verify":
        send_email(db, user.email, "Verify your email address", "Open the link to verify.", link)
    else:
        send_email(db, user.email, "Reset your password", "Open the link to reset.", link)


def register(db: DbSession, name: str, email: str, password: str) -> User:
    if db.query(User).filter_by(email=email).first():
        raise err(409, "email_taken")
    user = User(name=name.strip(), email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise err(409, "email_taken") from None
    issue_link(db, user, "verify")
    db.commit()
    return user


def login(db: DbSession, email: str, password: str) -> str:
    now = clock.now()
    throttle = db.get(LoginThrottle, email)
    if throttle and throttle.locked_until and clock.as_utc(throttle.locked_until) > now:
        raise err(429, "sign_in_paused")
    user = db.query(User).filter_by(email=email).first()
    password_ok = verify_password(password, user.password_hash if user else _DUMMY_HASH)
    if not user or not password_ok:
        if not throttle:
            throttle = LoginThrottle(email=email, failed_count=0)
            db.add(throttle)
        elif throttle.locked_until:
            # The lockout has expired: start a fresh count.
            throttle.failed_count = 0
            throttle.locked_until = None
        throttle.failed_count += 1
        if throttle.failed_count >= settings.max_failed_logins:
            throttle.locked_until = now + timedelta(minutes=settings.lockout_minutes)
        db.commit()
        raise err(401, "invalid_credentials")
    if throttle:
        db.delete(throttle)
    raw, hashed = new_token()
    db.add(Session(user_id=user.id, token_hash=hashed, created_at=now, last_seen_at=now))
    db.commit()
    return raw


def user_for_session(db: DbSession, raw: str | None) -> User:
    if not raw:
        raise err(401, "not_signed_in")
    session = db.query(Session).filter_by(token_hash=hash_token(raw)).first()
    if not session:
        raise err(401, "not_signed_in")
    now = clock.now()
    idle = now - clock.as_utc(session.last_seen_at)
    if idle >= timedelta(minutes=settings.session_idle_minutes):
        db.delete(session)
        db.commit()
        raise err(401, "session_expired")
    session.last_seen_at = now
    db.commit()
    return db.get(User, session.user_id)


def end_session(db: DbSession, raw: str | None) -> None:
    if raw:
        db.query(Session).filter_by(token_hash=hash_token(raw)).delete()
        db.commit()


def find_token(db: DbSession, raw: str, purpose: str) -> EmailToken:
    token = db.query(EmailToken).filter_by(token_hash=hash_token(raw), purpose=purpose).first()
    if not token:
        raise err(404, "link_unknown")
    if token.used_at is not None:
        raise err(410, "link_used")
    if clock.as_utc(token.expires_at) <= clock.now():
        raise err(410, "link_expired")
    return token


def verify_email(db: DbSession, raw: str) -> str:
    token = find_token(db, raw, "verify")
    user = db.get(User, token.user_id)
    now = clock.now()
    token.used_at = now
    user.email_verified_at = now
    db.commit()
    return user.email


def resend_verification(db: DbSession, email: str | None, raw: str | None) -> None:
    user = None
    if raw:
        token = db.query(EmailToken).filter_by(token_hash=hash_token(raw), purpose="verify").first()
        user = db.get(User, token.user_id) if token else None
    elif email:
        user = db.query(User).filter_by(email=email.strip().lower()).first()
    if user and user.email_verified_at is None:
        issue_link(db, user, "verify")
        db.commit()


def forgot_password(db: DbSession, email: str) -> None:
    user = db.query(User).filter_by(email=email).first()
    if user:
        issue_link(db, user, "reset")
        db.commit()


def reset_password(db: DbSession, raw: str, password: str) -> None:
    token = find_token(db, raw, "reset")
    user = db.get(User, token.user_id)
    user.password_hash = hash_password(password)
    token.used_at = clock.now()
    db.query(LoginThrottle).filter_by(email=user.email).delete()
    db.query(Session).filter_by(user_id=user.id).delete()
    db.commit()
