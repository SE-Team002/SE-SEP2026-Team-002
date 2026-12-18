"""Reminder emails one hour before a mentorship session.

A small background thread inside the backend checks every few minutes for
scheduled sessions that start within the next hour, and reminds both the
student and the mentor (bell + email). Each reminder is stored as a normal
notification whose link identifies the session and its start time, so a
person is never reminded twice for the same slot - even across restarts -
and no extra database column is needed.

The thread starts with the first request the backend serves, so CLI
commands (``flask db upgrade`` and so on) never start it. Turn it off with
``SESSION_REMINDERS_ENABLED=false`` and run ``flask send-session-reminders``
from a scheduler (cron, Azure WebJob, Cloud Scheduler) instead if the app
ever runs as several processes.
"""

import threading
import time
from datetime import datetime, timedelta, timezone

import click
from flask import current_app

from app.extensions import db
from app.models.notification import Notification
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.services import notifications
from app.utils.auth import enum_value

REMINDER_LEAD = timedelta(hours=1)
CHECK_INTERVAL_SECONDS = 300

_started = False
_start_lock = threading.Lock()


def _aware(moment):
    if moment is not None and moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment


def send_due_reminders(now=None):
    """Remind both members of sessions starting within the hour. Returns how many were sent."""
    now = _aware(now) or datetime.now(timezone.utc)
    upcoming = (
        MentorshipSession.query
        .filter(
            MentorshipSession.status == "scheduled",
            MentorshipSession.scheduled_at > now,
            MentorshipSession.scheduled_at <= now + REMINDER_LEAD,
        )
        .all()
    )

    sent = 0
    for session in upcoming:
        created = _aware(session.created_at)
        # Booked less than an hour ahead: the "scheduled" email was just sent.
        if created is not None and created > _aware(session.scheduled_at) - REMINDER_LEAD:
            continue
        relationship = db.session.get(MentorshipRelationship, session.relationship_id)
        if relationship is None or enum_value(relationship.status) != "active":
            continue
        for user_id in (relationship.student_id, relationship.mentor_id):
            link = notifications.reminder_link(session, relationship, user_id)
            already = (
                Notification.query
                .filter_by(user_id=user_id, event=notifications.SESSION_REMINDER_EVENT, link=link)
                .first()
            )
            if already is None and notifications.on_session_reminder(session, relationship, user_id):
                sent += 1
    if sent:
        db.session.commit()
    return sent


def _run_forever(app, interval):
    while True:
        try:
            with app.app_context():
                try:
                    count = send_due_reminders()
                    if count:
                        app.logger.info("Sent %d session reminder(s).", count)
                except Exception:
                    db.session.rollback()
                    app.logger.exception("Session reminder check failed.")
                finally:
                    db.session.remove()
        except Exception:
            app.logger.exception("Session reminder loop error.")
        time.sleep(interval)


def start_reminder_thread(app):
    """Start the reminder loop once per process. Safe to call on every request."""
    global _started
    if _started:
        return
    with _start_lock:
        if _started:
            return
        _started = True
    interval = int(app.config.get("SESSION_REMINDER_INTERVAL_SECONDS") or CHECK_INTERVAL_SECONDS)
    threading.Thread(
        target=_run_forever,
        args=(app, max(interval, 30)),
        name="session-reminders",
        daemon=True,
    ).start()
    app.logger.info("Session reminder thread started (every %ss).", interval)


def init_app(app):
    @app.cli.command("send-session-reminders")
    def send_session_reminders_command():
        """Send reminders for sessions starting within the next hour."""
        click.echo(f"Sent {send_due_reminders()} session reminder(s).")

    if app.config.get("TESTING") or not app.config.get("SESSION_REMINDERS_ENABLED", True):
        return

    @app.before_request
    def _ensure_reminder_thread():
        start_reminder_thread(current_app._get_current_object())
