import pytest

from tests.conftest import h


def create(client, project, user, payload):
    return client.post(f"/projects/{project.id}/defects", headers=h(user), json=payload)


def listing(client, project, user):
    return client.get(f"/projects/{project.id}/defects", headers=h(user)).json()


def test_member_creates_defect_and_it_is_listed(client, project, reporter):  # AC1
    payload = {"title": "Crash", "description": "d", "severity": "Major", "priority": "High"}
    assert create(client, project, reporter, payload).status_code == 201
    items = listing(client, project, reporter)["items"]
    assert [i["title"] for i in items] == ["Crash"]


def test_new_defect_is_new_unassigned_with_reporter(client, project, reporter):  # AC2, 3, 4
    body = create(client, project, reporter, {"title": "Crash", "severity": "Major"}).json()
    assert body["status"] == "New"
    assert body["assignee"] is None
    assert body["reporter"]["id"] == reporter.id
    assert body["history"][0]["text"] == "Reported this defect"


@pytest.mark.parametrize("payload", [{"title": "  ", "severity": "Minor"}, {"title": "x"}])
def test_invalid_create_is_rejected(client, project, reporter, payload):  # AC25, 26
    assert create(client, project, reporter, payload).status_code == 422
    assert listing(client, project, reporter)["total"] == 0


def test_title_and_severity_only_is_enough(client, project, reporter):  # AC27
    assert (
        create(client, project, reporter, {"title": "T", "severity": "Trivial"}).status_code == 201
    )
    assert listing(client, project, reporter)["total"] == 1


def test_non_member_cannot_create(client, project, outsider):
    assert create(client, project, outsider, {"title": "T", "severity": "Minor"}).status_code == 404


def test_missing_caller_is_unauthorised(client, project):
    assert client.get(f"/projects/{project.id}/defects").status_code == 401


@pytest.mark.parametrize(
    "payload",
    [
        {"title": "x" * 201, "severity": "Minor"},
        {"title": "T", "severity": "Minor", "description": "x" * 20001},
    ],
)
def test_oversized_create_is_rejected(client, project, reporter, payload):
    assert create(client, project, reporter, payload).status_code == 422
