import pytest

from app.models import RunTest

ENDINGS = ["failed", "stopped_partway", "stopped_by_user", "finished"]


def test_get_run_reports_derived_progress(client, session, make_run):
    run = make_run()
    body = client.get(f"/api/runs/{run.id}").json()
    assert (body["done"], body["total"], body["status"]) == (2, 4, "running")

    running = next(t for t in run.tests if t.state == "running")
    running.state = "passed"
    session.commit()
    assert client.get(f"/api/runs/{run.id}").json()["done"] == 3


def test_get_unknown_run_is_404(client):
    r = client.get("/api/runs/999")
    assert r.status_code == 404
    assert r.json() == {"detail": "Run not found"}


def test_stop_running_run_ends_it(client, make_run):
    run = make_run()
    r = client.post(f"/api/runs/{run.id}/stop")
    assert r.status_code == 200 and r.json()["status"] == "stopped_by_user"
    assert r.json()["ended_at"] is not None


def test_stop_unknown_run_is_404(client):
    assert client.post("/api/runs/999/stop").status_code == 404


def test_stop_ended_run_is_409_and_keeps_outcome(client, make_run):
    run = make_run(status="failed")
    r = client.post(f"/api/runs/{run.id}/stop")
    assert r.status_code == 409
    assert r.json() == {"detail": "Run is not in progress"}
    assert client.get(f"/api/runs/{run.id}").json()["status"] == "failed"


def test_list_runs_shows_every_run_in_progress(client, make_run):
    make_run()
    make_run()
    make_run(status="finished")
    body = client.get("/api/runs").json()
    assert [r["key"] for r in body["in_progress"]] == ["RUN-1", "RUN-2"]
    assert all(r["status"] == "running" for r in body["in_progress"])
    assert len(body["recently_ended"]) == 1


@pytest.mark.parametrize("ending", ENDINGS)
def test_ended_run_reports_its_ending(client, make_run, ending):
    run = make_run(status=ending)
    assert client.get(f"/api/runs/{run.id}").json()["status"] == ending


def test_only_stop_endpoint_sets_stopped_by_user(client, make_run):
    partway = make_run(status="stopped_partway")
    failed = make_run(status="failed", error_summary="Test system stopped responding")
    running = make_run()
    assert client.get(f"/api/runs/{partway.id}").json()["stopped_by"] is None
    assert client.get(f"/api/runs/{failed.id}").json()["stopped_by"] is None
    stopped = client.post(f"/api/runs/{running.id}/stop").json()
    assert stopped["status"] == "stopped_by_user"
    assert stopped["ended_at"] is not None


def test_recently_ended_is_newest_first_and_capped_at_10(client, make_run):
    runs = [make_run(status="finished", ended_minutes_ago=i + 1) for i in range(11)]
    ended = client.get("/api/runs").json()["recently_ended"]
    assert len(ended) == 10
    assert [r["id"] for r in ended] == [r.id for r in runs[:10]]


def test_run_detail_lists_tests_in_order(client, make_run):
    run = make_run()
    tests = client.get(f"/api/runs/{run.id}").json()["tests"]
    assert [t["state"] for t in tests] == ["passed", "passed", "running", "waiting"]
    assert RunTest  # model is importable for the executor
