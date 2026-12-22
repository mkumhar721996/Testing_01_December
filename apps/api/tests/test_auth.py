import re

from sqlalchemy import select

from app.models import PasswordResetToken, UserAccount, UserSession
from app.services.auth import deactivate_user

PASSWORD = "correct-horse"


def lock(sign_in, email="a@x.com"):
    for _ in range(5):
        sign_in(email, "nope")


def reset_token(client, sender, email="a@x.com"):
    client.post("/api/auth/password-reset/request", json={"email": email})
    return re.search(r"/reset/(\S+)", sender.sent[-1][2]).group(1)


def confirm(client, token, password):
    return client.post(
        "/api/auth/password-reset/confirm", json={"token": token, "new_password": password}
    )


def test_sign_in_success_sets_session_cookie(client, user, sign_in):
    r = sign_in("a@x.com", PASSWORD)
    assert r.status_code == 200 and "session" in r.cookies
    assert client.get("/api/auth/me").json()["email"] == "a@x.com"


def test_sign_in_wrong_password_and_unknown_email_are_rejected_identically(
    client, user, sign_in
):
    for email in ("a@x.com", "ghost@x.com"):
        r = sign_in(email, "nope")
        assert r.status_code == 401 and r.json()["detail"]["code"] == "invalid_credentials"
        assert "session" not in r.cookies


def test_signed_out_cannot_reach_app_pages(client):
    for path in ("/api/home", "/api/auth/me"):
        r = client.get(path)
        assert r.status_code == 401 and "view" not in r.text


def test_sign_out_ends_access(client, user, sign_in):
    sign_in("a@x.com", PASSWORD)
    assert client.post("/api/auth/sign-out").status_code == 204
    assert client.get("/api/home").status_code == 401


def test_home_view_follows_role(make_client, make_user):
    make_user("e@x.com")
    make_user("m@x.com", role="manager")
    clients = {}
    for email in ("e@x.com", "m@x.com"):
        clients[email] = make_client()
        clients[email].post("/api/auth/sign-in", json={"email": email, "password": PASSWORD})
    assert clients["e@x.com"].get("/api/home").json() == {"role": "employee", "view": "employee"}
    assert clients["m@x.com"].get("/api/home").json() == {"role": "manager", "view": "manager"}


def test_reset_request_emails_link_to_known_address(client, user, sender):
    r = client.post("/api/auth/password-reset/request", json={"email": "a@x.com"})
    assert r.status_code == 202
    assert len(sender.sent) == 1 and sender.sent[0][0] == "a@x.com"
    assert "/reset/" in sender.sent[0][2]


def test_reset_link_sets_new_password_and_old_one_stops_working(client, user, sender, sign_in):
    token = reset_token(client, sender)
    assert confirm(client, token, "brand-new-pass").status_code == 204
    assert sign_in("a@x.com", "brand-new-pass").status_code == 200
    assert sign_in("a@x.com", PASSWORD).status_code == 401


def test_five_failures_lock_even_the_correct_password(client, user, sign_in):
    lock(sign_in)
    r = sign_in("a@x.com", PASSWORD)
    assert r.status_code == 423 and r.json()["detail"]["code"] == "account_locked"


def test_lock_ends_after_15_minutes(client, user, sign_in, clock):
    lock(sign_in)
    clock.advance(minutes=15)
    assert sign_in("a@x.com", PASSWORD).status_code == 200


def test_session_ends_after_30_idle_minutes_and_slides_while_active(
    client, user, sign_in, clock
):
    sign_in("a@x.com", PASSWORD)
    clock.advance(minutes=29)
    assert client.get("/api/home").status_code == 200
    clock.advance(minutes=30)
    r = client.get("/api/home")
    assert r.status_code == 401 and r.json()["detail"]["code"] == "session_expired"


def test_four_failures_do_not_lock(client, user, sign_in, db):
    for _ in range(4):
        sign_in("a@x.com", "nope")
    assert sign_in("a@x.com", PASSWORD).status_code == 200
    db.expire_all()
    assert db.scalar(select(UserAccount.failed_attempts)) == 0


def test_deactivated_account_cannot_sign_in(client, make_user, sign_in):
    make_user("off@x.com", is_active=False)
    r = sign_in("off@x.com", PASSWORD)
    assert r.status_code == 401 and r.json()["detail"]["code"] == "invalid_credentials"


def test_deactivating_ends_open_session_immediately(client, user, sign_in, db):
    sign_in("a@x.com", PASSWORD)
    deactivate_user(db, user)
    r = client.get("/api/home")
    assert r.status_code == 401
    assert r.json()["detail"]["code"] == "account_deactivated"


def test_reset_link_expires_after_one_hour(client, user, sender, clock):
    token = reset_token(client, sender)
    clock.advance(minutes=61)
    assert client.get(f"/api/auth/password-reset/{token}").status_code == 410
    r = confirm(client, token, "brand-new-pass")
    assert r.status_code == 410 and r.json()["detail"]["code"] == "link_invalid"


def test_reset_link_valid_at_59_minutes(client, user, sender, clock):
    token = reset_token(client, sender)
    clock.advance(minutes=59)
    assert client.get(f"/api/auth/password-reset/{token}").status_code == 204


def test_reset_link_is_single_use(client, user, sender, sign_in):
    token = reset_token(client, sender)
    assert confirm(client, token, "brand-new-pass").status_code == 204
    assert client.get(f"/api/auth/password-reset/{token}").status_code == 410
    assert confirm(client, token, "another-pass").status_code == 410
    assert sign_in("a@x.com", "brand-new-pass").status_code == 200


def test_lock_still_holds_at_14_minutes(client, user, sign_in, clock):
    lock(sign_in)
    clock.advance(minutes=14)
    assert sign_in("a@x.com", PASSWORD).status_code == 423


def test_seven_character_password_is_refused(client, user, sender, sign_in):
    token = reset_token(client, sender)
    r = confirm(client, token, "sunrise")
    assert r.status_code == 422 and r.json()["detail"]["code"] == "password_too_short"
    assert sign_in("a@x.com", PASSWORD).status_code == 200
    assert client.get(f"/api/auth/password-reset/{token}").status_code == 204


def test_eight_character_password_is_accepted(client, user, sender, sign_in):
    token = reset_token(client, sender)
    assert confirm(client, token, "sunrise8").status_code == 204
    assert sign_in("a@x.com", "sunrise8").status_code == 200


def test_reset_request_for_unknown_address_looks_the_same(client, user):
    known = client.post("/api/auth/password-reset/request", json={"email": "a@x.com"})
    unknown = client.post("/api/auth/password-reset/request", json={"email": "ghost@x.com"})
    assert (unknown.status_code, unknown.json()) == (known.status_code, known.json())


def test_reset_request_for_unknown_address_sends_no_email(client, user, sender):
    client.post("/api/auth/password-reset/request", json={"email": "ghost@x.com"})
    assert sender.sent == []


def test_sessions_and_reset_tokens_store_only_hashes(client, user, sender, sign_in, db):
    r = sign_in("a@x.com", PASSWORD)
    plain_session = r.cookies["session"]
    plain_reset = reset_token(client, sender)
    assert plain_session not in db.scalar(select(UserSession.token_hash))
    assert plain_reset not in db.scalar(select(PasswordResetToken.token_hash))


def test_reset_email_is_sent_after_the_response_not_inside_the_service(db, clock, sender, user):
    from app.services.auth import request_reset

    send = request_reset(db, clock, "a@x.com")
    assert sender.sent == []
    send(sender)
    assert len(sender.sent) == 1


def test_reset_request_for_unknown_address_has_nothing_to_send(db, clock):
    from app.services.auth import request_reset

    assert request_reset(db, clock, "ghost@x.com") is None


def test_repeat_reset_request_within_cooldown_sends_nothing_and_keeps_first_link(
    client, user, sender
):
    token = reset_token(client, sender)
    r = client.post("/api/auth/password-reset/request", json={"email": "a@x.com"})
    assert r.status_code == 202 and r.json() == {"status": "sent"}
    assert len(sender.sent) == 1
    assert client.get(f"/api/auth/password-reset/{token}").status_code == 204


def test_reset_request_allowed_again_after_cooldown(client, user, sender, clock):
    reset_token(client, sender)
    clock.advance(minutes=3)
    client.post("/api/auth/password-reset/request", json={"email": "a@x.com"})
    assert len(sender.sent) == 2


def test_reset_requests_per_client_are_capped_with_identical_response(
    client, make_user, sender
):
    from app.config import settings

    total = settings.reset_requests_per_ip + 3
    for i in range(total):
        make_user(f"u{i}@x.com")
    responses = [
        client.post("/api/auth/password-reset/request", json={"email": f"u{i}@x.com"})
        for i in range(total)
    ]
    assert {(r.status_code, r.json()["status"]) for r in responses} == {(202, "sent")}
    assert len(sender.sent) == settings.reset_requests_per_ip


def test_reset_request_cap_frees_up_after_the_window(client, make_user, sender, clock):
    from app.config import settings

    for i in range(settings.reset_requests_per_ip + 1):
        make_user(f"u{i}@x.com")
        client.post("/api/auth/password-reset/request", json={"email": f"u{i}@x.com"})
    assert len(sender.sent) == settings.reset_requests_per_ip
    clock.advance(minutes=settings.reset_ip_window_minutes)
    client.post(
        "/api/auth/password-reset/request",
        json={"email": f"u{settings.reset_requests_per_ip}@x.com"},
    )
    assert len(sender.sent) == settings.reset_requests_per_ip + 1
