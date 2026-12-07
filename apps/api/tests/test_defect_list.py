import pytest
from sqlalchemy import text

from app.models import Defect, Project
from tests.conftest import h


def url(project):
    return f"/projects/{project.id}/defects"


def test_list_items_show_status_severity_owner(client, project, member, make_defect):  # AC5
    make_defect()
    item = client.get(url(project), headers=h(member)).json()["items"][0]
    assert {"status", "severity", "assignee"} <= item.keys()
    assert item["status"] == "New" and item["assignee"] is None


def test_search_matches_description_only(client, project, member, make_defect):  # AC14
    d = make_defect(title="Refund webhook", description="gateway timeout retries")
    make_defect(title="Other", description="nothing")
    got = client.get(url(project), params={"q": "timeout"}, headers=h(member)).json()["items"]
    assert [i["id"] for i in got] == [d.id]


def test_search_matches_key(client, project, member, make_defect):
    d = make_defect(title="Refund webhook")
    make_defect(title="Other")
    got = client.get(url(project), params={"q": f"DEF-{d.id}"}, headers=h(member)).json()["items"]
    assert [i["id"] for i in got] == [d.id]


def test_title_matches_rank_above_description_matches(client, project, member, make_defect):
    desc_only = make_defect(title="Webhook", description="timeout")
    title_hit = make_defect(title="Timeout on save", description="")
    got = client.get(url(project), params={"q": "timeout"}, headers=h(member)).json()["items"]
    assert [i["id"] for i in got] == [title_hit.id, desc_only.id]


@pytest.mark.parametrize(
    "param,value,key",
    [
        ("status", "Resolved", "status"),
        ("severity", "Critical", "severity"),
        ("priority", "Low", "priority"),
        ("assignee", "tomas", "assignee"),
        ("assignee", "none", "assignee"),
        ("reporter", "leila", "reporter"),
    ],
)
def test_filter_returns_only_matching(  # AC15
    client, project, member, leila, tomas, make_defect, param, value, key
):
    make_defect(
        status="Resolved",
        severity="Critical",
        priority="Low",
        assignee_id=tomas.id,
        reporter_id=leila.id,
    )
    make_defect(status="New", severity="Minor", priority="High")
    make_defect(status="New", severity="Major", priority="Medium", assignee_id=leila.id)
    value = {"tomas": str(tomas.id), "leila": str(leila.id)}.get(value, value)
    body = client.get(url(project), params={param: value}, headers=h(member)).json()
    assert 0 < len(body["items"]) < 3
    for item in body["items"]:
        got = item[key]
        if param == "assignee" and value == "none":
            assert got is None
        elif isinstance(got, dict):
            assert str(got["id"]) == value
        else:
            assert got == value


def test_other_project_is_not_searchable(client, session, project, member, make_defect):  # AC16
    other = Project(name="Payroll")
    session.add(other)
    session.commit()
    session.add(
        Defect(project_id=other.id, title="Ledger sync", severity="Major", reporter_id=member.id)
    )
    session.commit()
    assert client.get(url(other), params={"q": "ledger"}, headers=h(member)).status_code == 404
    got = client.get(url(project), params={"q": "ledger"}, headers=h(member)).json()
    assert got["items"] == []


def test_search_uses_gin_index(session, project, make_defect):
    session.execute(
        text(
            "INSERT INTO defects (project_id, title, description, severity, reporter_id) "
            "SELECT :p, 'Defect ' || g, 'filler text ' || g, 'Minor', :r "
            "FROM generate_series(1, 3000) g"
        ),
        {"p": project.id, "r": make_defect().reporter_id},
    )
    session.commit()
    session.execute(text("ANALYZE defects"))
    session.execute(text("SET enable_seqscan = off"))
    plan = session.execute(
        text(
            "EXPLAIN SELECT id FROM defects "
            "WHERE search_vector @@ websearch_to_tsquery('english', 'filler')"
        )
    ).all()
    assert "ix_defects_search_vector" in "\n".join(r[0] for r in plan)
