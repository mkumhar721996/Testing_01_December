import pytest

from app.security import hash_password, new_token, validate_password, verify_password


def test_hash_roundtrip():
    stored = hash_password("correct-horse-1")
    assert stored != "correct-horse-1"
    assert verify_password("correct-horse-1", stored)
    assert not verify_password("wrong", stored)


def test_missing_member_is_a_refusal():
    assert not verify_password("anything", None)


def test_tokens_are_hashed():
    raw, digest = new_token()
    assert raw != digest and len(digest) == 64


def test_password_minimum_length():
    with pytest.raises(ValueError):
        validate_password("short")
    validate_password("long-enough-1")
