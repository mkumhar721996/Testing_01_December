from app.security import hash_password, hash_token, new_token, verify_password


def test_hash_round_trip_and_unique_salt():
    h = hash_password("pw12345678")
    assert verify_password("pw12345678", h)
    assert not verify_password("wrong-pass", h)
    assert hash_password("pw12345678") != hash_password("pw12345678")


def test_stored_hash_is_not_plaintext():
    assert "pw12345678" not in hash_password("pw12345678")


def test_token_hash_is_stable_and_hides_token():
    token = new_token()
    assert hash_token(token) == hash_token(token)
    assert token not in hash_token(token)
