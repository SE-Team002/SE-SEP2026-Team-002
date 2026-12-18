"""Branded report packs stay role-scoped and never need the browser to hold the API key."""

from tests.test_api_flows import setup_student_and_mentor


def test_admin_report_packs_require_admin(client, app):
    app.config["ANTHROPIC_API_KEY"] = ""
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    paths = (
        "/api/v1/admin/reports/executive-pack",
        "/api/v1/admin/reports/participants-pack",
        "/api/v1/admin/reports/allotments-pack",
    )
    for path in paths:
        assert client.get(path, headers=student_headers).status_code == 403
        assert client.get(path, headers=mentor_headers).status_code == 403
        response = client.get(path, headers=admin_headers)
        assert response.status_code == 200, response.get_json()
        payload = response.get_json()["data"]
        assert payload["narrative"]["narrative"]
        assert payload["kind"] in {"executive", "participants", "allotments"}


def test_student_summary_is_limited_to_the_signed_in_student(client, app):
    app.config["ANTHROPIC_API_KEY"] = ""
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)

    denied_mentor = client.get("/api/v1/students/me/mentorship-summary", headers=mentor_headers)
    denied_admin = client.get("/api/v1/students/me/mentorship-summary", headers=admin_headers)
    assert denied_mentor.status_code == 403
    assert denied_admin.status_code == 403

    response = client.get("/api/v1/students/me/mentorship-summary", headers=student_headers)
    assert response.status_code == 200, response.get_json()
    payload = response.get_json()["data"]
    assert payload["kind"] == "student"
    assert payload["student"]["email"]
    assert "narrative" in payload
    assert payload["narrative"]["generated_with"] in {"template", "anthropic"}
    dumped = str(payload)
    assert "embedding" not in dumped
