from app.schemas import ClassesTile, FeesTile, StudentsTile, Term
from app.services.school_overview import build_overview
from tests.conftest import NOW, TODAY


def test_tiles_figures(seeded_session):
    o = build_overview(seeded_session, TODAY, NOW)
    assert o.tiles.students_enrolled == StudentsTile(count=482, joined_this_term=6)
    assert o.tiles.attendance_today.percentage == 94
    assert o.tiles.attendance_today.present == 47
    assert o.tiles.attendance_today.expected == 50
    assert o.tiles.classes_today == ClassesTile(count=18, awaiting_attendance=2)
    assert o.tiles.fees_overdue == FeesTile(count=7, oldest_days=12)


def test_attendance_percentage_none_when_nothing_marked(session_with_unordered_classes):
    o = build_overview(session_with_unordered_classes, TODAY, NOW)
    assert o.tiles.attendance_today.percentage is None


def test_term_and_week(seeded_session):
    assert build_overview(seeded_session, TODAY, NOW).term == Term(
        name="Autumn term", week_number=14
    )


def test_term_is_none_without_calendar(session):
    assert build_overview(session, TODAY, NOW).term is None


def test_classes_sorted_by_start_time(session_with_unordered_classes):
    o = build_overview(session_with_unordered_classes, TODAY, NOW)
    times = [c.start_time for c in o.classes]
    assert times == sorted(times) and len(times) > 1
    assert [c.status for c in o.classes] == ["due_now", "due_now", "upcoming"]


def test_needs_attention_oldest_first_with_count(session_with_items):
    o = build_overview(session_with_items, TODAY, NOW)
    assert [i.name for i in o.needs_attention.items] == ["Oldest", "Middle", "Newest"]
    assert o.needs_attention.count == 3


def test_has_data_false_without_students(session):
    assert build_overview(session, TODAY, NOW).has_data is False
