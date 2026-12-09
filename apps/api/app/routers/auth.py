from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.deps import current_user
from app.models import User
from app.schemas import (
    EmailBody,
    LoginBody,
    MeOut,
    RegisterBody,
    ResendBody,
    ResetBody,
    TokenBody,
)
from app.services import auth as service

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(body: RegisterBody, db: Session = Depends(get_session)):
    service.register(db, body.name, body.email, body.password)
    return {"email": body.email}


@router.post("/login")
def login(body: LoginBody, response: Response, db: Session = Depends(get_session)):
    raw = service.login(db, body.email, body.password)
    response.set_cookie(
        "session", raw, httponly=True, samesite="lax", secure=settings.cookie_secure
    )
    return {"ok": True}


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    session: str | None = Cookie(default=None),
    db: Session = Depends(get_session),
):
    service.end_session(db, session)
    response.delete_cookie("session")


@router.get("/me", response_model=MeOut)
def me(user: User = Depends(current_user)):
    return MeOut(
        id=user.id,
        name=user.name,
        email=user.email,
        emailVerified=user.email_verified_at is not None,
        role=user.role,
    )


@router.post("/verify-email")
def verify_email(body: TokenBody, db: Session = Depends(get_session)):
    return {"email": service.verify_email(db, body.token)}


@router.post("/verification/resend", status_code=202)
def resend(body: ResendBody, db: Session = Depends(get_session)):
    service.resend_verification(db, body.email, body.token)
    return {"status": "accepted"}


@router.post("/password/forgot", status_code=202)
def forgot(body: EmailBody, db: Session = Depends(get_session)):
    service.forgot_password(db, body.email)
    return {"status": "accepted"}


@router.get("/password/reset/check", status_code=204)
def reset_check(token: str, db: Session = Depends(get_session)):
    service.find_token(db, token, "reset")


@router.post("/password/reset", status_code=204)
def reset(body: ResetBody, db: Session = Depends(get_session)):
    service.reset_password(db, body.token, body.password)
