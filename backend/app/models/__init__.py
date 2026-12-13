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
from app.models.reference import ReferenceValue
from app.models.session import MentorshipSession
from app.models.session_plan import SessionPlanEdit
from app.models.progress import ProgressUpdate
from app.models.message import Message
from app.models.audit import AuditLog
from app.models.token_blocklist import TokenBlocklist
from app.models.notification import Notification

__all__ = [
    'User',
    'MentorProfile',
    'StudentProfile',
    'MentorshipRequest',
    'MentorshipRelationship',
    'Activity',
    'ReallotmentRequest',
    'ReferenceValue',
    'MentorshipSession',
    'SessionPlanEdit',
    'ProgressUpdate',
    'Message',
    'AuditLog',
    'TokenBlocklist',
    'Notification',
]
