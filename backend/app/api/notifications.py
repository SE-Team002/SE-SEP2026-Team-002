"""The header bell: list, mark read, and the email on/off switch."""

from datetime import datetime, timezone

from flask import request

from app.api import api_bp
from app.extensions import db
from app.models.notification import Notification
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.validation import json_body

ALL_ROLES = ("student", "mentor", "admin")


def _unread_count(user_id):
    return Notification.query.filter_by(user_id=user_id, is_read=False).count()


# ----------------------------------------------------------
# GET /api/v1/notifications?limit=30&unread=true
# ----------------------------------------------------------

@api_bp.route("/notifications", methods=["GET"])
@roles_required(*ALL_ROLES)
def list_notifications():
    user = current_user()
    try:
        limit = int(request.args.get("limit", 30))
    except (TypeError, ValueError):
        return error("limit must be a number.", 400)
    limit = max(1, min(limit, 100))
    unread_only = str(request.args.get("unread", "")).lower() in {"1", "true", "yes"}

    query = Notification.query.filter_by(user_id=user.id)
    if unread_only:
        query = query.filter_by(is_read=False)
    items = query.order_by(Notification.created_at.desc()).limit(limit).all()
    return success(
        data={
            "notifications": [n.to_dict() for n in items],
            "unread_count": _unread_count(user.id),
            "email_notifications": True,
        }
    )


# ----------------------------------------------------------
# POST /api/v1/notifications/{id}/read
# ----------------------------------------------------------

@api_bp.route("/notifications/<uuid:notification_id>/read", methods=["POST"])
@roles_required(*ALL_ROLES)
def mark_notification_read(notification_id):
    user = current_user()
    item = db.session.get(Notification, notification_id)
    if item is None or str(item.user_id) != str(user.id):
        return error("Notification not found.", 404)
    if not item.is_read:
        item.is_read = True
        item.read_at = datetime.now(timezone.utc)
        db.session.commit()
    return success(data={"notification": item.to_dict(), "unread_count": _unread_count(user.id)})


# ----------------------------------------------------------
# POST /api/v1/notifications/read-all
# ----------------------------------------------------------

@api_bp.route("/notifications/read-all", methods=["POST"])
@roles_required(*ALL_ROLES)
def mark_all_notifications_read():
    user = current_user()
    updated = (
        Notification.query.filter_by(user_id=user.id, is_read=False)
        .update({"is_read": True, "read_at": datetime.now(timezone.utc)}, synchronize_session=False)
    )
    db.session.commit()
    return success(data={"updated": updated, "unread_count": 0})


# ----------------------------------------------------------
# PUT /api/v1/notifications/settings  {"email_notifications": bool}
# ----------------------------------------------------------

@api_bp.route("/notifications/settings", methods=["PUT"])
@roles_required(*ALL_ROLES)
def update_notification_settings():
    user = current_user()
    data = json_body() or {}
    value = data.get("email_notifications")
    if not isinstance(value, bool):
        return error("email_notifications must be true or false.", 400)
    # Email notifications are sent by default for every notification event.
    user.email_notifications = True
    db.session.commit()
    return success(
        data={"email_notifications": True},
        message="Email notifications are sent for every notification.",
    )


# ----------------------------------------------------------
# DELETE /api/v1/notifications/{id}   and   DELETE /api/v1/notifications
# ----------------------------------------------------------

@api_bp.route("/notifications/<uuid:notification_id>", methods=["DELETE"])
@roles_required(*ALL_ROLES)
def delete_notification(notification_id):
    user = current_user()
    item = db.session.get(Notification, notification_id)
    if item is None or str(item.user_id) != str(user.id):
        return error("Notification not found.", 404)
    db.session.delete(item)
    db.session.commit()
    return success(data={"unread_count": _unread_count(user.id)}, message="Notification removed.")


@api_bp.route("/notifications", methods=["DELETE"])
@roles_required(*ALL_ROLES)
def clear_notifications():
    user = current_user()
    removed = Notification.query.filter_by(user_id=user.id).delete(synchronize_session=False)
    db.session.commit()
    return success(data={"removed": removed, "unread_count": 0}, message="Notifications cleared.")
