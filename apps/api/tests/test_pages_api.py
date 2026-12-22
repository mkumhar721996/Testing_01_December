import pytest
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.migration.inventory import read_inventory, take_inventory
from app.migration.migrate import migrate_entry
from tests.conftest import node

NODE_7 = node(
    7,
    "LandingPage",
    path="/about/leadership",
    title="Leadership",
    paragraphs=[{"type": "text_block", "text": "hi"}],
    fields={"body": "Our leaders"},
)


@pytest.fixture
def client(session):
    from app.migration.completion import map_paragraph_type

    map_paragraph_type(session, "text_block", component="TextBlock")
    pending = node(8, "Partner", path="/pending")
    take_inventory(session, [NODE_7, pending])
    migrate_entry(session, read_inventory(session)[0], NODE_7)
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_migrated_page_served_with_real_content_at_production_path(client):
    r = client.get("/api/pages/about/leadership")
    assert r.status_code == 200
    body = r.json()
    assert body["title"] == "Leadership"
    assert body["template_type"] == "LandingPage"
    assert body["path"] == "about/leadership"
    assert body["content"] == {**NODE_7["fields"], "paragraphs": NODE_7["paragraphs"]}


def test_unknown_path_404(client):
    assert client.get("/api/pages/nope").status_code == 404


def test_unmigrated_page_404(client):
    assert client.get("/api/pages/pending").status_code == 404


def test_closeout_endpoint_reports_counts_only(client):
    r = client.get("/api/migration/closeout")
    assert r.status_code == 200
    assert r.json()["inventory_count"] == 2
    assert r.json()["ok"] is False
