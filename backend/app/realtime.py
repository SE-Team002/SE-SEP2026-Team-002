"""
Real-time chat over Socket.IO.

Clients connect with ``auth={"token": <access token>}``, then emit
``join`` with ``{"relationship_id": ...}``. Only the two members of an active
mentorship may join its room. New messages are pushed as ``message:new``.
"""

import uuid

from flask import request
from flask_jwt_extended import decode_token
from flask_socketio import emit, join_room, leave_room

from app.extensions import db, socketio
from app.models.relationship import MentorshipRelationship
from app.models.token_blocklist import TokenBlocklist
from app.models.user import User
from app.services.mentorship import pair_role
from app.utils.auth import enum_value

# Socket session id -> user id, filled on a successful connect.
_connected_users = {}


def room_for(relationship_id):
    return f"mentorship:{relationship_id}"


def _user_from_token(token):
    try:
        claims = decode_token(str(token or ""))
    except Exception:
        return None
    if claims.get("type") != "access":
        return None
    if TokenBlocklist.query.filter_by(jti=claims.get("jti")).first() is not None:
        return None
    try:
        user = db.session.get(User, uuid.UUID(str(claims.get("sub"))))
    except (TypeError, ValueError):
        return None
    if user is None or (
        enum_value(user.account_status) != "active"
        and not (enum_value(user.role) == "mentor" and enum_value(user.account_status) == "pending_approval")
    ):
        return None
    if enum_value(user.role) not in {"student", "mentor"}:
        return None
    return user


@socketio.on("connect")
def handle_connect(auth=None):
    token = (auth or {}).get("token") if isinstance(auth, dict) else None
    user = _user_from_token(token)
    if user is None:
        # Rejecting raises ConnectionRefusedError on the client side.
        return False
    _connected_users[request.sid] = str(user.id)
    return True


@socketio.on("disconnect")
def handle_disconnect(*_args):
    _connected_users.pop(request.sid, None)


def _parse_relationship(data):
    raw = (data or {}).get("relationship_id") if isinstance(data, dict) else None
    try:
        return uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return None


@socketio.on("join")
def handle_join(data):
    user_id = _connected_users.get(request.sid)
    relationship_id = _parse_relationship(data)
    if user_id is None or relationship_id is None:
        return {"ok": False, "error": "invalid_request"}

    relationship = db.session.get(MentorshipRelationship, relationship_id)
    if relationship is None or pair_role(relationship, user_id) is None:
        return {"ok": False, "error": "forbidden"}
    if str(relationship.status) != "active":
        return {"ok": False, "error": "inactive"}

    join_room(room_for(relationship_id))
    return {"ok": True}


@socketio.on("leave")
def handle_leave(data):
    relationship_id = _parse_relationship(data)
    if relationship_id is not None:
        leave_room(room_for(relationship_id))
    return {"ok": True}


def broadcast_new_message(relationship_id, payload):
    """Push a serialized message to everyone in the mentorship room."""
    socketio.emit("message:new", payload, to=room_for(relationship_id))


__all__ = ["broadcast_new_message", "emit", "room_for"]
