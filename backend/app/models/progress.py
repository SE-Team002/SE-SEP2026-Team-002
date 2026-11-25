"""Goal progress and milestone updates for an active mentorship."""

import uuid
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import UUID

from app.extensions import db


class ProgressUpdate(db.Model):
    __tablename__ = "progress_updates"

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

    goal_title = db.Column(db.String(255), nullable=False, default="Mentorship Progress Report")
    milestone = db.Column(db.String(255))
    notes = db.Column(db.Text)
    progress_percent = db.Column(db.Integer, nullable=False, default=0)
    task_completed = db.Column(db.Boolean, nullable=False, default=False)
    overall_progress = db.Column(db.String(32))
    goals_achieved = db.Column(db.Text)
    recommendation = db.Column(db.Text)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    relationship = db.relationship(
        "MentorshipRelationship",
        backref=db.backref("progress_updates", cascade="all, delete-orphan"),
    )

    def to_dict(self):
        return {
            "id": str(self.id),
            "relationship_id": str(self.relationship_id),
            "goal_title": self.goal_title,
            "milestone": self.milestone,
            "notes": self.notes,
            "progress_percent": self.progress_percent,
            "task_completed": bool(self.task_completed),
            "overall_progress": self.overall_progress,
            "goals_achieved": self.goals_achieved,
            "recommendation": self.recommendation,
            "created_by": str(self.created_by) if self.created_by else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
