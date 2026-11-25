"""Regression tests for Backend Action Plan Phases 1-5."""

import io
from datetime import datetime, timedelta, timezone

import pytest

from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models.relationship import MentorshipRelationship
from app.models.user import User

PASSWORD = "TestPass123"
ADMIN_PASSWORD = "AdminPass123"


def _register(client, email, role="student", display_name="Test User"):
    res = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "display_name": display_name,
            "role": role,
        },
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()


def _bearer(client, email, password=PASSWORD):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.get_json()
    return {"Authorization": f"Bearer {res.get_json()['access_token']}"}


def _uid(app, email):
    with app.app_context():
        return str(User.query.filter_by(email=email).one().id)


def _setup_admin_student_mentor(client, app):
    with app.app_context():
        admin = User(
            email="admin@test.local",
            password_hash=generate_password_hash(ADMIN_PASSWORD),
            display_name="Test Admin",
            role="admin",
            account_status="active",
        )
        db.session.add(admin)
        db.session.commit()

    admin_h = _bearer(client, "admin@test.local", ADMIN_PASSWORD)
    _register(client, "student@test.local", role="student", display_name="Student")
    _register(client, "mentor@test.local", role="mentor", display_name="Mentor")
    mentor_id = _uid(app, "mentor@test.local")
    assert client.patch(
        f"/api/v1/admin/mentors/{mentor_id}",
        headers=admin_h,
        json={"account_status": "active"},
    ).status_code == 200

    student_h = _bearer(client, "student@test.local")
    mentor_h = _bearer(client, "mentor@test.local")

    assert client.put(
        "/api/v1/students/me/profile",
        headers=student_h,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Python", "SQL"],
            "career_interests": ["Data Science"],
            "target_roles": ["Data Analyst"],
            "target_industries": ["Technology"],
            "preferred_domains": ["Technology"],
        },
    ).status_code == 201

    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_h,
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
            "max_mentees": 2,
        },
    ).status_code == 201

    return admin_h, student_h, mentor_h


def _make_active_rel(app, student_email="student@test.local", mentor_email="mentor@test.local"):
    with app.app_context():
        s = User.query.filter_by(email=student_email).one()
        m = User.query.filter_by(email=mentor_email).one()
        rel = MentorshipRelationship(student_id=s.id, mentor_id=m.id, status="active")
        db.session.add(rel)
        db.session.commit()
        return str(rel.id)


def test_phase1_direct_activation_cancels_stale_and_increments_capacity(client, app):
    admin_headers, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    _register(client, "mentor2@test.local", role="mentor", display_name="Mentor Two")
    m1_id = _uid(app, "mentor@test.local")
    m2_id = _uid(app, "mentor2@test.local")
    assert client.patch(
        f"/api/v1/admin/mentors/{m2_id}",
        headers=admin_headers,
        json={"account_status": "active"},
    ).status_code == 200
    mentor2_headers = _bearer(client, "mentor2@test.local")
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor2_headers,
        json={
            "category": "bs_alumni",
            "current_role": "Systems Lead",
            "company": "Acme",
            "industry": "Technology",
            "skills": ["Systems", "Rust"],
            "max_mentees": 2,
        },
    ).status_code == 201

    req1 = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": m1_id,
            "problem_statement": "Need guidance on BS Diploma projects.",
            "career_goal": "Data Science",
            "expected_outcome": "Shipped capstone project",
        },
    )
    assert req1.status_code == 201
    req1_id = req1.get_json()["data"]["request"]["id"]

    req2 = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": m2_id,
            "problem_statement": "Need systems architecture mentoring.",
            "career_goal": "Backend Engineering",
            "expected_outcome": "Clean service boundaries",
        },
    )
    assert req2.status_code == 201
    req2_id = req2.get_json()["data"]["request"]["id"]

    accepted = client.post(
        f"/api/v1/mentorship-requests/{req1_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200
    data = accepted.get_json()["data"]
    assert data["relationship"]["status"] == "active"
    assert data["request"]["flow_status"] == "approved"

    # Second mentor's stale request was automatically cancelled
    stale_attempt = client.post(
        f"/api/v1/mentorship-requests/{req2_id}/mentor-decision",
        headers=mentor2_headers,
        json={"decision": "accept"},
    )
    assert stale_attempt.status_code == 409

    # Mentor 1 capacity count incremented immediately
    m_profile = client.get("/api/v1/mentors/me/profile", headers=mentor_headers)
    assert m_profile.get_json()["data"]["active_mentee_count"] == 1


def test_phase2_suggested_mentors_ranking_with_skills_slots_and_goals(client, app):
    admin_headers, student_headers, mentor1_headers = _setup_admin_student_mentor(client, app)
    _register(client, "mentor_exact@test.local", role="mentor", display_name="Mentor Exact Fit")
    m_exact_id = _uid(app, "mentor_exact@test.local")
    assert client.patch(
        f"/api/v1/admin/mentors/{m_exact_id}",
        headers=admin_headers,
        json={"account_status": "active"},
    ).status_code == 200
    mentor2_headers = _bearer(client, "mentor_exact@test.local")
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor2_headers,
        json={
            "category": "bs_alumni",
            "current_role": "Applied AI Engineer",
            "company": "DeepTech",
            "industry": "Technology",
            "skills": ["Python", "FastAPI", "SQL"],
            "specializations": ["AI Research", "Portfolio Review"],
            "available_slots": ["Sat 09:00", "Tue 18:30"],
            "max_mentees": 2,
        },
    ).status_code == 201

    up_m1 = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor1_headers,
        json={"available_slots": ["Wed 10:00"]},
    )
    assert up_m1.status_code == 200
    assert up_m1.get_json()["profile"]["available_slots"] == ["Wed 10:00"]

    up_s = client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "skills": ["Python", "SQL"],
            "career_interests": ["AI Research"],
            "preferred_slots": ["Sat 09:00", "weekdays_evening"],
        },
    )
    assert up_s.status_code == 200
    assert up_s.get_json()["profile"]["preferred_slots"] == ["Sat 09:00", "weekdays_evening"]

    suggested = client.get("/api/v1/students/me/suggested-mentors", headers=student_headers)
    assert suggested.status_code == 200
    mentors = suggested.get_json()["data"]["mentors"]
    assert len(mentors) >= 2
    top = mentors[0]
    assert top["email"] == "mentor_exact@test.local"
    assert top["match_breakdown"]["skills_overlap"] == 2
    assert top["match_breakdown"]["slot_overlap"] == 2
    assert top["match_score"] > mentors[1]["match_score"]


def test_phase3_resume_and_chat_file_uploads_with_access_control(client, app, tmp_path):
    app.config["UPLOAD_FOLDER"] = str(tmp_path)
    admin_headers, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    bad_resume = client.post(
        "/api/v1/students/me/resume",
        headers=student_headers,
        data={"file": (io.BytesIO(b"malware"), "script.exe")},
        content_type="multipart/form-data",
    )
    assert bad_resume.status_code == 400

    good_resume = client.post(
        "/api/v1/students/me/resume",
        headers=student_headers,
        data={"file": (io.BytesIO(b"%PDF-1.4 student cv"), "cv.pdf")},
        content_type="multipart/form-data",
    )
    assert good_resume.status_code == 200, good_resume.get_json()
    resume_url = good_resume.get_json()["data"]["resume_url"]
    assert resume_url.startswith("/api/v1/uploads/resumes/")

    _register(client, "other_s@test.local", role="student", display_name="Other Student")
    other_student_headers = _bearer(client, "other_s@test.local")
    assert client.get(resume_url, headers=mentor_headers).status_code == 200
    assert client.get(resume_url, headers=other_student_headers).status_code == 403

    chat_upload = client.post(
        f"/api/v1/mentorships/{rel_id}/attachments",
        headers=student_headers,
        data={
            "body": "Here is my project architecture diagram.",
            "file": (io.BytesIO(b"\x89PNG\r\n\x1a\nfake"), "diagram.png"),
        },
        content_type="multipart/form-data",
    )
    assert chat_upload.status_code == 201, chat_upload.get_json()
    msg_data = chat_upload.get_json()["data"]["message"]
    assert msg_data["attachment_name"] == "diagram.png"
    att_url = msg_data["attachment_url"]

    assert client.get(att_url, headers=mentor_headers).status_code == 200
    assert client.get(att_url, headers=admin_headers).status_code == 403


def test_phase4_progress_reports_and_admin_visibility(client, app):
    admin_headers, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    sess = client.post(
        f"/api/v1/mentorships/{rel_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Foundation Review", "scheduled_at": future, "duration_minutes": 45},
    )
    assert sess.status_code == 201
    sess_id = sess.get_json()["data"]["session"]["id"]

    assert client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=mentor_headers,
        json={"confirmed": True, "feedback_notes": "Solid statistical reasoning; work on SQL joins next."},
    ).status_code == 200

    bad_rating = client.post(
        f"/api/v1/mentorships/{rel_id}/progress-reports",
        headers=mentor_headers,
        json={
            "overall_progress": "excellent",
            "goals_achieved": "Finished milestone 1",
            "recommendation": "Move to modeling",
            "rating": 5,
        },
    )
    assert bad_rating.status_code == 400

    report = client.post(
        f"/api/v1/mentorships/{rel_id}/progress-reports",
        headers=mentor_headers,
        json={
            "overall_progress": "on_track",
            "goals_achieved": "Completed EDA notebook and problem framing.",
            "recommendation": "Build baseline regression benchmark before next session.",
        },
    )
    assert report.status_code == 201, report.get_json()
    assert report.get_json()["data"]["report"]["overall_progress"] == "on_track"

    listed_reports = client.get(
        f"/api/v1/mentorships/{rel_id}/progress-reports",
        headers=student_headers,
    )
    assert listed_reports.status_code == 200
    assert len(listed_reports.get_json()["data"]["reports"]) == 1

    admin_reports = client.get("/api/v1/admin/progress-reports", headers=admin_headers)
    assert admin_reports.status_code == 200
    admin_data = admin_reports.get_json()["data"]
    assert len(admin_data["reports"]) == 1
    assert len(admin_data["session_feedback"]) == 1

    summary = client.get("/api/v1/admin/reports/summary", headers=admin_headers)
    assert summary.status_code == 200
    assert summary.get_json()["data"]["progress_reports"]["on_track"] == 1

    conducted_iso = "2026-10-15T14:30:00+00:00"
    student_confirm = client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=student_headers,
        json={"confirmed": True, "conducted_at": conducted_iso},
    )
    assert student_confirm.status_code == 200, student_confirm.get_json()
    confirmed_sess = student_confirm.get_json()["data"]["session"]
    assert confirmed_sess["status"] == "completed"
    assert confirmed_sess["mentor_confirmed"] is True
    assert confirmed_sess["student_confirmed"] is True
    assert confirmed_sess["scheduled_at"].startswith("2026-10-15")

    heatmap = client.get(
        "/api/v1/admin/dashboard/activity?year=2026&term=sep&type=meetings",
        headers=admin_headers,
    )
    assert heatmap.status_code == 200, heatmap.get_json()
    hm_data = heatmap.get_json()["data"]
    assert hm_data["mutual_sessions"] == 1
    assert hm_data["total_contributions"] == 1
    oct15_cells = [
        cell
        for row in hm_data["matrix"]
        for cell in row
        if cell.get("isoDate") == "2026-10-15"
    ]
    assert len(oct15_cells) == 1
    assert oct15_cells[0]["meetingsCount"] == 1
    assert oct15_cells[0]["level"] >= 1


def test_skill_bridge_radar_rings_progression_and_next_topic(client, app):
    _, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)

    # Set distinct student and mentor skill stacks so overlap & gap are explicit
    assert client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "skills": ["Python", "SQL"],
            "target_roles": ["ML Engineer"],
            "mentoring_needs": "Learn System Design and Docker deployment",
        },
    ).status_code == 200
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={
            "current_role": "Senior ML Engineer",
            "company": "Acme AI",
            "industry": "Technology",
            "skills": ["Python", "System Design", "Docker"],
            "specializations": [],
            "is_available": True,
        },
    ).status_code == 200

    # Before pairing: unpaired preview still returns target_gaps and alignment preview
    unpaired = client.get("/api/v1/dashboard/me/skill-bridge", headers=student_headers)
    assert unpaired.status_code == 200, unpaired.get_json()
    unpaired_data = unpaired.get_json()["data"]
    assert unpaired_data["paired"] is False
    assert "System Design" in unpaired_data["rings"]["target_gaps"]

    # Activate mentorship
    rel_id = _make_active_rel(app)
    initial = client.get("/api/v1/dashboard/me/skill-bridge", headers=student_headers)
    assert initial.status_code == 200, initial.get_json()
    init_data = initial.get_json()["data"]
    assert init_data["paired"] is True
    assert init_data["relationship_id"] == rel_id
    assert "Python" in init_data["rings"]["shared_core"]
    assert set(init_data["rings"]["target_gaps"]) == {"Docker", "System Design"}
    base_alignment = init_data["alignment_percent"]

    # Book a session targeting System Design -> moves System Design to in_progress
    future = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    sess = client.post(
        f"/api/v1/mentorships/{rel_id}/sessions",
        headers=student_headers,
        json={"topic": "System Design Architecture Deep Dive", "scheduled_at": future, "duration_minutes": 45},
    )
    assert sess.status_code == 201
    sess_id = sess.get_json()["data"]["session"]["id"]

    active_bridge = client.get(
        f"/api/v1/dashboard/me/skill-bridge?relationship_id={rel_id}",
        headers=mentor_headers,
    )
    assert active_bridge.status_code == 200
    active_data = active_bridge.get_json()["data"]
    assert "System Design" in active_data["rings"]["in_progress"]

    # Mutual confirmation + feedback upgrades System Design to bridged & raises alignment
    assert client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=mentor_headers,
        json={"confirmed": True, "feedback_notes": "Strong tradeoffs discussion; cover Docker next."},
    ).status_code == 200
    assert client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=student_headers,
        json={"confirmed": True},
    ).status_code == 200

    progressed = client.get("/api/v1/dashboard/me/skill-bridge", headers=student_headers)
    assert progressed.status_code == 200
    prog_data = progressed.get_json()["data"]
    assert "System Design" in prog_data["rings"]["bridged"]
    assert "Docker" in prog_data["rings"]["target_gaps"]
    assert prog_data["alignment_percent"] > base_alignment
    assert prog_data["next_topic"]["focus_skill"] == "Docker"
    assert prog_data["next_topic"]["source"] == "feedback+gap"
    axes_by_skill = {ax["skill"]: ax for ax in prog_data["axes"]}
    assert axes_by_skill["System Design"]["current_score"] >= 0.75
    assert axes_by_skill["Docker"]["current_score"] < axes_by_skill["Docker"]["target_score"]

    # Validation & access control checks
    assert client.get("/api/v1/dashboard/me/skill-bridge?relationship_id=not-a-uuid", headers=student_headers).status_code == 400
    _register(client, "outsider_sb@test.local", role="student", display_name="Outsider")
    outsider_headers = _bearer(client, "outsider_sb@test.local")
    assert client.get(
        f"/api/v1/dashboard/me/skill-bridge?relationship_id={rel_id}",
        headers=outsider_headers,
    ).status_code == 403


def test_negative_validation_and_error_handling_cases(client, app):
    """Explicit failure-path and validation assertions across auth, activity, attendance, resume, and radar APIs."""
    admin_headers, student_headers, _ = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    # 1. Invalid password login returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "student@test.local", "password": "WrongPassword123"},
    )
    assert bad_login.status_code == 401
    assert bad_login.get_json()["success"] is False

    # 2. Unauthenticated Skill-Bridge request returns 401
    anon_radar = client.get("/api/v1/dashboard/me/skill-bridge")
    assert anon_radar.status_code == 401

    # 3. Invalid filter parameters on admin activity heatmap return 400
    for qs, expected_substr in [
        ("year=not-an-int", "year"),
        ("year=2026&term=winter", "term"),
        ("year=2026&term=sep&type=calls", "type"),
        ("year=2026&term=sep&role=guests", "role"),
    ]:
        bad_hm = client.get(f"/api/v1/admin/dashboard/activity?{qs}", headers=admin_headers)
        assert bad_hm.status_code == 400
        assert expected_substr in bad_hm.get_json()["message"].lower()

    # 4. Malformed conducted_at datetime on session attendance confirmation returns 400
    future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    sess = client.post(
        f"/api/v1/mentorships/{rel_id}/sessions",
        headers=student_headers,
        json={"topic": "Validation Check Session", "scheduled_at": future, "duration_minutes": 30},
    )
    assert sess.status_code == 201
    sess_id = sess.get_json()["data"]["session"]["id"]

    bad_date = client.post(
        f"/api/v1/sessions/{sess_id}/attendance",
        headers=student_headers,
        json={"confirmed": True, "conducted_at": "31-02-2026-not-iso"},
    )
    assert bad_date.status_code == 400
    assert "conducted_at" in bad_date.get_json()["message"]

    # 5. Disallowed file extension (.exe) on resume upload returns 400
    bad_resume = client.post(
        "/api/v1/students/me/resume",
        headers=student_headers,
        data={"file": (io.BytesIO(b"MZ_fake_binary"), "malware.exe")},
        content_type="multipart/form-data",
    )
    assert bad_resume.status_code == 400
    assert bad_resume.get_json()["success"] is False


def test_activity_heatmap_out_of_range_year_validation(client, app):
    """Expected 400 Bad Request for out-of-range calendar year query param (DEF-004)."""
    admin_headers, _, _ = _setup_admin_student_mentor(client, app)
    res = client.get(
        "/api/v1/admin/dashboard/activity?year=99999&term=sep",
        headers=admin_headers,
    )
    assert res.status_code == 400
    assert "year" in res.get_json()["message"].lower()


def test_inbox_freezes_when_pending_requests_fill_empty_slots_and_unfreezes_on_decline_with_reason(client, app):
    """If mentor has 2 empty slots, only 2 requests fit before inbox freezes; rejecting with reason frees slots."""
    _, s1_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    mentor_id = _uid(app, "mentor@test.local")

    # Register & onboard 2 more students
    for email, name in [
        ("student2@test.local", "Student Two"),
        ("student3@test.local", "Student Three"),
    ]:
        _register(client, email, role="student", display_name=name)
    s2_headers = _bearer(client, "student2@test.local")
    s3_headers = _bearer(client, "student3@test.local")
    for hdrs in (s2_headers, s3_headers):
        assert client.put(
            "/api/v1/students/me/profile",
            headers=hdrs,
            json={
                "cohort": "Sept-2026",
                "academic_level": "Diploma",
                "program": "BS in Data Science & Applications",
                "skills": ["Python", "SQL"],
                "career_interests": ["Data Science"],
                "target_roles": ["Data Analyst"],
                "target_industries": ["Technology"],
                "preferred_domains": ["Technology"],
            },
        ).status_code == 201

    req_body = {
        "mentor_id": mentor_id,
        "problem_statement": "Need guidance on capstone and interview prep.",
        "career_goal": "Data Scientist",
        "expected_outcome": "Mock interviews and portfolio feedback.",
    }

    # Student 1 & Student 2 fill the mentor's 2 open slots (max_mentees=2)
    r1 = client.post("/api/v1/students/me/mentorship-requests", headers=s1_headers, json=req_body)
    assert r1.status_code == 201
    r1_id = r1.get_json()["data"]["request"]["id"]

    r2 = client.post("/api/v1/students/me/mentorship-requests", headers=s2_headers, json=req_body)
    assert r2.status_code == 201
    r2_id = r2.get_json()["data"]["request"]["id"]

    # Discovery shows inbox is frozen for a 3rd student; suggestions exclude frozen mentor
    browse_s3 = client.get("/api/v1/mentors", headers=s3_headers).get_json()["data"]["mentors"][0]
    assert browse_s3["is_open"] is False
    assert browse_s3["is_inbox_frozen"] is True
    assert browse_s3["remaining_request_slots"] == 0
    assert browse_s3["pending_requests_count"] == 2

    suggested_s3 = client.get("/api/v1/students/me/suggested-mentors", headers=s3_headers).get_json()["data"]["mentors"]
    assert all(m["id"] != mentor_id for m in suggested_s3)

    # 3rd student is blocked with 409 because mentor's inbox is frozen
    blocked = client.post("/api/v1/students/me/mentorship-requests", headers=s3_headers, json=req_body)
    assert blocked.status_code == 409
    assert blocked.get_json()["is_inbox_frozen"] is True

    # Declining without a proper reason fails with 400
    assert client.post(
        f"/api/v1/mentorship-requests/{r1_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "decline"},
    ).status_code == 400
    assert client.post(
        f"/api/v1/mentorship-requests/{r1_id}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "decline", "message": "no"},
    ).status_code == 400

    # Mentor declines both pending requests with proper reasons -> unfreezes both slots
    for rid in (r1_id, r2_id):
        dec = client.post(
            f"/api/v1/mentorship-requests/{rid}/mentor-decision",
            headers=mentor_headers,
            json={"decision": "decline", "message": "Outside my current technical specialization."},
        )
        assert dec.status_code == 200

    browse_after = client.get("/api/v1/mentors", headers=s3_headers).get_json()["data"]["mentors"][0]
    assert browse_after["is_open"] is True
    assert browse_after["is_inbox_frozen"] is False
    assert browse_after["remaining_request_slots"] == 2

    # Student 3 can now submit a new request
    r3 = client.post("/api/v1/students/me/mentorship-requests", headers=s3_headers, json=req_body)
    assert r3.status_code == 201
