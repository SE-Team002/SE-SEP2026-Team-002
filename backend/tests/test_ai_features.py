"""Tests for the evidence-based radar scores and the personalised session plan."""

from datetime import datetime, timedelta, timezone

import app.services.mentorship as mentorship_service
from app.services.mentorship import _skill_mentioned, score_skill, skill_evidence, skills_equivalent
from tests.test_api_flows import (
    backdate_session,
    bearer,
    register,
    setup_student_and_mentor,
    user_id,
)


def _activate(client, app, student_headers, mentor_headers):
    submitted = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": user_id(app, "mentor@test.local"),
            "problem_statement": "I want to move into ML engineering.",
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
    return accepted.get_json()["data"]["relationship"]["id"]


def _set_stacks(client, student_headers, mentor_headers, academic_level="Diploma"):
    assert client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "skills": ["Python"],
            "academic_level": academic_level,
            "target_roles": ["ML Engineer"],
            "mentoring_needs": "Learn Docker deployment and SQL",
        },
    ).status_code == 200
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={
            "current_role": "Senior ML Engineer",
            "company": "Acme AI",
            "industry": "Technology",
            "skills": ["Python", "Docker", "SQL", "System Design"],
            "specializations": [],
        },
    ).status_code == 200


def _complete_session(client, app, relationship_id, student_headers, mentor_headers, topic):
    future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": topic, "scheduled_at": future},
    )
    assert created.status_code == 201, created.get_json()
    session_id = created.get_json()["data"]["session"]["id"]
    backdate_session(app, session_id)
    assert client.post(f"/api/v1/sessions/{session_id}/attendance", headers=student_headers, json={}).status_code == 200
    assert client.post(
        f"/api/v1/sessions/{session_id}/attendance",
        headers=mentor_headers,
        json={"feedback_notes": "Good progress."},
    ).status_code == 200
    return session_id


# ---------------------------------------------------------------------------
# Radar scoring
# ---------------------------------------------------------------------------

def test_score_skill_uses_tier_and_evidence():
    assert score_skill("target_gaps") == 0.10
    assert score_skill("bridged", {"sessions_completed": 1}) == 0.75
    # Evidence is capped and the score stays within [0, 1].
    maxed = score_skill("shared_core", {"sessions_completed": 9, "tasks_completed": 9, "latest_status": "excellent"})
    assert maxed == 1.0
    assert score_skill("target_gaps", {"latest_status": "needs_attention"}) == 0.05


def test_skill_evidence_reads_sessions_tasks_and_latest_status():
    evidence = skill_evidence(
        "Docker",
        completed_session_texts=["Docker basics", "SQL joins"],
        task_texts=["Containerise the app with Docker"],
        status_reports=[("Docker deployment", "needs_attention"), ("Docker intro", "excellent")],
    )
    assert evidence == {"sessions_completed": 1, "tasks_completed": 1, "latest_status": "needs_attention"}


def test_radar_scores_move_with_completed_tasks_and_status(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _set_stacks(client, student_headers, mentor_headers)
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    def docker_axis():
        data = client.get("/api/v1/dashboard/me/skill-bridge", headers=student_headers).get_json()["data"]
        return {axis["skill"]: axis for axis in data["axes"]}["Docker"]

    before = docker_axis()
    assert before["current_score"] == 0.10
    assert before["target_score"] == 1.0

    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/progress",
        headers=mentor_headers,
        json={"goal_title": "Docker deployment", "milestone": "Dockerised the API", "task_completed": True},
    ).status_code == 201
    after_task = docker_axis()
    assert after_task["current_score"] > before["current_score"]
    assert after_task["evidence"]["tasks_completed"] == 1

    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/progress-reports",
        headers=mentor_headers,
        json={
            "overall_progress": "excellent",
            "goal_title": "Docker deployment",
            "goals_achieved": "Shipped the Docker image.",
            "recommendation": "Move on to SQL.",
        },
    ).status_code == 201
    after_status = docker_axis()
    assert after_status["evidence"]["latest_status"] == "excellent"
    assert after_status["current_score"] > after_task["current_score"]


def test_mentor_shares_skill_bridge_with_that_student_only(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    hidden = client.get("/api/v1/students/me/mentorship", headers=student_headers).get_json()["data"]
    assert hidden["mentorship"]["skill_bridge_shared"] is False
    radar = client.get("/api/v1/dashboard/me/skill-bridge", headers=student_headers).get_json()["data"]
    assert radar["skill_bridge_shared"] is False

    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/skill-bridge-visibility",
        headers=student_headers,
        json={"shared": True},
    ).status_code == 403
    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/skill-bridge-visibility",
        headers=mentor_headers,
        json={"shared": "yes"},
    ).status_code == 400

    shared = client.post(
        f"/api/v1/mentorships/{relationship_id}/skill-bridge-visibility",
        headers=mentor_headers,
        json={"shared": True},
    )
    assert shared.status_code == 200, shared.get_json()
    assert shared.get_json()["data"]["skill_bridge_shared"] is True

    visible = client.get("/api/v1/students/me/mentorship", headers=student_headers).get_json()["data"]
    assert visible["mentorship"]["skill_bridge_shared"] is True
    shown = client.get("/api/v1/dashboard/me/skill-bridge", headers=mentor_headers).get_json()["data"]
    assert shown["skill_bridge_shared"] is True


# ---------------------------------------------------------------------------
# Session plan
# ---------------------------------------------------------------------------

def test_session_plan_suggests_sessions_for_gaps(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _set_stacks(client, student_headers, mentor_headers)
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    response = client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers)
    assert response.status_code == 200, response.get_json()
    plan = response.get_json()["data"]["plan"]

    titles = [item["title"] for item in plan["items"]]
    assert titles[0].startswith("Kick-off")
    assert titles[-1].startswith("Review")
    focus = [item["focus_skill"] for item in plan["items"] if item["focus_skill"]]
    assert set(focus) == {"Docker", "SQL", "System Design"}
    # Skills named in the student's goals come before the rest.
    assert focus.index("System Design") == 2
    assert all(item["status"] == "suggested" for item in plan["items"])
    assert plan["total_sessions"] == len(plan["items"]) == 5
    assert plan["next_suggested"]["title"] == titles[0]
    assert plan["mentor_can_override"] is True

    # The student sees the same plan.
    student_view = client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=student_headers)
    assert student_view.status_code == 200


def test_session_plan_follows_what_the_mentor_schedules(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _set_stacks(client, student_headers, mentor_headers)
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    # Mentor overrides the suggestion order and covers SQL first.
    _complete_session(client, app, relationship_id, student_headers, mentor_headers, "SQL window functions")

    plan = client.get(
        f"/api/v1/mentorships/{relationship_id}/session-plan", headers=student_headers
    ).get_json()["data"]["plan"]
    assert plan["items"][0]["status"] == "done"
    assert plan["items"][0]["title"] == "SQL window functions"
    assert plan["completed_sessions"] == 1
    suggested_focus = [i["focus_skill"] for i in plan["items"] if i["status"] == "suggested" and i["focus_skill"]]
    assert "SQL" not in suggested_focus
    assert suggested_focus[0] == "Docker"
    assert not any(i["title"].startswith("Kick-off") for i in plan["items"])


def test_session_plan_reinforces_skills_flagged_needs_attention(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _set_stacks(client, student_headers, mentor_headers, academic_level="Foundation")
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    _complete_session(client, app, relationship_id, student_headers, mentor_headers, "Docker basics")

    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/progress-reports",
        headers=mentor_headers,
        json={
            "overall_progress": "needs_attention",
            "goal_title": "Docker deployment",
            "goals_achieved": "Started containers.",
            "recommendation": "Practise Docker networking again.",
        },
    ).status_code == 201

    plan = client.get(
        f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers
    ).get_json()["data"]["plan"]
    assert plan["next_suggested"]["title"] == "Revisit Docker"
    assert plan["inputs"]["reinforce_skills"] == ["Docker"]
    # Foundation-level students get longer, fundamentals-first sessions.
    assert plan["next_suggested"]["suggested_duration_minutes"] == 60
    assert any(i["title"] == "SQL fundamentals" for i in plan["items"])


def test_session_plan_access_rules(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    register(client, "outsider@test.local")
    outsider = bearer(client, "outsider@test.local")
    assert client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=outsider).status_code == 403
    assert client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=admin_headers).status_code == 403

    assert client.post(
        f"/api/v1/mentorships/{relationship_id}/close", headers=mentor_headers, json={"reason": "Goals met"}
    ).status_code == 200
    assert client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers).status_code == 409


def test_skill_names_match_across_spellings_and_acronyms():
    # Lexical rules work even when the MiniLM model is not loaded (as in tests).
    assert skills_equivalent("ML", "Machine Learning")
    assert skills_equivalent("Power BI", "PowerBI")
    assert skills_equivalent("data-analysis", "Data Analysis")
    assert not skills_equivalent("Python", "Java")
    assert not skills_equivalent("SQL", "System Design")

    assert _skill_mentioned("Machine Learning", "Intro to ML pipelines")
    assert _skill_mentioned("ML", "Week 2: machine learning basics")
    # Short words are not mistaken for an acronym.
    assert not _skill_mentioned("AI", "Discussed an issue with the resume")


def test_skill_names_match_by_meaning_when_model_is_loaded(monkeypatch):
    similarities = {
        frozenset({"excel", "spreadsheets"}): 0.81,
        frozenset({"excel", "spreadsheets practice"}): 0.76,
        frozenset({"machine learning", "deep learning"}): 0.69,
    }
    monkeypatch.setattr(mentorship_service, "model_ready", lambda: True)
    monkeypatch.setattr(
        mentorship_service,
        "_semantic_similarity",
        lambda a, b: similarities.get(frozenset({a.lower(), b.lower()}), 0.2),
    )

    assert skills_equivalent("Excel", "Spreadsheets")
    # Related but different skills stay separate.
    assert not skills_equivalent("Machine Learning", "Deep Learning")
    assert _skill_mentioned("Excel", "Spreadsheets practice. Homework review")


def test_plan_and_radar_work_for_a_non_tech_domain(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    assert client.put(
        "/api/v1/students/me/profile",
        headers=student_headers,
        json={
            "skills": ["ML"],
            "academic_level": "Diploma",
            "target_roles": ["Investment Analyst"],
            "mentoring_needs": "Understand company valuation",
        },
    ).status_code == 200
    assert client.put(
        "/api/v1/mentors/me/profile",
        headers=mentor_headers,
        json={
            "current_role": "Equity Research Analyst",
            "company": "Acme Capital",
            "industry": "Finance",
            "skills": ["Machine Learning", "Financial Modeling", "Valuation"],
            "specializations": [],
        },
    ).status_code == 200
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    bridge = client.get(
        f"/api/v1/dashboard/me/skill-bridge?relationship_id={relationship_id}",
        headers=student_headers,
    ).get_json()["data"]
    # The student's "ML" is recognised as the mentor's "Machine Learning".
    assert bridge["rings"]["shared_core"] == ["Machine Learning"]
    assert set(bridge["rings"]["target_gaps"]) == {"Financial Modeling", "Valuation"}
    axis_names = [axis["skill"] for axis in bridge["axes"]]
    assert len(axis_names) == 3 and "Data Modeling" not in axis_names

    plan = client.get(
        f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers
    ).get_json()["data"]["plan"]
    focus = [item["focus_skill"] for item in plan["items"] if item["focus_skill"]]
    # Valuation is named in the student's goals, so it comes first.
    assert focus == ["Valuation", "Financial Modeling"]
    assert any(item["title"] == "Valuation for Investment Analyst" for item in plan["items"])


def test_radar_fallback_spokes_are_domain_neutral():
    axes = mentorship_service._build_radar_axes([], [], [], ["Valuation"], {"valuation"})
    assert [axis["skill"] for axis in axes] == ["Valuation", "Problem Solving", "Communication"]
