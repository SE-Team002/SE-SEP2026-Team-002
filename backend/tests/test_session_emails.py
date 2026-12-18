"""Calendar invites, the reschedule endpoint and 1-hour session reminders."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.extensions import db
from app.models.notification import Notification
from app.models.session import MentorshipSession
from app.services import mailer
from urllib.parse import parse_qs, urlparse

from app.services.calendar_invite import CANCEL, REQUEST, build_session_invite, google_calendar_link
from app.services.notifications import _email_body
from app.services.session_reminders import send_due_reminders
from tests.test_notifications import MENTOR_MAIL, STUDENT_MAIL, _bell, _mails_to, _paired


@pytest.fixture(autouse=True)
def _clear_outbox():
    mailer.OUTBOX.clear()
    yield
    mailer.OUTBOX.clear()


def _in_days(days, hour=12, minute=30):
    return (datetime.now(timezone.utc) + timedelta(days=days)).replace(
        hour=hour, minute=minute, second=0, microsecond=0
    )


def _schedule(client, headers, relationship_id, when, topic="Docker basics", minutes=45):
    response = client.post(
        f"/api/v1/mentorships/{relationship_id}/sessions",
        headers=headers,
        json={"topic": topic, "scheduled_at": when.isoformat(), "duration_minutes": minutes},
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()["data"]["session"]["id"]


def _reschedule(client, headers, session_id, **body):
    return client.post(f"/api/v1/sessions/{session_id}/reschedule", headers=headers, json=body)


def _ics(mail):
    assert mail.get("calendar"), "expected a calendar invite on this email"
    return mail["calendar"]


# ---------------------------------------------------------------------------
# The invite itself
# ---------------------------------------------------------------------------

def test_invite_has_time_uid_and_escaped_text(app):
    start = datetime(2026, 12, 21, 12, 30, tzinfo=timezone.utc)
    session = SimpleNamespace(
        id="abc-123", topic="Docker, Compose; and K8s", notes="Bring your laptop.",
        scheduled_at=start, duration_minutes=45,
    )
    student = SimpleNamespace(display_name="Asha Rao", email="asha@gmail.com")
    mentor = SimpleNamespace(display_name="Ishaan Gupta")

    invite = build_session_invite(session, student, mentor, REQUEST, sequence=7)
    text = invite["content"]
    assert invite["method"] == "REQUEST"
    assert "METHOD:REQUEST" in text and "STATUS:CONFIRMED" in text
    assert "UID:session-abc-123@mentorlink" in text
    assert "SEQUENCE:7" in text
    assert "DTSTART:20261221T123000Z" in text and "DTEND:20261221T131500Z" in text
    unfolded = text.replace("\r\n ", "")
    assert "SUMMARY:MentorLink: Docker\\, Compose\\; and K8s with Ishaan Gupta" in unfolded
    assert "mailto:asha@gmail.com" in text
    assert all(len(line.encode()) <= 75 for line in text.split("\r\n"))

    cancelled = build_session_invite(session, student, mentor, CANCEL)["content"]
    assert "METHOD:CANCEL" in cancelled and "STATUS:CANCELLED" in cancelled
    assert "UID:session-abc-123@mentorlink" in cancelled


def test_google_calendar_link_is_prefilled(app):
    start = datetime(2026, 12, 21, 12, 30, tzinfo=timezone.utc)
    session = SimpleNamespace(id="abc-123", topic="Mock interview", notes="Bring your CV.",
                              scheduled_at=start, duration_minutes=45)
    link = google_calendar_link(session, SimpleNamespace(display_name="Ishaan Gupta"))
    parsed = urlparse(link)
    assert parsed.netloc == "calendar.google.com" and parsed.path == "/calendar/render"
    query = parse_qs(parsed.query)
    assert query["action"] == ["TEMPLATE"]
    assert query["text"] == ["MentorLink: Mock interview with Ishaan Gupta"]
    assert query["dates"] == ["20261221T123000Z/20261221T131500Z"]
    assert "Bring your CV." in query["details"][0]


def test_email_shows_the_calendar_button_only_when_given():
    user = SimpleNamespace(display_name="Asha")
    link = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=A%26B"
    text, html = _email_body(user, "New session scheduled", "Body", "http://app", calendar_url=link)
    assert "Add to Google Calendar: " + link in text
    assert "Add to Google Calendar</a>" in html and "text=A%26amp;B" not in html
    assert 'href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=A%26B"' in html
    text, html = _email_body(user, "Session cancelled", "Body", "http://app")
    assert "Google Calendar" not in text and "Google Calendar" not in html


def test_invite_email_has_calendar_part_and_attachment():
    settings = {"from_name": "MentorLink", "from_email": "team@gmail.com"}
    item = {
        "to": "a@gmail.com", "subject": "Hi", "text": "Plain", "html": "<p>Rich</p>",
        "calendar": {"method": "REQUEST", "content": "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n"},
        "settings": settings,
    }
    message = mailer._build(item)
    parts = {part.get_content_type(): part for part in message.walk()}
    assert parts["text/calendar"].get_param("method") == "REQUEST"
    assert "application/ics" in parts
    assert parts["application/ics"].get_filename() == "invite.ics"


# ---------------------------------------------------------------------------
# Schedule and cancel
# ---------------------------------------------------------------------------

def test_mentor_scheduling_sends_the_student_an_invite(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    mailer.OUTBOX.clear()

    session_id = _schedule(client, mentor_headers, relationship_id, _in_days(3))

    [mail] = _mails_to(STUDENT_MAIL)
    assert mail["subject"] == "MentorLink: New session scheduled"
    assert "Add to Google Calendar: https://calendar.google.com/calendar/render?" in mail["text"]
    invite = _ics(mail)
    assert invite["method"] == "REQUEST"
    assert f"UID:session-{session_id}@mentorlink" in invite["content"]
    assert _mails_to(MENTOR_MAIL) == []  # not told about their own action

    assert client.post(
        f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers, json={"reason": "Exam week"}
    ).status_code == 200
    cancel_mail = _mails_to(STUDENT_MAIL)[-1]
    assert cancel_mail["subject"] == "MentorLink: Session cancelled"
    assert _ics(cancel_mail)["method"] == "CANCEL"
    assert "Add to Google Calendar" not in cancel_mail["text"]
    assert f"UID:session-{session_id}@mentorlink" in cancel_mail["calendar"]["content"]


def test_student_booking_their_own_session_still_gets_the_invite(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    student_bell_before = len(_bell(client, student_headers)["notifications"])
    mailer.OUTBOX.clear()

    _schedule(client, student_headers, relationship_id, _in_days(4))

    [student_mail] = _mails_to(STUDENT_MAIL)
    assert student_mail["subject"] == "MentorLink: Session added to your calendar"
    assert _ics(student_mail)["method"] == "REQUEST"
    # Email only: no extra bell notification for their own booking.
    assert len(_bell(client, student_headers)["notifications"]) == student_bell_before

    [mentor_mail] = _mails_to(MENTOR_MAIL)
    assert mentor_mail["subject"] == "MentorLink: New session scheduled"
    assert not mentor_mail.get("calendar")
    assert "Add to Google Calendar" in student_mail["text"]
    assert "Add to Google Calendar" not in mentor_mail["text"]


# ---------------------------------------------------------------------------
# Reschedule
# ---------------------------------------------------------------------------

def test_reschedule_moves_the_same_session_with_one_email(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    session_id = _schedule(client, mentor_headers, relationship_id, _in_days(3))
    mailer.OUTBOX.clear()

    new_time = _in_days(5, hour=14, minute=0)
    response = _reschedule(
        client, mentor_headers, session_id,
        scheduled_at=new_time.isoformat(), duration_minutes=60, reason="Exam clash",
    )
    assert response.status_code == 200, response.get_json()
    session = response.get_json()["data"]["session"]
    assert session["id"] == session_id and session["status"] == "scheduled"
    assert session["duration_minutes"] == 60
    assert "Rescheduled from" in session["notes"] and "Exam clash" in session["notes"]

    newest = _bell(client, student_headers)["notifications"][0]
    assert newest["title"] == "Session rescheduled"
    assert newest["event"] == "mentorship.session.reschedule"
    assert "moved from" in newest["body"] and "Exam clash" in newest["body"]

    [student_mail] = _mails_to(STUDENT_MAIL)
    invite = _ics(student_mail)
    assert invite["method"] == "REQUEST"
    assert f"UID:session-{session_id}@mentorlink" in invite["content"]
    assert f"DTSTART:{new_time.strftime('%Y%m%dT%H%M%SZ')}" in invite["content"]
    assert f"dates={new_time.strftime('%Y%m%dT%H%M%SZ')}" in student_mail["text"]

    # The mentor gets an email copy, not a bell notification.
    [mentor_mail] = _mails_to(MENTOR_MAIL)
    assert mentor_mail["subject"] == "MentorLink: Session rescheduled"
    assert all(n["title"] != "Session rescheduled" for n in _bell(client, mentor_headers)["notifications"])

    with app.app_context():
        assert MentorshipSession.query.count() == 1  # moved, not cancelled and re-created


def test_reschedule_rules(client, app):
    _, student_headers, mentor_headers, relationship_id = _paired(client, app)
    session_id = _schedule(client, mentor_headers, relationship_id, _in_days(3))
    future = _in_days(6).isoformat()

    assert _reschedule(client, student_headers, session_id, scheduled_at=future).status_code == 403
    assert _reschedule(client, mentor_headers, session_id).status_code == 400
    past = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    assert _reschedule(client, mentor_headers, session_id, scheduled_at=past).status_code == 400
    assert _reschedule(
        client, mentor_headers, session_id, scheduled_at=future, duration_minutes=5
    ).status_code == 400
    assert _reschedule(client, mentor_headers, session_id, scheduled_at=future, topic=" ").status_code == 400
    missing = "00000000-0000-0000-0000-000000000000"
    assert _reschedule(client, mentor_headers, missing, scheduled_at=future).status_code == 404

    client.post(f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers, json={})
    assert _reschedule(client, mentor_headers, session_id, scheduled_at=future).status_code == 409


# ---------------------------------------------------------------------------
# 1-hour reminders
# ---------------------------------------------------------------------------

def _reminders(app):
    with app.app_context():
        return Notification.query.filter_by(event="mentorship.session.reminder").all()


def test_reminder_goes_to_both_once_within_the_hour(client, app):
    _, _, mentor_headers, relationship_id = _paired(client, app)
    start = _in_days(3)
    _schedule(client, mentor_headers, relationship_id, start, topic="Mock interview")
    mailer.OUTBOX.clear()

    with app.app_context():
        assert send_due_reminders(now=start - timedelta(hours=2)) == 0  # too early
        assert send_due_reminders(now=start - timedelta(minutes=50)) == 2
        assert send_due_reminders(now=start - timedelta(minutes=45)) == 0  # never twice
        assert send_due_reminders(now=start + timedelta(minutes=5)) == 0  # already started

    assert len(_reminders(app)) == 2
    [student_mail] = _mails_to(STUDENT_MAIL)
    assert student_mail["subject"] == "MentorLink: Session starts within the hour"
    assert "Mock interview" in student_mail["text"]
    assert len(_mails_to(MENTOR_MAIL)) == 1


def test_no_reminder_for_cancelled_or_just_booked_sessions(client, app):
    _, _, mentor_headers, relationship_id = _paired(client, app)
    start = _in_days(3)
    session_id = _schedule(client, mentor_headers, relationship_id, start)
    client.post(f"/api/v1/sessions/{session_id}/cancel", headers=mentor_headers, json={})

    soon = datetime.now(timezone.utc) + timedelta(minutes=40)
    _schedule(client, mentor_headers, relationship_id, soon, topic="Quick sync")

    with app.app_context():
        assert send_due_reminders(now=start - timedelta(minutes=30)) == 0
        # Booked 40 minutes ahead: the "scheduled" email was the reminder.
        assert send_due_reminders() == 0
    assert _reminders(app) == []


def test_rescheduled_session_gets_a_fresh_reminder(client, app):
    _, _, mentor_headers, relationship_id = _paired(client, app)
    first = _in_days(3)
    session_id = _schedule(client, mentor_headers, relationship_id, first)
    with app.app_context():
        assert send_due_reminders(now=first - timedelta(minutes=30)) == 2

    second = _in_days(6)
    assert _reschedule(
        client, mentor_headers, session_id, scheduled_at=second.isoformat()
    ).status_code == 200
    with app.app_context():
        assert send_due_reminders(now=second - timedelta(minutes=30)) == 2
    assert len(_reminders(app)) == 4


def test_reminder_command(client, app):
    _paired(client, app)
    result = app.test_cli_runner().invoke(args=["send-session-reminders"])
    assert result.exit_code == 0, result.output
    assert "Sent 0 session reminder(s)." in result.output
