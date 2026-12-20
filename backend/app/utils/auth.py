"""Authentication and role-based access helpers."""

import uuid
from functools import wraps

from flask import g
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required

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


# A mentor who signed up and awaits admin approval gets an onboarding-scoped
# token. Endpoints they need to fill in their profile opt in with
# ``@roles_required(..., allowed_statuses=ONBOARDING_STATUSES)``.
ONBOARDING_SCOPE = "onboarding"
ONBOARDING_STATUSES = ("active", "pending_approval")


def roles_required(*roles, allowed_statuses=None):
    """
    Require a valid JWT and optionally restrict access to roles.

    By default only active accounts are allowed. Onboarding endpoints can
    opt into ``pending_approval`` with ``allowed_statuses``; those requests
    must also carry an onboarding-scoped access token.
    """
    allowed = {str(role).lower() for role in roles}
    statuses = (
        {str(status).lower() for status in allowed_statuses}
        if allowed_statuses is not None
        else {"active"}
    )

    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user = load_current_user()
            if user is None:
                return error("User account not found.", 401)

            role = enum_value(user.role)
            account_status = enum_value(user.account_status)

            mentor_pending_allowed = (
                role == "mentor"
                and account_status == "pending_approval"
                and (allowed_statuses is None or "pending_approval" in statuses)
            )

            if account_status not in statuses and not mentor_pending_allowed:
                return error(
                    "Account is not active.",
                    403,
                    account_status=account_status,
                )

            if (
                account_status != "active"
                and not mentor_pending_allowed
                and get_jwt().get("access_scope") != ONBOARDING_SCOPE
            ):
                return error(
                    "This token only allows onboarding.",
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
