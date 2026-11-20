"""
Role-based access control (RBAC) tests for student, mentor, and admin APIs.
Verifies Issue #6 acceptance criteria:
- Unauthenticated access returns 401
- Student accessing mentor-only / admin-only endpoints returns 403
- Mentor accessing admin-only endpoints returns 403
- Admin authorized access returns 200
"""

import pytest
from werkzeug.security import generate_password_hash
from app.models.user import User
from app.extensions import db
from tests.test_api_flows import (
    register,
    login,
    bearer,
    create_admin,
    setup_student_and_mentor,
    ADMIN_PASSWORD,
    PASSWORD,
)


def test_unauthenticated_access_returns_401(client):
    """Protected endpoints reject requests without a valid Bearer token."""
    protected_endpoints = [
        ("GET", "/api/v1/auth/me"),
        ("GET", "/api/v1/students/me/profile"),
        ("GET", "/api/v1/mentors/me/profile"),
        ("GET", "/api/v1/admin/dashboard/statistics"),
        ("GET", "/api/v1/admin/connections"),
        ("GET", "/api/v1/mentors/me/allotments"),
        ("GET", "/api/v1/students/me/mentorship"),
    ]

    for method, path in protected_endpoints:
        if method == "GET":
            res = client.get(path)
        elif method == "POST":
            res = client.post(path, json={})
        assert res.status_code == 401, f"{path} should return 401 for anonymous access, got {res.status_code}"


def test_student_cannot_access_mentor_or_admin_endpoints(client, app):
    """Student role is denied access to mentor-only and admin-only endpoints with 403."""
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)

    mentor_only_endpoints = [
        "/api/v1/mentors/me/allotments",
        "/api/v1/mentors/me/mentees",
        "/api/v1/mentors/me/mentorship-requests",
    ]

    for path in mentor_only_endpoints:
        res = client.get(path, headers=student_headers)
        assert res.status_code == 403, f"Student should get 403 for {path}, got {res.status_code}"

    admin_only_endpoints = [
        "/api/v1/admin/dashboard/statistics",
        "/api/v1/admin/connections",
        "/api/v1/admin/mentorship-requests",
        "/api/v1/admin/reallotment-requests",
        "/api/v1/admin/participants",
        "/api/v1/admin/reports/summary",
    ]

    for path in admin_only_endpoints:
        res = client.get(path, headers=student_headers)
        assert res.status_code == 403, f"Student should get 403 for {path}, got {res.status_code}"


def test_mentor_cannot_access_admin_endpoints(client, app):
    """Mentor role is denied access to admin-only endpoints with 403."""
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)

    admin_only_endpoints = [
        "/api/v1/admin/dashboard/statistics",
        "/api/v1/admin/connections",
        "/api/v1/admin/mentorship-requests",
        "/api/v1/admin/reallotment-requests",
        "/api/v1/admin/participants",
        "/api/v1/admin/reports/summary",
    ]

    for path in admin_only_endpoints:
        res = client.get(path, headers=mentor_headers)
        assert res.status_code == 403, f"Mentor should get 403 for {path}, got {res.status_code}"


def test_admin_has_full_admin_access(client, app):
    """Admin role has 200 access to all administration and reporting endpoints."""
    create_admin(app)
    admin_headers = bearer(client, "admin@test.local", ADMIN_PASSWORD)

    endpoints = [
        "/api/v1/admin/dashboard/statistics",
        "/api/v1/admin/connections",
        "/api/v1/admin/mentorship-requests",
        "/api/v1/admin/reallotment-requests",
        "/api/v1/admin/participants",
        "/api/v1/admin/reports/summary",
    ]

    for path in endpoints:
        res = client.get(path, headers=admin_headers)
        assert res.status_code == 200, f"Admin should get 200 for {path}, got {res.status_code}: {res.get_data(as_text=True)}"
