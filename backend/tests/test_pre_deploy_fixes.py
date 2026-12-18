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


def test_mentor_list_hides_mentor_emails_from_students(client):
    _register(client, "browse.student@study.iitm.ac.in")
    headers = _bearer(client, "browse.student@study.iitm.ac.in")

    for path in ("/api/v1/mentors", "/api/v1/students/me/suggested-mentors"):
        res = client.get(path, headers=headers)
        assert res.status_code == 200, res.get_json()
        assert all("email" not in m for m in res.get_json()["data"]["mentors"])


def test_upload_rejects_file_whose_content_does_not_match_extension(app):
    import io

    from werkzeug.datastructures import FileStorage

    from app.utils.uploads import save_uploaded_file

    fake_pdf = FileStorage(stream=io.BytesIO(b"<html><script>x</script></html>"), filename="cv.pdf")
    real_pdf = FileStorage(stream=io.BytesIO(b"%PDF-1.4 real"), filename="cv.pdf")
    with app.test_request_context():
        app.config["UPLOAD_FOLDER"] = str(app.instance_path) + "/test-uploads"
        meta, error = save_uploaded_file(fake_pdf, scope="tests", owner_id="x")
        assert meta is None and "does not look like" in error
        meta, error = save_uploaded_file(real_pdf, scope="tests", owner_id="x")
        assert error is None and meta["original_name"] == "cv.pdf"

    import shutil
    shutil.rmtree(app.config["UPLOAD_FOLDER"], ignore_errors=True)
