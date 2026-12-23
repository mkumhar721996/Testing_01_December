from fastapi import HTTPException, status


def require_admin() -> None:
    """Admin guard for category management.

    Fails closed until the sign-in and roles story supplies a real check; tests override it
    with `app.dependency_overrides`.
    """
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": "admin_required", "message": "Sign in with an admin account."},
    )
