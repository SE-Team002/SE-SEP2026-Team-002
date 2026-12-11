"""Regression tests for Backend Action Plan Phases 1-5."""

import io
from datetime import datetime, timedelta, timezone

import pytest

from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models.relationship import MentorshipRelationship
from app.models.user import User
from tests.test_api_flows import backdate_session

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
    mentor_resume = client.get(resume_url, headers=mentor_headers)
    assert mentor_resume.status_code == 200
    mentor_resume.close()
    other_resume = client.get(resume_url, headers=other_student_headers)
    assert other_resume.status_code == 403
    other_resume.close()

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

    mentor_attachment = client.get(att_url, headers=mentor_headers)
    assert mentor_attachment.status_code == 200
    mentor_attachment.close()
    admin_attachment = client.get(att_url, headers=admin_headers)
    assert admin_attachment.status_code == 403
    admin_attachment.close()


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
    backdate_session(app, sess_id)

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
    backdate_session(app, sess_id)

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


def test_cosine_similarity_ranking_and_seeking_mentor_flag(client, app):
    """Part 1: Student seeking_mentor flag and cosine_similarity in suggested-mentors."""
    with app.app_context():
        admin = User(
            email="cos.admin@test.local",
            password_hash=generate_password_hash(ADMIN_PASSWORD),
            display_name="Cos Admin",
            role="admin",
            account_status="active",
        )
        db.session.add(admin)
        db.session.commit()
    admin_headers = _bearer(client, "cos.admin@test.local", ADMIN_PASSWORD)

    # Register a student and create profile (seeking_mentor defaults to True)
    _register(client, "cos.student@study.iitm.ac.in", role="student", display_name="Cos Student")
    s_headers = _bearer(client, "cos.student@study.iitm.ac.in")
    prof_resp = client.put(
        "/api/v1/students/me/profile",
        headers=s_headers,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Machine Learning", "Python"],
            "career_interests": ["NLP", "Deep Learning"],
            "target_roles": ["ML Engineer"],
            "preferred_domains": ["Technology"],
            "bio": "Become an ML Engineer working on NLP and deep learning.",
        },
    )
    assert prof_resp.status_code == 201
    assert prof_resp.get_json()["profile"]["seeking_mentor"] is True

    # Toggle seeking_mentor to False, then back to True
    toggle_off = client.put(
        "/api/v1/students/me/profile",
        headers=s_headers,
        json={"seeking_mentor": False},
    )
    assert toggle_off.status_code == 200
    assert toggle_off.get_json()["profile"]["seeking_mentor"] is False

    toggle_on = client.put(
        "/api/v1/students/me/profile",
        headers=s_headers,
        json={"seeking_mentor": True},
    )
    assert toggle_on.status_code == 200
    assert toggle_on.get_json()["profile"]["seeking_mentor"] is True

    # Onboard two mentors via admin API (triggers embedding computation)
    m_close = client.post(
        "/api/v1/admin/mentors",
        headers=admin_headers,
        json={
            "email": "cos.ml.mentor@example.com",
            "password": PASSWORD,
            "display_name": "ML Mentor",
            "current_role": "ML Engineer",
            "company": "AI Labs",
            "industry": "Technology",
            "years_experience": 5,
            "skills": ["Machine Learning", "Python", "NLP"],
            "specializations": ["Deep Learning", "NLP"],
            "bio": "ML Engineer working on NLP and deep learning.",
            "max_mentees": 2,
        },
    )
    assert m_close.status_code == 201, m_close.get_json()
    m_close_id = m_close.get_json()["data"]["mentor"]["id"]

    m_far = client.post(
        "/api/v1/admin/mentors",
        headers=admin_headers,
        json={
            "email": "cos.fin.mentor@example.com",
            "password": PASSWORD,
            "display_name": "Finance Mentor",
            "current_role": "Equity Analyst",
            "company": "Capital Corp",
            "industry": "Finance",
            "years_experience": 5,
            "skills": ["Valuation", "Accounting"],
            "specializations": ["Corporate Finance"],
            "bio": "Equity research and corporate finance advisor.",
            "max_mentees": 2,
        },
    )
    assert m_far.status_code == 201, m_far.get_json()
    m_far_id = m_far.get_json()["data"]["mentor"]["id"]

    # Check suggested-mentors includes cosine_similarity in match_breakdown and scoring_weights
    sugg_resp = client.get("/api/v1/students/me/suggested-mentors", headers=s_headers)
    assert sugg_resp.status_code == 200
    sugg_data = sugg_resp.get_json()["data"]
    assert "cosine_similarity" in sugg_data["scoring_weights"]

    mentors = {m["id"]: m for m in sugg_data["mentors"]}
    assert m_close_id in mentors and m_far_id in mentors
    assert "cosine_similarity" in mentors[m_close_id]["match_breakdown"]
    assert mentors[m_close_id]["match_score"] > mentors[m_far_id]["match_score"]


def test_api_019_batch_allotment_respects_seeking_mentor_capacity_and_dry_run(client, app):
    """Part 2 (API-019): POST /api/v1/admin/allotments/run matches seeking students, skips opt-outs, respects capacity."""
    with app.app_context():
        admin = User(
            email="batch.admin@test.local",
            password_hash=generate_password_hash(ADMIN_PASSWORD),
            display_name="Batch Admin",
            role="admin",
            account_status="active",
        )
        db.session.add(admin)
        db.session.commit()
    admin_headers = _bearer(client, "batch.admin@test.local", ADMIN_PASSWORD)

    # Non-admin student cannot run batch allotment
    _register(client, "batch.s1@study.iitm.ac.in", role="student", display_name="ML Student")
    s1_headers = _bearer(client, "batch.s1@study.iitm.ac.in")
    assert client.post("/api/v1/admin/allotments/run", headers=s1_headers, json={}).status_code == 403

    # Student 1: seeking_mentor=True, ML/NLP profile
    assert client.put(
        "/api/v1/students/me/profile",
        headers=s1_headers,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Machine Learning", "Python"],
            "career_interests": ["NLP", "Deep Learning"],
            "target_roles": ["ML Engineer"],
            "preferred_domains": ["Technology"],
            "seeking_mentor": True,
        },
    ).status_code == 201

    # Student 2: seeking_mentor=False (should NOT be allotted!)
    _register(client, "batch.s2@study.iitm.ac.in", role="student", display_name="OptOut Student")
    s2_headers = _bearer(client, "batch.s2@study.iitm.ac.in")
    assert client.put(
        "/api/v1/students/me/profile",
        headers=s2_headers,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Python"],
            "seeking_mentor": False,
        },
    ).status_code == 201

    # Student 3: seeking_mentor=True, Finance profile
    _register(client, "batch.s3@study.iitm.ac.in", role="student", display_name="Fin Student")
    s3_headers = _bearer(client, "batch.s3@study.iitm.ac.in")
    assert client.put(
        "/api/v1/students/me/profile",
        headers=s3_headers,
        json={
            "cohort": "Sept-2026",
            "academic_level": "Diploma",
            "program": "BS in Data Science & Applications",
            "skills": ["Valuation", "Accounting"],
            "career_interests": ["Corporate Finance"],
            "target_roles": ["Equity Analyst"],
            "preferred_domains": ["Finance"],
            "seeking_mentor": True,
        },
    ).status_code == 201

    # Mentor 1 (ML, max_mentees=1)
    m_ml = client.post(
        "/api/v1/admin/mentors",
        headers=admin_headers,
        json={
            "email": "batch.ml.mentor@example.com",
            "password": PASSWORD,
            "display_name": "Batch ML Mentor",
            "current_role": "ML Engineer",
            "company": "AI Labs",
            "industry": "Technology",
            "skills": ["Machine Learning", "Python", "NLP"],
            "specializations": ["Deep Learning", "NLP"],
            "max_mentees": 1,
        },
    )
    assert m_ml.status_code == 201
    m_ml_id = m_ml.get_json()["data"]["mentor"]["id"]

    # Mentor 2 (Finance, max_mentees=1)
    m_fin = client.post(
        "/api/v1/admin/mentors",
        headers=admin_headers,
        json={
            "email": "batch.fin.mentor@example.com",
            "password": PASSWORD,
            "display_name": "Batch Fin Mentor",
            "current_role": "Equity Analyst",
            "company": "Capital Corp",
            "industry": "Finance",
            "skills": ["Valuation", "Accounting"],
            "specializations": ["Corporate Finance"],
            "max_mentees": 1,
        },
    )
    assert m_fin.status_code == 201
    m_fin_id = m_fin.get_json()["data"]["mentor"]["id"]

    # 1) Dry run should propose 2 matches, skip 1 opt-out, and NOT write to DB
    dry_resp = client.post(
        "/api/v1/admin/allotments/run",
        headers=admin_headers,
        json={"dry_run": True},
    )
    assert dry_resp.status_code == 200
    dry_data = dry_resp.get_json()["data"]
    assert dry_data["dry_run"] is True
    assert dry_data["matched_count"] == 2
    assert dry_data["skipped_not_seeking_count"] == 1
    assert all(a["relationship_id"] is None for a in dry_data["allotments"])

    # 2) Live run commits the 2 matches and skips the opt-out student
    run_resp = client.post(
        "/api/v1/admin/allotments/run",
        headers=admin_headers,
        json={"dry_run": False},
    )
    assert run_resp.status_code == 200
    run_data = run_resp.get_json()["data"]
    assert run_data["dry_run"] is False
    assert run_data["matched_count"] == 2
    assert run_data["skipped_not_seeking_count"] == 1

    s1_id = _uid(app, "batch.s1@study.iitm.ac.in")
    s2_id = _uid(app, "batch.s2@study.iitm.ac.in")
    s3_id = _uid(app, "batch.s3@study.iitm.ac.in")

    pair_by_student = {a["student_id"]: a["mentor_id"] for a in run_data["allotments"]}
    assert pair_by_student[s1_id] == m_ml_id
    assert pair_by_student[s3_id] == m_fin_id
    assert s2_id not in pair_by_student

    # Verify DB state: s1 & s3 have active relationships, s2 does not
    import uuid
    with app.app_context():
        assert MentorshipRelationship.query.filter_by(student_id=uuid.UUID(s1_id), status="active").count() == 1
        assert MentorshipRelationship.query.filter_by(student_id=uuid.UUID(s3_id), status="active").count() == 1
        assert MentorshipRelationship.query.filter_by(student_id=uuid.UUID(s2_id)).count() == 0

    # 3) Re-running immediately should match 0 (all seeking students are already matched)
    rerun = client.post("/api/v1/admin/allotments/run", headers=admin_headers, json={})
    assert rerun.status_code == 200
    assert rerun.get_json()["data"]["matched_count"] == 0
    assert rerun.get_json()["data"]["skipped_not_seeking_count"] == 1


def test_embedding_does_not_block_during_background_warmup(monkeypatch):
    """Issue #13: compute_embedding returns non-blocking 384-dim fallback while model warmup is active."""
    import app.services.embeddings as emb

    monkeypatch.setattr(emb, "_MODEL", None)
    monkeypatch.setattr(emb, "_MODEL_LOAD_FAILED", False)
    monkeypatch.setattr(emb, "_MODEL_WARMING", True)

    vec = emb.compute_embedding("Python Machine Learning NLP")
    assert isinstance(vec, list)
    assert len(vec) == 384


def test_mentor_availability_days_times_and_capacity_sync(client, app):
    """Mentor onboarding/profile days, time slots, and student capacity normalize and sync across endpoints."""
    import uuid
    from app.models.mentor import MentorProfile
    from app.services.profiles import mentor_missing_fields

    with app.app_context():
        admin = User(
            email="admin_sync@test.local",
            password_hash=generate_password_hash(ADMIN_PASSWORD),
            display_name="Sync Admin",
            role="admin",
            account_status="active",
        )
        db.session.add(admin)
        db.session.commit()

    admin_headers = _bearer(client, "admin_sync@test.local", ADMIN_PASSWORD)
    _register(client, "mentor_sync@test.local", role="mentor", display_name="Sync Mentor")
    mentor_uid = _uid(app, "mentor_sync@test.local")
    assert client.patch(
        f"/api/v1/admin/mentors/{mentor_uid}",
        headers=admin_headers,
        json={"account_status": "active"},
    ).status_code == 200
    mentor_headers = _bearer(client, "mentor_sync@test.local")

    _register(client, "student_sync@test.local", role="student", display_name="Sync Student")
    student_headers = _bearer(client, "student_sync@test.local")
    assert client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "skills": ["Python", "ML"],
            "career_interests": ["Machine Learning"],
            "preferred_slots": ["Mon 18:00"],
        },
    ).status_code == 201

    # 1) Create mentor profile with {days, time_slots} + custom max_mentees=4
    create_res = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={
            "category": "bs_alumni",
            "graduation_year": 2022,
            "current_role": "Staff ML Engineer",
            "company": "TensorWorks",
            "industry": "Technology",
            "skills": ["Python", "ML"],
            "specializations": ["System Design"],
            "availability": {"days": ["Mon", "Wed"], "time_slots": ["18:00", "20:00"]},
            "max_mentees": 4,
        },
    )
    assert create_res.status_code == 201, create_res.get_json()
    created = create_res.get_json()["profile"]
    assert created["max_mentees"] == 4
    assert created["availability"]["days"] == ["Mon", "Wed"]
    assert created["availability"]["time_slots"] == ["18:00", "20:00"]
    assert created["available_slots"] == ["Mon 18:00", "Mon 20:00", "Wed 18:00", "Wed 20:00"]

    with app.app_context():
        profile_obj = MentorProfile.query.filter_by(user_id=uuid.UUID(mentor_uid)).one()
        assert "availability" not in mentor_missing_fields(profile_obj)

    # 2) Public mentors catalog & student suggestions reflect slots and capacity
    catalog = client.get("/api/v1/mentors", headers=student_headers)
    assert catalog.status_code == 200
    mentor_rows = [m for m in catalog.get_json()["data"]["mentors"] if m["email"] == "mentor_sync@test.local"]
    assert len(mentor_rows) == 1
    assert mentor_rows[0]["max_mentees"] == 4
    assert mentor_rows[0]["remaining_request_slots"] == 4
    assert mentor_rows[0]["available_slots"] == ["Mon 18:00", "Mon 20:00", "Wed 18:00", "Wed 20:00"]

    suggested = client.get("/api/v1/students/me/suggested-mentors", headers=student_headers)
    assert suggested.status_code == 200
    s_rows = [m for m in suggested.get_json()["data"]["mentors"] if m["email"] == "mentor_sync@test.local"]
    assert len(s_rows) == 1
    assert s_rows[0]["match_breakdown"]["slot_overlap"] >= 1
    assert s_rows[0]["max_mentees"] == 4

    # 3) Clearing availability marks "availability" incomplete
    clear_res = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={"availability": {"days": [], "time_slots": [], "slots": []}},
    )
    assert clear_res.status_code == 200
    assert clear_res.get_json()["profile"]["available_slots"] == []
    with app.app_context():
        profile_obj = MentorProfile.query.filter_by(user_id=uuid.UUID(mentor_uid)).one()
        assert "availability" in mentor_missing_fields(profile_obj)

    # 4) Reject malformed availability.days type and enforce upper capacity limit (4)
    bad_res = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={"availability": {"days": "Fri"}},
    )
    assert bad_res.status_code == 400

    over_cap_res = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={"max_mentees": 5},
    )
    assert over_cap_res.status_code == 400

    admin_over_cap = client.patch(
        f"/api/v1/admin/mentors/{mentor_uid}",
        headers=admin_headers,
        json={"max_mentees": 5},
    )
    assert admin_over_cap.status_code == 400

    edit_res = client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={
            "availability": {"days": ["Fri"], "time_slots": ["19:00"], "slots": ["Fri 19:00"]},
            "max_mentees": 3,
            "skills": ["Python", "Distributed Rust"],
        },
    )
    assert edit_res.status_code == 200
    edited = edit_res.get_json()["profile"]
    assert edited["max_mentees"] == 3
    assert edited["available_slots"] == ["Fri 19:00"]
    assert "Distributed Rust" in edited["skills"]



