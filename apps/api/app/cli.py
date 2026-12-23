import argparse
import getpass
import os
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal, create_all
from app.models import Account
from app.security import MIN_PASSWORD_LENGTH, hash_password


def create_first_admin(session: Session, email: str, password: str) -> Account:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"The password needs at least {MIN_PASSWORD_LENGTH} characters.")
    if session.scalar(select(Account).where(Account.role == "admin").limit(1)) is not None:
        raise ValueError("An admin account already exists; the first admin is created only once.")
    account = Account(
        email=email.strip().lower(), password_hash=hash_password(password), role="admin"
    )
    session.add(account)
    session.commit()
    return account


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    first = sub.add_parser("create-first-admin", help="create tables and the first admin account")
    first.add_argument("--email", required=True)
    args = parser.parse_args(argv)

    password = os.environ.get("FIRST_ADMIN_PASSWORD") or getpass.getpass("Password: ")
    create_all()
    with SessionLocal() as session:
        try:
            account = create_first_admin(session, args.email, password)
        except ValueError as error:
            print(error, file=sys.stderr)
            return 1
    print(f"Created admin account {account.email}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
