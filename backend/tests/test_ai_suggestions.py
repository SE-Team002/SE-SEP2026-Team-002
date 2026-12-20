"""AI session-prep and session-plan suggestions stay pair-scoped and key-safe."""

import json

from tests.test_api_flows import bearer, register, setup_student_and_mentor
from tests.test_ai_features import _activate


class _Response:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


def _mock_model(monkeypatch, reply_obj):
    def fake_post(url, headers=None, json=None, timeout=None):
        return _Response(200, {"content": [{"type": "text", "text": json_dumps(reply_obj)}]})

    monkeypatch.setattr("app.services.ai_client.requests.post", fake_post)


def json_dumps(obj):
    return json.dumps(obj)


def test_session_prep_draft_is_pair_scoped(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = "test-key"
    _mock_model(
        monkeypatch,
        {"message": "I want to review my Python project.", "questions": ["How do I structure it?"]},
    )

    ok = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-prep/ai-draft",
        headers=student_headers,
        json={"note": "stuck on pandas", "intent": "Need Help"},
    )
    assert ok.status_code == 200, ok.get_json()
    data = ok.get_json()["data"]
    assert data["message"]
    assert isinstance(data["questions"], list)

    # A stranger who is not in the pair cannot draft for it.
    register(client, "outsider@test.local", display_name="Outsider")
    outsider = bearer(client, "outsider@test.local")
    denied = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-prep/ai-draft",
        headers=outsider,
        json={},
    )
    assert denied.status_code == 403


def test_session_plan_ai_suggest_is_mentor_only(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = "test-key"
    _mock_model(
        monkeypatch,
        {
            "title": "Python project review",
            "objective": "Tidy the project structure.",
            "agenda": ["Review layout (15m)", "Refactor modules (20m)", "Set next task (10m)"],
            "focus_skill": "Python",
        },
    )

    denied = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-plan/ai-suggest",
        headers=student_headers,
        json={},
    )
    assert denied.status_code == 403

    ok = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-plan/ai-suggest",
        headers=mentor_headers,
        json={"focus_skill": "Python"},
    )
    assert ok.status_code == 200, ok.get_json()
    data = ok.get_json()["data"]
    assert data["title"]
    assert len(data["agenda"]) >= 1


def test_study_guides_ai_suggest_is_mentor_only(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = "test-key"
    _mock_model(
        monkeypatch,
        {
            "guides": [
                {
                    "title": "Intro to System Design",
                    "category": "ML & AI",
                    "focus_skill": "System Design",
                    "note": "Builds the gap flagged in the radar.",
                    "search_query": "system design basics",
                }
            ]
        },
    )

    denied = client.post(
        f"/api/v1/mentorships/{relationship_id}/study-guides/ai-suggest",
        headers=student_headers,
        json={"categories": ["ML & AI"]},
    )
    assert denied.status_code == 403

    ok = client.post(
        f"/api/v1/mentorships/{relationship_id}/study-guides/ai-suggest",
        headers=mentor_headers,
        json={"categories": ["ML & AI"]},
    )
    assert ok.status_code == 200, ok.get_json()
    guides = ok.get_json()["data"]["guides"]
    assert guides and guides[0]["title"] == "Intro to System Design"
    # Category must snap to an allowed value.
    assert guides[0]["category"] == "ML & AI"


def test_ai_endpoints_report_unavailable_without_key(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = ""

    prep = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-prep/ai-draft",
        headers=student_headers,
        json={},
    )
    plan = client.post(
        f"/api/v1/mentorships/{relationship_id}/session-plan/ai-suggest",
        headers=mentor_headers,
        json={},
    )
    guides = client.post(
        f"/api/v1/mentorships/{relationship_id}/study-guides/ai-suggest",
        headers=mentor_headers,
        json={},
    )
    assert prep.status_code == 503
    assert plan.status_code == 503
    assert guides.status_code == 503


def test_transcript_ai_analyze_is_mentor_only_and_cleaned(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    url = f"/api/v1/mentorships/{relationship_id}/transcript/ai-analyze"
    text = "Reviewed the Python pipeline, strong. Needs practice with Docker and Kubernetes autoscaling."

    app.config["ANTHROPIC_API_KEY"] = ""
    assert client.post(url, headers=mentor_headers, json={"text": text}).status_code == 503

    app.config["ANTHROPIC_API_KEY"] = "test-key"
    _mock_model(
        monkeypatch,
        {
            "source_type": "Meeting",
            "summary": "Comfortable with Python pipelines; container deployment is the next step.",
            "strong_skills": ["Python", "Docker"],
            "focus_gap_skills": ["Docker", "Kubernetes"],
            "topics": ["Python", "Docker", "Kubernetes"],
            "milestones": [
                {"title": "Containerize the pipeline", "domain": "MLOps", "timeframe": "1 week",
                 "rationale": "Docker came up as the next step."},
                {"domain": "no title, dropped"},
            ],
            "lessons": [
                {"title": "Kubernetes basics", "focus_skill": "Kubernetes",
                 "objective": "Deploy one service with autoscaling.", "minutes": 300},
            ],
        },
    )

    assert client.post(url, headers=student_headers, json={"text": text}).status_code == 403
    assert client.post(url, headers=mentor_headers, json={"text": "short"}).status_code == 400

    ok = client.post(url, headers=mentor_headers, json={"text": text})
    assert ok.status_code == 200, ok.get_json()
    data = ok.get_json()["data"]
    assert data["source_type"] == "meeting"
    # A skill listed as both strong and a gap is kept only as a gap.
    assert data["strong_skills"] == ["Python"]
    assert data["focus_gap_skills"] == ["Docker", "Kubernetes"]
    assert [m["title"] for m in data["milestones"]] == ["Containerize the pipeline"]
    assert data["lessons"][0]["minutes"] == 90


def test_transcript_ai_analyze_bad_model_reply_is_502(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = "test-key"
    _mock_model(monkeypatch, {"summary": "", "strong_skills": [], "focus_gap_skills": []})

    res = client.post(
        f"/api/v1/mentorships/{relationship_id}/transcript/ai-analyze",
        headers=mentor_headers,
        json={"text": "Discussed goals for the term and nothing else yet."},
    )
    assert res.status_code == 502
