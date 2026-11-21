"""Authentication and role-based access helpers."""

import uuid
from functools import wraps

from flask import g
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models.user import User
from app.utils.responses import error

ALLOWED_ROLES = {"student", "mentor", "admin"}


def enum_value(value):
    """Return an enum/column value as a lowercase string."""
    return (value.value if hasattr(value, "value") else str(value or "")).lower()


def load_current_user():
    """Load the User row for the current JWT identity."""
    identity = get_jwt_identity()
    try:
        user_id = uuid.UUID(str(identity))
    except (TypeError, ValueError, AttributeError):
        return None
    return db.session.get(User, user_id)


def roles_required(*roles):
    """
    Require a valid, active JWT and optionally restrict access to roles.

    ``@roles_required()`` allows any active authenticated user.
    """
    allowed = {str(role).lower() for role in roles}

    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user = load_current_user()
            if user is None:
                return error("User account not found.", 401)

            role = enum_value(user.role)
            account_status = enum_value(user.account_status)

            if account_status != "active":
                return error(
                    "Account is not active.",
                    403,
                    account_status=account_status,
                )

            if role not in ALLOWED_ROLES:
                return error(
                    "Account role is not permitted.",
                    403,
                    actual_role=role,
                )

            if allowed and role not in allowed:
                return error(
                    "You do not have permission to perform this action.",
                    403,
                    actual_role=role,
                    required_roles=sorted(allowed),
                )

            g.current_user = user
            g.current_role = role
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def current_user():
    """Return the User loaded by ``roles_required`` for this request."""
    return getattr(g, "current_user", None)


def current_role():
    """Return the role string loaded by ``roles_required``."""
    return getattr(g, "current_role", None)
