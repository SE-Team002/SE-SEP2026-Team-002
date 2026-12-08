"""Rate limiting and refresh-cookie session tests."""

import pytest

from app import create_app
from app.config import TestingConfig
from app.extensions import db, limiter

REFRESH_COOKIE = TestingConfig.JWT_REFRESH_COOKIE_NAME


class RateLimitedConfig(TestingConfig):
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = "memory://"


@pytest.fixture
def limited_client():
    app = create_app(config_object=RateLimitedConfig)
    with app.app_context():
        db.create_all()
        limiter.reset()
        yield app.test_client()
        limiter.reset()
        db.session.remove()
        db.drop_all()


def _register_and_login(client, email="cookie@test.local"):
    client.post("/api/v1/auth/register", json={
        "email": email, "password": "Password123", "display_name": "Cookie User",
    })
    return client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"})


def test_login_is_rate_limited(limited_client):
    body = {"email": "nobody@test.local", "password": "wrong-password"}
    statuses = [limited_client.post("/api/v1/auth/login", json=body).status_code for _ in range(11)]
    assert statuses[:10] == [401] * 10
    assert statuses[10] == 429
    assert limited_client.post("/api/v1/auth/login", json=body).get_json()["code"] == "too_many_requests"


def test_login_sets_httponly_refresh_cookie(client):
    res = _register_and_login(client)
    assert res.status_code == 200
    cookie_header = next(
        h for h in res.headers.getlist("Set-Cookie") if h.startswith(f"{REFRESH_COOKIE}=")
    )
    assert "HttpOnly" in cookie_header
    assert "SameSite=Strict" in cookie_header
    assert "Path=/api" in cookie_header


def test_refresh_works_from_cookie_alone(client):
    _register_and_login(client)
    res = client.post("/api/v1/auth/refresh")
    assert res.status_code == 200, res.get_json()
    body = res.get_json()
    assert body["access_token"]
    assert body["user"]["email"] == "cookie@test.local"


def test_logout_revokes_cookie_refresh_token(client):
    login = _register_and_login(client).get_json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}

    res = client.post("/api/v1/auth/logout", headers=headers)
    assert res.status_code == 200
    assert res.get_json()["revoked_tokens"] == 2

    # Cookie was cleared and the old refresh token is revoked.
    assert client.post("/api/v1/auth/refresh").status_code == 401
    replay = client.post(
        "/api/v1/auth/refresh",
        headers={"Authorization": f"Bearer {login['refresh_token']}"},
    )
    assert replay.status_code == 401


def test_message_polling_since_and_latest(client, app):
    from datetime import datetime, timedelta, timezone

    from app.models.message import Message
    from tests.test_action_plan_phases import _make_active_rel, _setup_admin_student_mentor

    _, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    with app.app_context():
        from app.models.relationship import MentorshipRelationship
        import uuid as _uuid
        rel = db.session.get(MentorshipRelationship, _uuid.UUID(rel_id))
        for i in range(25):
            db.session.add(Message(
                relationship_id=rel.id, sender_id=rel.student_id,
                body=f"m{i}", sent_at=base + timedelta(minutes=i),
            ))
        db.session.commit()

    url = f"/api/v1/mentorships/{rel_id}/messages"
    latest = client.get(f"{url}?latest=true", headers=mentor_headers).get_json()["data"]
    bodies = [m["body"] for m in latest["messages"]]
    assert bodies[0] == "m5" and bodies[-1] == "m24"
    assert latest["pagination"]["total"] == 25

    since = (base + timedelta(minutes=22)).isoformat()
    newer = client.get(f"{url}?since={since.replace('+', '%2B')}", headers=student_headers)
    assert [m["body"] for m in newer.get_json()["data"]["messages"]] == ["m23", "m24"]

    assert client.get(f"{url}?since=nope", headers=student_headers).status_code == 400


def test_health_reports_embedding_state(client):
    body = client.get("/api/v1/health").get_json()
    assert body["embedding_model"]["state"] == "disabled"
    assert body["embedding_model"]["using_fallback"] is True


def test_profile_save_does_not_store_fallback_embedding(client, app):
    from app.models.student import StudentProfile
    from tests.test_action_plan_phases import _setup_admin_student_mentor

    _, student_headers, _ = _setup_admin_student_mentor(client, app)
    with app.app_context():
        profiles = StudentProfile.query.all()
        assert profiles
        assert all(p.embedding is None for p in profiles)
