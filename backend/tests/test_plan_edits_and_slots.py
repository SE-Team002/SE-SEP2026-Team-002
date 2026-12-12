"""Saved mentor edits to the session plan, and suggested session times."""

import uuid
from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.services.scheduling import app_timezone, parse_slot, suggest_slots
from tests.test_ai_features import _activate, _set_stacks
from tests.test_api_flows import (
    ADMIN_PASSWORD,
    approve_mentor,
    bearer,
    register,
    setup_student_and_mentor,
)


def _plan(client, relationship_id, headers):
    response = client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=headers)
    assert response.status_code == 200, response.get_json()
    return response.get_json()["data"]["plan"]


def _item(plan, key):
    return next(i for i in plan["items"] if i.get("key") == key)


def _paired(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _set_stacks(client, student_headers, mentor_headers)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    return student_headers, mentor_headers, relationship_id


# ---------------------------------------------------------------------------
# Mentor edits
# ---------------------------------------------------------------------------

def test_every_plan_item_has_a_stable_key(client, app):
    _, mentor_headers, relationship_id = _paired(client, app)
    keys = [i["key"] for i in _plan(client, relationship_id, mentor_headers)["items"]]
    assert keys == ["kickoff", "focus:docker", "focus:sql", "focus:system-design", "review"]


def test_mentor_edit_is_saved_and_visible_to_the_student(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)

    response = client.patch(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/focus:docker",
        headers=mentor_headers,
        json={"title": "Containerise your ML API", "objective": "Ship a Dockerfile.", "duration_minutes": 60},
    )
    assert response.status_code == 200, response.get_json()
    edited = _item(response.get_json()["data"]["plan"], "focus:docker")
    assert edited["title"] == "Containerise your ML API"
    assert edited["edited_by_mentor"] is True
    assert edited["ai_title"] == "Docker for ML Engineer"

    # Survives a fresh load, for both sides of the pair.
    for headers in (mentor_headers, student_headers):
        item = _item(_plan(client, relationship_id, headers), "focus:docker")
        assert item["title"] == "Containerise your ML API"
        assert item["objective"] == "Ship a Dockerfile."
        assert item["suggested_duration_minutes"] == 60
        assert item["edited_by_mentor"] is True

    # A second edit updates the same row; untouched fields are kept.
    response = client.patch(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/focus:docker",
        headers=mentor_headers,
        json={"duration_minutes": 90},
    )
    item = _item(response.get_json()["data"]["plan"], "focus:docker")
    assert item["title"] == "Containerise your ML API"
    assert item["suggested_duration_minutes"] == 90

    # Reset goes back to the AI suggestion.
    response = client.delete(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/focus:docker",
        headers=mentor_headers,
    )
    assert response.status_code == 200
    item = _item(response.get_json()["data"]["plan"], "focus:docker")
    assert item["title"] == "Docker for ML Engineer"
    assert item["edited_by_mentor"] is False


def test_scheduling_an_edited_suggestion_removes_it_from_the_plan(client, app):
    _, mentor_headers, relationship_id = _paired(client, app)
    client.patch(
        f"/api/v1/mentorships/{relationship_id}/session-plan/items/focus:system-design",
        headers=mentor_headers,
        json={"title": "Architecture deep dive"},
    )
    future = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Architecture deep dive", "scheduled_at": future},
    ).status_code == 201

    plan = _plan(client, relationship_id, mentor_headers)
    titles = [(i["title"], i["status"]) for i in plan["items"]]
    assert ("Architecture deep dive", "scheduled") in titles
    assert ("Architecture deep dive", "suggested") not in titles
    assert all(i.get("key") != "focus:system-design" for i in plan["items"])


def test_plan_edit_rules(client, app):
    student_headers, mentor_headers, relationship_id = _paired(client, app)
    url = f"/api/v1/mentorships/{relationship_id}/session-plan/items"

    # Only the pair's mentor may edit.
    assert client.patch(f"{url}/focus:sql", headers=student_headers, json={"title": "x"}).status_code == 403
    register(client, "other.mentor@test.local", role="mentor", display_name="Other")
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)
    approve_mentor(client, admin_headers, app, "other.mentor@test.local")
    other = bearer(client, "other.mentor@test.local")
    assert client.patch(f"{url}/focus:sql", headers=other, json={"title": "x"}).status_code == 403

    # Validation.
    assert client.patch(f"{url}/focus:sql", headers=mentor_headers, json={}).status_code == 400
    assert client.patch(f"{url}/focus:sql", headers=mentor_headers, json={"title": "  "}).status_code == 400
    assert client.patch(
        f"{url}/focus:sql", headers=mentor_headers, json={"duration_minutes": 5}
    ).status_code == 400
    assert client.patch(
        f"{url}/focus:sql", headers=mentor_headers, json={"title": "SQL", "rating": 5}
    ).status_code == 400
    assert client.patch(f"{url}/focus:cooking", headers=mentor_headers, json={"title": "x"}).status_code == 404

    # Scheduled sessions are not plan suggestions.
    future = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Kick-off", "scheduled_at": future},
    )
    session_key = f"session:{created.get_json()['data']['session']['id']}"
    assert client.patch(f"{url}/{session_key}", headers=mentor_headers, json={"title": "x"}).status_code == 409


# ---------------------------------------------------------------------------
# Suggested times
# ---------------------------------------------------------------------------

def test_parse_slot_reads_common_formats():
    assert parse_slot("Monday 18:00-19:00") == ([0], 18, 0, 60)
    assert parse_slot("Sat 10:30") == ([5], 10, 30, None)
    assert parse_slot("Thu 6-7 PM") == ([3], 18, 0, 60)
    assert parse_slot("Weekdays 7:00 pm") == ([0, 1, 2, 3, 4], 19, 0, None)
    assert parse_slot("Someday 10:00") is None
    assert parse_slot("Monday") is None


def test_suggested_slots_follow_availability_and_skip_clashes(client, app):
    _, mentor_headers, relationship_id = _paired(client, app)
    with app.app_context():
        relationship = db.session.get(MentorshipRelationship, uuid.UUID(relationship_id))
        profile = MentorProfile.query.filter_by(user_id=relationship.mentor_id).first()
        profile.availability = {"days": ["Monday", "Wednesday"], "time_slots": ["18:00-19:00"]}
        db.session.commit()

        tz = app_timezone()
        # Sunday 7 Dec 2025, noon local time.
        now = datetime(2025, 12, 7, 12, 0, tzinfo=tz).astimezone(timezone.utc)
        slots = suggest_slots(relationship, profile, 45, now=now)
        assert [s["local"] for s in slots] == [
            "2025-12-08T18:00",
            "2025-12-10T18:00",
            "2025-12-15T18:00",
        ]
        assert slots[0]["start"] == "2025-12-08T12:30:00Z"  # 18:00 IST
        assert slots[0]["availability_slot"] == "Monday 18:00-19:00"

    # A session already booked on Monday evening pushes the first suggestion on.
    monday = datetime(2026, 12, 14, 18, 15, tzinfo=app_timezone())
    with app.app_context():
        relationship = db.session.get(MentorshipRelationship, uuid.UUID(relationship_id))
        profile = MentorProfile.query.filter_by(user_id=relationship.mentor_id).first()
        db.session.add(
            MentorshipSession(
                relationship_id=relationship.id,
                created_by=relationship.mentor_id,
                topic="Booked",
                scheduled_at=monday.astimezone(timezone.utc),
                duration_minutes=30,
                status="scheduled",
            )
        )
        db.session.commit()
        now = datetime(2026, 12, 13, 12, 0, tzinfo=app_timezone()).astimezone(timezone.utc)
        slots = suggest_slots(relationship, profile, 45, now=now)
        assert slots[0]["local"] == "2026-12-16T18:00"


def test_plan_includes_suggested_slots(client, app):
    _, mentor_headers, relationship_id = _paired(client, app)
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={"availability": {"days": ["Monday", "Thursday"], "time_slots": ["19:00-20:00"]}},
    ).status_code == 200
    slots = _plan(client, relationship_id, mentor_headers)["suggested_slots"]
    assert 1 <= len(slots) <= 3
    assert all(s["local"].endswith("T19:00") for s in slots)
    assert all(datetime.fromisoformat(s["start"].replace("Z", "+00:00")) > datetime.now(timezone.utc) for s in slots)
