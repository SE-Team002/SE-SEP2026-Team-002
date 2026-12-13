"""Private mentorship messages (pair members only)."""

import uuid
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import UUID

from app.extensions import db


class Message(db.Model):
    __tablename__ = "messages"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    relationship_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("mentorship_relationships.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sender_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    body = db.Column(db.Text, nullable=False, default="")
    attachment_url = db.Column(db.String(500))
    attachment_name = db.Column(db.String(255))
    file_type = db.Column(db.String(100))
    file_size = db.Column(db.Integer)
    sent_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
    read_at = db.Column(db.DateTime(timezone=True))

    relationship = db.relationship(
        "MentorshipRelationship",
        backref=db.backref("messages", cascade="all, delete-orphan"),
    )

    def to_dict(self):
        return {
            "id": str(self.id),
            "relationship_id": str(self.relationship_id),
            "sender_id": str(self.sender_id),
            "body": self.body,
            "attachment_url": self.attachment_url,
            "attachment_name": self.attachment_name,
            "file_type": self.file_type,
            "file_size": self.file_size,
            "sent_at": self.sent_at.isoformat() if self.sent_at else None,
            "read_at": self.read_at.isoformat() if self.read_at else None,
        }
