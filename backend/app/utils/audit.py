"""Audit trail helper.

Sensitive actions append an immutable row to ``audit_logs``. The caller is
responsible for committing the surrounding transaction.
"""

from flask import has_request_context, request

from app.extensions import db
from app.models.audit import AuditLog
from app.utils.auth import enum_value


def record_audit(
    action,
    actor=None,
    actor_role=None,
    entity_type=None,
    entity_id=None,
    outcome="success",
    details=None,
):
    """Queue an audit log row on the current session.

    Failures are swallowed so an audit problem can never break the business
    operation that triggered it.
    """
    try:
        resolved_role = actor_role
        if resolved_role is None and actor is not None:
            raw_role = getattr(actor, "role", None)
            resolved_role = enum_value(raw_role) if raw_role is not None else None

        entry = AuditLog(
            actor_id=getattr(actor, "id", None),
            actor_role=resolved_role,
            action=str(action)[:100],
            entity_type=str(entity_type)[:50] if entity_type else None,
            entity_id=str(entity_id)[:100] if entity_id is not None else None,
            outcome=str(outcome)[:20],
            details=details or {},
            ip_address=request.remote_addr if has_request_context() else None,
        )
        db.session.add(entry)
    except Exception:
        # Never allow audit logging to break the request.
        pass
