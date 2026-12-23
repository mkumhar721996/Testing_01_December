def test_signed_in_member_creates_account(signed_in_client):
    r = signed_in_client.post("/api/members", json={"name": "Jun Watanabe", "email": "jun@example.com"})
    assert r.status_code == 201
    assert r.json()["status"] == "Invited"
    listed = signed_in_client.get("/api/members").json()
    assert "jun@example.com" in [m["email"] for m in listed]


def test_create_member_emails_set_password_link(signed_in_client, mailer):
    signed_in_client.post("/api/members", json={"name": "Jun Watanabe", "email": "Jun@example.com"})
    assert len(mailer.sent) == 1
    assert mailer.sent[0].to == "jun@example.com"
    assert "/set-password?token=" in mailer.sent[0].link


def test_mail_failure_rolls_back_member(signed_in_client, mailer):
    mailer.fail = True
    r = signed_in_client.post("/api/members", json={"name": "Jun", "email": "jun@example.com"})
    assert r.status_code == 502
    emails = [m["email"] for m in signed_in_client.get("/api/members").json()]
    assert "jun@example.com" not in emails


def test_duplicate_and_invalid_email(signed_in_client):
    dup = signed_in_client.post("/api/members", json={"name": "P", "email": "priya@example.com"})
    assert dup.status_code == 409
    bad = signed_in_client.post("/api/members", json={"name": "P", "email": "not-an-email"})
    assert bad.status_code == 422


def test_listed_status_is_active_when_password_set(signed_in_client):
    assert signed_in_client.get("/api/members").json()[0]["status"] == "Active"
