from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.clock import Clock, get_clock
from app.config import settings
from app.db import get_session
from app.deps import current_user
from app.emailer import EmailSender, get_email_sender
from app.models import UserAccount
from app.services import auth as service

router = APIRouter(prefix="/api/auth")

Db = Annotated[Session, Depends(get_session)]
Clk = Annotated[Clock, Depends(get_clock)]


class SignInBody(BaseModel):
    email: str
    password: str


class ResetRequestBody(BaseModel):
    email: str


class ResetConfirmBody(BaseModel):
    token: str
    new_password: str


@router.post("/sign-in")
def sign_in(body: SignInBody, response: Response, db: Db, clock: Clk) -> dict[str, str]:
    try:
        token = service.sign_in(db, clock, body.email, body.password)
    except service.SignInError as error:
        if error.code == "account_locked":
            raise HTTPException(
                status_code=423,
                detail={"code": error.code, "locked_until": error.locked_until.isoformat()},
            ) from error
        raise HTTPException(status_code=401, detail={"code": error.code}) from error
    response.set_cookie(
        "session", token, httponly=True, samesite="lax", secure=settings.cookie_secure, path="/"
    )
    user = service._user_by_email(db, body.email)
    return {"role": user.role}


@router.post("/sign-out", status_code=204)
def sign_out(
    response: Response, db: Db, session: Annotated[str | None, Cookie()] = None
) -> None:
    service.sign_out(db, session)
    response.delete_cookie("session", path="/")


@router.get("/me")
def me(user: Annotated[UserAccount, Depends(current_user)]) -> dict[str, str]:
    return {"email": user.email, "role": user.role}


@router.post("/password-reset/request", status_code=202)
def reset_request(
    body: ResetRequestBody,
    request: Request,
    background: BackgroundTasks,
    db: Db,
    clock: Clk,
    sender: Annotated[EmailSender, Depends(get_email_sender)],
) -> dict[str, str]:
    client_id = request.client.host if request.client else "unknown"
    if service.reset_request_allowed(clock, client_id):
        send = service.request_reset(db, clock, body.email)
        if send is not None:
            background.add_task(send, sender)
    return {"status": "sent"}


@router.get("/password-reset/{token}", status_code=204)
def reset_check(token: str, db: Db, clock: Clk) -> None:
    try:
        service.check_reset_token(db, clock, token)
    except service.ResetError as error:
        raise HTTPException(status_code=410, detail={"code": error.code}) from error


@router.post("/password-reset/confirm", status_code=204)
def reset_confirm(body: ResetConfirmBody, db: Db, clock: Clk) -> None:
    try:
        service.confirm_reset(db, clock, body.token, body.new_password)
    except service.ResetError as error:
        status = 422 if error.code == "password_too_short" else 410
        raise HTTPException(status_code=status, detail={"code": error.code}) from error
