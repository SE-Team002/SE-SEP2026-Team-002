"""Private mentorship messaging (pair members only, never admins)."""

from datetime import datetime, timezone

from flask import request, send_from_directory

from app.api import api_bp
from app.extensions import db
from app.models.message import Message
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.user import User
from app.realtime import broadcast_new_message
from app.services.mentorship import message_brief, pair_role, user_brief
from app.utils.auth import current_role, current_user, roles_required
from app.utils.responses import error, success
from app.utils.uploads import CHAT_ALLOWED_EXTENSIONS, save_uploaded_file, upload_root
from app.utils.validation import (
    get_pagination,
    json_body,
    paginate_query,
    pagination_meta,
    parse_datetime,
    parse_uuid,
)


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
    query = Message.query.filter_by(relationship_id=relationship.id)

    # ?since=<iso> returns only messages sent after that instant (chat polling).
    since_raw = request.args.get("since")
    if since_raw:
        try:
            since = parse_datetime(since_raw)
        except (TypeError, ValueError):
            return error("since must be an ISO-8601 datetime.", 400)
        query = query.filter(Message.sent_at > since)

    # ?latest=true returns the newest page (still oldest-first within the page),
    # so a long conversation opens on its most recent messages.
    latest = str(request.args.get("latest", "")).lower() in {"1", "true", "yes"}
    if latest and not since_raw:
        total = query.count()
        newest = (
            query.order_by(Message.sent_at.desc(), Message.id.desc())
            .limit(per_page)
            .all()
        )
        items = list(reversed(newest))
        meta = pagination_meta(1, per_page, total)
    else:
        query = query.order_by(Message.sent_at.asc(), Message.id.asc())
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

    payload = _serialize(message)
    broadcast_new_message(relationship.id, payload)

    return success(
        data={"message": payload},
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


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/attachments
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/attachments", methods=["POST"])
@roles_required("student", "mentor")
def upload_chat_attachment(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    denied = _deny_unless_active_pair(relationship, user)
    if denied:
        return denied

    file_storage = request.files.get("file")
    meta, upload_err = save_uploaded_file(
        file_storage,
        scope="mentorships",
        owner_id=str(relationship.id),
        allowed_extensions=CHAT_ALLOWED_EXTENSIONS,
    )
    if upload_err:
        return error(upload_err, 400)

    caption = str(request.form.get("body") or request.form.get("message") or "").strip()
    if len(caption) > 2000:
        return error("Message body cannot exceed 2000 characters.", 400)

    message = Message(
        relationship_id=relationship.id,
        sender_id=user.id,
        body=caption or f"Shared file: {meta['original_name']}",
        attachment_url=meta["url"],
        attachment_name=meta["original_name"],
        file_type=meta["file_type"],
        file_size=meta["file_size"],
        sent_at=datetime.now(timezone.utc),
    )
    db.session.add(message)
    db.session.commit()

    payload = _serialize(message)
    broadcast_new_message(relationship.id, payload)

    return success(
        data={
            "message": payload,
            "attachment": meta,
        },
        message="Attachment uploaded and sent.",
        status=201,
    )


# ----------------------------------------------------------
# GET /api/v1/uploads/{scope}/{owner_id}/{filename}
# ----------------------------------------------------------

@api_bp.route("/uploads/<scope>/<owner_id>/<filename>", methods=["GET"])
@roles_required("student", "mentor", "admin")
def download_uploaded_file(scope, owner_id, filename):
    user = current_user()
    role = current_role()
    owner_uuid = parse_uuid(owner_id)
    if owner_uuid is None or "/" in filename or "\\" in filename or ".." in filename:
        return error("Invalid upload path.", 400)

    if scope == "mentorships":
        relationship = _relationship(owner_uuid)
        if relationship is None:
            return error("Mentorship not found.", 404)
        if pair_role(relationship, user.id) is None:
            return error("Only pair members can access chat attachments.", 403)
    elif scope == "resumes":
        allowed = str(user.id) == str(owner_uuid) or role == "admin"
        if not allowed and role == "mentor":
            has_request = (
                MentorshipRequest.query
                .filter_by(student_id=owner_uuid, mentor_id=user.id)
                .first()
            ) is not None
            has_rel = (
                MentorshipRelationship.query
                .filter_by(student_id=owner_uuid, mentor_id=user.id)
                .first()
            ) is not None
            allowed = has_request or has_rel
        if not allowed:
            return error("You do not have permission to view this resume.", 403)
    else:
        return error("File not found.", 404)

    target_dir = upload_root() / scope / str(owner_uuid)
    if not (target_dir / filename).is_file():
        return error("File not found.", 404)

    download = str(request.args.get("download", "")).lower() in {"1", "true", "yes"}
    return send_from_directory(str(target_dir), filename, as_attachment=download)
