from app.services.memberships import remove_member
from tests.conftest import h


def test_removing_owner_clears_assignment(
    client, session, project, manager, leila, tomas, make_defect
):  # AC20
    hers = make_defect(assignee_id=leila.id)
    his = make_defect(assignee_id=tomas.id)
    remove_member(session, project.id, leila.id, actor_id=manager.id)
    d = client.get(f"/defects/{hers.id}", headers=h(manager)).json()
    assert d["assignee"] is None
    assert any("removed from the project" in e["text"] for e in d["history"])
    other = client.get(f"/defects/{his.id}", headers=h(manager)).json()
    assert other["assignee"]["id"] == tomas.id
    assert client.get(f"/projects/{project.id}/members", headers=h(manager)).status_code == 200
    assert leila.name not in [
        m["name"] for m in client.get(f"/projects/{project.id}/members", headers=h(manager)).json()
    ]
