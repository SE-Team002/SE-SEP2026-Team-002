"""Spark chat for the signed-in student or mentor."""

import uuid as _uuid

from flask import current_app, request

from app.api import api_bp
from app.services.ai_client import is_configured
from app.services.assistant import (
    build_context,
    complete_chat,
    mentions_other_student,
    other_student_names,
    resolve_relationship,
)
from app.services.spark_cache import publish_dossier
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.validation import json_body


@api_bp.route("/assistant/chat", methods=["POST"])
@roles_required("student", "mentor")
def assistant_chat():
    """Answer one short question using this mentorship's radar, transcript, and report."""
    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        return error("message is required.", 400)
    if len(message.strip()) > 500:
        return error("message cannot exceed 500 characters.", 400)

    relationship_id = data.get("relationship_id")
    rel_uuid = None
    if relationship_id not in (None, ""):
        try:
            rel_uuid = _uuid.UUID(str(relationship_id))
        except (TypeError, ValueError):
            return error("relationship_id must be a valid UUID.", 400)

    history = data.get("history") or []
    if not isinstance(history, list):
        return error("history must be a list.", 400)

    user = current_user()
    relationship, message_error, status = resolve_relationship(user, rel_uuid)
    if message_error:
        return error(message_error, status)

    if not is_configured():
        return error("Spark is not available right now.", 503)

    context = build_context(user, relationship)
    if relationship is not None:
        context = publish_dossier(relationship.id, context)
        others = other_student_names(relationship)
        if mentions_other_student(message, others):
            student_name = context.get("student") or "this student"
            return success(
                data={"reply": f"This chat only covers {student_name}. I don't have anyone else's notes here."}
            )

    try:
        reply = complete_chat(context, message.strip(), history[:6])
    except Exception:
        current_app.logger.exception("Spark request failed")
        return error("Spark could not answer just now. Try again in a moment.", 502)

    return success(data={"reply": reply})
