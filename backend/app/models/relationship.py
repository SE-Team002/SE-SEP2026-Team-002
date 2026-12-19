"""
Mentorship relationships, requests, activities, and reallotments.
Follows the Technical Execution Plan (Sections 7.3, 7.4, 8) and Milestone 2 Deliverables.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from app.extensions import db


class MentorshipRequest(db.Model):
    __tablename__ = 'mentorship_requests'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    mentor_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    
    request_summary = db.Column(db.Text, nullable=False)
    requested_topics = db.Column(db.JSON, default=list)
    requested_skills = db.Column(db.JSON, default=list)
    career_goal = db.Column(db.Text)
    expected_outcome = db.Column(db.Text)
    mentor_response = db.Column(db.Text)
    mentor_decided_at = db.Column(db.DateTime(timezone=True))
    admin_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'))
    admin_notes = db.Column(db.Text)
    admin_decided_at = db.Column(db.DateTime(timezone=True))
    status = db.Column(
        db.Enum('draft', 'submitted', 'accepted', 'declined', 'cancelled', name='request_status_enum'),
        nullable=False,
        default='submitted'
    )
    submitted_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    decision_at = db.Column(db.DateTime(timezone=True))


class MentorshipRelationship(db.Model):
    __tablename__ = 'mentorship_relationships'
    __table_args__ = (
        db.Index(
            'uq_active_student_mentorship',
            'student_id',
            unique=True,
            sqlite_where=db.text("status = 'active'"),
            postgresql_where=db.text("status = 'active'"),
        ),
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = db.Column(UUID(as_uuid=True), db.ForeignKey('mentorship_requests.id', ondelete='SET NULL'))
    student_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    mentor_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    
    status = db.Column(
        db.Enum('pending', 'active', 'paused', 'completed', 'cancelled', name='relationship_status_enum'),
        nullable=False,
        default='active'
    )
    started_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    ended_at = db.Column(db.DateTime(timezone=True))
    end_reason = db.Column(db.String(255))
    rejection_reason = db.Column(db.Text)
    # Mentor chooses whether this student sees the skill bridge on their dashboard.
    skill_bridge_shared = db.Column(db.Boolean, nullable=False, default=False, server_default='0')
    # One video-call link the mentor sets for every session of this pair.
    # Only the two members ever receive it (never admins or reports).
    meeting_link = db.Column(db.String(500))

    activities = db.relationship('Activity', backref='relationship', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': str(self.id),
            'request_id': str(self.request_id) if self.request_id else None,
            'student_id': str(self.student_id),
            'mentor_id': str(self.mentor_id),
            'status': self.status.value if hasattr(self.status, 'value') else self.status,
            'started_at': self.started_at.isoformat() if self.started_at else None,
            'ended_at': self.ended_at.isoformat() if self.ended_at else None,
            'end_reason': self.end_reason,
            'rejection_reason': self.rejection_reason,
            'skill_bridge_shared': bool(self.skill_bridge_shared),
        }


class Activity(db.Model):
    __tablename__ = 'activities'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    relationship_id = db.Column(UUID(as_uuid=True), db.ForeignKey('mentorship_relationships.id', ondelete='CASCADE'), nullable=False)
    activity_type = db.Column(db.String(50), default='meeting')
    occurred_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    duration_minutes = db.Column(db.Integer, default=30)
    topic_summary = db.Column(db.Text, nullable=False)
    action_items = db.Column(db.JSON, default=list)
    created_by = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)


class ReallotmentRequest(db.Model):
    """Admin-mediated reallotment protocol (citing reasons) from Milestone 2."""
    __tablename__ = 'reallotment_requests'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    current_mentor_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    reason_category = db.Column(db.String(100), nullable=False)  # e.g. mentor_unresponsive, domain_pivot
    detailed_justification = db.Column(db.Text, nullable=False)
    # Optional mentor the student would like next; the admin decides whether to use it.
    preferred_mentor_id = db.Column(
        UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True
    )
    status = db.Column(
        db.Enum('pending_review', 'approved_reallotted', 'declined', name='reallotment_status_enum'),
        default='pending_review'
    )
    admin_notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    resolved_at = db.Column(db.DateTime(timezone=True))

