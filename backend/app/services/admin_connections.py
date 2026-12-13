"""Admin view of mentorship connections and their health."""

from sqlalchemy import func
from sqlalchemy.orm import aliased

from app.extensions import db
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.admin_common import RELATIONSHIP_STATUSES, AdminError, session_counts
from app.services.mentorship import mentor_brief, relationship_brief, student_brief
from app.utils.auth import enum_value
from app.utils.validation import paginate_query


def connection_health():
    """Count of relationships per status, with zeros for unused statuses."""
    counts = {
        enum_value(key): count
        for key, count in db.session.query(
            MentorshipRelationship.status, func.count(MentorshipRelationship.id)
        ).group_by(MentorshipRelationship.status)
    }
    return {key: counts.get(key, 0) for key in RELATIONSHIP_STATUSES}


def _connection_row(relationship):
    student = db.session.get(User, relationship.student_id)
    mentor = db.session.get(User, relationship.mentor_id)
    last_session = (
        MentorshipSession.query
        .filter_by(relationship_id=relationship.id)
        .order_by(MentorshipSession.scheduled_at.desc())
        .first()
    )
    return {
        "relationship": relationship_brief(relationship),
        "student": student_brief(student),
        "mentor": mentor_brief(mentor),
        "session_summary": session_counts(relationship.id),
        "last_session_at": (
            last_session.scheduled_at.isoformat()
            if last_session and last_session.scheduled_at
            else None
        ),
    }


def list_connections(status, search, page, per_page):
    if status and status not in RELATIONSHIP_STATUSES | {"all"}:
        raise AdminError("Invalid status filter.")

    query = MentorshipRelationship.query
    if status and status != "all":
        query = query.filter_by(status=status)
    if search:
        like = f"%{search}%"
        student_user = aliased(User)
        mentor_user = aliased(User)
        query = (
            query.join(student_user, student_user.id == MentorshipRelationship.student_id)
            .join(mentor_user, mentor_user.id == MentorshipRelationship.mentor_id)
            .filter(db.or_(
                student_user.display_name.ilike(like),
                student_user.email.ilike(like),
                mentor_user.display_name.ilike(like),
                mentor_user.email.ilike(like),
            ))
        )

    relationships, meta = paginate_query(
        query.order_by(MentorshipRelationship.started_at.desc()), page, per_page
    )
    return {
        "connections": [_connection_row(rel) for rel in relationships],
        "connection_health": connection_health(),
        "pagination": meta,
    }
