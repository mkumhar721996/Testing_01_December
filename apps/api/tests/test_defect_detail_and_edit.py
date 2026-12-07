import pytest

from tests.conftest import h


@pytest.fixture
def defect(make_defect):
    return make_defect(title="Old", description="Desc", severity="Minor", priority="Low")


@pytest.fixture
def api(client, defect):
    path = f"/defects/{defect.id}"

    class Api:
        def get(self, user=None):
            return client.get(path, headers=h(user)).json()

        def patch(self, user, body):
            return client.patch(path, headers=h(user), json=body)

    return Api()


def test_detail_shows_core_fields(api, reporter):  # AC6
    body = api.get(reporter)
    assert body.keys() >= {
        "title",
        "description",
        "priority",
        "reporter",
        "status",
        "severity",
        "assignee",
        "history",
        "key",
        "permissions",
    }
    assert body["permissions"] == {"can_edit_text": True, "can_triage": False}


def test_non_member_gets_404(client, defect, outsider):
    assert client.get(f"/defects/{defect.id}", headers=h(outsider)).status_code == 404


def test_reporter_saves_title_and_description(api, reporter):  # AC7
    r = api.patch(reporter, {"title": "New", "description": "Newer"})
    assert r.status_code == 200
    body = api.get(reporter)
    assert (body["title"], body["description"]) == ("New", "Newer")


def test_manager_sets_severity_priority(api, manager):  # AC8, 9
    assert api.patch(manager, {"severity": "Critical", "priority": "High"}).status_code == 200
    body = api.get(manager)
    assert (body["severity"], body["priority"]) == ("Critical", "High")


def test_manager_assigns_then_reassigns(api, manager, leila, tomas):  # AC10, 11
    api.patch(manager, {"assignee_id": leila.id})
    assert api.get(manager)["assignee"]["id"] == leila.id
    api.patch(manager, {"assignee_id": tomas.id})
    assert api.get(manager)["assignee"]["id"] == tomas.id


def test_assignee_must_be_a_member(api, manager, outsider):
    assert api.patch(manager, {"assignee_id": outsider.id}).status_code == 422
    assert api.get(manager)["assignee"] is None


def test_reporter_edits_description_of_resolved_defect(session, defect, api, reporter):  # AC18
    defect.status = "Resolved"
    session.commit()
    assert api.patch(reporter, {"description": "More"}).status_code == 200
    assert api.get(reporter)["description"] == "More"


def test_title_change_listed_in_history(api, reporter):  # AC19
    api.patch(reporter, {"title": "New"})
    texts = [e["text"] for e in api.get(reporter)["history"]]
    assert texts[0] == 'Changed the title from "Old" to "New"'


def test_non_reporter_cannot_change_title(api, member):  # AC21
    assert api.patch(member, {"title": "Hijack"}).status_code == 403
    assert api.get(member)["title"] == "Old"


@pytest.mark.parametrize("field,value", [("severity", "Trivial"), ("priority", "High")])
def test_reporter_non_manager_cannot_triage(api, reporter, field, value):  # AC22, 23
    before = api.get(reporter)[field]
    assert api.patch(reporter, {field: value}).status_code == 403
    assert api.get(reporter)[field] == before


def test_non_manager_cannot_assign(api, member, leila):  # AC24
    assert api.patch(member, {"assignee_id": leila.id}).status_code == 403
    assert api.get(member)["assignee"] is None


def test_mixed_allowed_and_forbidden_changes_nothing(api, reporter):
    assert api.patch(reporter, {"title": "New", "severity": "Critical"}).status_code == 403
    body = api.get(reporter)
    assert (body["title"], body["severity"]) == ("Old", "Minor")


@pytest.mark.parametrize("body", [{"title": " "}, {"status": "Closed"}, {"severity": "Blocker"}])
def test_invalid_patch_is_rejected(api, reporter, body):
    assert api.patch(reporter, body).status_code == 422
    assert api.get(reporter)["title"] == "Old"


@pytest.mark.parametrize("body", [{"title": "x" * 201}, {"description": "x" * 20001}])
def test_oversized_patch_is_rejected(api, reporter, body):
    assert api.patch(reporter, body).status_code == 422
