"""Regression tests for reallotment capacity, admin approval, early attendance,
mentor suspension, audit ids and CORS."""

import uuid
from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.audit import AuditLog
from app.models.mentor import MentorProfile
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.session import MentorshipSession
from app.models.user import User
from tests.test_api_flows import (
    ADMIN_PASSWORD,
    approve_mentor,
    bearer,
    create_admin,
    put_mentor_profile,
    put_student_profile,
    register,
    setup_student_and_mentor,
    user_id,
)


def _request_and_accept(client, student_headers, mentor_headers, mentor_id):
    submitted = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": mentor_id,
            "problem_statement": "I need help planning ML projects.",
            "career_goal": "Become a data scientist.",
            "expected_outcome": "A project roadmap.",
        },
    )
    assert submitted.status_code == 201, submitted.get_json()
    request_id = submitted.get_json()["data"]["request"]["id"]
    accepted = client.post(
        f"/api/v1/mentorship-requests/{request_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200, accepted.get_json()
    return request_id, accepted.get_json()["data"]["relationship"]["id"]


def _file_reallotment(client, student_headers, relationship_id):
    response = client.post(
        f"/api/v1/mentorships/{relationship_id}/reallotment-requests",
        headers=student_headers,
        json={"reason_category": "other", "detailed_justification": "Need a different domain focus."},
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()["data"]["reallotment_request"]["id"]


def test_reallotment_respects_pending_allotments(client, app):
    create_admin(app)
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)

    pairs = []
    for index, mentor_tag in enumerate(["a", "b"]):
        student_email = f"s{index}@test.local"
        mentor_email = f"m{mentor_tag}@test.local"
        register(client, student_email)
        register(client, mentor_email, role="mentor")
        approve_mentor(client, admin_headers, app, mentor_email)
        student_headers = bearer(client, student_email)
        mentor_headers = bearer(client, mentor_email)
        put_student_profile(client, student_headers)
        put_mentor_profile(client, mentor_headers, max_mentees=1)
        _, relationship_id = _request_and_accept(
            client, student_headers, mentor_headers, user_id(app, mentor_email)
        )
        pairs.append((student_headers, relationship_id))

    register(client, "mc@test.local", role="mentor")
    approve_mentor(client, admin_headers, app, "mc@test.local")
    put_mentor_profile(client, bearer(client, "mc@test.local"), max_mentees=1)
    spare_mentor_id = user_id(app, "mc@test.local")

    # First approval moves student 0 to the only free mentor (C) as a pending allotment.
    first = client.post(
        f"/api/v1/admin/reallotment-requests/{_file_reallotment(client, *pairs[0])}/approve",
        headers=admin_headers,
        json={},
    )
    assert first.status_code == 200, first.get_json()
    assert first.get_json()["data"]["new_mentor"]["id"] == spare_mentor_id

    # Second approval must not hand C another student; mentor A is free again.
    second = client.post(
        f"/api/v1/admin/reallotment-requests/{_file_reallotment(client, *pairs[1])}/approve",
        headers=admin_headers,
        json={},
    )
    assert second.status_code == 200, second.get_json()
    assert second.get_json()["data"]["new_mentor"]["id"] == user_id(app, "ma@test.local")

    with app.app_context():
        pending_for_spare = MentorshipRelationship.query.filter_by(
            mentor_id=uuid.UUID(spare_mentor_id), status="pending"
        ).count()
        assert pending_for_spare == 1


def test_reallotment_audit_rows_have_entity_ids(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _, relationship_id = _request_and_accept(
        client, student_headers, mentor_headers, user_id(app, "mentor@test.local")
    )
    request_id = _file_reallotment(client, student_headers, relationship_id)

    with app.app_context():
        row = AuditLog.query.filter_by(action="reallotment.request").one()
        assert row.entity_id == request_id


def test_admin_approve_records_signoff_on_active_match(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    request_id, relationship_id = _request_and_accept(
        client, student_headers, mentor_headers, user_id(app, "mentor@test.local")
    )

    approved = client.post(
        f"/api/v1/admin/mentorship-requests/{request_id}/decision",
        headers=admin_headers,
        json={"decision": "approve", "notes": "Looks good."},
    )
    assert approved.status_code == 200, approved.get_json()
    data = approved.get_json()["data"]
    assert data["relationship"]["status"] == "active"
    assert data["request"]["admin_decided_at"] is not None

    with app.app_context():
        profile = MentorProfile.query.filter_by(user_id=uuid.UUID(user_id(app, "mentor@test.local"))).one()
        assert profile.active_mentee_count == 1  # not double counted

    again = client.post(
        f"/api/v1/admin/mentorship-requests/{request_id}/decision",
        headers=admin_headers,
        json={"decision": "approve"},
    )
    assert again.status_code == 409


def test_attendance_blocked_before_scheduled_time(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _, relationship_id = _request_and_accept(
        client, student_headers, mentor_headers, user_id(app, "mentor@test.local")
    )
    future = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=student_headers,
        json={"topic": "Intro call", "scheduled_at": future},
    )
    session_id = created.get_json()["data"]["session"]["id"]

    early = client.post(f"/api/v1/sessions/{session_id}/attendance", headers=student_headers, json={})
    assert early.status_code == 409

    # Once the scheduled time has passed, both confirmations complete the session.
    with app.app_context():
        session = db.session.get(MentorshipSession, uuid.UUID(session_id))
        session.scheduled_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db.session.commit()

    assert client.post(f"/api/v1/sessions/{session_id}/attendance", headers=student_headers, json={}).status_code == 200
    done = client.post(
        f"/api/v1/sessions/{session_id}/attendance",
        headers=mentor_headers,
        json={"feedback_notes": "Covered the roadmap."},
    )
    assert done.status_code == 200
    assert done.get_json()["data"]["session"]["status"] == "completed"


def test_suspending_mentor_releases_mentees(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    mentor_id = user_id(app, "mentor@test.local")
    _, relationship_id = _request_and_accept(client, student_headers, mentor_headers, mentor_id)

    # A second student has a request waiting in the mentor's inbox.
    register(client, "other@test.local")
    other_headers = bearer(client, "other@test.local")
    put_student_profile(client, other_headers)
    waiting = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=other_headers,
        json={
            "mentor_id": mentor_id,
            "problem_statement": "Need help with SQL.",
            "career_goal": "Analyst.",
            "expected_outcome": "Practice plan.",
        },
    )
    assert waiting.status_code == 201, waiting.get_json()

    suspended = client.patch(
        f"/api/v1/admin/mentors/{mentor_id}",
        headers=admin_headers,
        json={"account_status": "suspended"},
    )
    assert suspended.status_code == 200, suspended.get_json()

    mine = client.get("/api/v1/students/me/mentorship", headers=student_headers)
    assert mine.get_json()["data"]["mentorship"] is None

    with app.app_context():
        relationship = db.session.get(MentorshipRelationship, uuid.UUID(relationship_id))
        assert relationship.status == "cancelled"
        assert relationship.end_reason == "mentor_suspended"
        mentor = db.session.get(User, uuid.UUID(mentor_id))
        assert mentor.mentor_profile.active_mentee_count == 0
        student = User.query.filter_by(email="student@test.local").one()
        assert student.student_profile.has_active_mentor is False
        assert student.student_profile.seeking_mentor is True
        assert MentorshipRequest.query.filter_by(mentor_id=mentor.id, status="submitted").count() == 0


def test_cors_only_allows_configured_origins(client):
    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    blocked = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "Access-Control-Allow-Origin" not in blocked.headers
