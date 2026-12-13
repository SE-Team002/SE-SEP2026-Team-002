"""
User model representing system accounts (Student, Mentor, Administrator).
Follows Section 8 of the MentorLink Technical Execution Plan.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from app.extensions import db


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    display_name = db.Column(db.String(150), nullable=False)
    role = db.Column(
        db.Enum('student', 'mentor', 'admin', name='user_role_enum'),
        nullable=False,
        default='student',
        index=True
    )
    account_status = db.Column(
        db.Enum('active', 'pending_approval', 'suspended', 'deactivated', name='account_status_enum'),
        nullable=False,
        default='active'
    )
    # Send notification emails (the in-app bell is always on).
    email_notifications = db.Column(db.Boolean, nullable=False, default=True, server_default=db.true())
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    student_profile = db.relationship('StudentProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    mentor_profile = db.relationship('MentorProfile', backref='user', uselist=False, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': str(self.id),
            'email': self.email,
            'display_name': self.display_name,
            'role': self.role,
            'account_status': self.account_status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

