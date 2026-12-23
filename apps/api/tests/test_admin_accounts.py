from sqlalchemy import func, select

from app.models import Account
from tests.conftest import login


def count(db):
    return db.scalar(select(func.count()).select_from(Account))


def admin_client(client, make_account):
    make_account("root@example.com", role="admin")
    assert login(client, "root@example.com").status_code == 200


def test_admin_creates_admin_account(client, db, make_account):
    admin_client(client, make_account)
    r = client.post("/admin/accounts", json={"email": "new@example.com"})
    assert r.status_code == 201
    assert r.json()["status"] == "invitation_sent" and r.json()["email_sent"] is True
    stored = db.scalar(select(Account).where(Account.email == "new@example.com"))
    assert stored.role == "admin" and stored.password_hash is None
    listed = {a["email"]: a for a in client.get("/admin/accounts").json()}
    assert listed["new@example.com"]["status"] == "invitation_sent"
    assert listed["root@example.com"]["status"] == "active"


def test_customer_cannot_create_admin(client, db, make_account):
    make_account("c@example.com")
    login(client, "c@example.com")
    before = count(db)
    assert client.post("/admin/accounts", json={"email": "x@example.com"}).status_code == 403
    assert client.get("/admin/accounts").status_code == 403
    assert count(db) == before


def test_signed_out_cannot_create_admin(client, db):
    assert client.post("/admin/accounts", json={"email": "x@example.com"}).status_code == 401
    assert count(db) == 0


def test_first_password_link_emailed(client, make_account, mailer):
    admin_client(client, make_account)
    client.post("/admin/accounts", json={"email": "new@example.com"})
    assert [m.to for m in mailer.sent] == ["new@example.com"]
    assert "/set-password?token=" in mailer.sent[0].body


def test_mail_failure_keeps_account(client, db, make_account, mailer):
    admin_client(client, make_account)
    mailer.fail = True
    r = client.post("/admin/accounts", json={"email": "new@example.com"})
    assert r.status_code == 201 and r.json()["email_sent"] is False
    assert db.scalar(select(Account).where(Account.email == "new@example.com")) is not None


def test_resend_issues_new_link(client, make_account, mailer):
    admin_client(client, make_account)
    created = client.post("/admin/accounts", json={"email": "new@example.com"}).json()
    r = client.post(f"/admin/accounts/{created['id']}/resend")
    assert r.status_code == 200 and r.json()["email_sent"] is True
    assert len(mailer.sent) == 2 and mailer.sent[0].body != mailer.sent[1].body
    first = mailer.sent[0].body.split("token=")[1].split()[0]
    assert client.get(f"/auth/first-password/{first}").status_code == 410


def test_existing_email_is_409(client, make_account):
    admin_client(client, make_account)
    assert client.post("/admin/accounts", json={"email": "ROOT@example.com"}).status_code == 409
