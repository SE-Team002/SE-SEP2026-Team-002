"""Mentorship lifecycle endpoints (allotment inbox, accept, reject, close)."""

from datetime import datetime, timezone

from flask import request

from app.api import api_bp
from app.extensions import db, limiter
from app.services.report_packs import student_summary_pack
from app.models.relationship import MentorshipRelationship, ReallotmentRequest
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.mentorship import (
    cancel_open_sessions,
    mentor_brief,
    relationship_brief,
    session_brief,
    student_brief,
)
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import current_role, current_user, enum_value, roles_required
from app.utils.responses import error, success
from app.utils.validation import get_pagination, json_body, paginate_query


def _get_relationship(relationship_id):
    return db.session.get(MentorshipRelationship, relationship_id)


def _mentor_owned(relationship, user):
    return str(relationship.mentor_id) == str(user.id)


def _student_profile(user_id):
    student = db.session.get(User, user_id)
    return student, getattr(student, "student_profile", None) if student else None


def _mentor_profile(user):
    return getattr(user, "mentor_profile", None)


# ----------------------------------------------------------
# GET /api/v1/students/me/mentorship
# ----------------------------------------------------------

@api_bp.route("/students/me/mentorship", methods=["GET"])
@roles_required("student")
def student_active_mentorship():
    user = current_user()

    relationship = (
        MentorshipRelationship.query
        .filter_by(student_id=user.id, status="active")
        .order_by(MentorshipRelationship.started_at.desc())
        .first()
    )

    if relationship is None:
        pending = (
            MentorshipRelationship.query
            .filter_by(student_id=user.id, status="pending")
            .order_by(MentorshipRelationship.started_at.desc())
            .first()
        )
        pending_mentor = (
            db.session.get(User, pending.mentor_id) if pending is not None else None
        )
        return success(
            data={
                "mentorship": None,
                "pending_allotment": relationship_brief(pending, include_meeting_link=True) if pending else None,
                "pending_mentor": mentor_brief(pending_mentor) if pending_mentor else None,
            },
            message="No active mentorship assigned yet.",
        )

    mentor = db.session.get(User, relationship.mentor_id)
    sessions = (
        MentorshipSession.query
        .filter_by(relationship_id=relationship.id)
        .order_by(MentorshipSession.scheduled_at.asc())
        .all()
    )

    return success(
        data={
            "mentorship": relationship_brief(relationship, include_meeting_link=True),
            "mentor": mentor_brief(mentor),
            "sessions": [session_brief(session, include_meeting_link=True) for session in sessions],
        }
    )


@api_bp.route("/students/me/mentorship-summary", methods=["GET"])
@limiter.limit("8 per minute")
@roles_required("student")
def student_mentorship_summary():
    """Return this student's mentoring summary for a branded download."""
    return success(data=student_summary_pack(current_user()))


# ----------------------------------------------------------
# GET /api/v1/mentors/me/allotments
# ----------------------------------------------------------

@api_bp.route("/mentors/me/allotments", methods=["GET"])
@roles_required("mentor")
def mentor_allotments():
    user = current_user()
    page, per_page = get_pagination()

    status = (request.args.get("status") or "").strip().lower()

    query = MentorshipRelationship.query.filter_by(mentor_id=user.id)

    if status and status != "all":
        if status not in {"pending", "active", "completed", "cancelled", "paused"}:
            return error(
                "Invalid status filter.",
                400,
                allowed_statuses=["pending", "active", "completed", "cancelled", "paused", "all"],
            )
        query = query.filter_by(status=status)
    else:
        query = query.filter(
            MentorshipRelationship.status.in_(["pending", "active"])
        )

    query = query.order_by(MentorshipRelationship.started_at.desc())
    items, meta = paginate_query(query, page, per_page)

    # Students who asked for this mentor in an approved reallotment request.
    requested_by = {
        str(student_id)
        for (student_id,) in db.session.query(ReallotmentRequest.student_id)
        .filter(
            ReallotmentRequest.preferred_mentor_id == user.id,
            ReallotmentRequest.status == "approved_reallotted",
        )
        .all()
    }

    results = []
    for relationship in items:
        student = db.session.get(User, relationship.student_id)
        results.append(
            {
                "relationship": relationship_brief(relationship, include_meeting_link=True),
                "student": student_brief(student),
                "requested_by_student": str(relationship.student_id) in requested_by,
            }
        )

    return success(data={"allotments": results, "pagination": meta})


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/accept
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/accept", methods=["POST"])
@roles_required("mentor")
def accept_mentorship(relationship_id):
    user = current_user()
    relationship = _get_relationship(relationship_id)

    if relationship is None:
        return error("Mentorship allotment not found.", 404)

    if not _mentor_owned(relationship, user):
        return error("Only the assigned mentor can accept this allotment.", 403)

    status = enum_value(relationship.status)
    if status == "active":
        student = db.session.get(User, relationship.student_id)
        return success(
            data={
                "relationship": relationship_brief(relationship, include_meeting_link=True),
                "student": student_brief(student),
            },
            message="Allotment was already accepted.",
        )

    if status != "pending":
        return error(
            "Only pending allotments can be accepted.",
            409,
            current_status=status,
        )

    profile = _mentor_profile(user)
    if profile is None:
        return error("Complete your mentor profile before accepting allotments.", 400)

    active = profile.active_mentee_count or 0
    capacity = profile.max_mentees or 0
    if active >= capacity:
        return error("Mentor capacity has been reached.", 409, capacity=capacity, active_mentees=active)

    other_active = (
        MentorshipRelationship.query
        .filter_by(student_id=relationship.student_id, status="active")
        .first()
    )
    if other_active is not None:
        return error("The student already has an active mentorship.", 409)

    relationship.status = "active"
    relationship.started_at = datetime.now(timezone.utc)
    relationship.ended_at = None
    relationship.end_reason = None

    profile.active_mentee_count = active + 1

    student, student_profile = _student_profile(relationship.student_id)
    if student_profile is not None:
        student_profile.has_active_mentor = True

    record_audit(
        "mentorship.accept",
        actor=user,
        entity_type="mentorship_relationship",
        entity_id=relationship.id,
        details={
            "student_id": str(relationship.student_id),
            "mentor_id": str(relationship.mentor_id),
        },
    )
    notifications.on_allotment_accepted(relationship)

    db.session.commit()

    return success(
        data={
            "relationship": relationship_brief(relationship, include_meeting_link=True),
            "student": student_brief(student),
        },
        message="Mentorship accepted.",
    )


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/reject
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/reject", methods=["POST"])
@roles_required("mentor")
def reject_mentorship(relationship_id):
    user = current_user()
    relationship = _get_relationship(relationship_id)

    if relationship is None:
        return error("Mentorship allotment not found.", 404)

    if not _mentor_owned(relationship, user):
        return error("Only the assigned mentor can reject this allotment.", 403)

    status = enum_value(relationship.status)
    if status != "pending":
        return error(
            "Only pending allotments can be rejected.",
            409,
            current_status=status,
        )

    data = json_body() or {}
    reason = str(data.get("reason") or data.get("rejection_reason") or "").strip()

    if not reason:
        return error("A rejection reason is required.", 400)

    if len(reason) > 2000:
        return error("Rejection reason cannot exceed 2000 characters.", 400)

    relationship.status = "cancelled"
    relationship.rejection_reason = reason
    relationship.end_reason = "rejected"
    relationship.ended_at = datetime.now(timezone.utc)

    record_audit(
        "mentorship.reject",
        actor=user,
        entity_type="mentorship_relationship",
        entity_id=relationship.id,
        details={
            "student_id": str(relationship.student_id),
            "mentor_id": str(relationship.mentor_id),
            "reason_category": data.get("reason_category"),
        },
    )
    notifications.on_allotment_rejected(relationship)

    db.session.commit()

    return success(
        data={
            "relationship": relationship_brief(relationship, include_meeting_link=True),
            "requeue": True,
        },
        message="Allotment rejected. The student is eligible for fresh allotment.",
    )


# ----------------------------------------------------------
# GET /api/v1/mentors/me/mentees
# ----------------------------------------------------------

@api_bp.route("/mentors/me/mentees", methods=["GET"])
@roles_required("mentor")
def mentor_mentees():
    user = current_user()
    page, per_page = get_pagination()

    query = (
        MentorshipRelationship.query
        .filter_by(mentor_id=user.id, status="active")
        .order_by(MentorshipRelationship.started_at.desc())
    )
    items, meta = paginate_query(query, page, per_page)

    results = []
    for relationship in items:
        student = db.session.get(User, relationship.student_id)
        # Cancelled / no-show sessions are not part of the "x of y" progress.
        total_sessions = MentorshipSession.query.filter(
            MentorshipSession.relationship_id == relationship.id,
            MentorshipSession.status.notin_(["cancelled", "no_show"]),
        ).count()
        completed_sessions = MentorshipSession.query.filter_by(
            relationship_id=relationship.id,
            status="completed",
        ).count()

        results.append(
            {
                "relationship": relationship_brief(relationship, include_meeting_link=True),
                "student": student_brief(student),
                "connection_status": enum_value(relationship.status),
                "session_summary": {
                    "total": total_sessions,
                    "completed": completed_sessions,
                },
            }
        )

    return success(data={"mentees": results, "pagination": meta})


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/close
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/close", methods=["POST"])
@roles_required("mentor", "admin")
def close_mentorship(relationship_id):
    user = current_user()
    role = current_role()
    relationship = _get_relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    if role == "mentor" and not _mentor_owned(relationship, user):
        return error("Only the assigned mentor can close this mentorship.", 403)

    status = enum_value(relationship.status)
    if status != "active":
        return error(
            "Only active mentorships can be closed.",
            409,
            current_status=status,
        )

    data = json_body() or {}
    reason = str(data.get("reason") or data.get("end_reason") or "").strip()

    if not reason:
        return error("A close reason is required.", 400)

    if len(reason) > 255:
        return error("Close reason cannot exceed 255 characters.", 400)

    relationship.status = "completed"
    relationship.ended_at = datetime.now(timezone.utc)
    relationship.end_reason = reason
    cancelled_sessions = cancel_open_sessions(relationship, "Cancelled because the mentorship was closed.")

    mentor = db.session.get(User, relationship.mentor_id)
    mentor_profile = _mentor_profile(mentor)
    if mentor_profile is not None:
        mentor_profile.active_mentee_count = max(
            (mentor_profile.active_mentee_count or 0) - 1,
            0,
        )

    _, student_profile = _student_profile(relationship.student_id)
    if student_profile is not None:
        student_profile.has_active_mentor = False

    record_audit(
        "mentorship.close",
        actor=user,
        actor_role=role,
        entity_type="mentorship_relationship",
        entity_id=relationship.id,
        details={
            "student_id": str(relationship.student_id),
            "mentor_id": str(relationship.mentor_id),
            "reason": reason,
            "cancelled_session_ids": [str(s.id) for s in cancelled_sessions],
        },
    )
    notifications.on_mentorship_closed(relationship, role, reason)

    db.session.commit()

    return success(
        data={"relationship": relationship_brief(relationship)},
        message="Mentorship closed.",
    )
