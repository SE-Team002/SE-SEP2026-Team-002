"""Regression tests for issues found in the 12 Dec 2026 end-to-end test run."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.services.mentorship import _target_role_for_pair
from tests.test_api_flows import bearer, put_mentor_profile, register, setup_student_and_mentor, user_id
from tests.test_security import limited_client  # noqa: F401  (pytest fixture)


def _pair(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    submitted = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": user_id(app, "mentor@test.local"),
            "problem_statement": "Help me move into ML.",
            "career_goal": "ML Engineer",
            "expected_outcome": "A deployed ML project.",
        },
    )
    assert submitted.status_code == 201, submitted.get_json()
    accepted = client.post(
        f"/api/v1/mentorship-requests/{submitted.get_json()['data']['request']['id']}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200, accepted.get_json()
    return admin_headers, student_headers, mentor_headers, accepted.get_json()["data"]["relationship"]["id"]


# Student profile: CGPA, bio and links are saved and shown to the mentor.

def test_student_profile_saves_cgpa_bio_and_links(client, app):
    _, student_headers, mentor_headers, _ = _pair(client, app)
    saved = client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "cgpa": "8.456",
            "bio": "  Aspiring ML engineer.  ",
            "linkedin_url": "linkedin.com/in/test-student",
            "github_url": "https://github.com/test-student",
        },
    )
    assert saved.status_code == 200, saved.get_json()
    profile = client.get("/api/v1/students/me/profile", headers=student_headers).get_json()
    profile = profile.get("profile") or profile.get("data", {}).get("profile") or profile
    assert profile["cgpa"] == 8.46
    assert profile["bio"] == "Aspiring ML engineer."
    assert profile["linkedin_url"] == "https://linkedin.com/in/test-student"
    assert profile["github_url"] == "https://github.com/test-student"

    mentees = client.get("/api/v1/mentors/me/mentees", headers=mentor_headers).get_json()["data"]["mentees"]
    assert mentees[0]["student"]["bio"] == "Aspiring ML engineer."

    # Clearing works, and bad values are rejected.
    assert client.put("/api/v1/students/me/profile", headers=student_headers,
                      json={"cgpa": "", "github_url": ""}).status_code == 200
    for bad in ({"cgpa": 11}, {"cgpa": "abc"}, {"cgpa": True},
                {"linkedin_url": "https://example.com/me"}, {"github_url": "javascript:alert(1)"},
                {"bio": "x" * 1001}):
        assert client.put("/api/v1/students/me/profile", headers=student_headers, json=bad).status_code == 400, bad


# Session plan names the target role that fits the mentor.

def test_target_role_matches_the_mentor():
    ml_mentor = SimpleNamespace(current_role="ML Engineer", industry="Technology",
                                skills=["Python", "Deep Learning"], specializations=[])
    assert _target_role_for_pair(["Data Analyst", "ML Engineer"], ml_mentor) == "ML Engineer"

    data_mentor = SimpleNamespace(current_role="Analytics Lead", industry="Finance",
                                  skills=["SQL", "Data Visualization"], specializations=[])
    assert _target_role_for_pair(["ML Engineer", "Data Analyst"], data_mentor) == "Data Analyst"

    # No signal either way keeps the student's first choice.
    assert _target_role_for_pair(["Product Manager", "Designer"], ml_mentor) == "Product Manager"
    assert _target_role_for_pair([], ml_mentor) is None


# Self-registered mentors start unverified and are hidden until verified.

@pytest.mark.mentor_verification
def test_new_mentor_profile_starts_unverified(client, app):
    admin_headers, student_headers, _ = setup_student_and_mentor(client, app)
    register(client, "fresh@test.local", role="mentor", display_name="Fresh Mentor")
    fresh_id = user_id(app, "fresh@test.local")
    assert client.patch(f"/api/v1/admin/mentors/{fresh_id}", headers=admin_headers,
                        json={"account_status": "active"}).status_code == 200
    fresh_headers = bearer(client, "fresh@test.local")
    assert put_mentor_profile(client, fresh_headers).status_code == 201

    mentors = client.get("/api/v1/admin/mentors", headers=admin_headers).get_json()["data"]["mentors"]
    assert next(m for m in mentors if m["id"] == str(fresh_id))["is_verified"] is False

    request = {"mentor_id": str(fresh_id), "problem_statement": "Help", "career_goal": "ML", "expected_outcome": "Job"}
    assert client.post("/api/v1/students/me/mentorship-requests", headers=student_headers,
                       json=request).status_code != 201

    verified = client.post(f"/api/v1/admin/mentors/{fresh_id}/verify", headers=admin_headers, json={"is_verified": True})
    assert verified.status_code == 200
    titles = [n["title"] for n in client.get("/api/v1/notifications", headers=fresh_headers).get_json()["data"]["notifications"]]
    assert "Your mentor profile is verified" in titles


# Cancelled sessions do not count towards "x of y sessions".

def test_cancelled_sessions_are_not_in_the_session_total(client, app):
    admin_headers, _, mentor_headers, relationship_id = _pair(client, app)
    when = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    ids = []
    for topic in ("Kick-off", "Mock interview"):
        created = client.post(f"/api/v1/mentorships/{relationship_id}/sessions", headers=mentor_headers,
                              json={"topic": topic, "scheduled_at": when, "duration_minutes": 30})
        assert created.status_code == 201, created.get_json()
        ids.append(created.get_json()["data"]["session"]["id"])
    assert client.post(f"/api/v1/sessions/{ids[1]}/cancel", headers=mentor_headers).status_code == 200

    mentee = client.get("/api/v1/mentors/me/mentees", headers=mentor_headers).get_json()["data"]["mentees"][0]
    assert mentee["session_summary"]["total"] == 1
    connections = client.get("/api/v1/admin/connections", headers=admin_headers).get_json()["data"]["connections"]
    assert connections[0]["session_summary"]["total"] == 1


# Suspended mentors are not counted as available.

def test_reports_do_not_count_suspended_mentors_as_available(client, app):
    admin_headers, _, _ = setup_student_and_mentor(client, app)

    def available():
        summary = client.get("/api/v1/admin/reports/summary", headers=admin_headers).get_json()["data"]
        return summary["participation"]["mentors_available"]

    assert available() == 1
    mentor_id = user_id(app, "mentor@test.local")
    assert client.patch(f"/api/v1/admin/mentors/{mentor_id}", headers=admin_headers,
                        json={"account_status": "suspended"}).status_code == 200
    assert available() == 0


# Security headers and a readable rate-limit message.

def test_api_responses_carry_security_headers(client):
    headers = client.get("/api/v1/health").headers
    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert "default-src 'none'" in headers["Content-Security-Policy"]
    assert headers["Referrer-Policy"] == "strict-origin-when-cross-origin"


def test_rate_limit_message_is_readable(limited_client):  # noqa: F811
    body = {"email": "nobody@test.local", "password": "wrong-password"}
    for _ in range(10):
        limited_client.post("/api/v1/auth/login", json=body)
    limited = limited_client.post("/api/v1/auth/login", json=body).get_json()
    assert limited["message"] == "Too many attempts. Please wait a minute and try again."
    assert "per" in (limited.get("limit") or "")


def test_unpaired_preview_names_the_role_that_fits_the_benchmark_mentor(app):
    from app.extensions import db
    from app.models.mentor import MentorProfile
    from app.models.student import StudentProfile
    from app.models.user import User
    from app.services.mentorship import compute_skill_bridge

    student = User(email="karan@test.local", password_hash="x", display_name="Karan", role="student")
    mentor = User(email="ml@test.local", password_hash="x", display_name="ML Mentor", role="mentor")
    db.session.add_all([student, mentor])
    db.session.flush()
    db.session.add(StudentProfile(
        user_id=student.id, skills=["Python", "Deep Learning"],
        target_roles=["Data Analyst", "ML Engineer"],
    ))
    db.session.add(MentorProfile(
        user_id=mentor.id, current_role="ML Engineer", company="Acme", industry="Technology",
        skills=["Python", "Deep Learning", "MLOps"], is_available=True,
    ))
    db.session.commit()

    bridge = compute_skill_bridge(db.session.get(User, student.id))

    # The gaps are the ML mentor's skills, so the plan must say ML Engineer.
    assert "MLOps" in bridge["rings"]["target_gaps"]
    assert bridge["target_role"] == "ML Engineer"
