"""Calendar invites (iCalendar / .ics) for mentorship sessions.

An invite is attached to session emails so Gmail, Google Calendar, Outlook
and Apple Calendar can add the session to the student's calendar. Every
invite for a session uses the same UID, so a later update moves the same
calendar event and a cancel removes it. Nothing is stored in the database:
the SEQUENCE number is the current time, which only ever grows.
"""

import time
from datetime import timedelta, timezone
from urllib.parse import urlencode

from flask import current_app

PRODID = "-//MentorLink//Mentorship Sessions//EN"
DEFAULT_ORGANIZER = "no-reply@mentorlink.app"

REQUEST = "REQUEST"
CANCEL = "CANCEL"


def session_uid(session):
    return f"session-{session.id}@mentorlink"


def _utc(moment):
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc)


def _stamp(moment):
    return _utc(moment).strftime("%Y%m%dT%H%M%SZ")


def _text(value):
    """Escape a value for an iCalendar TEXT property (RFC 5545, 3.3.11)."""
    return (
        str(value or "")
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def _param(value):
    """A parameter value such as CN; quoted, with characters that would break it removed."""
    return '"' + str(value or "").replace('"', "'").replace("\r", " ").replace("\n", " ") + '"'


def _fold(line):
    """Fold a content line at 75 octets, as RFC 5545 requires."""
    data = line.encode("utf-8")
    if len(data) <= 75:
        return line
    parts, current, size = [], "", 0
    for char in line:
        width = len(char.encode("utf-8"))
        limit = 75 if not parts else 74  # continuation lines start with a space
        if size + width > limit:
            parts.append(current)
            current, size = "", 0
        current += char
        size += width
    parts.append(current)
    return "\r\n ".join(parts)


def _meeting_link(session):
    from app.extensions import db
    from app.models.relationship import MentorshipRelationship

    relationship_id = getattr(session, "relationship_id", None)
    if relationship_id is None:
        return None
    relationship = db.session.get(MentorshipRelationship, relationship_id)
    return relationship.meeting_link if relationship is not None else None


def _event_details(session, mentor):
    config = current_app.config
    app_url = str(config.get("FRONTEND_URL") or "http://localhost:5173").rstrip("/")
    mentor_name = (mentor.display_name if mentor is not None else None) or "your mentor"
    start = _utc(session.scheduled_at)
    end = start + timedelta(minutes=int(session.duration_minutes or 30))
    meeting_link = _meeting_link(session)
    description = [f"MentorLink session with {mentor_name}."]
    if meeting_link:
        description.append(f"Join the meeting: {meeting_link}")
    if session.notes:
        description.append(str(session.notes).strip())
    description.append(f"Open MentorLink: {app_url}/dashboard/student/mentorship")
    return {
        "app_url": app_url,
        "meeting_link": meeting_link,
        "mentor_name": mentor_name,
        "start": start,
        "end": end,
        "summary": f"MentorLink: {session.topic} with {mentor_name}",
        "description": "\n".join(description),
    }


GOOGLE_CALENDAR_URL = "https://calendar.google.com/calendar/render"


def google_calendar_link(session, mentor):
    """A one-click "Add to Google Calendar" link with the event prefilled (None if not possible)."""
    if session is None or session.scheduled_at is None:
        return None
    details = _event_details(session, mentor)
    query = urlencode({
        "action": "TEMPLATE",
        "text": details["summary"],
        "dates": f"{_stamp(details['start'])}/{_stamp(details['end'])}",
        "details": details["description"],
        **({"location": details["meeting_link"]} if details["meeting_link"] else {}),
    })
    return f"{GOOGLE_CALENDAR_URL}?{query}"


def build_session_invite(session, student, mentor, method=REQUEST, sequence=None):
    """Return ``{"method", "content"}`` for one session, or None if it cannot be built.

    ``method`` is REQUEST for a new or moved session and CANCEL to remove it.
    """
    if session is None or session.id is None or session.scheduled_at is None or student is None:
        return None

    config = current_app.config
    organizer = str(config.get("MAIL_FROM_EMAIL") or "").strip() or DEFAULT_ORGANIZER
    organizer_name = config.get("MAIL_FROM_NAME") or "MentorLink"
    details = _event_details(session, mentor)
    app_url, start, end = details["app_url"], details["start"], details["end"]
    sequence = int(time.time()) if sequence is None else int(sequence)

    lines = [
        "BEGIN:VCALENDAR",
        f"PRODID:{PRODID}",
        "VERSION:2.0",
        "CALSCALE:GREGORIAN",
        f"METHOD:{method}",
        "BEGIN:VEVENT",
        f"UID:{session_uid(session)}",
        f"SEQUENCE:{sequence}",
        f"DTSTAMP:{_stamp(start.now(timezone.utc))}",
        f"DTSTART:{_stamp(start)}",
        f"DTEND:{_stamp(end)}",
        f"SUMMARY:{_text(details['summary'])}",
        f"DESCRIPTION:{_text(details['description'])}",
        f"URL:{app_url}/dashboard/student/mentorship",
        *([f"LOCATION:{_text(details['meeting_link'])}"] if details["meeting_link"] else []),
        f"ORGANIZER;CN={_param(organizer_name)}:mailto:{organizer}",
        (
            f"ATTENDEE;CN={_param(student.display_name or student.email)};ROLE=REQ-PARTICIPANT;"
            f"PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:{student.email}"
        ),
        f"STATUS:{'CANCELLED' if method == CANCEL else 'CONFIRMED'}",
        "TRANSP:OPAQUE",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return {"method": method, "content": "\r\n".join(_fold(line) for line in lines) + "\r\n"}
