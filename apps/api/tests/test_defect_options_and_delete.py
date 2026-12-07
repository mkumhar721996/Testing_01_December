from tests.conftest import h


def test_severity_and_priority_choices_are_exact(client, project, member):  # AC12, 13
    o = client.get("/meta/defect-options", headers=h(member)).json()
    assert o["severities"] == ["Critical", "Major", "Minor", "Trivial"]
    assert o["priorities"] == ["High", "Medium", "Low"]
    url = f"/projects/{project.id}/defects"
    bad = client.post(url, headers=h(member), json={"title": "x", "severity": "Blocker"})
    assert bad.status_code == 422


def test_defect_cannot_be_deleted(client, project, manager, make_defect):  # AC17
    d = make_defect()
    assert client.delete(f"/defects/{d.id}", headers=h(manager)).status_code == 405
    assert client.get(f"/defects/{d.id}", headers=h(manager)).status_code == 200
    listed = client.get(f"/projects/{project.id}/defects", headers=h(manager)).json()["items"]
    assert d.id in [i["id"] for i in listed]
