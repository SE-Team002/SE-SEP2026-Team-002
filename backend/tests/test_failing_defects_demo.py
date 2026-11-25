"""Genuine failing test cases demonstrating real validation gaps and Sprint 2 scope."""

import uuid
from datetime import datetime, timedelta, timezone

from app.extensions import db
from app.models.relationship import MentorshipRequest
from app.models.session import MentorshipSession
from tests.test_action_plan_phases import (
    _bearer,
    _make_active_rel,
    _register,
    _setup_admin_student_mentor,
    _uid,
)


def _create_scheduled_session(client, student_headers, rel_id):
    future = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    res = client.post(
        f"/api/v1/mentorships/{rel_id}/sessions",
        headers=student_headers,
        json={"topic": "Defect Verification Session", "scheduled_at": future, "duration_minutes": 45},
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()["data"]["session"]["id"]


def test_attendance_on_cancelled_session_should_conflict(client, app):
    """DEF-005: Cancelled sessions should return 409 on attendance submission, but confirm_attendance ignores session.status."""
    _, student_headers, _ = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)
    sess_id = _create_scheduled_session(client, student_headers, rel_id)

    with app.app_context():
        sess = db.session.get(MentorshipSession, uuid.UUID(sess_id))
        sess.status = "cancelled"
        db.session.commit()

    res = client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=student_headers,
        json={"confirmed": True},
    )
    assert res.status_code == 409, f"Expected 409 for cancelled session, got {res.status_code}"


def test_session_log_empty_json_should_return_400(client, app):
    """DEF-006: Empty {} payload to POST /sessions/{id}/log should fail validation with 400, currently returns 200."""
    _, student_headers, _ = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)
    sess_id = _create_scheduled_session(client, student_headers, rel_id)

    res = client.post(
        f"/api/v1/sessions/{sess_id}/log",
        headers=student_headers,
        json={},
    )
    assert res.status_code == 400, f"Expected 400 for empty session log payload, got {res.status_code}"


def test_progress_update_should_block_numerical_ratings(client, app):
    """DEF-007: Non-judgmental policy blocks 'rating' in attendance/log/reports, yet POST /progress allows rating=5 (201)."""
    _, _, mentor_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    res = client.post(
        f"/api/v1/mentorships/{rel_id}/progress",
        headers=mentor_headers,
        json={"goal_title": "SQL Milestone", "rating": 5},
    )
    assert res.status_code == 400, f"Expected 400 under non-judgmental policy, got {res.status_code}"


def test_attendance_future_conducted_at_should_return_400(client, app):
    """DEF-008: Confirming completed attendance with conducted_at far in future (2099) should fail 400, currently succeeds."""
    _, student_headers, _ = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)
    sess_id = _create_scheduled_session(client, student_headers, rel_id)

    res = client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=student_headers,
        json={"confirmed": True, "conducted_at": "2099-01-01T10:00:00+00:00"},
    )
    assert res.status_code == 400, f"Expected 400 for future conducted_at timestamp, got {res.status_code}"


def test_suggested_mentors_invalid_limit_should_return_400(client, app):
    """DEF-010: Non-numeric limit query param on /students/me/suggested-mentors is ignored (200) instead of 400."""
    _, student_headers, _ = _setup_admin_student_mentor(client, app)
    res = client.get(
        "/api/v1/students/me/suggested-mentors?limit=not-an-int",
        headers=student_headers,
    )
    assert res.status_code == 400, f"Expected 400 for non-integer limit query param, got {res.status_code}"


def test_csv_export_should_sanitize_formula_injection(client, app):
    """DEF-011: Admin CSV export writes raw '=' formula prefixes unescaped (OWASP CSV Injection risk)."""
    admin_headers, _, _ = _setup_admin_student_mentor(client, app)
    _register(client, "csv_inj@test.local", role="student", display_name="=CMD|' /C calc'!A0")

    csv_res = client.get("/api/v1/admin/reports/export.csv", headers=admin_headers)
    assert csv_res.status_code == 200
    body = csv_res.get_data(as_text=True)
    # Formula payload must be prefixed (e.g. '=) rather than exported raw starting with '='
    assert ",=CMD|" not in body, "CSV export leaked raw formula payload without sanitization"


def test_logout_malformed_refresh_token_should_return_400_not_500(client, app):
    """DEF-012: Passing malformed refresh_token to POST /auth/logout crashes decode_token into HTTP 500 instead of 400."""
    _register(client, "logout_bug@test.local", role="student", display_name="Logout User")
    headers = _bearer(client, "logout_bug@test.local")

    res = client.post(
        "/api/v1/auth/logout",
        headers=headers,
        json={"refresh_token": "not-a-valid-jwt"},
    )
    assert res.status_code == 400, f"Expected 400 for malformed refresh_token, got {res.status_code}"


def test_reallotment_approve_should_respect_inbox_freeze(client, app):
    """DEF-013: Admin reallotment approval assigns replacement mentor even if their inbox is frozen by pending requests."""
    admin_headers, student_headers, mentor1_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    # Setup a 2nd mentor with max_mentees=1 whose single slot is already filled with 1 pending request (frozen!)
    _register(client, "mentor_frozen@test.local", role="mentor", display_name="Frozen Mentor")
    m2_id = _uid(app, "mentor_frozen@test.local")
    assert client.patch(
        f"/api/v1/admin/mentors/{m2_id}",
        headers=admin_headers,
        json={"account_status": "active"},
    ).status_code == 200
    m2_headers = _bearer(client, "mentor_frozen@test.local")
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=m2_headers,
        json={
            "category": "bs_alumni",
            "current_role": "Staff Engineer",
            "company": "Acme",
            "industry": "Technology",
            "skills": ["Python"],
            "available_slots": ["Mon 18:00-19:00"],
            "max_mentees": 1,
        },
    ).status_code == 201

    _register(client, "waiter@test.local", role="student", display_name="Waiter Student")
    waiter_h = _bearer(client, "waiter@test.local")
    assert client.put(
        "/api/v1/students/me/profile",
        headers=waiter_h,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Python"],
            "career_interests": ["Backend"],
            "target_roles": ["SDE"],
        },
    ).status_code == 201

    # Fill mentor_frozen's sole slot with waiter's pending request
    req = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=waiter_h,
        json={
            "mentor_id": m2_id,
            "problem_statement": "Need backend career roadmap.",
            "career_goal": "Backend Engineer",
            "expected_outcome": "Code reviews",
        },
    )
    assert req.status_code == 201

    # Student 1 requests reallotment away from mentor1
    reallot = client.post(
        f"/api/v1/mentorships/{rel_id}/reallotment-requests",
        headers=student_headers,
        json={
            "reason_category": "domain_pivot",
            "detailed_justification": "Shifting focus from analytics to distributed systems engineering.",
        },
    )
    assert reallot.status_code == 201
    reallot_id = reallot.get_json()["data"]["reallotment_request"]["id"]

    # Since mentor_frozen's only open slot has a pending request in inbox, approving reallotment should return 409
    approve = client.post(
        f"/api/v1/admin/reallotment-requests/{reallot_id}/approve",
        headers=admin_headers,
        json={"admin_notes": "Checking replacement availability."},
    )
    assert approve.status_code == 409, f"Expected 409 when only candidate mentor inbox is frozen, got {approve.status_code}"


def test_mentor_profile_cannot_lower_max_mentees_below_active_mentees(client, app):
    """DEF-014: Mentor with 1 active mentee (or >1) can shrink max_mentees below active_mentee_count via self-profile PUT."""
    admin_headers, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    mentor_id = _uid(app, "mentor@test.local")

    # Register & activate 2nd student so mentor has 2 active mentees
    _register(client, "active2@test.local", role="student", display_name="Active Student Two")
    _make_active_rel(app, "student@test.local", "mentor@test.local")
    _make_active_rel(app, "active2@test.local", "mentor@test.local")
    with app.app_context():
        from app.models.mentor import MentorProfile
        import uuid as _u
        mp = MentorProfile.query.filter_by(user_id=_u.UUID(mentor_id)).one()
        mp.active_mentee_count = 2
        mp.max_mentees = 2
        db.session.commit()

    shrink = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={"max_mentees": 1},
    )
    assert shrink.status_code == 400, f"Expected 400 when lowering max_mentees below active_mentee_count (2), got {shrink.status_code}"
