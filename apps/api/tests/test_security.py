import pytest
from fastapi import HTTPException

from app.security import hash_password, new_token, validate_password, verify_password


def test_hash_differs_per_call_and_hides_password():
    a, b = hash_password("correct-horse"), hash_password("correct-horse")
    assert a != b
    assert "correct-horse" not in a


def test_verify_password():
    stored = hash_password("correct-horse")
    assert verify_password("correct-horse", stored)
    assert not verify_password("wrong-horse", stored)


def test_new_token_returns_raw_and_hash():
    raw, hashed = new_token()
    assert raw != hashed and len(hashed) == 64


def test_validate_password_minimum():
    validate_password("12345678")
    with pytest.raises(HTTPException) as e:
        validate_password("1234567")
    assert e.value.status_code == 422
