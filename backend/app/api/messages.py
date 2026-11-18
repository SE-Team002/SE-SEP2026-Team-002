"""Private mentorship messaging (pair members only, never admins)."""

from app.api import api_bp
from app.extensions import db
from app.models.message import Message
from app.models.relationship import MentorshipRelationship
from app.models.user import User
from app.services.mentorship import message_brief, pair_role, user_brief
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.validation import get_pagination, paginate_query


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
