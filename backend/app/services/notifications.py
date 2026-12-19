"""Notify users about things that happened to them.

``notify()`` adds an in-app notification (the header bell) and, unless the
user turned emails off, queues an email. Both are written on the current
database session, so they only take effect when the caller commits.

The ``on_*`` helpers below hold the wording for each event so endpoints only
make one call.
"""

from html import escape

from flask import current_app

from app.extensions import db
from app.models.notification import Notification
from app.models.user import User
from app.services.mailer import is_deliverable, queue_email
from app.utils.auth import enum_value

STUDENT_HOME = "/dashboard/student/dashboard"
STUDENT_REQUESTS = "/dashboard/student/requests"
MENTOR_HOME = "/dashboard/mentor/dashboard"
MENTOR_MENTEES = "/dashboard/mentor/mentees"
MENTOR_ALLOTMENTS = "/dashboard/mentor/requests"
ADMIN_CONNECTIONS = "/dashboard/admin/connections"
ADMIN_REALLOTMENTS = "/dashboard/admin/requests"
ADMIN_MENTORS = "/dashboard/admin/mentors"


def _user(user_or_id):
    if user_or_id is None or isinstance(user_or_id, User):
        return user_or_id
    return db.session.get(User, user_or_id)


def _name(user_or_id, fallback="Someone"):
    user = _user(user_or_id)
    return (user.display_name if user is not None else None) or fallback


def _email_body(user, title, body, url, calendar_url=None):
    greeting = f"Hi {user.display_name or 'there'},"
    footer = (
        "You are getting this email because you have a MentorLink account. "
        "You can turn these emails off from the notifications menu in the app."
    )
    calendar_line = f"\n\nAdd to Google Calendar: {calendar_url}" if calendar_url else ""
    text = f"{greeting}\n\n{body}{calendar_line}\n\nOpen MentorLink: {url}\n\n--\n{footer}\n"
    button = (
        'style="padding:10px 18px;border-radius:8px;text-decoration:none;'
        'display:inline-block;margin:0 8px 8px 0;'
    )
    calendar_button = (
        f'<a href="{escape(calendar_url, quote=True)}" '
        f'{button}background:#1a73e8;color:#fff">Add to Google Calendar</a>'
        if calendar_url else ""
    )
    html = (
        '<div style="font-family:Arial,sans-serif;font-size:14px;color:#111;max-width:560px">'
        f"<p>{escape(greeting)}</p>"
        f'<p style="font-size:16px;font-weight:bold;margin:16px 0 8px">{escape(title)}</p>'
        f"<p>{escape(body).replace(chr(10), '<br>')}</p>"
        f'<p style="margin:24px 0">{calendar_button}<a href="{escape(url, quote=True)}" '
        f'{button}background:#059669;color:#fff">Open MentorLink</a></p>'
        f'<p style="color:#666;font-size:12px">{escape(footer)}</p>'
        "</div>"
    )
    return text, html


def notify(user_or_id, event, title, body="", link=None, email=True, bell=True, calendar=None,
           calendar_url=None):
    """Create one in-app notification and (optionally) queue an email.

    ``bell=False`` sends only the email. ``calendar`` attaches a calendar
    invite to that email and ``calendar_url`` adds an "Add to Google
    Calendar" button. Never raises: a notification problem must not
    break the action itself.
    """
    try:
        user = _user(user_or_id)
        if user is None or enum_value(user.account_status) == "deactivated":
            return None
        item = None
        if bell:
            item = Notification(
                user_id=user.id,
                event=str(event)[:80],
                title=str(title)[:200],
                body=str(body or ""),
                link=(str(link)[:300] if link else None),
            )
            db.session.add(item)
        if email and getattr(user, "email_notifications", True) and is_deliverable(user.email):
            path = (link or "").split("?", 1)[0]
            url = current_app.config.get("FRONTEND_URL", "http://localhost:5173") + path
            text, html = _email_body(user, title, body, url, calendar_url=calendar_url)
            queue_email(db.session, user.email, f"MentorLink: {title}", text, html, calendar=calendar)
        return item
    except Exception:
        current_app.logger.exception("Could not create notification %s", event)
        return None


def notify_admins(event, title, body="", link=None, email=True):
    admins = User.query.filter_by(role="admin", account_status="active").all()
    for admin in admins:
        notify(admin, event, title, body, link, email)


# ---------------------------------------------------------------------------
# Mentorship requests (student -> mentor)
# ---------------------------------------------------------------------------

def on_request_submitted(student, mentor):
    notify(mentor, "mentorship_request.submit", "New mentorship request",
           f"{_name(student)} has asked you to be their mentor. Review the request on your dashboard.",
           MENTOR_HOME)
    notify(student, "mentorship_request.submit", "Mentorship request sent",
           f"Your request to {_name(mentor)} was sent. We will let you know when they respond.",
           STUDENT_REQUESTS)


def on_request_mentor_declined(student_id, mentor, reason=None):
    note = f"\n\nTheir note: {reason}" if reason else ""
    notify(student_id, "mentorship_request.mentor_decline", "Mentorship request declined",
           f"{_name(mentor)} could not take your request right now. You can request another mentor.{note}",
           STUDENT_REQUESTS)


def on_request_mentor_accepted(student, mentor):
    # Mentor acceptance activates the mentorship. Admins are told, and can see the pair under Allotments.
    notify(student, "mentorship_request.mentor_accept", "Your mentorship is active",
           f"{_name(mentor)} accepted your request and is now your mentor. "
           "Say hello and schedule your first session.",
           STUDENT_HOME)
    notify_admins("mentorship_request.mentor_accept", "New mentorship started",
                  f"{_name(mentor)} accepted {_name(student)}'s request and the mentorship is now active.",
                  ADMIN_CONNECTIONS)


# ---------------------------------------------------------------------------
# Mentor accounts
# ---------------------------------------------------------------------------

def on_mentor_registered(mentor):
    notify_admins("auth.register", "New mentor waiting for approval",
                  f"{_name(mentor)} ({mentor.email}) signed up as a mentor and is waiting for approval.",
                  ADMIN_MENTORS)


def on_mentor_account_approved(mentor):
    notify(mentor, "admin.mentor.approve", "Your mentor account is approved",
           "Welcome to MentorLink! Your mentor account is active. Complete your profile; "
           "an admin will then verify it so students can find you.",
           MENTOR_HOME)


def on_mentor_account_reactivated(mentor):
    notify(mentor, "admin.mentor.reactivate", "Your mentor account is active again",
           "An admin has reactivated your mentor account. You can sign in and accept mentees again.",
           MENTOR_HOME)


def on_mentor_verified(mentor):
    notify(mentor, "admin.mentor.verify", "Your mentor profile is verified",
           "Your profile is verified and now visible to students looking for a mentor.",
           MENTOR_HOME)


def on_mentor_relationship_restored(student_id, mentor, status="active"):
    if status == "pending":
        notify(student_id, "admin.mentor.restore_mentees", "Your mentor allotment is back",
               f"{_name(mentor)} is available again, so your allotment with them is back. "
               "It becomes active once they accept it.",
               STUDENT_HOME)
        return
    notify(student_id, "admin.mentor.restore_mentees", "Your mentorship is active again",
           f"{_name(mentor)} is available again, so your mentorship with them has resumed. "
           "Your earlier messages and history are still there.",
           STUDENT_HOME)


def on_mentor_released(student_id, mentor):
    notify(student_id, "admin.mentor.release_mentees", "Your mentorship has ended",
           f"Your mentorship with {_name(mentor)} has ended because the mentor is no longer available. "
           "You can request a new mentor.",
           STUDENT_HOME)


def on_open_request_cancelled(student_id, mentor):
    notify(student_id, "admin.mentor.release_mentees", "Mentorship request cancelled",
           f"Your request to {_name(mentor)} was cancelled because the mentor is no longer available. "
           "You can request another mentor.",
           STUDENT_REQUESTS)


# ---------------------------------------------------------------------------
# Allotments and mentorships
# ---------------------------------------------------------------------------

def on_allotment_accepted(relationship):
    notify(relationship.student_id, "mentorship.accept", "You have a new mentor",
           f"{_name(relationship.mentor_id)} accepted you as a mentee. Your mentorship is now active.",
           STUDENT_HOME)


def on_allotment_rejected(relationship):
    notify_admins("mentorship.reject", "Allotment declined by mentor",
                  f"{_name(relationship.mentor_id)} declined the allotment of {_name(relationship.student_id)}.",
                  "/dashboard/admin/connections")


def on_mentorship_closed(relationship, closed_by_role, reason):
    notify(relationship.student_id, "mentorship.close", "Your mentorship has been closed",
           f"Your mentorship with {_name(relationship.mentor_id)} has been closed.\n\nReason: {reason}",
           STUDENT_HOME)
    if closed_by_role != "mentor":
        notify(relationship.mentor_id, "mentorship.close", "A mentorship has been closed",
               f"Your mentorship with {_name(relationship.student_id)} was closed by an admin.\n\nReason: {reason}",
               MENTOR_HOME)


# ---------------------------------------------------------------------------
# Sessions and progress
# ---------------------------------------------------------------------------

def when_text(moment):
    """A date and time in the app timezone, e.g. "Mon 21 Dec 2026, 06:00 PM (IST)"."""
    from app.services.scheduling import app_timezone

    if moment is None:
        return "a time to be confirmed"
    if moment.tzinfo is None:
        from datetime import timezone

        moment = moment.replace(tzinfo=timezone.utc)
    local = moment.astimezone(app_timezone())
    return local.strftime("%a %d %b %Y, %I:%M %p") + f" ({local.tzname()})"


def _when(session):
    return when_text(session.scheduled_at)


def _student_invite(session, relationship, method):
    """Calendar invite for the student of this pair (None if it cannot be built)."""
    from app.services.calendar_invite import build_session_invite

    try:
        db.session.flush()  # a new session gets its id here; the invite UID needs it
        return build_session_invite(
            session,
            student=_user(relationship.student_id),
            mentor=_user(relationship.mentor_id),
            method=method,
        )
    except Exception:
        current_app.logger.exception("Could not build a calendar invite for session %s", session.id)
        return None


def _student_calendar_link(session, relationship):
    from app.services.calendar_invite import google_calendar_link

    try:
        return google_calendar_link(session, _user(relationship.mentor_id))
    except Exception:
        current_app.logger.exception("Could not build a Google Calendar link for session %s", session.id)
        return None


def _is_student(relationship, user_id):
    return str(relationship.student_id) == str(user_id)


def _other_member(relationship, user_id):
    return relationship.mentor_id if str(relationship.student_id) == str(user_id) else relationship.student_id


def _home_for(relationship, user_id):
    return MENTOR_MENTEES if str(relationship.mentor_id) == str(user_id) else STUDENT_HOME


DASHBOARD_LINK_NOTE = "You will see your meeting link under Join Session on your MentorLink dashboard."


def _join_line(relationship, recipient_id=None):
    """Appended to session emails so both members can join from the email.

    Students are also told the link is on their dashboard, even before the
    mentor has added one.
    """
    link = getattr(relationship, "meeting_link", None)
    to_student = recipient_id is not None and _is_student(relationship, recipient_id)
    if link:
        line = f"\n\nJoin the meeting: {link}"
        return line + (f"\n{DASHBOARD_LINK_NOTE}" if to_student else "")
    if to_student:
        return ("\n\nYour mentor will add the meeting link for this session. "
                + DASHBOARD_LINK_NOTE)
    return ""


def on_meeting_link_set(relationship, mentor):
    notify(relationship.student_id, "mentorship.meeting_link", "Meeting link added",
           f"{_name(mentor)} added a meeting link for your sessions. Use Join Session on your "
           f"dashboard, or open it directly: {relationship.meeting_link}",
           STUDENT_HOME)


def on_session_scheduled(session, relationship, actor):
    from app.services.calendar_invite import REQUEST

    invite = _student_invite(session, relationship, REQUEST)
    calendar_url = _student_calendar_link(session, relationship)
    other = _other_member(relationship, actor.id)
    to_student = _is_student(relationship, other)
    notify(other, "mentorship.session.schedule", "New session scheduled",
           f"{_name(actor)} scheduled \"{session.topic}\" for {_when(session)}, "
           f"{session.duration_minutes or 60} minutes.{_join_line(relationship, other)}",
           _home_for(relationship, other),
           calendar=invite if to_student else None,
           calendar_url=calendar_url if to_student else None)
    if _is_student(relationship, actor.id):
        # The student booked it themselves: no bell, just the calendar invite.
        notify(actor, "mentorship.session.calendar", "Session added to your calendar",
               f"\"{session.topic}\" with {_name(relationship.mentor_id)} is on "
               f"{_when(session)}, {session.duration_minutes or 60} minutes.{_join_line(relationship, actor.id)}",
               STUDENT_HOME, bell=False, calendar=invite, calendar_url=calendar_url)


def on_session_cancelled(session, relationship, actor, reason=None):
    from app.services.calendar_invite import CANCEL

    note = f"\n\nReason: {reason}" if reason else ""
    other = _other_member(relationship, actor.id)
    invite = _student_invite(session, relationship, CANCEL)
    notify(other, "mentorship.session.cancel", "Session cancelled",
           f"{_name(actor)} cancelled \"{session.topic}\" planned for {_when(session)}.{note}",
           _home_for(relationship, other),
           calendar=invite if _is_student(relationship, other) else None)
    if _is_student(relationship, actor.id) and invite is not None:
        notify(actor, "mentorship.session.calendar", "Session removed from your calendar",
               f"\"{session.topic}\" planned for {_when(session)} was cancelled.",
               STUDENT_HOME, bell=False, calendar=invite)


def on_session_rescheduled(session, relationship, actor, old_time, reason=None):
    """One email for a moved session; the student's calendar event moves with it."""
    from app.services.calendar_invite import REQUEST

    note = f"\n\nNote: {reason}" if reason else ""
    change = (f"\"{session.topic}\" moved from {when_text(old_time)} to {_when(session)}, "
              f"{session.duration_minutes or 60} minutes.")
    invite = _student_invite(session, relationship, REQUEST)
    calendar_url = _student_calendar_link(session, relationship)
    button_note = (" If you added the old time to your calendar yourself, "
                   "delete that event after adding the new one.")
    other = _other_member(relationship, actor.id)
    to_student = _is_student(relationship, other)
    notify(other, "mentorship.session.reschedule", "Session rescheduled",
           f"{_name(actor)} rescheduled a session. {change}{_join_line(relationship, other)}{note}"
           + (button_note if to_student else ""),
           _home_for(relationship, other),
           calendar=invite if to_student else None,
           calendar_url=calendar_url if to_student else None)
    # The person who moved it gets an email copy only.
    notify(actor, "mentorship.session.reschedule", "Session rescheduled",
           f"You rescheduled a session with {_name(other)}. {change}"
           f"{_join_line(relationship, actor.id)}{note}",
           _home_for(relationship, actor.id), bell=False,
           calendar=invite if _is_student(relationship, actor.id) else None)


SESSION_REMINDER_EVENT = "mentorship.session.reminder"


def reminder_link(session, relationship, user_id):
    """The reminder's link also identifies it, so nobody is reminded twice.

    It includes the start time, so a rescheduled session gets a fresh reminder.
    """
    from datetime import timezone

    start = session.scheduled_at
    if start is not None and start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    stamp = int(start.timestamp()) if start is not None else 0
    return f"{_home_for(relationship, user_id)}?reminder={session.id}-{stamp}"


def on_session_reminder(session, relationship, user_id):
    other = _other_member(relationship, user_id)
    return notify(user_id, SESSION_REMINDER_EVENT, "Session starts within the hour",
                  f"Reminder: \"{session.topic}\" with {_name(other)} starts at {_when(session)}, "
                  f"{session.duration_minutes or 60} minutes.{_join_line(relationship, user_id)}",
                  reminder_link(session, relationship, user_id))


def on_attendance_confirmed(session, relationship, actor):
    other = _other_member(relationship, actor.id)
    other_confirmed = (
        session.student_confirmed if str(other) == str(relationship.student_id) else session.mentor_confirmed
    )
    if other_confirmed:
        body = f"Both of you confirmed \"{session.topic}\". The session is now marked as completed."
    else:
        body = (f"{_name(actor)} confirmed attendance for \"{session.topic}\". "
                "Please confirm yours so the session counts as completed.")
    notify(other, "mentorship.session.attendance", "Session attendance confirmed", body,
           _home_for(relationship, other))


def on_progress_report(relationship, mentor):
    notify(relationship.student_id, "mentorship.progress_report", "New progress update from your mentor",
           f"{_name(mentor)} posted a progress update on your mentorship. Have a look on your dashboard.",
           STUDENT_HOME)


# ---------------------------------------------------------------------------
# Reallotment
# ---------------------------------------------------------------------------

def on_reallotment_requested(student, mentor_id):
    notify_admins("reallotment.request", "New reallotment request",
                  f"{_name(student)} asked to change mentor (currently {_name(mentor_id)}).",
                  ADMIN_REALLOTMENTS)


def on_reallotment_approved(student_id, old_mentor_id, new_mentor):
    notify(student_id, "reallotment.approve", "Mentor change approved",
           f"Your request to change mentor was approved. {_name(new_mentor)} has been asked to take you on; "
           "you will hear back once they accept.",
           STUDENT_HOME)
    notify(old_mentor_id, "reallotment.approve", "A mentee has moved to another mentor",
           f"{_name(student_id)} has been moved to another mentor at their request.",
           MENTOR_MENTEES)
    notify(new_mentor, "reallotment.approve", "New mentee allotted to you",
           f"{_name(student_id)} has been allotted to you. Please accept or decline in your allotment inbox.",
           MENTOR_ALLOTMENTS)


def on_reallotment_declined(student_id, reason=None):
    note = f"\n\nAdmin note: {reason}" if reason else ""
    notify(student_id, "reallotment.decline", "Mentor change request declined",
           f"Your request to change mentor was not approved. Your current mentorship continues.{note}",
           STUDENT_HOME)
