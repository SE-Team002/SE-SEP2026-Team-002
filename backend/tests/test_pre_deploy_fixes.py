"""Regression tests for the pre-deployment functional fixes."""

from types import SimpleNamespace

from app.services import matching
from tests.test_action_plan_phases import _bearer, _register


def test_skill_bridge_works_for_student_without_profile(client):
    _register(client, "fresh.student@study.iitm.ac.in")
    headers = _bearer(client, "fresh.student@study.iitm.ac.in")

    res = client.get("/api/v1/dashboard/me/skill-bridge", headers=headers)

    assert res.status_code == 200, res.get_json()


def _student(**fields):
    base = dict(
        skills=[], career_interests=[], preferred_domains=[], target_roles=[],
        mentoring_needs=None, preferred_slots=[], embedding=None,
    )
    base.update(fields)
    return SimpleNamespace(**base)


def _mentor(**fields):
    base = dict(
        skills=[], specializations=[], current_role=None, industry=None,
        degree_track=None, bio=None, availability={}, embedding=None,
    )
    base.update(fields)
    return SimpleNamespace(**base)


def _score(student, mentor, monkeypatch):
    # Only the rule-based parts are under test here, not the embeddings.
    monkeypatch.setattr(matching, "build_student_profile_text", lambda profile: "")
    monkeypatch.setattr(matching, "build_mentor_profile_text", lambda profile: "")
    monkeypatch.setattr(matching, "compute_embedding", lambda text: None)
    monkeypatch.setattr(matching, "cosine_similarity", lambda a, b: 0.0)
    return matching.score_student_mentor_pair(student, mentor, available_slots=[])


def test_interest_areas_count_as_shared_skills(monkeypatch):
    student = _student(career_interests=["System Design", "Cybersecurity"])
    mentor = _mentor(skills=["system design"], specializations=["Cybersecurity"])

    result = _score(student, mentor, monkeypatch)

    assert result["shared_skill_count"] == 2


def test_match_percent_has_no_floor_and_follows_score(monkeypatch):
    nothing = _score(_student(), _mentor(), monkeypatch)
    some = _score(
        _student(career_interests=["System Design"]),
        _mentor(skills=["System Design"]),
        monkeypatch,
    )

    assert nothing["match_percent"] == 0
    assert 0 < some["match_percent"] < 99
