"""Outgoing email over SMTP.

Emails are queued on the database session and only sent after that session
commits, so a rolled-back request never emails anyone. Sending happens on a
background thread, so a slow or broken mail server never slows a request.
With ``MAIL_ENABLED`` off (the default, and always in tests) emails are
written to the log and kept in ``OUTBOX`` instead.
"""

import logging
import smtplib
import ssl
import threading
from collections import deque
from email.message import EmailMessage
from email.utils import formataddr

from flask import current_app
from sqlalchemy import event
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

# Last emails "sent" while MAIL_ENABLED is off (newest last). Used by tests.
OUTBOX = deque(maxlen=200)

_PENDING_KEY = "pending_emails"

# Reserved / demo domains that can never receive mail.
_UNDELIVERABLE_SUFFIXES = (".local", ".localhost", ".test", ".example", ".invalid")
_UNDELIVERABLE_DOMAINS = {"example.com", "example.net", "example.org"}


def is_deliverable(address):
    domain = str(address or "").rsplit("@", 1)[-1].strip().lower()
    if not domain or "@" not in str(address or ""):
        return False
    return domain not in _UNDELIVERABLE_DOMAINS and not domain.endswith(_UNDELIVERABLE_SUFFIXES)


def _settings():
    config = current_app.config
    return {
        "enabled": bool(config.get("MAIL_ENABLED")),
        "host": config.get("SMTP_HOST"),
        "port": int(config.get("SMTP_PORT") or 587),
        "use_tls": bool(config.get("SMTP_USE_TLS", True)),
        "username": config.get("SMTP_USERNAME") or "",
        "password": config.get("SMTP_PASSWORD") or "",
        "from_email": config.get("MAIL_FROM_EMAIL") or config.get("SMTP_USERNAME") or "",
        "from_name": config.get("MAIL_FROM_NAME") or "MentorLink",
        "async": bool(config.get("MAIL_SEND_ASYNC", True)),
    }


def queue_email(session, to, subject, text, html=None, calendar=None):
    """Queue one email; it is sent only if ``session`` commits.

    ``calendar`` is an optional ``{"method", "content"}`` invite from
    ``calendar_invite.build_session_invite``.
    """
    session.info.setdefault(_PENDING_KEY, []).append(
        {
            "to": to,
            "subject": subject,
            "text": text,
            "html": html,
            "calendar": calendar,
            "settings": _settings(),
        }
    )


def _build(item):
    settings = item["settings"]
    message = EmailMessage()
    message["Subject"] = item["subject"]
    message["From"] = formataddr((settings["from_name"], settings["from_email"]))
    message["To"] = item["to"]
    message.set_content(item["text"])
    if item.get("html"):
        message.add_alternative(item["html"], subtype="html")
    calendar = item.get("calendar")
    if calendar:
        # The text/calendar part is what Gmail and Outlook show as an invite;
        # the .ics attachment is for mail apps that only read attachments.
        message.add_alternative(
            calendar["content"], subtype="calendar", params={"method": calendar["method"]}
        )
        message.add_attachment(
            calendar["content"].encode("utf-8"),
            maintype="application",
            subtype="ics",
            filename="invite.ics",
        )
    return message


def _smtp_send(items):
    """Send a batch on one SMTP connection. Never raises."""
    settings = items[0]["settings"]
    try:
        if settings["port"] == 465:
            server = smtplib.SMTP_SSL(settings["host"], settings["port"], timeout=15,
                                      context=ssl.create_default_context())
        else:
            server = smtplib.SMTP(settings["host"], settings["port"], timeout=15)
        with server:
            if settings["use_tls"] and settings["port"] != 465:
                server.starttls(context=ssl.create_default_context())
            if settings["username"]:
                server.login(settings["username"], settings["password"])
            for item in items:
                try:
                    server.send_message(_build(item))
                    logger.info("Email sent to %s: %s", item["to"], item["subject"])
                except Exception:
                    logger.exception("Email to %s failed", item["to"])
    except Exception:
        logger.exception("Could not send %d email(s) via %s", len(items), settings["host"])


def send_now(items):
    """Deliver queued items: SMTP in the background, or log when disabled."""
    if not items:
        return
    enabled = [i for i in items if i["settings"]["enabled"]]
    for item in items:
        if not item["settings"]["enabled"]:
            OUTBOX.append({k: item.get(k) for k in ("to", "subject", "text", "calendar")})
            logger.info("[mail disabled] To: %s | %s\n%s", item["to"], item["subject"], item["text"])
    if enabled:
        if enabled[0]["settings"].get("async", True):
            threading.Thread(target=_smtp_send, args=(enabled,), daemon=True).start()
        else:
            _smtp_send(enabled)


@event.listens_for(Session, "after_commit")
def _send_after_commit(session):
    send_now(session.info.pop(_PENDING_KEY, None))


@event.listens_for(Session, "after_rollback")
def _drop_after_rollback(session):
    session.info.pop(_PENDING_KEY, None)
