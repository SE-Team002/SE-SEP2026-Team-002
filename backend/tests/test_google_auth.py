import time

import pytest

from app.api import auth as auth_module
from app.extensions import db
from app.models.user import User


def claims(email="student@iitm.ac.in", hd="iitm.ac.in", name="Test Student"):
    return {
        "aud": "test-client-id",
        "iss": "https://accounts.google.com",
        "email": email,
        "email_verified": True,
        "hd": hd,
        "name": name,
        "exp": int(time.time()) + 600,
    }


@pytest.fixture
def google_app(app):
    app.config["GOOGLE_CLIENT_ID"] = "test-client-id"
    app.config["GOOGLE_ALLOWED_DOMAIN"] = "iitm.ac.in"
    return app


def stub_verify(monkeypatch, value):
    if isinstance(value, Exception):
        def verify(_id_token, _client_id):
            raise value
    else:
        def verify(_id_token, _client_id):
            return value

    monkeypatch.setattr(auth_module, "verify_google_id_token", verify)


def test_google_config_reports_client_and_domain(google_app, client):
    response = client.get("/api/auth/google/config")
    body = response.get_json()

    assert response.status_code == 200
    assert body["enabled"] is True
    assert body["client_id"] == "test-client-id"
    assert body["allowed_domain"] == "iitm.ac.in"


def test_google_auth_requires_server_configuration(app, client):
    app.config["GOOGLE_CLIENT_ID"] = ""
    response = client.post("/api/auth/google", json={"id_token": "anything"})

    assert response.status_code == 503
    assert response.get_json()["success"] is False


def test_google_signup_creates_active_student_and_token(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims())

    response = client.post(
        "/api/auth/google",
        json={"id_token": "valid-google-token", "role": "student"},
    )
    body = response.get_json()

    assert response.status_code == 200, body
    assert body["success"] is True
    assert body["is_new_user"] is True
    assert body["user"]["email"] == "student@iitm.ac.in"
    assert body["user"]["role"] == "student"
    assert body["access_token"]

    with google_app.app_context():
        user = User.query.filter_by(email="student@iitm.ac.in").one()
        assert auth_module.get_enum_value(user.account_status) == "active"


def test_google_mentor_signup_waits_for_admin_approval(google_app, client, monkeypatch):
    calls = []
    monkeypatch.setattr(auth_module.notifications, "on_mentor_registered", lambda user: calls.append(user.email))
    stub_verify(monkeypatch, claims(email="alumni.mentor@gmail.com", hd=""))

    response = client.post(
        "/api/auth/google", json={"id_token": "valid-google-token", "role": "mentor"}
    )
    body = response.get_json()

    # The mentor can complete onboarding and access their mentor dashboard
    # while remaining pending_approval (hidden from Student Discover until approved).
    assert response.status_code == 200, body
    assert body["account_status"] == "pending_approval"
    assert body["onboarding_only"] is False
    assert body["is_new_user"] is True
    assert calls == ["alumni.mentor@gmail.com"]
    with google_app.app_context():
        user = User.query.filter_by(email="alumni.mentor@gmail.com").one()
        assert auth_module.get_enum_value(user.role) == "mentor"
        assert auth_module.get_enum_value(user.account_status) == "pending_approval"

    headers = {"Authorization": f"Bearer {body['access_token']}"}
    assert client.get("/api/auth/me", headers=headers).status_code == 200
    saved = client.put("/api/v1/mentors/me/profile", headers=headers, json={
        "current_role": "Senior Data Scientist", "company": "Acme", "industry": "Technology",
        "skills": ["Python", "Machine Learning"], "max_mentees": 2,
    })
    assert saved.status_code in (200, 201), saved.get_json()
    assert client.get("/api/v1/mentors/me/profile", headers=headers).status_code == 200

    # Mentor dashboard endpoints are accessible after profile creation.
    for path in ["/api/v1/mentors/me/mentees", "/api/v1/notifications", "/api/v1/mentors/me/allotments"]:
        allowed = client.get(path, headers=headers)
        assert allowed.status_code == 200, (path, allowed.get_json())

    # Refresh cookie continues to work for pending mentors.
    refreshed = client.post("/api/auth/refresh")
    assert refreshed.status_code == 200, refreshed.get_json()
    again_headers = {"Authorization": f"Bearer {refreshed.get_json()['access_token']}"}
    assert client.get("/api/auth/me", headers=again_headers).status_code == 200
    assert client.get("/api/v1/mentors/me/mentees", headers=again_headers).status_code == 200

    # Signing in again before approval returns an active dashboard session with pending status.
    again = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    assert again.status_code == 200
    assert again.get_json()["onboarding_only"] is False
    assert again.get_json()["is_new_user"] is False


def test_onboarding_token_does_not_open_suspended_accounts(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims(email="alumni.mentor@gmail.com", hd=""))
    client.post("/api/auth/google", json={"id_token": "valid-google-token", "role": "mentor"})
    with google_app.app_context():
        user = User.query.filter_by(email="alumni.mentor@gmail.com").one()
        user.account_status = "suspended"
        db.session.commit()

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    assert response.status_code == 403
    assert response.get_json()["account_status"] == "suspended"
    assert client.post("/api/auth/refresh").status_code == 403


def test_student_pending_status_never_gets_onboarding_access(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims())
    client.post("/api/auth/google", json={"id_token": "valid-google-token", "role": "student"})
    with google_app.app_context():
        user = User.query.filter_by(email="student@iitm.ac.in").one()
        user.account_status = "pending_approval"
        db.session.commit()

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    assert response.status_code == 403
    assert client.post("/api/auth/refresh").status_code == 403


def test_google_signin_uses_existing_account(google_app, client, monkeypatch):
    register = client.post(
        "/api/auth/register",
        json={
            "email": "student@iitm.ac.in",
            "password": "TestPass123",
            "display_name": "Existing Student",
            "role": "student",
        },
    )
    assert register.status_code == 201, register.get_json()

    stub_verify(monkeypatch, claims())
    response = client.post(
        "/api/auth/google",
        json={"id_token": "valid-google-token", "role": "mentor"},
    )
    body = response.get_json()

    assert response.status_code == 200, body
    assert body["is_new_user"] is False
    assert body["user"]["role"] == "student"
    assert body["user"]["display_name"] == "Existing Student"


def test_google_auth_rejects_external_domain(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims(email="user@gmail.com", hd="gmail.com"))

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    body = response.get_json()

    assert response.status_code == 403
    assert "iitm.ac.in" in body["message"]

    with google_app.app_context():
        assert User.query.filter_by(email="user@gmail.com").first() is None


def test_google_auth_allows_iitm_subdomain(google_app, client, monkeypatch):
    stub_verify(
        monkeypatch,
        claims(
            email="student@ds.study.iitm.ac.in",
            hd="ds.study.iitm.ac.in",
            name="Subdomain Student",
        ),
    )

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    body = response.get_json()

    assert response.status_code == 200, body
    assert body["user"]["email"] == "student@ds.study.iitm.ac.in"


def test_google_auth_rejects_lookalike_domain(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims(email="user@notiitm.ac.in", hd="notiitm.ac.in"))

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})

    assert response.status_code == 403


def test_google_auth_rejects_invalid_token(google_app, client, monkeypatch):
    stub_verify(monkeypatch, auth_module.GoogleTokenError("Google ID token is invalid or expired."))

    response = client.post("/api/auth/google", json={"id_token": "bad-token"})

    assert response.status_code == 401
    assert response.get_json()["message"] == "Google ID token is invalid or expired."


def test_admin_email_signs_in_with_google_from_outside_the_domain(google_app, client, monkeypatch):
    google_app.config["ADMIN_EMAILS"] = {"team.admin@gmail.com"}
    stub_verify(monkeypatch, claims(email="Team.Admin@gmail.com", hd=""))

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    body = response.get_json()

    assert response.status_code == 200, body
    assert body["user"]["role"] == "admin"

    # Other Gmail accounts are still turned away.
    stub_verify(monkeypatch, claims(email="someone.else@gmail.com", hd=""))
    other = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    assert other.status_code == 403


def test_admin_email_promotes_an_existing_account(google_app, client, monkeypatch):
    client.post(
        "/api/auth/register",
        json={
            "email": "team.admin@gmail.com",
            "password": "TestPass123",
            "display_name": "Team",
            "role": "student",
        },
    )
    google_app.config["ADMIN_EMAILS"] = {"team.admin@gmail.com"}
    stub_verify(monkeypatch, claims(email="team.admin@gmail.com", hd=""))

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})

    assert response.status_code == 200
    assert response.get_json()["user"]["role"] == "admin"


def test_approved_mentor_signs_in_with_any_google_account(google_app, client, monkeypatch):
    stub_verify(monkeypatch, claims(email="alumni.mentor@gmail.com", hd=""))
    client.post("/api/auth/google", json={"id_token": "valid-google-token", "role": "mentor"})
    with google_app.app_context():
        user = User.query.filter_by(email="alumni.mentor@gmail.com").one()
        user.account_status = "active"
        auth_module.db.session.commit()

    response = client.post("/api/auth/google", json={"id_token": "valid-google-token"})
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["user"]["role"] == "mentor"


def test_email_registration_requires_iitm_address_for_students(google_app, client):
    outside = client.post("/api/auth/register", json={
        "email": "someone@gmail.com", "password": "TestPass123",
        "display_name": "Outside", "role": "student",
    })
    assert outside.status_code == 403
    assert "iitm.ac.in" in outside.get_json()["message"]

    inside = client.post("/api/auth/register", json={
        "email": "new.student@ds.study.iitm.ac.in", "password": "TestPass123",
        "display_name": "Inside", "role": "student",
    })
    assert inside.status_code == 201, inside.get_json()

    mentor = client.post("/api/auth/register", json={
        "email": "alumni@gmail.com", "password": "TestPass123",
        "display_name": "Alumni", "role": "mentor",
    })
    assert mentor.status_code == 201
