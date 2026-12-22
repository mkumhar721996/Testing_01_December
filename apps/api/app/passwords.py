import base64
import hashlib
import hmac
import os

_N, _R, _P = 2**14, 8, 1
_SALT_BYTES = 16


def _scrypt(plain: str, salt: bytes) -> bytes:
    return hashlib.scrypt(plain.encode(), salt=salt, n=_N, r=_R, p=_P)


def hash_password(plain: str) -> str:
    salt = os.urandom(_SALT_BYTES)
    digest = _scrypt(plain, salt)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(digest).decode()


def verify_password(plain: str, stored: str) -> bool:
    try:
        scheme, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest)
        return hmac.compare_digest(_scrypt(plain, base64.b64decode(salt)), expected)
    except ValueError:
        return False


def validate_new_password(plain: str) -> str | None:
    """Return an error message when the password breaks the rules, else None."""
    if (
        len(plain) < 12
        or not any(c.isupper() for c in plain)
        or not any(c.islower() for c in plain)
        or not any(c.isdigit() for c in plain)
    ):
        return "At least 12 characters, with upper and lower case letters and a number."
    return None
