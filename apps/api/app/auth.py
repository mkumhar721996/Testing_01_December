from dataclasses import dataclass

from fastapi import HTTPException, status


@dataclass(frozen=True)
class CurrentUser:
    email: str


def require_hr() -> CurrentUser:
    """HR access seam: answers 401 until a sign-in story supplies a real principal.

    Tests override this dependency.
    """
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Sign in as HR to continue.")
