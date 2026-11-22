"""Mentorship session records (scheduling and independent attendance)."""

import uuid
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import UUID

from app.extensions import db


class MentorshipSession(db.Model):
    __tablename__ = "mentorship_sessions"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    relationship_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("mentorship_relationships.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    topic = db.Column(db.String(255), nullable=False)
    notes = db.Column(db.Text)
    scheduled_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    duration_minutes = db.Column(db.Integer, nullable=False, default=30)

    status = db.Column(
        db.Enum(
            "scheduled",
            "completed",
            "cancelled",
            "no_show",
            name="session_status_enum",
        ),
        nullable=False,
        default="scheduled",
        index=True,
    )

    mentor_confirmed = db.Column(db.Boolean, nullable=False, default=False)
    student_confirmed = db.Column(db.Boolean, nullable=False, default=False)
    mentor_feedback = db.Column(db.Text)
    mentor_confirmed_at = db.Column(db.DateTime(timezone=True))
    student_confirmed_at = db.Column(db.DateTime(timezone=True))
    completed_at = db.Column(db.DateTime(timezone=True))
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    relationship = db.relationship(
        "MentorshipRelationship",
        backref=db.backref("sessions", cascade="all, delete-orphan"),
    )

    def to_dict(self):
        return {
            "id": str(self.id),
            "relationship_id": str(self.relationship_id),
            "topic": self.topic,
            "notes": self.notes,
            "scheduled_at": self.scheduled_at.isoformat() if self.scheduled_at else None,
            "duration_minutes": self.duration_minutes,
            "status": self.status.value if hasattr(self.status, "value") else self.status,
            "mentor_confirmed": bool(self.mentor_confirmed),
            "student_confirmed": bool(self.student_confirmed),
            "mentor_feedback": self.mentor_feedback,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "created_by": str(self.created_by) if self.created_by else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
