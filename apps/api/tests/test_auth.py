from tests.conftest import PASSWORD

GENERIC = "We couldn't sign you in. Check your email and password and try again."


def test_wrong_password_is_refused_generically(client):
    r = client.post("/api/auth/sign-in", json={"email": "priya@example.com", "password": "nope"})
    assert r.status_code == 401
    assert r.json()["detail"] == GENERIC
    assert "set-cookie" not in r.headers


def test_unknown_account_gets_same_refusal(client):
    wrong = client.post("/api/auth/sign-in", json={"email": "priya@example.com", "password": "x"})
    unknown = client.post("/api/auth/sign-in", json={"email": "who@example.com", "password": "x"})
    assert unknown.status_code == wrong.status_code
    assert unknown.json() == wrong.json()


def test_member_without_password_cannot_sign_in(make_client, add_member):
    add_member("Jun", "jun@example.com", password=None)
    r = make_client().post("/api/auth/sign-in", json={"email": "jun@example.com", "password": "x"})
    assert r.status_code == 401
    assert r.json()["detail"] == GENERIC


def test_sign_in_sets_httponly_cookie_and_me_works(client):
    r = client.post(
        "/api/auth/sign-in", json={"email": "Priya@Example.com", "password": PASSWORD}
    )
    assert r.status_code == 200
    assert "httponly" in r.headers["set-cookie"].lower()
    assert client.get("/api/auth/me").json()["email"] == "priya@example.com"


def test_sign_out_ends_session(signed_in_client):
    assert signed_in_client.post("/api/auth/sign-out").status_code == 204
    assert signed_in_client.get("/api/auth/me").status_code == 401


def test_new_member_sets_password_then_signs_in(signed_in_client, make_client, mailer):
    r = signed_in_client.post("/api/members", json={"name": "Jun W", "email": "jun@example.com"})
    assert r.status_code == 201
    token = mailer.sent[0].link.split("token=")[1]
    fresh = make_client()
    ok = fresh.post("/api/auth/set-password", json={"token": token, "password": PASSWORD})
    assert ok.status_code == 204
    assert (
        fresh.post(
            "/api/auth/sign-in", json={"email": "jun@example.com", "password": PASSWORD}
        ).status_code
        == 200
    )
    assert fresh.get("/api/auth/me").json()["email"] == "jun@example.com"


def _token(signed_in_client, mailer, email="jun@example.com"):
    signed_in_client.post("/api/members", json={"name": "Jun W", "email": email})
    return mailer.sent[-1].link.split("token=")[1]


def test_set_password_token_is_single_use(signed_in_client, mailer):
    t = _token(signed_in_client, mailer)
    assert (
        signed_in_client.post(
            "/api/auth/set-password", json={"token": t, "password": PASSWORD}
        ).status_code
        == 204
    )
    again = signed_in_client.post("/api/auth/set-password", json={"token": t, "password": PASSWORD})
    assert again.status_code == 400


def test_set_password_loses_race_when_token_claimed_after_read(
    signed_in_client, mailer, session_factory, monkeypatch
):
    from datetime import UTC, datetime

    from app.models import SetPasswordToken
    from app.routers import auth as auth_router
    from app.security import validate_password

    t = _token(signed_in_client, mailer)

    def claim_elsewhere(password):
        # A concurrent request claims the token after this one read it as unused.
        with session_factory() as other:
            other.query(SetPasswordToken).update({"used_at": datetime.now(UTC)})
            other.commit()
        validate_password(password)

    monkeypatch.setattr(auth_router, "validate_password", claim_elsewhere)
    r = signed_in_client.post("/api/auth/set-password", json={"token": t, "password": PASSWORD})
    assert r.status_code == 400


def test_set_password_rejects_short_password_and_bad_token(signed_in_client, mailer):
    t = _token(signed_in_client, mailer)
    short = signed_in_client.post("/api/auth/set-password", json={"token": t, "password": "short"})
    assert short.status_code == 400
    bad = signed_in_client.post(
        "/api/auth/set-password", json={"token": "nope", "password": PASSWORD}
    )
    assert bad.status_code == 400


def test_set_password_token_expires(signed_in_client, mailer, session_factory):
    from datetime import UTC, datetime, timedelta

    from app.models import SetPasswordToken

    t = _token(signed_in_client, mailer)
    with session_factory() as s:
        row = s.query(SetPasswordToken).one()
        row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
        s.commit()
    r = signed_in_client.post("/api/auth/set-password", json={"token": t, "password": PASSWORD})
    assert r.status_code == 400


def test_member_endpoints_have_no_role_checks(signed_in_client):
    assert signed_in_client.get("/api/members").status_code == 200
    assert signed_in_client.get("/api/runs").status_code == 200


def test_two_members_have_identical_access(make_client, add_member):
    add_member("Priya", "priya@example.com")
    add_member("Tomas", "tomas@example.com")
    results = []
    for email in ("priya@example.com", "tomas@example.com"):
        c = make_client()
        signed = c.post("/api/auth/sign-in", json={"email": email, "password": PASSWORD})
        assert signed.status_code == 200
        me = c.get("/api/auth/me")
        results.append(
            (
                me.status_code,
                sorted(me.json()),
                c.get("/api/members").status_code,
                c.get("/api/members").json(),
                c.get("/api/runs").status_code,
                c.get("/api/runs").json(),
            )
        )
    for result in results:
        assert result[0] == result[2] == result[4] == 200
    assert results[0] == results[1]


def test_validation_error_does_not_echo_password(client):
    secret = "hunter2-very-secret"
    r = client.post("/api/auth/sign-in", json={"password": secret})
    assert r.status_code == 422
    assert secret not in r.text
    assert "input" not in r.json()["detail"][0]
