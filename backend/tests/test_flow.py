import os

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("JWT_SECRET", "test-secret-long-enough-for-hmac-sha256")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@mentorlink.test")
    monkeypatch.setenv("ADMIN_PASSWORD", "adminpass1")
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


def _auth(response):
    assert response.status_code == 200, response.text
    body = response.json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user"]


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_match_needs_admin_and_messages_stay_private(client):
    student_headers, student = _auth(client.post("/api/auth/register", json={
        "name": "Asha",
        "email": "asha@example.com",
        "password": "student12",
        "role": "student",
    }))
    mentor_headers, mentor = _auth(client.post("/api/auth/register", json={
        "name": "Rahul",
        "email": "rahul@example.com",
        "password": "mentor123",
        "role": "mentor",
    }))
    outsider_headers, _outsider = _auth(client.post("/api/auth/register", json={
        "name": "Other",
        "email": "other@example.com",
        "password": "other1234",
        "role": "student",
    }))
    admin_headers, _admin = _auth(client.post("/api/auth/login", json={
        "email": "admin@mentorlink.test",
        "password": "adminpass1",
    }))

    client.put(f"/api/students/{student['id']}/profile", headers=student_headers, json={
        "careerGoal": "ML engineer",
        "skills": ["Python", "Machine Learning"],
    })
    client.put(f"/api/mentors/{mentor['id']}/profile", headers=mentor_headers, json={
        "currentRole": "ML Engineer",
        "company": "Example",
        "industry": "Software",
        "skills": ["Python", "Machine Learning"],
        "maxMentees": 1,
    })

    denied = client.get(f"/api/students/{student['id']}/profile", headers=outsider_headers)
    assert denied.status_code == 403

    created = client.post(f"/api/students/{student['id']}/requests", headers=student_headers, json={
        "mentorId": mentor["id"],
        "problemStatement": "I want help with a first ML project",
        "careerGoal": "ML engineer",
        "expectedOutcome": "A small project I can explain",
    })
    assert created.status_code == 200, created.text
    request_id = created.json()["id"]
    assert created.json()["status"] == "pending"

    accepted = client.post(f"/api/requests/{request_id}/mentor-respond", headers=mentor_headers, json={
        "decision": "accept",
        "message": "Happy to help",
    })
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "mentor_accepted"

    missing = client.get("/api/students/%s/relationship" % student["id"], headers=student_headers)
    assert missing.status_code == 404

    approved = client.post(f"/api/admin/requests/{request_id}/approve", headers=admin_headers, json={"notes": "ok"})
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    relationship = client.get(f"/api/students/{student['id']}/relationship", headers=student_headers)
    assert relationship.status_code == 200
    relationship_id = relationship.json()["id"]

    blocked = client.get(f"/api/relationships/{relationship_id}/messages", headers=outsider_headers)
    assert blocked.status_code == 403

    sent = client.post(
        f"/api/relationships/{relationship_id}/messages",
        headers=student_headers,
        json={"content": "Thanks for taking this"},
    )
    assert sent.status_code == 200
    thread = client.get(f"/api/relationships/{relationship_id}/messages", headers=mentor_headers)
    assert thread.status_code == 200
    assert thread.json()[0]["content"] == "Thanks for taking this"

    admin_thread = client.get(f"/api/relationships/{relationship_id}/messages", headers=admin_headers)
    assert admin_thread.status_code == 403
