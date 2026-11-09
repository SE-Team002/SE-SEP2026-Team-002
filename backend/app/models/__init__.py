"""
Models package exports.
All models are imported here so Flask-Migrate / Alembic can discover them.
"""
from app.models.user import User
from app.models.mentor import MentorProfile
from app.models.student import StudentProfile
from app.models.relationship import (
    MentorshipRequest,
    MentorshipRelationship,
    Activity,
    ReallotmentRequest
)

__all__ = [
    'User',
    'MentorProfile',
    'StudentProfile',
    'MentorshipRequest',
    'MentorshipRelationship',
    'Activity',
    'ReallotmentRequest'
]

