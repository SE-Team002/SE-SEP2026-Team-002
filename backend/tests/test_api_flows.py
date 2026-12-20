"""End-to-end API tests for the Milestone 3 backend flows."""

import uuid
from datetime import datetime, timedelta, timezone

from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models.audit import AuditLog
from app.models.message import Message
from app.models.relationship import MentorshipRelationship
from app.models.user import User

PASSWORD = "TestPass123"
ADMIN_PASSWORD = "AdminPass123"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def register(client, email, role="student", display_name="Test User"):
    response = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "display_name": display_name,
            "role": role,
        },
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def login(client, email, password=PASSWORD):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def bearer(client, email, password=PASSWORD):
    response = login(client, email, password)
    assert response.status_code == 200, response.get_json()
    return {"Authorization": f"Bearer {response.get_json()['access_token']}"}


def create_admin(app, email="admin@test.local"):
    with app.app_context():
        user = User(
            email=email,
            password_hash=generate_password_hash(ADMIN_PASSWORD),
            display_name="Test Admin",
            role="admin",
            account_status="active",
        )
        db.session.add(user)
        db.session.commit()
        return str(user.id)


def user_id(app, email):
    with app.app_context():
        return str(User.query.filter_by(email=email).one().id)


def approve_mentor(client, admin_headers, app, email):
    mentor_id = user_id(app, email)
    response = client.patch(
        f"/api/v1/admin/mentors/{mentor_id}",
        headers=admin_headers,
        json={"account_status": "active"},
    )
    assert response.status_code == 200, response.get_json()
    return mentor_id


def create_relationship(app, student_email, mentor_email, status="pending"):
    with app.app_context():
        student = User.query.filter_by(email=student_email).one()
        mentor = User.query.filter_by(email=mentor_email).one()
        relationship = MentorshipRelationship(
            student_id=student.id,
            mentor_id=mentor.id,
            status=status,
        )
        db.session.add(relationship)
        db.session.commit()
        return str(relationship.id)


def backdate_session(app, session_id, hours=1):
    """Move a session's start into the past so attendance can be confirmed."""
    from app.models.session import MentorshipSession

    with app.app_context():
        session = db.session.get(MentorshipSession, uuid.UUID(session_id))
        session.scheduled_at = datetime.now(timezone.utc) - timedelta(hours=hours)
        db.session.commit()


def put_student_profile(client, headers):
    return client.put(
        "/api/v1/students/me/profile",
        headers=headers,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Python", "SQL"],
            "career_interests": ["Data Science"],
            "target_roles": ["Data Analyst"],
            "target_industries": ["Technology"],
            "preferred_domains": ["Technology"],
            "mentoring_needs": "Career planning and portfolio guidance.",
        },
    )


def put_mentor_profile(client, headers, max_mentees=2):
    return client.put(
        "/api/v1/mentors/me/profile",
        headers=headers,
        json={
            "category": "bs_alumni",
            "degree_track": "Data Science",
            "graduation_year": 2023,
            "current_role": "Data Scientist",
            "company": "Acme Corp",
            "industry": "Technology",
            "years_experience": 3,
            "skills": ["Python", "Machine Learning"],
            "specializations": ["Career Planning"],
            "availability": {"days": ["Monday"], "time_slots": ["18:00-19:00"]},
            "max_mentees": max_mentees,
        },
    )


def setup_student_and_mentor(client, app, mentor_email="mentor@test.local"):
    create_admin(app)
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)

    register(client, "student@test.local", role="student", display_name="Student")
    register(client, mentor_email, role="mentor", display_name="Mentor")
    approve_mentor(client, admin_headers, app, mentor_email)

    student_headers = bearer(client, "student@test.local")
    mentor_headers = bearer(client, mentor_email)

    assert put_student_profile(client, student_headers).status_code == 201
    assert put_mentor_profile(client, mentor_headers).status_code == 201
    # Self-registered mentors start unverified; the admin verifies them.
    verified = client.post(
        f"/api/v1/admin/mentors/{user_id(app, mentor_email)}/verify",
        headers=admin_headers,
        json={"is_verified": True},
    )
    assert verified.status_code == 200, verified.get_json()

    return admin_headers, student_headers, mentor_headers


# ---------------------------------------------------------------------------
# Authentication and account state
# ---------------------------------------------------------------------------

def test_auth_lifecycle_and_pending_mentor_login(client, app):
    register(client, "student@test.local", display_name="Student")
    register(client, "mentor@test.local", role="mentor", display_name="Mentor")

    student_headers = bearer(client, "student@test.local")

    me = client.get("/api/v1/auth/me", headers=student_headers)
    assert me.status_code == 200
    assert me.get_json()["user"]["role"] == "student"

    logout = client.post("/api/v1/auth/logout", headers=student_headers)
    assert logout.status_code == 200
    assert client.get("/api/auth/me", headers=student_headers).status_code == 401

    pending_login = login(client, "mentor@test.local")
    assert pending_login.status_code == 200
    assert pending_login.get_json()["user"]["account_status"] == "pending_approval"

    # Pending mentor can access dashboard/profile endpoints but stays hidden from Student Discover.
    mentor_headers = {"Authorization": f"Bearer {pending_login.get_json()['access_token']}"}
    assert client.get("/api/v1/mentors/me/mentees", headers=mentor_headers).status_code == 200
    student_headers = bearer(client, "student@test.local")
    discover = client.get("/api/v1/mentors", headers=student_headers)
    assert discover.status_code == 200
    discovered_emails = [m.get("email") for m in discover.get_json().get("mentors", [])]
    assert "mentor@test.local" not in discovered_emails


def test_admin_approval_onboarding_and_reporting(client, app):
    create_admin(app)
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)

    register(client, "mentor@test.local", role="mentor", display_name="Mentor")
    register(client, "student@test.local", display_name="Student")
    student_headers = bearer(client, "student@test.local")
    mentor_id = user_id(app, "mentor@test.local")

    denied = client.patch(
        f"/api/v1/admin/mentors/{mentor_id}",
        headers=student_headers,
        json={"account_status": "active"},
    )
    assert denied.status_code == 403

    approve_mentor(client, admin_headers, app, "mentor@test.local")
    assert login(client, "mentor@test.local").status_code == 200

    onboard = client.post(
        "/api/v1/admin/mentors",
        headers=admin_headers,
        json={
            "email": "onboarded@test.local",
            "password": PASSWORD,
            "display_name": "Onboarded Mentor",
            "current_role": "Engineer",
            "company": "Beta Labs",
            "industry": "Technology",
            "skills": ["Python"],
            "max_mentees": 1,
        },
    )
    assert onboard.status_code == 201
    assert onboard.get_json()["data"]["mentor"]["email"] == "onboarded@test.local"

    participants = client.get(
        "/api/v1/admin/participants?search=Onboarded",
        headers=admin_headers,
    )
    assert participants.status_code == 200
    assert len(participants.get_json()["data"]["participants"]) == 1

    for path in (
        "/api/v1/admin/dashboard/statistics",
        "/api/v1/admin/mentors",
        "/api/v1/admin/connections",
        "/api/v1/admin/reports/summary",
        "/api/v1/admin/reallotment-requests",
    ):
        response = client.get(path, headers=admin_headers)
        assert response.status_code == 200, (path, response.get_json())

    export = client.get("/api/v1/admin/reports/export.csv", headers=admin_headers)
    assert export.status_code == 200
    assert "text/csv" in export.content_type
    assert export.get_data(as_text=True).startswith("user_id,display_name")

    assert client.get(
        "/api/v1/admin/dashboard/statistics",
        headers=student_headers,
    ).status_code == 403


# ---------------------------------------------------------------------------
# Profiles and reference data
# ---------------------------------------------------------------------------

def test_profiles_completeness_and_reference_data(client, app):
    create_admin(app)
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)

    register(client, "student@test.local", display_name="Student")
    register(client, "mentor@test.local", role="mentor", display_name="Mentor")
    approve_mentor(client, admin_headers, app, "mentor@test.local")

    student_headers = bearer(client, "student@test.local")
    mentor_headers = bearer(client, "mentor@test.local")

    student_put = put_student_profile(client, student_headers)
    assert student_put.status_code == 201
    assert student_put.get_json()["action"] == "created"

    student_get = client.get("/api/v1/students/me/profile", headers=student_headers)
    assert student_get.status_code == 200
    assert student_get.get_json()["data"]["completeness"]["is_complete"] is True

    mentor_put = put_mentor_profile(client, mentor_headers)
    assert mentor_put.status_code == 201
    assert mentor_put.get_json()["profile"]["max_mentees"] == 2

    mentor_get = client.get("/api/v1/mentors/me/profile", headers=mentor_headers)
    assert mentor_get.status_code == 200
    assert mentor_get.get_json()["data"]["completeness"]["is_complete"] is True
    assert mentor_get.get_json()["data"]["remaining_capacity"] == 2

    completeness = client.get(
        "/api/v1/profiles/me/completeness",
        headers=student_headers,
    )
    assert completeness.status_code == 200
    assert completeness.get_json()["data"]["completeness"]["is_complete"] is True

    for path in (
        "/api/v1/reference/skills",
        "/api/v1/reference/interests",
        "/api/v1/reference/domains",
        "/api/v1/reference/guidance-areas",
    ):
        response = client.get(path, headers=student_headers)
        assert response.status_code == 200, (path, response.get_json())
        assert response.get_json()["count"] > 0

    invalid = client.get(
        "/api/v1/reference/interests?category=unknown",
        headers=student_headers,
    )
    assert invalid.status_code == 400

    invalid_type = client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={"skills": "Python"},
    )
    assert invalid_type.status_code == 400


# ---------------------------------------------------------------------------
# Mentorship lifecycle
# ---------------------------------------------------------------------------

def test_mentorship_accept_and_close(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
    )

    student_view = client.get(
        "/api/v1/students/me/mentorship",
        headers=student_headers,
    )
    assert student_view.status_code == 200
    assert student_view.get_json()["data"]["pending_allotment"]["id"] == relationship_id

    allotments = client.get(
        "/api/v1/mentors/me/allotments",
        headers=mentor_headers,
    )
    assert allotments.status_code == 200
    assert len(allotments.get_json()["data"]["allotments"]) == 1

    denied = client.post(
        f"/api/v1/mentorships/{relationship_id}/accept",
        headers=student_headers,
    )
    assert denied.status_code == 403

    accepted = client.post(
        f"/api/v1/mentorships/{relationship_id}/accept",
        headers=mentor_headers,
    )
    assert accepted.status_code == 200
    assert accepted.get_json()["data"]["relationship"]["status"] == "active"

    mentees = client.get("/api/v1/mentors/me/mentees", headers=mentor_headers)
    assert mentees.status_code == 200
    assert len(mentees.get_json()["data"]["mentees"]) == 1

    active_view = client.get(
        "/api/v1/students/me/mentorship",
        headers=student_headers,
    )
    assert active_view.status_code == 200
    assert active_view.get_json()["data"]["mentorship"]["id"] == relationship_id
    assert active_view.get_json()["data"]["sessions"] == []

    missing_reason = client.post(
        f"/api/v1/mentorships/{relationship_id}/close",
        headers=mentor_headers,
        json={},
    )
    assert missing_reason.status_code == 400

    closed = client.post(
        f"/api/v1/mentorships/{relationship_id}/close",
        headers=mentor_headers,
        json={"reason": "Goals completed."},
    )
    assert closed.status_code == 200
    assert closed.get_json()["data"]["relationship"]["status"] == "completed"

    with app.app_context():
        actions = {entry.action for entry in AuditLog.query.all()}
        assert {"auth.register", "auth.login", "mentorship.accept", "mentorship.close"} <= actions


def test_closing_mentorship_cancels_sessions_and_resets_dashboard(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
        status="active",
    )
    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Kick-off", "scheduled_at": scheduled_at},
    )
    assert created.status_code == 201
    session_id = created.get_json()["data"]["session"]["id"]

    before = client.get("/api/v1/dashboard/me/session-metrics", headers=student_headers).get_json()["data"]
    assert before["next_session"]["id"] == session_id

    closed = client.post(
        f"/api/v1/mentorships/{relationship_id}/close",
        headers=mentor_headers,
        json={"reason": "Goals completed."},
    )
    assert closed.status_code == 200

    for headers in (student_headers, mentor_headers):
        after = client.get("/api/v1/dashboard/me/session-metrics", headers=headers).get_json()["data"]
        assert after["next_session"] is None
        assert after["metrics"]["total_sessions"] == 0

    with app.app_context():
        from app.models.session import MentorshipSession

        session = db.session.get(MentorshipSession, uuid.UUID(session_id))
        assert str(session.status) == "cancelled"


def test_mentorship_reject_requires_reason(client, app):
    _, _, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
    )

    missing_reason = client.post(
        f"/api/v1/mentorships/{relationship_id}/reject",
        headers=mentor_headers,
        json={},
    )
    assert missing_reason.status_code == 400

    rejected = client.post(
        f"/api/v1/mentorships/{relationship_id}/reject",
        headers=mentor_headers,
        json={"reason": "Unable to support this domain."},
    )
    assert rejected.status_code == 200
    assert rejected.get_json()["data"]["relationship"]["status"] == "cancelled"
    assert rejected.get_json()["data"]["requeue"] is True


def test_student_request_mentor_accept_and_admin_approve(client, app):
    _admin_headers, student_headers, mentor_headers = setup_student_and_mentor(
        client,
        app,
    )

    mentors = client.get("/api/v1/mentors", headers=student_headers)
    assert mentors.status_code == 200, mentors.get_json()
    mentor = mentors.get_json()["data"]["mentors"][0]
    assert mentor["is_open"] is True
    assert "Python" in mentor["shared_skills"]
    assert mentor["has_open_request"] is False

    request_payload = {
        "mentor_id": mentor["id"],
        "problem_statement": "I need guidance building a data portfolio.",
        "requested_skills": ["Python", "SQL"],
        "requested_topics": ["Portfolio review"],
        "career_goal": "Become a data analyst.",
        "expected_outcome": "A reviewed portfolio and interview plan.",
    }
    submitted = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json=request_payload,
    )
    assert submitted.status_code == 201, submitted.get_json()
    request_data = submitted.get_json()["data"]["request"]
    assert request_data["flow_status"] == "pending_mentor"
    assert request_data["mentor"]["email"] == "mentor@test.local"
    request_id = request_data["id"]

    duplicate = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json=request_payload,
    )
    assert duplicate.status_code == 409

    mentor_inbox = client.get(
        "/api/v1/mentors/me/mentorship-requests?status=pending_mentor",
        headers=mentor_headers,
    )
    assert mentor_inbox.status_code == 200
    assert len(mentor_inbox.get_json()["data"]["requests"]) == 1

    student_list = client.get(
        "/api/v1/students/me/mentorship-requests?status=pending_mentor",
        headers=student_headers,
    )
    assert student_list.status_code == 200
    assert student_list.get_json()["data"]["requests"][0]["id"] == request_id

    wrong_actor = client.post(
        f"/api/v1/mentorship-requests/{request_id}/mentor-decision",
        headers=student_headers,
        json={"decision": "accept"},
    )
    assert wrong_actor.status_code == 403

    accepted = client.post(
        f"/api/v1/mentorship-requests/{request_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept", "message": "Happy to help."},
    )
    assert accepted.status_code == 200, accepted.get_json()
    accepted_data = accepted.get_json()["data"]
    assert accepted_data["request"]["flow_status"] == "approved"
    assert accepted_data["relationship"]["status"] == "active"
    assert accepted_data["student"]["has_active_mentor"] is True

    approved_list = client.get(
        "/api/v1/students/me/mentorship-requests?status=approved",
        headers=student_headers,
    )
    assert approved_list.status_code == 200
    assert len(approved_list.get_json()["data"]["requests"]) == 1

    with app.app_context():
        actions = {entry.action for entry in AuditLog.query.all()}
        assert {
            "mentorship_request.submit",
            "mentorship_request.mentor_accept",
        } <= actions


def test_mentor_decline_and_admin_reject_paths(client, app):
    _admin_headers, student_headers, mentor_headers = setup_student_and_mentor(
        client,
        app,
    )

    mentor_id = user_id(app, "mentor@test.local")
    payload = {
        "mentor_id": mentor_id,
        "problem_statement": "I need help choosing a specialization.",
        "career_goal": "Pick a final-year specialization.",
        "expected_outcome": "A shortlist of suitable specialization tracks.",
    }

    first = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json=payload,
    )
    assert first.status_code == 201, first.get_json()
    first_id = first.get_json()["data"]["request"]["id"]

    missing_decline_reason = client.post(
        f"/api/v1/mentorship-requests/{first_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "decline"},
    )
    assert missing_decline_reason.status_code == 400

    declined = client.post(
        f"/api/v1/mentorship-requests/{first_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "decline", "message": "Different specialization focus this term."},
    )
    assert declined.status_code == 200
    assert declined.get_json()["data"]["request"]["flow_status"] == "rejected"

    second = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json=payload,
    )
    assert second.status_code == 201, second.get_json()
    second_id = second.get_json()["data"]["request"]["id"]

    accepted = client.post(
        f"/api/v1/mentorship-requests/{second_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200, accepted.get_json()
    assert accepted.get_json()["data"]["relationship"]["status"] == "active"

    with app.app_context():
        actions = {entry.action for entry in AuditLog.query.all()}
        assert "mentorship_request.mentor_decline" in actions
        assert "mentorship_request.admin_decline" not in actions


# ---------------------------------------------------------------------------
# Sessions, attendance, progress, messages (API-029 to API-034)
# ---------------------------------------------------------------------------

def test_sessions_progress_and_message_history(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
        status="active",
    )

    # API-029: Schedule session
    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=student_headers,
        json={"topic": "Resume review", "scheduled_at": scheduled_at, "duration_minutes": 30},
    )
    assert created.status_code == 201
    session_id = created.get_json()["data"]["session"]["id"]
    backdate_session(app, session_id)

    past = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=student_headers,
        json={"topic": "Past", "scheduled_at": "2020-01-01T00:00:00+00:00"},
    )
    assert past.status_code == 400

    # API-030: List sessions
    listed = client.get(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
    )
    assert listed.status_code == 200
    assert len(listed.get_json()["data"]["sessions"]) == 1

    # API-031: Attendance confirmations (mentor provides required feedback_notes)
    assert client.post(
        f"/api/v1/sessions/{session_id}/attendance",
        headers=student_headers,
        json={"confirmed": True},
    ).status_code == 200
    missing_feedback = client.post(
        f"/api/v1/sessions/{session_id}/attendance",
        headers=mentor_headers,
        json={"confirmed": True},
    )
    assert missing_feedback.status_code == 400
    completed = client.post(
        f"/api/v1/sessions/{session_id}/attendance",
        headers=mentor_headers,
        json={
            "confirmed": True,
            "feedback_notes": "Strong architecture outline; continue with project prototype.",
        },
    )
    assert completed.status_code == 200
    assert completed.get_json()["data"]["session"]["status"] == "completed"
    assert "Strong architecture" in completed.get_json()["data"]["session"]["mentor_feedback"]

    # API-033: Dashboard session metrics
    metrics = client.get(
        "/api/v1/dashboard/me/session-metrics",
        headers=student_headers,
    )
    assert metrics.status_code == 200
    assert metrics.get_json()["data"]["metrics"]["conducted_sessions"] == 1
    assert metrics.get_json()["data"]["metrics"]["attendance_rate"] == 100.0

    # API-032: Milestone progress
    progress = client.post(
        f"/api/v1/mentorships/{relationship_id}/progress",
        headers=mentor_headers,
        json={
            "goal_title": "Build portfolio",
            "milestone": "First project",
            "progress_percent": 40,
        },
    )
    assert progress.status_code == 201
    assert client.get(
        f"/api/v1/mentorships/{relationship_id}/progress",
        headers=student_headers,
    ).status_code == 200

    invalid_progress = client.post(
        f"/api/v1/mentorships/{relationship_id}/progress",
        headers=mentor_headers,
        json={"goal_title": "Build portfolio", "progress_percent": 101},
    )
    assert invalid_progress.status_code == 400

    # API-034: Message history & privacy firewall
    with app.app_context():
        student_user = db.session.query(User).filter_by(email="student@test.local").first()
        msg = Message(
            relationship_id=uuid.UUID(relationship_id),
            sender_id=student_user.id,
            body="Thank you for the guidance.",
            sent_at=datetime.now(timezone.utc),
        )
        db.session.add(msg)
        db.session.commit()

    # API-035: Send message
    send_resp = client.post(
        f"/api/v1/mentorships/{relationship_id}/messages",
        headers=student_headers,
        json={"body": "Hello, here is my update."},
    )
    assert send_resp.status_code == 201
    assert send_resp.get_json()["data"]["message"]["body"] == "Hello, here is my update."

    messages = client.get(
        f"/api/v1/mentorships/{relationship_id}/messages",
        headers=mentor_headers,
    )
    assert messages.status_code == 200
    assert len(messages.get_json()["data"]["messages"]) == 2

    # Privacy firewall: Admin cannot read private messages
    assert client.get(
        f"/api/v1/mentorships/{relationship_id}/messages",
        headers=admin_headers,
    ).status_code == 403


# ---------------------------------------------------------------------------
# Reallotment and admin oversight (API-036 to API-039)
# ---------------------------------------------------------------------------

def test_reallotment_approval_creates_fresh_allotment(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(
        client,
        app,
        mentor_email="mentor1@test.local",
    )
    register(client, "mentor2@test.local", role="mentor", display_name="Mentor Two")
    mentor2_id = approve_mentor(client, admin_headers, app, "mentor2@test.local")
    mentor2_headers = bearer(client, "mentor2@test.local")
    assert put_mentor_profile(client, mentor2_headers).status_code == 201

    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor1@test.local",
        status="active",
    )

    invalid = client.post(
        f"/api/v1/mentorships/{relationship_id}/reallotment-requests",
        headers=student_headers,
        json={"reason_category": "unknown", "detailed_justification": "A valid long reason."},
    )
    assert invalid.status_code == 400

    requested = client.post(
        f"/api/v1/mentorships/{relationship_id}/reallotment-requests",
        headers=student_headers,
        json={
            "reason_category": "domain_pivot",
            "detailed_justification": "My interests have shifted toward machine learning.",
        },
    )
    assert requested.status_code == 201
    request_id = requested.get_json()["data"]["reallotment_request"]["id"]

    duplicate = client.post(
        f"/api/v1/mentorships/{relationship_id}/reallotment-requests",
        headers=student_headers,
        json={
            "reason_category": "domain_pivot",
            "detailed_justification": "My interests have shifted toward machine learning.",
        },
    )
    assert duplicate.status_code == 409

    listed = client.get(
        "/api/v1/admin/reallotment-requests?status=pending_review",
        headers=admin_headers,
    )
    assert listed.status_code == 200
    assert len(listed.get_json()["data"]["reallotment_requests"]) == 1

    approved = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/approve",
        headers=admin_headers,
        json={"admin_notes": "Approved after review."},
    )
    assert approved.status_code == 200
    payload = approved.get_json()["data"]
    assert payload["closed_relationship"]["status"] == "completed"
    assert payload["new_relationship"]["status"] == "pending"
    assert payload["new_mentor"]["id"] == mentor2_id

    with app.app_context():
        actions = {entry.action for entry in AuditLog.query.all()}
        assert {"reallotment.request", "reallotment.approve"} <= actions


def test_reallotment_decline_preserves_existing_mentorship(client, app):
    admin_headers, student_headers, _ = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
        status="active",
    )

    requested = client.post(
        f"/api/v1/mentorships/{relationship_id}/reallotment-requests",
        headers=student_headers,
        json={
            "reason_category": "scheduling_conflict",
            "detailed_justification": "Our available time slots no longer overlap.",
        },
    )
    assert requested.status_code == 201
    request_id = requested.get_json()["data"]["reallotment_request"]["id"]

    missing_note = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/decline",
        headers=admin_headers,
        json={},
    )
    assert missing_note.status_code == 400

    declined = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/decline",
        headers=admin_headers,
        json={"admin_notes": "Please try resolving the schedule directly."},
    )
    assert declined.status_code == 200
    assert declined.get_json()["data"]["reallotment_request"]["status"] == "declined"

    with app.app_context():
        relationship = db.session.get(
            MentorshipRelationship,
            uuid.UUID(relationship_id),
        )
        assert relationship.status == "active"


# ---------------------------------------------------------------------------
# Sub-endpoints: Session log, message read receipts, external/verify mentors
# ---------------------------------------------------------------------------

def test_subendpoints_session_log_read_receipts_and_admin_mentors(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = create_relationship(
        app,
        "student@test.local",
        "mentor@test.local",
        status="active",
    )

    # 1. Schedule a session for testing session logs
    scheduled_at = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    session_res = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Code Architecture", "scheduled_at": scheduled_at, "duration_minutes": 45},
    )
    assert session_res.status_code == 201
    session_id = session_res.get_json()["data"]["session"]["id"]

    # API-060: Non-judgmental policy test (ratings must be rejected with 400)
    rating_rejected = client.post(
        f"/api/v1/sessions/{session_id}/log",
        headers=mentor_headers,
        json={"topic_summary": "Design patterns", "rating": 5},
    )
    assert rating_rejected.status_code == 400

    # API-060: Submit session log
    log_created = client.post(
        f"/api/v1/sessions/{session_id}/log",
        headers=mentor_headers,
        json={
            "topic_summary": "System Architecture & Scalability",
            "notes": "Discussed microservices vs monolith and message brokers.",
            "action_items": ["Refactor auth service", "Setup Docker Compose"],
            "duration_minutes": 60,
        },
    )
    assert log_created.status_code == 200
    log_data = log_created.get_json()["data"]
    assert log_data["topic"] == "System Architecture & Scalability"
    assert "Refactor auth service" in log_data["notes"]
    assert log_data["duration_minutes"] == 60

    # API-061: Retrieve session log
    log_fetched = client.get(
        f"/api/v1/sessions/{session_id}/log",
        headers=student_headers,
    )
    assert log_fetched.status_code == 200
    assert log_fetched.get_json()["data"]["topic"] == "System Architecture & Scalability"

    # API-063: Message read receipts
    # Mentor sends a message to student
    client.post(
        f"/api/v1/mentorships/{relationship_id}/messages",
        headers=mentor_headers,
        json={"body": "Please review the architecture diagram."},
    )
    # Student marks thread as read
    read_res = client.post(
        f"/api/v1/mentorships/{relationship_id}/messages/read",
        headers=student_headers,
    )
    assert read_res.status_code == 200
    assert read_res.get_json()["data"]["marked_read_count"] >= 1

    # API-068: Admin onboards external CSR sponsor mentor
    ext_mentor_res = client.post(
        "/api/v1/admin/mentors/external",
        headers=admin_headers,
        json={
            "email": "external.csr@partner.org",
            "password": "SecurePassword123",
            "display_name": "Industry Sponsor Lead",
            "current_role": "VP Engineering",
            "company": "Tech Corp",
            "industry": "FinTech",
            "csr_partner_org": "Tech Foundation",
        },
    )
    assert ext_mentor_res.status_code == 201
    ext_data = ext_mentor_res.get_json()["data"]["mentor"]
    assert ext_data["category"] == "iic_csr_sponsor"
    ext_mentor_id = ext_data["id"]

    # API-069: Admin verify mentor profile
    verify_res = client.post(
        f"/api/v1/admin/mentors/{ext_mentor_id}/verify",
        headers=admin_headers,
        json={"is_verified": True},
    )
    assert verify_res.status_code == 200
    assert verify_res.get_json()["data"]["mentor"]["is_verified"] is True


def test_auth_validate_and_role_endpoints(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)

    assert client.get("/api/v1/auth/validate", headers=student_headers).status_code == 200
    assert client.get("/api/v1/auth/validate/student", headers=student_headers).status_code == 200
    assert client.get("/api/v1/auth/validate/mentor", headers=student_headers).status_code == 403

    assert client.get("/api/v1/auth/validate", headers=mentor_headers).status_code == 200
    assert client.get("/api/v1/auth/validate/mentor", headers=mentor_headers).status_code == 200
    assert client.get("/api/v1/auth/validate/student", headers=mentor_headers).status_code == 403



