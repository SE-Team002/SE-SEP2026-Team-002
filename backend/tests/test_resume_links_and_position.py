"""Google Drive resume links, the resume view endpoint, and current position."""

import pytest
import requests

import app.services.drive_links as drive_links
from app.services.drive_links import check_public_access, parse_drive_link
from app.services.session_planner import is_working_position
from tests.test_ai_features import _activate, _set_stacks
from tests.test_api_flows import (
    ADMIN_PASSWORD,
    approve_mentor,
    bearer,
    register,
    setup_student_and_mentor,
    user_id,
)

FILE_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456"
DRIVE_URL = f"https://drive.google.com/file/d/{FILE_ID}/view?usp=sharing"
CLEAN_URL = f"https://drive.google.com/file/d/{FILE_ID}/view"


class FakeGoogle:
    """Stands in for Google: maps URL -> (status, location) and records calls."""

    def __init__(self, default=(200, "")):
        self.default = default
        self.routes = {}
        self.calls = []

    def __call__(self, url):
        self.calls.append(url)
        result = self.routes.get(url, self.default)
        if isinstance(result, Exception):
            raise result
        return result


@pytest.fixture
def google(monkeypatch):
    fake = FakeGoogle()
    monkeypatch.setattr(drive_links, "_fetch", fake)
    return fake


# ---------------------------------------------------------------------------
# Link parsing and the public-access check
# ---------------------------------------------------------------------------

def test_parse_drive_link_accepts_drive_and_docs_only():
    assert parse_drive_link(DRIVE_URL)["url"] == CLEAN_URL
    assert parse_drive_link(f"https://drive.google.com/open?id={FILE_ID}")["file_id"] == FILE_ID
    assert parse_drive_link(f"https://drive.google.com/uc?id={FILE_ID}&export=download")["url"] == CLEAN_URL
    doc = parse_drive_link(f"https://docs.google.com/document/d/{FILE_ID}/edit?usp=sharing")
    assert doc == {
        "file_id": FILE_ID,
        "kind": "document",
        "url": f"https://docs.google.com/document/d/{FILE_ID}/view",
    }

    for bad in [
        "",
        "not a link",
        "https://example.com/resume.pdf",
        f"https://drive.google.com.evil.com/file/d/{FILE_ID}/view",
        f"https://evil.com/?next=https://drive.google.com/file/d/{FILE_ID}/view",
        f"ftp://drive.google.com/file/d/{FILE_ID}/view",
        "https://drive.google.com/drive/folders/abc",
        f"https://docs.google.com/spreadsheets/d/{FILE_ID}/edit",
        "https://drive.google.com/open?id=../../etc",
    ]:
        assert parse_drive_link(bad) is None, bad


def test_check_public_access_reads_googles_answer(google):
    link = parse_drive_link(DRIVE_URL)

    google.default = (200, "")
    assert check_public_access(link) == "public"

    google.default = (302, "https://accounts.google.com/ServiceLogin?continue=...")
    assert check_public_access(link) == "restricted"

    google.default = (403, "")
    assert check_public_access(link) == "restricted"

    google.default = (404, "")
    assert check_public_access(link) == "not_found"

    google.default = (302, "https://evil.example/steal")
    assert check_public_access(link) == "unavailable"

    google.default = requests.ConnectionError("offline")
    assert check_public_access(link) == "unavailable"

    # A redirect inside Google is followed.
    google.default = (200, "")
    google.routes[CLEAN_URL] = (302, "/file/d/x/view?pli=1")
    assert check_public_access(link) == "public"
    assert google.calls[-1] == "https://drive.google.com/file/d/x/view?pli=1"


# ---------------------------------------------------------------------------
# Saving the resume link on the profile
# ---------------------------------------------------------------------------

def _student(client, app):
    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    return student_headers, mentor_headers


def test_profile_saves_only_public_drive_links(client, app, google):
    student_headers, _ = _student(client, app)
    url = "/api/v1/students/me/profile"

    google.default = (302, "https://accounts.google.com/ServiceLogin")
    private = client.put(url, headers=student_headers, json={"resume_url": DRIVE_URL})
    assert private.status_code == 400
    assert "anyone with the link" in private.get_json()["message"].lower()

    google.default = (404, "")
    missing = client.put(url, headers=student_headers, json={"resume_url": DRIVE_URL})
    assert missing.status_code == 400

    google.default = requests.Timeout("slow")
    offline = client.put(url, headers=student_headers, json={"resume_url": DRIVE_URL})
    assert offline.status_code == 503

    not_drive = client.put(url, headers=student_headers, json={"resume_url": "https://example.com/cv.pdf"})
    assert not_drive.status_code == 400

    google.default = (200, "")
    ok = client.put(url, headers=student_headers, json={"resume_url": DRIVE_URL})
    assert ok.status_code == 200, ok.get_json()
    assert ok.get_json()["profile"]["resume_url"] == CLEAN_URL

    # Saving the same link again does not ask Google again.
    google.calls.clear()
    google.default = requests.ConnectionError("offline")
    again = client.put(url, headers=student_headers, json={"resume_url": CLEAN_URL, "skills": ["SQL"]})
    assert again.status_code == 200
    assert google.calls == []

    cleared = client.put(url, headers=student_headers, json={"resume_url": ""})
    assert cleared.status_code == 200
    assert cleared.get_json()["profile"]["resume_url"] is None


def test_resume_file_upload_is_retired(client, app):
    student_headers, _ = _student(client, app)
    response = client.post("/api/v1/students/me/resume", headers=student_headers, data={})
    assert response.status_code == 410


# ---------------------------------------------------------------------------
# Viewing a resume
# ---------------------------------------------------------------------------

def test_resume_view_access_and_recheck(client, app, google):
    student_headers, mentor_headers = _student(client, app)
    student_id = user_id(app, "student@test.local")
    resume_url = f"/api/v1/students/{student_id}/resume"

    assert client.get(resume_url, headers=student_headers).status_code == 404  # none yet

    google.default = (200, "")
    assert client.put(
        "/api/v1/students/me/profile", headers=student_headers, json={"resume_url": DRIVE_URL}
    ).status_code == 200

    # The student and admins can see it; a mentor only once linked to the student.
    own = client.get(resume_url, headers=student_headers).get_json()["data"]
    assert own == {"resume_url": CLEAN_URL, "accessible": True, "status": "public", "message": None}
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)
    assert client.get(resume_url, headers=admin_headers).status_code == 200
    assert client.get(resume_url, headers=mentor_headers).status_code == 403

    register(client, "other.student@test.local", role="student", display_name="Other")
    other_student = bearer(client, "other.student@test.local")
    assert client.get(resume_url, headers=other_student).status_code == 403

    _set_stacks(client, student_headers, mentor_headers)
    _activate(client, app, student_headers, mentor_headers)
    assert client.get(resume_url, headers=mentor_headers).status_code == 200

    register(client, "other.mentor@test.local", role="mentor", display_name="Other Mentor")
    approve_mentor(client, admin_headers, app, "other.mentor@test.local")
    other_mentor = bearer(client, "other.mentor@test.local")
    assert client.get(resume_url, headers=other_mentor).status_code == 403

    # The student later makes the file private: mentors are told, not sent a dead link.
    google.default = (302, "https://accounts.google.com/ServiceLogin")
    data = client.get(resume_url, headers=mentor_headers).get_json()["data"]
    assert data["accessible"] is False
    assert data["status"] == "restricted"
    assert "no longer shared" in data["message"]


# ---------------------------------------------------------------------------
# Current position
# ---------------------------------------------------------------------------

def test_is_working_position():
    assert is_working_position("Support engineer at Acme")
    assert is_working_position("Data analyst intern")
    assert is_working_position("2 years experience in sales")
    assert not is_working_position("Full-time student")
    assert not is_working_position("Fresher, looking for a job")
    assert not is_working_position("")
    assert not is_working_position(None)


def test_current_position_is_saved_shown_to_mentor_and_used_by_the_plan(client, app):
    student_headers, mentor_headers = _student(client, app)
    url = "/api/v1/students/me/profile"

    assert client.put(url, headers=student_headers, json={"current_position": "x" * 151}).status_code == 400

    _set_stacks(client, student_headers, mentor_headers, academic_level="Foundation")
    relationship_id = _activate(client, app, student_headers, mentor_headers)

    # Foundation student without a job: basics first.
    plan = client.get(f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers)
    items = plan.get_json()["data"]["plan"]["items"]
    assert any(i["title"] == "Docker fundamentals" for i in items)

    saved = client.put(
        url, headers=student_headers, json={"current_position": "  Support engineer at Acme  "}
    )
    assert saved.status_code == 200
    assert saved.get_json()["profile"]["current_position"] == "Support engineer at Acme"

    mentees = client.get("/api/v1/mentors/me/mentees", headers=mentor_headers).get_json()["data"]
    student = mentees["mentees"][0]["student"]
    assert student["current_position"] == "Support engineer at Acme"
    assert student["mentoring_needs"] == "Learn Docker deployment and SQL"

    # Same Foundation student, now working: applied sessions that build on the job.
    plan = client.get(
        f"/api/v1/mentorships/{relationship_id}/session-plan", headers=mentor_headers
    ).get_json()["data"]["plan"]
    docker = next(i for i in plan["items"] if i["focus_skill"] == "Docker")
    assert docker["title"] == "Docker for ML Engineer"
    assert "Support engineer at Acme" in docker["objective"]
    assert docker["suggested_duration_minutes"] == 45
    assert plan["inputs"]["current_position"] == "Support engineer at Acme"
    assert plan["inputs"]["experience"] == "working"
