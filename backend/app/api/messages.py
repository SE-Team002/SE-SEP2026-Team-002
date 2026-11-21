"""Private mentorship messaging (pair members only, never admins)."""

from datetime import datetime, timezone

from app.api import api_bp
from app.extensions import db
from app.models.message import Message
from app.models.relationship import MentorshipRelationship
from app.models.user import User
from app.services.mentorship import message_brief, pair_role, user_brief
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.validation import get_pagination, json_body, paginate_query


def _relationship(relationship_id):
    return db.session.get(MentorshipRelationship, relationship_id)


def _serialize(message):
    data = message_brief(message)
    data["sender"] = user_brief(db.session.get(User, message.sender_id))
    return data


def _deny_unless_active_pair(relationship, user):
    if relationship is None:
        return error("Mentorship not found.", 404)

    if pair_role(relationship, user.id) is None:
        return error("Only the mentor and student in this mentorship can access messages.", 403)

    if str(relationship.status) != "active":
        return error("Messages are only available for an active mentorship.", 409)

    return None


# ----------------------------------------------------------
# GET /api/v1/mentorships/{id}/messages (API-034)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/messages", methods=["GET"])
@roles_required("student", "mentor")
def list_messages(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    denied = _deny_unless_active_pair(relationship, user)
    if denied:
        return denied

    page, per_page = get_pagination()
    query = (
        Message.query
        .filter_by(relationship_id=relationship.id)
        .order_by(Message.sent_at.asc(), Message.id.asc())
    )
    items, meta = paginate_query(query, page, per_page)

    return success(
        data={
            "messages": [_serialize(item) for item in items],
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/messages (API-035)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/messages", methods=["POST"])
@roles_required("student", "mentor")
def send_message(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    denied = _deny_unless_active_pair(relationship, user)
    if denied:
        return denied

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    body = str(data.get("body") or data.get("message") or "").strip()

    if not body:
        return error("Message body is required.", 400)

    if len(body) > 2000:
        return error("Message body cannot exceed 2000 characters.", 400)

    message = Message(
        relationship_id=relationship.id,
        sender_id=user.id,
        body=body,
        sent_at=datetime.now(timezone.utc),
    )

    db.session.add(message)
    db.session.commit()

    return success(
        data={"message": _serialize(message)},
        message="Message sent.",
        status=201,
    )


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/messages/read (API-063)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/messages/read", methods=["POST"])
@roles_required("student", "mentor")
def mark_messages_read(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    denied = _deny_unless_active_pair(relationship, user)
    if denied:
        return denied

    now = datetime.now(timezone.utc)
    unread_messages = (
        Message.query
        .filter_by(relationship_id=relationship.id)
        .filter(Message.sender_id != user.id, Message.read_at.is_(None))
        .all()
    )

    for msg in unread_messages:
        msg.read_at = now

    db.session.commit()

    return success(
        data={
            "relationship_id": str(relationship.id),
            "marked_read_count": len(unread_messages),
            "read_at": now.isoformat(),
        },
        message=f"{len(unread_messages)} message(s) marked as read.",
    )
