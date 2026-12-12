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
ADMIN_MATCHES = "/dashboard/admin/matches"
ADMIN_REALLOTMENTS = "/dashboard/admin/requests"
ADMIN_MENTORS = "/dashboard/admin/mentors"


def _user(user_or_id):
    if user_or_id is None or isinstance(user_or_id, User):
        return user_or_id
    return db.session.get(User, user_or_id)


def _name(user_or_id, fallback="Someone"):
    user = _user(user_or_id)
    return (user.display_name if user is not None else None) or fallback


def _email_body(user, title, body, url):
    greeting = f"Hi {user.display_name or 'there'},"
    footer = (
        "You are getting this email because you have a MentorLink account. "
        "You can turn these emails off from the notifications menu in the app."
    )
    text = f"{greeting}\n\n{body}\n\nOpen MentorLink: {url}\n\n--\n{footer}\n"
    html = (
        '<div style="font-family:Arial,sans-serif;font-size:14px;color:#111;max-width:560px">'
        f"<p>{escape(greeting)}</p>"
        f'<p style="font-size:16px;font-weight:bold;margin:16px 0 8px">{escape(title)}</p>'
        f"<p>{escape(body).replace(chr(10), '<br>')}</p>"
        f'<p style="margin:24px 0"><a href="{escape(url, quote=True)}" '
        'style="background:#059669;color:#fff;padding:10px 18px;border-radius:8px;'
        'text-decoration:none;display:inline-block">Open MentorLink</a></p>'
        f'<p style="color:#666;font-size:12px">{escape(footer)}</p>'
        "</div>"
    )
    return text, html


def notify(user_or_id, event, title, body="", link=None, email=True):
    """Create one in-app notification and (optionally) queue an email.

    Never raises: a notification problem must not break the action itself.
    """
    try:
        user = _user(user_or_id)
        if user is None or enum_value(user.account_status) == "deactivated":
            return None
        item = Notification(
            user_id=user.id,
            event=str(event)[:80],
            title=str(title)[:200],
            body=str(body or ""),
            link=(str(link)[:300] if link else None),
        )
        db.session.add(item)
        if email and getattr(user, "email_notifications", True) and is_deliverable(user.email):
            url = current_app.config.get("FRONTEND_URL", "http://localhost:5173") + (link or "")
            text, html = _email_body(user, title, body, url)
            queue_email(db.session, user.email, f"MentorLink: {title}", text, html)
        return item
    except Exception:
        current_app.logger.exception("Could not create notification %s", event)
        return None


def notify_admins(event, title, body="", link=None, email=True):
    admins = User.query.filter_by(role="admin", account_status="active").all()
    for admin in admins:
        notify(admin, event, title, body, link, email)


# ---------------------------------------------------------------------------
# Mentorship requests (student -> mentor -> admin)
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
    # Mentor acceptance activates the mentorship; an admin signs it off later.
    notify(student, "mentorship_request.mentor_accept", "Your mentorship is active",
           f"{_name(mentor)} accepted your request and is now your mentor. "
           "Say hello and schedule your first session.",
           STUDENT_HOME)
    notify_admins("mentorship_request.mentor_accept", "New mentorship started",
                  f"{_name(mentor)} accepted {_name(student)}'s request and the mentorship is now active. "
                  "You can view it, or end it if needed, in Match Review.",
                  ADMIN_MATCHES)


def on_request_admin_approved(student_id, mentor_id):
    notify(student_id, "mentorship_request.admin_approve", "Your mentorship is approved",
           f"The admin team approved your mentorship with {_name(mentor_id)}.",
           STUDENT_HOME)
    notify(mentor_id, "mentorship_request.admin_approve", "Mentorship approved",
           f"The admin team approved your mentorship with {_name(student_id)}.",
           MENTOR_MENTEES)


def on_request_admin_declined(student_id, mentor_id, reason=None, was_active=False):
    note = f"\n\nAdmin note: {reason}" if reason else ""
    if was_active:
        notify(student_id, "mentorship_request.admin_end", "Your mentorship was ended by the admin team",
               f"The admin team has ended your mentorship with {_name(mentor_id)}. "
               f"You can request another mentor.{note}",
               STUDENT_REQUESTS)
        notify(mentor_id, "mentorship_request.admin_end", "A mentorship was ended by the admin team",
               f"The admin team has ended your mentorship with {_name(student_id)}.{note}",
               MENTOR_HOME)
        return
    notify(student_id, "mentorship_request.admin_decline", "Mentorship not approved",
           f"The admin team did not approve your mentorship with {_name(mentor_id)}, so it has ended. "
           f"You can request another mentor.{note}",
           STUDENT_REQUESTS)
    notify(mentor_id, "mentorship_request.admin_decline", "Mentorship not approved",
           f"The admin team did not approve your mentorship with {_name(student_id)}, so it has ended.{note}",
           MENTOR_HOME)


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

def _when(session):
    from app.services.scheduling import app_timezone

    if session.scheduled_at is None:
        return "a time to be confirmed"
    moment = session.scheduled_at
    if moment.tzinfo is None:
        from datetime import timezone

        moment = moment.replace(tzinfo=timezone.utc)
    local = moment.astimezone(app_timezone())
    return local.strftime("%a %d %b %Y, %I:%M %p") + f" ({local.tzname()})"


def _other_member(relationship, user_id):
    return relationship.mentor_id if str(relationship.student_id) == str(user_id) else relationship.student_id


def _home_for(relationship, user_id):
    return MENTOR_MENTEES if str(relationship.mentor_id) == str(user_id) else STUDENT_HOME


def on_session_scheduled(session, relationship, actor):
    other = _other_member(relationship, actor.id)
    notify(other, "mentorship.session.schedule", "New session scheduled",
           f"{_name(actor)} scheduled \"{session.topic}\" for {_when(session)}, "
           f"{session.duration_minutes or 60} minutes.",
           _home_for(relationship, other))


def on_session_cancelled(session, relationship, actor, reason=None):
    note = f"\n\nReason: {reason}" if reason else ""
    other = _other_member(relationship, actor.id)
    notify(other, "mentorship.session.cancel", "Session cancelled",
           f"{_name(actor)} cancelled \"{session.topic}\" planned for {_when(session)}.{note}",
           _home_for(relationship, other))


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
