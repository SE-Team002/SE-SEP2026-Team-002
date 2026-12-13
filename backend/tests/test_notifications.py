"""In-app notifications (bell) and notification emails."""

from datetime import datetime, timedelta, timezone

import pytest

from app.extensions import db
from app.models.notification import Notification
from app.models.user import User
from app.services import mailer
from app.services.notifications import notify
from tests.test_api_flows import PASSWORD, bearer, register, setup_student_and_mentor, user_id

STUDENT_MAIL = "student@mail.mentorlink.in"
MENTOR_MAIL = "mentor@mail.mentorlink.in"


@pytest.fixture(autouse=True)
def _clear_outbox():
    mailer.OUTBOX.clear()
    yield
    mailer.OUTBOX.clear()


def _real_addresses(app):
    """Give the test users addresses that could receive mail (nothing is sent)."""
    with app.app_context():
        User.query.filter_by(email="student@test.local").one().email = STUDENT_MAIL
        User.query.filter_by(email="mentor@test.local").one().email = MENTOR_MAIL
        db.session.commit()


def _bell(client, headers):
    response = client.get("/api/v1/notifications", headers=headers)
    assert response.status_code == 200, response.get_json()
    return response.get_json()["data"]


def _titles(client, headers):
    return [n["title"] for n in _bell(client, headers)["notifications"]]


def _mails_to(address):
    return [m for m in mailer.OUTBOX if m["to"] == address]


def _paired(client, app):
    admin_headers, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    _real_addresses(app)
    submitted = client.post(
        "/api/v1/students/me/mentorship-requests",
        headers=student_headers,
        json={
            "mentor_id": user_id(app, MENTOR_MAIL),
            "problem_statement": "Help me move into ML.",
            "career_goal": "ML Engineer",
            "expected_outcome": "A deployed ML project.",
        },
    )
    assert submitted.status_code == 201, submitted.get_json()
    accepted = client.post(
        f"/api/v1/mentorship-requests/{submitted.get_json()['data']['request']['id']}/mentor-decision",
        headers=mentor_headers,
        json={"decision": "accept"},
    )
    assert accepted.status_code == 200, accepted.get_json()
    return admin_headers, student_headers, mentor_headers, accepted.get_json()["data"]["relationship"]["id"]


def test_request_flow_notifies_mentor_student_and_admin(client, app):
    admin_headers, student_headers, mentor_headers, _ = _paired(client, app)

    assert "New mentorship request" in _titles(client, mentor_headers)
    student_titles = _titles(client, student_headers)
    assert "Mentorship request sent" in student_titles
    assert "Your mentorship is active" in student_titles
    assert "New mentorship started" in _titles(client, admin_headers)

    # Emails went to the real addresses, with a link into the app.
    mentor_mail = _mails_to(MENTOR_MAIL)
    assert [m["subject"] for m in mentor_mail] == ["MentorLink: New mentorship request"]
    assert "Hi Mentor," in mentor_mail[0]["text"]
    assert "http://localhost:5173/dashboard/mentor/dashboard" in mentor_mail[0]["text"]
    assert {m["subject"] for m in _mails_to(STUDENT_MAIL)} == {
        "MentorLink: Mentorship request sent",
        "MentorLink: Your mentorship is active",
    }
    # admin@test.local can never receive mail, so it gets the bell only.
    assert not _mails_to("admin@test.local")


def test_admin_can_end_an_active_pairing_with_a_reason(client, app):
    admin_headers, student_headers, mentor_headers, _ = _paired(client, app)
    listed = client.get("/api/v1/admin/mentorship-requests?status=all", headers=admin_headers).get_json()["data"]
    [item] = [r for r in listed["requests"] if r["flow_status"] == "approved"]
    url = f"/api/v1/admin/mentorship-requests/{item['id']}/decision"

    assert client.post(url, headers=admin_headers, json={"decision": "reject"}).status_code == 400
    ended = client.post(url, headers=admin_headers, json={"decision": "reject", "notes": "Pairing is not working out."})
    assert ended.status_code == 200, ended.get_json()

    assert "Your mentorship was ended by the admin team" in _titles(client, student_headers)
    assert "A mentorship was ended by the admin team" in _titles(client, mentor_headers)
    after = client.get("/api/v1/students/me/mentorship", headers=student_headers).get_json()["data"]
    assert after["mentorship"] is None
    assert client.post(url, headers=admin_headers, json={"decision": "reject", "notes": "again"}).status_code == 409


def test_sessions_notify_the_other_member_only(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    before_mentor = len(_titles(client, mentor_headers))

    when = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=12, minute=30, second=0, microsecond=0)
    created = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "Docker basics", "scheduled_at": when.isoformat(), "duration_minutes": 45},
    )
    assert created.status_code == 201
    session_id = created.get_json()["data"]["session"]["id"]

    newest = _bell(client, student_headers)["notifications"][0]
    assert newest["title"] == "New session scheduled"
    assert '"Docker basics"' in newest["body"] and "45 minutes" in newest["body"]
    assert "06:00 PM (IST)" in newest["body"]  # 12:30 UTC shown in the app timezone
    assert len(_titles(client, mentor_headers)) == before_mentor  # not told about own action

    assert client.post(
        f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers, json={"reason": "Exam week"}
    ).status_code == 200
    newest = _bell(client, student_headers)["notifications"][0]
    assert newest["title"] == "Session cancelled" and "Exam week" in newest["body"]


def test_bell_endpoints(client, app):
    _, student_headers, mentor_headers, _ = _paired(client, app)
    data = _bell(client, student_headers)
    assert data["unread_count"] == 2 and data["email_notifications"] is True
    first, second = data["notifications"]

    # Mark one read.
    response = client.post(f"/api/v1/notifications/{first['id']}/read", headers=student_headers)
    assert response.status_code == 200 and response.get_json()["data"]["unread_count"] == 1

    # Someone else's notification is invisible.
    assert client.post(f"/api/v1/notifications/{first['id']}/read", headers=mentor_headers).status_code == 404
    assert client.delete(f"/api/v1/notifications/{first['id']}", headers=mentor_headers).status_code == 404

    assert client.post("/api/v1/notifications/read-all", headers=student_headers).status_code == 200
    assert _bell(client, student_headers)["unread_count"] == 0

    assert client.delete(f"/api/v1/notifications/{second['id']}", headers=student_headers).status_code == 200
    assert len(_bell(client, student_headers)["notifications"]) == 1
    assert client.delete("/api/v1/notifications", headers=student_headers).status_code == 200
    assert _bell(client, student_headers)["notifications"] == []
    # The mentor's notifications are untouched.
    assert _bell(client, mentor_headers)["notifications"]


def test_email_switch_stops_emails_but_keeps_the_bell(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    assert client.put(
        "/api/v1/notifications/settings", headers=student_headers, json={"email_notifications": "no"}
    ).status_code == 400
    response = client.put(
        "/api/v1/notifications/settings", headers=student_headers, json={"email_notifications": False}
    )
    assert response.status_code == 200
    assert _bell(client, student_headers)["email_notifications"] is False

    mailer.OUTBOX.clear()
    when = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=mentor_headers,
        json={"topic": "SQL joins", "scheduled_at": when},
    )
    assert _titles(client, student_headers)[0] == "New session scheduled"
    assert not _mails_to(STUDENT_MAIL)


def test_nothing_is_sent_when_the_action_rolls_back(app):
    with app.app_context():
        user = User(email="someone@mail.mentorlink.in", password_hash="x", display_name="Someone", role="student")
        db.session.add(user)
        db.session.commit()
        notify(user, "test.event", "Hello", "Body")
        db.session.rollback()
        assert Notification.query.count() == 0
        assert not mailer.OUTBOX

        notify(user, "test.event", "Hello", "Body")
        db.session.commit()
        assert Notification.query.count() == 1
        assert [m["subject"] for m in mailer.OUTBOX] == ["MentorLink: Hello"]


def test_mentor_signup_and_approval_notifications(client, app):
    admin_headers, _, _ = setup_student_and_mentor(client, app)
    register(client, "newmentor@test.local", role="mentor", display_name="New Mentor")
    assert "New mentor waiting for approval" in _titles(client, admin_headers)

    response = client.patch(
        f"/api/v1/admin/mentors/{user_id(app, 'newmentor@test.local')}",
        headers=admin_headers,
        json={"account_status": "active"},
    )
    assert response.status_code == 200
    assert "Your mentor account is approved" in _titles(client, bearer(client, "newmentor@test.local"))


def test_suspended_mentor_is_told_when_reactivated(client, app):
    admin_headers, _, _ = setup_student_and_mentor(client, app)
    register(client, "backagain@test.local", role="mentor", display_name="Back Again")
    url = f"/api/v1/admin/mentors/{user_id(app, 'backagain@test.local')}"
    for status in ("active", "suspended"):
        assert client.patch(url, headers=admin_headers, json={"account_status": status}).status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": "backagain@test.local", "password": PASSWORD}).status_code == 403

    response = client.patch(url, headers=admin_headers, json={"account_status": "active"})
    assert response.status_code == 200
    assert response.get_json()["data"]["mentor"]["account_status"] == "active"
    assert "Your mentor account is active again" in _titles(client, bearer(client, "backagain@test.local"))


def test_deliverable_addresses():
    assert mailer.is_deliverable("someone@gmail.com")
    assert mailer.is_deliverable("x@ds.study.iitm.ac.in")
    for address in ("karan@mentorlink.local", "a@example.com", "b@foo.test", "nope", "", None):
        assert not mailer.is_deliverable(address)


def test_smtp_sender_uses_tls_login_and_from_name(monkeypatch):
    sent = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            sent["server"] = (host, port)

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def starttls(self, context):
            sent["tls"] = True

        def login(self, username, password):
            sent["login"] = (username, password)

        def send_message(self, message):
            sent.setdefault("messages", []).append(message)

    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    settings = {
        "enabled": True, "host": "smtp.gmail.com", "port": 587, "use_tls": True,
        "username": "team@gmail.com", "password": "app-password",
        "from_email": "team@gmail.com", "from_name": "MentorLink",
    }
    mailer._smtp_send([
        {"to": "a@gmail.com", "subject": "Hi", "text": "Plain", "html": "<p>Rich</p>", "settings": settings},
        {"to": "b@gmail.com", "subject": "Hi", "text": "Plain", "html": None, "settings": settings},
    ])
    assert sent["server"] == ("smtp.gmail.com", 587)
    assert sent["tls"] is True and sent["login"] == ("team@gmail.com", "app-password")
    assert [m["To"] for m in sent["messages"]] == ["a@gmail.com", "b@gmail.com"]
    assert sent["messages"][0]["From"] == "MentorLink <team@gmail.com>"
    assert sent["messages"][0].is_multipart() and not sent["messages"][1].is_multipart()


def test_smtp_failure_never_raises(monkeypatch):
    def broken(*args, **kwargs):
        raise OSError("network down")

    monkeypatch.setattr(mailer.smtplib, "SMTP", broken)
    mailer._smtp_send([{"to": "a@gmail.com", "subject": "Hi", "text": "x", "html": None, "settings": {
        "enabled": True, "host": "smtp.gmail.com", "port": 587, "use_tls": True,
        "username": "", "password": "", "from_email": "t@gmail.com", "from_name": "MentorLink",
    }}])
