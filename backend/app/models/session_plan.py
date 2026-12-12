"""Mentor edits to AI-suggested session plan items.

The session plan itself is computed on every request (see
``app.services.session_planner``). When a mentor changes a suggestion's
title, objective or duration, the change is stored here against the item's
stable key (for example ``focus:docker``) and applied on top of the fresh plan,
so it survives page reloads and is visible to the student. A mentor can also
remove a suggestion (``dismissed``) and bring it back later.
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import UUID

from app.extensions import db


class SessionPlanEdit(db.Model):
    __tablename__ = "session_plan_edits"
    __table_args__ = (
        db.UniqueConstraint("relationship_id", "item_key", name="uq_session_plan_edit_item"),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    relationship_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("mentorship_relationships.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_key = db.Column(db.String(160), nullable=False)
    title = db.Column(db.String(200))
    objective = db.Column(db.Text)
    duration_minutes = db.Column(db.Integer)
    # True when the mentor removed this suggestion from the plan (reversible).
    dismissed = db.Column(db.Boolean, nullable=False, default=False, server_default=db.false())
    updated_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="SET NULL"),
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
