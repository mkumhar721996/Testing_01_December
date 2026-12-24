import pytest


@pytest.mark.parametrize("roles", ["teacher", "admin", "teacher,admin"])
def test_teacher_or_admin_gets_overview(client, make_session_cookie, roles):
    client.cookies.set("session", make_session_cookie(roles))
    assert client.get("/api/school/overview").status_code == 200


@pytest.mark.parametrize("roles", ["guardian", ""])
def test_other_roles_get_403(client, make_session_cookie, roles):
    client.cookies.set("session", make_session_cookie(roles))
    assert client.get("/api/school/overview").status_code == 403


def test_no_session_gets_401(client):
    assert client.get("/api/school/overview").status_code == 401


def test_expired_session_gets_401(client, make_session_cookie):
    client.cookies.set("session", make_session_cookie("admin", expired=True))
    assert client.get("/api/school/overview").status_code == 401


def test_response_keys(client, teacher_cookie):
    body = client.get("/api/school/overview").json()
    assert set(body) == {"today", "term", "has_data", "tiles", "classes", "needs_attention"}
    assert body["today"] == "2026-12-24"
