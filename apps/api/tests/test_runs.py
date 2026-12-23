def test_runs_require_sign_in(client):
    assert client.get("/api/runs").status_code == 401
    assert client.get("/api/members").status_code == 401
    r = client.post("/api/members", json={"name": "J", "email": "j@example.com"})
    assert r.status_code == 401


def test_signed_in_runs_is_a_list(signed_in_client):
    assert signed_in_client.get("/api/runs").json() == []
