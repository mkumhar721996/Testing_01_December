import pytest

from app.migration.completion import NotCompletable, mark_complete
from app.migration.inventory import read_inventory, take_inventory
from app.migration.migrate import migrate_all
from app.migration.models import EntryStatus, MigrationFailure
from tests.conftest import node

BROKEN_NODE = node(5, "Partner", paragraphs=["not-a-dict"])
GOOD_NODE = node(6, "Partner")


def _entry(session, nid):
    return next(e for e in read_inventory(session) if e.node_id == nid)


def test_failed_node_logged_and_not_complete(session):
    take_inventory(session, [BROKEN_NODE, GOOD_NODE])
    migrate_all(session, {5: BROKEN_NODE, 6: GOOD_NODE})
    broken = _entry(session, 5)
    assert broken.status == EntryStatus.FAILED
    assert session.query(MigrationFailure).filter_by(entry_id=broken.id).count() == 1
    assert _entry(session, 6).status == EntryStatus.MIGRATED
    with pytest.raises(NotCompletable):
        mark_complete(session, broken.id)


def test_missing_export_node_is_a_logged_failure(session):
    take_inventory(session, [GOOD_NODE])
    summary = migrate_all(session, {})
    assert summary["failed"] == 1
    assert _entry(session, 6).status == EntryStatus.FAILED
