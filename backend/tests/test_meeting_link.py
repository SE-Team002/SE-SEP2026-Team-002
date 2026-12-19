"""One meeting link per mentorship, set by the mentor and used by every session."""

import uuid
from datetime import datetime, timedelta, timezone

from app.models.relationship import MentorshipRelationship
from app.services.calendar_invite import build_session_invite, google_calendar_link
from tests.test_api_flows import create_relationship, setup_student_and_mentor

LINK = "https://meet.google.com/abc-defg-hij"


def _pair(client, app):
    admin, student, mentor = setup_student_and_mentor(client, app)
    rel_id = create_relationship(app, "student@test.local", "mentor@test.local", status="active")
    return admin, student, mentor, rel_id


def _set(client, headers, rel_id, link):
    return client.put(f"/api/v1/mentorships/{rel_id}/meeting-link", headers=headers,
                      json={"meeting_link": link})


def test_mentor_sets_one_link_used_by_every_session(client, app):
    _admin, student, mentor, rel_id = _pair(client, app)

    saved = _set(client, mentor, rel_id, f"  {LINK}  ")
    assert saved.status_code == 200, saved.get_json()
    assert saved.get_json()["data"]["meeting_link"] == LINK

    when = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    created = client.post(f"/api/v1/mentorships/{rel_id}/sessions", headers=mentor,
                          json={"topic": "Kickoff", "scheduled_at": when, "duration_minutes": 30})
    assert created.status_code == 201
    assert created.get_json()["data"]["session"]["meeting_link"] == LINK

    # The student sees the same link on sessions, their mentorship and the dashboard.
    sessions = client.get(f"/api/v1/mentorships/{rel_id}/sessions", headers=student).get_json()
    assert all(s["meeting_link"] == LINK for s in sessions["data"]["sessions"])
    mine = client.get("/api/v1/students/me/mentorship", headers=student).get_json()["data"]
    assert mine["mentorship"]["meeting_link"] == LINK
    metrics = client.get("/api/v1/dashboard/me/session-metrics", headers=student).get_json()["data"]
    assert metrics["next_session"]["meeting_link"] == LINK

    # Changing it updates every session at once.
    new_link = "https://zoom.us/j/123456789"
    assert _set(client, mentor, rel_id, new_link).status_code == 200
    sessions = client.get(f"/api/v1/mentorships/{rel_id}/sessions", headers=student).get_json()
    assert all(s["meeting_link"] == new_link for s in sessions["data"]["sessions"])

    # Empty removes it.
    removed = _set(client, mentor, rel_id, "")
    assert removed.status_code == 200 and removed.get_json()["data"]["meeting_link"] is None


def test_only_the_pair_mentor_can_set_a_safe_link(client, app):
    admin, student, mentor, rel_id = _pair(client, app)

    assert _set(client, student, rel_id, LINK).status_code == 403
    assert _set(client, admin, rel_id, LINK).status_code == 403
    for bad in ["http://meet.google.com/x", "javascript:alert(1)", "meet.google.com/x",
                "https://", "https://meet.google.com/a b", "https://x.com/" + "a" * 500, 42]:
        response = _set(client, mentor, rel_id, bad)
        assert response.status_code == 400, bad
    assert client.put(f"/api/v1/mentorships/{rel_id}/meeting-link", headers=mentor,
                      json={}).status_code == 400

    with app.app_context():
        from app.extensions import db
        rel = db.session.get(MentorshipRelationship, uuid.UUID(str(rel_id)))
        rel.status = "completed"
        db.session.commit()
    assert _set(client, mentor, rel_id, LINK).status_code == 409


def test_link_goes_into_emails_and_calendar_invite(client, app):
    _admin, _student, mentor, rel_id = _pair(client, app)
    assert _set(client, mentor, rel_id, LINK).status_code == 200

    when = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    created = client.post(f"/api/v1/mentorships/{rel_id}/sessions", headers=mentor,
                          json={"topic": "Kickoff", "scheduled_at": when, "duration_minutes": 30})
    session_id = created.get_json()["data"]["session"]["id"]

    with app.app_context():
        from app.extensions import db
        from app.models.notification import Notification
        from app.models.session import MentorshipSession
        from app.models.user import User

        session = db.session.get(MentorshipSession, uuid.UUID(session_id))
        rel = db.session.get(MentorshipRelationship, uuid.UUID(str(rel_id)))
        student = db.session.get(User, rel.student_id)
        mentor_user = db.session.get(User, rel.mentor_id)

        invite = build_session_invite(session, student, mentor_user)["content"]
        assert "LOCATION:https://meet.google.com/abc-defg-hij" in invite
        assert "Join the meeting: https://meet.google.com/abc-defg-hij" in invite.replace("\r\n ", "")
        assert "location=https%3A%2F%2Fmeet.google.com" in google_calendar_link(session, mentor_user)

        to_student = Notification.query.filter_by(
            user_id=rel.student_id, event="mentorship.session.schedule").one()
        assert f"Join the meeting: {LINK}" in to_student.body
        assert Notification.query.filter_by(
            user_id=rel.student_id, event="mentorship.meeting_link").count() == 1


def test_admin_views_do_not_expose_the_link(client, app):
    admin, _student, mentor, rel_id = _pair(client, app)
    assert _set(client, mentor, rel_id, LINK).status_code == 200
    for path in ["/api/v1/admin/connections", "/api/v1/admin/reports/allotments-pack"]:
        response = client.get(path, headers=admin)
        assert response.status_code == 200, path
        assert LINK not in response.get_data(as_text=True), path


def test_student_emails_point_to_the_dashboard_link(client, app):
    from app.services.notifications import DASHBOARD_LINK_NOTE

    _admin, _student, mentor, rel_id = _pair(client, app)
    when = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

    # Before the mentor adds a link the student is told where it will appear.
    first = client.post(f"/api/v1/mentorships/{rel_id}/sessions", headers=mentor,
                        json={"topic": "Kickoff", "scheduled_at": when, "duration_minutes": 30})
    assert first.status_code == 201
    assert _set(client, mentor, rel_id, LINK).status_code == 200
    later = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    second = client.post(f"/api/v1/mentorships/{rel_id}/sessions", headers=mentor,
                         json={"topic": "Deep dive", "scheduled_at": later, "duration_minutes": 30})
    assert second.status_code == 201
    session_id = second.get_json()["data"]["session"]["id"]
    moved = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    assert client.post(f"/api/v1/sessions/{session_id}/reschedule", headers=mentor,
                       json={"scheduled_at": moved}).status_code == 200

    with app.app_context():
        from app.extensions import db
        from app.models.notification import Notification

        rel = db.session.get(MentorshipRelationship, uuid.UUID(str(rel_id)))
        scheduled = Notification.query.filter_by(
            user_id=rel.student_id, event="mentorship.session.schedule").all()
        no_link = next(n for n in scheduled if "Kickoff" in n.body)
        with_link = next(n for n in scheduled if "Deep dive" in n.body)
        assert "Your mentor will add the meeting link" in no_link.body
        assert DASHBOARD_LINK_NOTE in no_link.body
        assert f"Join the meeting: {LINK}" in with_link.body and DASHBOARD_LINK_NOTE in with_link.body

        rescheduled = Notification.query.filter_by(
            user_id=rel.student_id, event="mentorship.session.reschedule").one()
        assert DASHBOARD_LINK_NOTE in rescheduled.body

        # The mentor's own copy has the link but no student dashboard note.
        from app.services.notifications import _join_line

        mentor_line = _join_line(rel, rel.mentor_id)
        assert LINK in mentor_line and DASHBOARD_LINK_NOTE not in mentor_line
