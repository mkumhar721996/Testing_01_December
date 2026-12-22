import pytest

from app.migration.completion import (
    NotCompletable,
    closeout_report,
    map_paragraph_type,
    mark_complete,
    record_functional_check,
    record_functional_difference,
    record_visual_signoff,
    resolve_functional_differences,
)
from app.migration.inventory import read_inventory, take_inventory
from app.migration.migrate import migrate_entry
from app.migration.models import EntryStatus
from tests.conftest import node


def _migrated(session, nodes=None):
    nodes = nodes or [node(1, "Partner")]
    take_inventory(session, nodes)
    by_id = {n["nid"]: n for n in nodes}
    for e in read_inventory(session):
        migrate_entry(session, e, by_id[e.node_id])
    return read_inventory(session)


def _ready(session, entry):
    record_functional_check(session, entry.id, "r")
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=1.0)


def test_functional_difference_blocks_completion(session):
    entry = _migrated(session)[0]
    _ready(session, entry)
    record_functional_difference(session, entry.id, "form submit differs")
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_difference_after_check_invalidates_check_until_rechecked(session):
    entry = _migrated(session)[0]
    _ready(session, entry)
    record_functional_difference(session, entry.id, "form submit differs")
    resolve_functional_differences(session, entry.id)
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)
    record_functional_check(session, entry.id, "r")
    mark_complete(session, entry.id)
    assert entry.status == EntryStatus.COMPLETE


def test_no_functional_check_blocks_completion(session):
    entry = _migrated(session)[0]
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=0.5)
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_remigrated_complete_entry_must_pass_gate_again(session):
    entry = _migrated(session)[0]
    _ready(session, entry)
    mark_complete(session, entry.id)
    migrate_entry(session, entry, node(1, "Partner"))
    assert entry.status == EntryStatus.MIGRATED
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_mapping_type_moves_incomplete_page_back_to_migrated(session):
    entry = _migrated(session, [node(1, "Partner", paragraphs=[{"type": "hero_video"}])])[0]
    assert entry.status == EntryStatus.INCOMPLETE
    _ready(session, entry)
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)
    map_paragraph_type(session, "hero_video", component="HeroVideo")
    assert entry.status == EntryStatus.MIGRATED


def test_no_signoff_blocks_completion(session):
    entry = _migrated(session)[0]
    record_functional_check(session, entry.id, "r")
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_signoff_over_two_percent_blocks_completion(session):
    entry = _migrated(session)[0]
    record_functional_check(session, entry.id, "r")
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=2.01)
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_later_failing_signoff_overrides_earlier_passing_one(session):
    entry = _migrated(session)[0]
    record_functional_check(session, entry.id, "r")
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=1.0)
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=8.0)
    with pytest.raises(NotCompletable):
        mark_complete(session, entry.id)


def test_later_passing_signoff_overrides_earlier_failing_one(session):
    entry = _migrated(session)[0]
    record_functional_check(session, entry.id, "r")
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=8.0)
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=1.0)
    mark_complete(session, entry.id)
    assert entry.status == EntryStatus.COMPLETE


def test_signoff_at_two_percent_allows_completion(session):
    entry = _migrated(session)[0]
    record_functional_check(session, entry.id, "r")
    record_visual_signoff(session, entry.id, reviewer="r", diff_percent=2.0)
    mark_complete(session, entry.id)
    assert entry.status == EntryStatus.COMPLETE


@pytest.mark.parametrize("bad", [-0.1, 100.1])
def test_signoff_rejects_out_of_range_percent(session, bad):
    entry = _migrated(session)[0]
    with pytest.raises(ValueError):
        record_visual_signoff(session, entry.id, reviewer="r", diff_percent=bad)


def test_status_enum_has_no_skipped_or_deferred():
    assert {s.value for s in EntryStatus}.isdisjoint({"skipped", "deferred"})


def test_closeout_complete_count_equals_inventory(session):
    entries = _migrated(session, [node(1, "Partner"), node(2, "services")])
    assert closeout_report(session).ok is False
    for e in entries:
        _ready(session, e)
        mark_complete(session, e.id)
    r = closeout_report(session)
    assert r.complete_count == r.inventory_count == 2
    assert r.ok


def test_closeout_not_ok_when_one_page_incomplete(session):
    entries = _migrated(session, [node(1, "Partner"), node(2, "services")])
    _ready(session, entries[0])
    mark_complete(session, entries[0].id)
    r = closeout_report(session)
    assert r.complete_count == 1 and r.inventory_count == 2
    assert r.ok is False
