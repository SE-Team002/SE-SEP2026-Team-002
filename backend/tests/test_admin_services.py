"""Admin endpoints after the service split: filters, pagination and validation."""

from tests.test_action_plan_phases import _make_active_rel, _setup_admin_student_mentor


def test_admin_listings_filter_and_paginate(client, app):
    admin_headers, _, _ = _setup_admin_student_mentor(client, app)
    _make_active_rel(app)

    participants = client.get(
        "/api/v1/admin/participants?role=student&per_page=1", headers=admin_headers
    ).get_json()["data"]
    assert participants["pagination"]["per_page"] == 1
    assert all(p["role"] == "student" for p in participants["participants"])

    mentors = client.get(
        "/api/v1/admin/mentors?is_available=true", headers=admin_headers
    ).get_json()["data"]
    assert mentors["pagination"]["total"] == len(mentors["mentors"])

    connections = client.get(
        "/api/v1/admin/connections?status=active", headers=admin_headers
    ).get_json()["data"]
    assert connections["pagination"]["total"] == 1
    assert connections["connection_health"]["active"] == 1
    assert connections["connections"][0]["session_summary"]["total"] == 0

    nobody = client.get(
        "/api/v1/admin/connections?search=no-such-person", headers=admin_headers
    ).get_json()["data"]
    assert nobody["connections"] == []


def test_admin_validation_errors_use_json_envelope(client, app):
    admin_headers, student_headers, _ = _setup_admin_student_mentor(client, app)

    cases = [
        "/api/v1/admin/participants?role=wizard",
        "/api/v1/admin/participants?onboarding_status=maybe",
        "/api/v1/admin/connections?status=nope",
        "/api/v1/admin/dashboard/activity?term=dec",
        "/api/v1/admin/dashboard/activity?year=abc",
        "/api/v1/admin/reports/summary?from=yesterday",
        "/api/v1/admin/progress-reports?overall_progress=meh",
        "/api/v1/admin/reports/export.csv?role=wizard",
    ]
    for url in cases:
        res = client.get(url, headers=admin_headers)
        assert res.status_code == 400, url
        assert res.get_json()["success"] is False, url

    missing = client.patch(
        "/api/v1/admin/mentors/00000000-0000-0000-0000-000000000000",
        headers=admin_headers,
        json={"display_name": "x"},
    )
    assert missing.status_code == 404

    assert client.get("/api/v1/admin/participants", headers=student_headers).status_code == 403
