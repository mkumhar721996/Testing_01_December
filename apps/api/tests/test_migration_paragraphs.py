import pytest

from app.migration.completion import (
    closeout_report,
    exclude_paragraph_type,
    get_mapping,
    map_paragraph_type,
)
from app.migration.inventory import read_inventory, take_inventory
from app.migration.migrate import migrate_entry
from app.migration.models import EntryStatus
from tests.conftest import node


def _setup(session, paragraphs):
    n = node(1, "Partner", paragraphs=paragraphs)
    take_inventory(session, [n])
    entry = read_inventory(session)[0]
    migrate_entry(session, entry, n)
    return entry


def test_unmapped_paragraph_type_flags_page_incomplete(session):
    entry = _setup(session, [{"type": "hero_video"}])
    assert entry.status == EntryStatus.INCOMPLETE
    assert get_mapping(session, "hero_video").state == "unmapped"


def test_closeout_fails_until_type_mapped_or_excluded(session):
    _setup(session, [{"type": "hero_video"}])
    assert closeout_report(session).ok is False
    assert closeout_report(session).unresolved_paragraph_types == ["hero_video"]
    exclude_paragraph_type(session, "hero_video", reason="retired on production")
    assert closeout_report(session).unresolved_paragraph_types == []


def test_mapped_type_does_not_flag_page(session):
    map_paragraph_type(session, "text_block", component="TextBlock")
    entry = _setup(session, [{"type": "text_block"}])
    assert entry.status == EntryStatus.MIGRATED


def test_exclusion_requires_reason(session):
    with pytest.raises(ValueError):
        exclude_paragraph_type(session, "hero_video", reason="")
    with pytest.raises(ValueError):
        exclude_paragraph_type(session, "hero_video", reason="   ")
