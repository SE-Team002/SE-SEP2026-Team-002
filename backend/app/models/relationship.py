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
    student_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    mentor_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    
    request_summary = db.Column(db.Text, nullable=False)
    requested_topics = db.Column(db.JSON, default=list)
    status = db.Column(
        db.Enum('draft', 'submitted', 'accepted', 'declined', 'cancelled', name='request_status_enum'),
        nullable=False,
        default='submitted'
    )
    submitted_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    decision_at = db.Column(db.DateTime(timezone=True))


class MentorshipRelationship(db.Model):
    __tablename__ = 'mentorship_relationships'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id = db.Column(UUID(as_uuid=True), db.ForeignKey('mentorship_requests.id', ondelete='SET NULL'))
    student_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    mentor_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    
    status = db.Column(
        db.Enum('active', 'paused', 'completed', 'cancelled', name='relationship_status_enum'),
        nullable=False,
        default='active'
    )
    started_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    ended_at = db.Column(db.DateTime(timezone=True))
    end_reason = db.Column(db.String(255))

    activities = db.relationship('Activity', backref='relationship', cascade='all, delete-orphan')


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
    status = db.Column(
        db.Enum('pending_review', 'approved_reallotted', 'declined', name='reallotment_status_enum'),
        default='pending_review'
    )
    admin_notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    resolved_at = db.Column(db.DateTime(timezone=True))

