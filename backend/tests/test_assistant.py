"""Aide answers from the skill radar, uploaded transcript, and mentor report."""

import json

from tests.test_api_flows import bearer, register, setup_student_and_mentor
from tests.test_ai_features import _activate


class _Response:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


def test_aide_grounds_a_short_answer_in_radar_transcript_and_report(client, app, monkeypatch):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    app.config["ANTHROPIC_API_KEY"] = "test-key"
    app.config["ANTHROPIC_MODEL"] = "claude-haiku-4-5"

    transcript = {
        "sm": "Strong in Python. Needs Blockchain practice.",
        "ss": ["Python"],
        "fg": ["Blockchain"],
        "ct": ["ML project"],
        "ml": [{"t": "Ship a small chain demo"}],
    }
    notes = f"[TRANSCRIPT_V1]{json.dumps(transcript)}[/TRANSCRIPT_V1]"
    saved = client.post(
        f"/api/v1/mentorships/{relationship_id}/progress",
        headers=mentor_headers,
        json={
            "goal_title": "Mentee Transcript Context",
            "milestone": "MENTEE_TRANSCRIPT_V1",
            "notes": notes,
            "progress_percent": 0,
            "task_completed": False,
        },
    )
    assert saved.status_code == 201, saved.get_json()

    report = client.post(
        f"/api/v1/mentorships/{relationship_id}/progress-reports",
        headers=mentor_headers,
        json={
            "overall_progress": "on_track",
            "goals_achieved": "Finished the first analysis notebook.",
            "recommendation": "Spend the next session on Blockchain basics.",
            "goal_title": "Final Mentorship Outcome Report",
            "milestone": "MENTORSHIP_FINAL_REPORT",
        },
    )
    assert report.status_code == 201, report.get_json()

    captured = {}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return _Response(
            200,
            {"content": [{"type": "text", "text": "Practice Blockchain next. The report says you are on track."}]},
        )

    monkeypatch.setattr("app.services.assistant.requests.post", fake_post)

    asked = client.post(
        "/api/v1/assistant/chat",
        headers=student_headers,
        json={"message": "What should I practice?", "relationship_id": relationship_id},
    )
    assert asked.status_code == 200, asked.get_json()
    assert asked.get_json()["data"]["reply"] == "Practice Blockchain next. The report says you are on track."

    prompt = captured["json"]["messages"][-1]["content"]
    assert "Blockchain" in prompt
    assert "Strong in Python" in prompt
    assert "Spend the next session on Blockchain basics." in prompt
    assert "needs work" in prompt or "in good shape" in prompt or "partway there" in prompt
    assert "0.7" not in prompt
    assert captured["json"]["model"] == "claude-haiku-4-5"
    assert captured["json"]["max_tokens"] == 70
    assert captured["headers"]["x-api-key"] == "test-key"

    register(client, "outsider@test.local", role="student", display_name="Outsider")
    outsider_headers = bearer(client, "outsider@test.local")
    denied = client.post(
        "/api/v1/assistant/chat",
        headers=outsider_headers,
        json={"message": "What should I practice?", "relationship_id": relationship_id},
    )
    assert denied.status_code == 403
