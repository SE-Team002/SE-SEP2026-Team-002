"""Mentor removes a suggested session from the plan, or cancels a scheduled one."""

from datetime import datetime, timedelta, timezone

from tests.test_api_flows import backdate_session
from tests.test_plan_edits_and_slots import _item, _paired, _plan


def _patch(client, relationship_id, key, headers, body):
    return client.patch(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/{key}",
        headers=headers,
        json=body,
    )


def _schedule(client, relationship_id, headers, topic):
    when = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    response = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=headers,
        json={"topic": topic, "scheduled_at": when},
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()["data"]["session"]["id"]


def test_mentor_removes_and_restores_a_suggestion(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)

    response = _patch(client, relationship_id, "focus:sql", mentor_headers, {"dismissed": True})
    assert response.status_code == 200, response.get_json()
    plan = response.get_json()["data"]["plan"]
    assert all(i.get("key") != "focus:sql" for i in plan["items"])
    assert plan["dismissed_items"] == [{"key": "focus:sql", "title": "SQL for ML Engineer", "focus_skill": "SQL"}]
    # Order closes the gap.
    assert [i["order"] for i in plan["items"]] == list(range(1, len(plan["items"]) + 1))

    # The student sees the same plan.
    student_plan = _plan(client, relationship_id, student_headers)
    assert all(i.get("key") != "focus:sql" for i in student_plan["items"])

    # Survives reload, then can be restored without looking "edited".
    assert _plan(client, relationship_id, mentor_headers)["dismissed_items"][0]["key"] == "focus:sql"
    response = _patch(client, relationship_id, "focus:sql", mentor_headers, {"dismissed": False})
    assert response.status_code == 200
    plan = response.get_json()["data"]["plan"]
    restored = _item(plan, "focus:sql")
    assert restored["title"] == "SQL for ML Engineer"
    assert not restored.get("edited_by_mentor")
    assert plan["dismissed_items"] == []


def test_removed_suggestion_keeps_mentor_wording_when_restored(client, app):
    _, mentor_headers, relationship_id = _paired(client, app)
    _patch(client, relationship_id, "focus:docker", mentor_headers, {"title": "Containerise your API"})
    plan = _patch(client, relationship_id, "focus:docker", mentor_headers, {"dismissed": True}).get_json()["data"]["plan"]
    assert plan["dismissed_items"][0]["title"] == "Containerise your API"

    plan = _patch(client, relationship_id, "focus:docker", mentor_headers, {"dismissed": False}).get_json()["data"]["plan"]
    assert _item(plan, "focus:docker")["title"] == "Containerise your API"

    # Reset also brings a removed suggestion back to the AI version.
    _patch(client, relationship_id, "focus:docker", mentor_headers, {"dismissed": True})
    response = client.delete(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/focus:docker", headers=mentor_headers
    )
    assert response.status_code == 200
    assert _item(response.get_json()["data"]["plan"], "focus:docker")["title"] == "Docker for ML Engineer"


def test_remove_rules(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)
    assert _patch(client, relationship_id, "focus:sql", student_headers, {"dismissed": True}).status_code == 403
    assert _patch(client, relationship_id, "focus:sql", mentor_headers, {"dismissed": "yes"}).status_code == 400
    assert _patch(client, relationship_id, "focus:nope", mentor_headers, {"dismissed": True}).status_code == 404


def test_mentor_cancels_a_scheduled_session(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)
    session_id = _schedule(client, relationship_id, mentor_headers, "Docker for ML Engineer")
    plan = _plan(client, relationship_id, mentor_headers)
    assert any(i.get("session_id") == session_id and i["status"] == "scheduled" for i in plan["items"])
    assert all(i.get("key") != "focus:docker" for i in plan["items"])

    # Only the mentor can cancel.
    assert client.post(f"/api/v1/sessions/{session_id}/cancel", headers=student_headers).status_code == 403

    response = client.post(
        f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers, json={"reason": "Clash with exams"}
    )
    assert response.status_code == 200, response.get_json()
    session = response.get_json()["data"]["session"]
    assert session["status"] == "cancelled"
    assert "Clash with exams" in session["notes"]

    # Gone from the plan, and the topic is suggested again.
    plan = _plan(client, relationship_id, mentor_headers)
    assert all(i.get("session_id") != session_id for i in plan["items"])
    assert _item(plan, "focus:docker")["status"] == "suggested"

    # Still listed for both, marked cancelled; cannot be cancelled twice.
    sessions = client.get(f"/api/v1/mentorships/{relationship_id}/sessions", headers=student_headers).get_json()
    listed = next(s for s in sessions["data"]["sessions"] if s["id"] == session_id)
    assert listed["status"] == "cancelled"
    assert client.post(f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers).status_code == 409


def test_cannot_cancel_after_attendance(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)
    session_id = _schedule(client, relationship_id, mentor_headers, "Kick-off")
    backdate_session(app, session_id)
    assert client.post(
        f"/api/v1/sessions/{session_id}/attendance", headers=student_headers, json={"confirmed": True}
    ).status_code == 200
    assert client.post(f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers).status_code == 409
