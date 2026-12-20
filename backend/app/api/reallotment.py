"""Student reallotment requests and admin decisions."""

import uuid
from datetime import datetime, timezone

from flask import request

from app.api import api_bp
from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.relationship import (
    MentorshipRelationship,
    MentorshipRequest,
    ReallotmentRequest,
)
from app.models.user import User
from app.services.mentorship import (
    cancel_open_sessions,
    mentor_brief,
    pending_allotment_counts,
    relationship_brief,
    student_brief,
)
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import current_user, enum_value, roles_required
from app.utils.responses import error, success
from app.utils.validation import (
    get_pagination,
    iso,
    json_body,
    paginate_query,
)

REASON_CATEGORIES = [
    "mentor_unresponsive",
    "domain_pivot",
    "scheduling_conflict",
    "lost_contact",
    "other",
]


def _reserved_counts():
    """Mentor id -> slots already spoken for but not yet in active_mentee_count.

    That is open requests in the mentor's inbox plus pending allotments created
    by earlier reallotments. "accepted" requests are not counted because they
    are already in active_mentee_count.
    """
    request_rows = (
        db.session.query(MentorshipRequest.mentor_id, db.func.count(MentorshipRequest.id))
        .filter(MentorshipRequest.status == "submitted")
        .group_by(MentorshipRequest.mentor_id)
        .all()
    )
    reserved = {str(mid): cnt for mid, cnt in request_rows}
    for mid, cnt in pending_allotment_counts().items():
        reserved[mid] = reserved.get(mid, 0) + cnt
    return reserved


def _preferred_mentor_problem(mentor, current_mentor_id, reserved=None):
    """Why ``mentor`` cannot be allotted right now, or None if they can."""
    profile = getattr(mentor, "mentor_profile", None) if mentor is not None else None
    if (
        profile is None
        or enum_value(mentor.role) != "mentor"
        or enum_value(mentor.account_status) != "active"
        or not profile.is_verified
    ):
        return "The preferred mentor is not an active, verified mentor."
    if str(mentor.id) == str(current_mentor_id):
        return "The preferred mentor must be different from the current mentor."
    if not profile.is_available:
        return "The preferred mentor is not taking new mentees right now."
    if reserved is None:
        reserved = _reserved_counts()
    taken = (profile.active_mentee_count or 0) + reserved.get(str(mentor.id), 0)
    if taken >= (profile.max_mentees or 0):
        return "The preferred mentor has no free mentee slot right now."
    return None


def _request_brief(item):
    return {
        "id": str(item.id),
        "student_id": str(item.student_id),
        "current_mentor_id": str(item.current_mentor_id),
        "preferred_mentor_id": str(item.preferred_mentor_id) if item.preferred_mentor_id else None,
        "reason_category": item.reason_category,
        "detailed_justification": item.detailed_justification,
        "status": enum_value(item.status),
        "admin_notes": item.admin_notes,
        "created_at": iso(item.created_at),
        "resolved_at": iso(item.resolved_at),
    }


def _admin_brief(item):
    data = _request_brief(item)
    data["student"] = student_brief(db.session.get(User, item.student_id))
    data["current_mentor"] = mentor_brief(db.session.get(User, item.current_mentor_id))
    data["preferred_mentor"] = None
    if item.preferred_mentor_id:
        preferred = db.session.get(User, item.preferred_mentor_id)
        brief = mentor_brief(preferred)
        if brief is not None:
            profile = preferred.mentor_profile
            problem = (
                _preferred_mentor_problem(preferred, item.current_mentor_id)
                if enum_value(item.status) == "pending_review"
                else None
            )
            brief.update(
                {
                    "active_mentee_count": (profile.active_mentee_count or 0) if profile else 0,
                    "max_mentees": (profile.max_mentees or 0) if profile else 0,
                    "can_allot": problem is None,
                    "unavailable_reason": problem,
                }
            )
        data["preferred_mentor"] = brief
    return data


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/reallotment-requests (API-036)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/reallotment-requests", methods=["POST"])
@roles_required("student")
def create_reallotment_request(relationship_id):
    user = current_user()
    relationship = db.session.get(MentorshipRelationship, relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    if str(relationship.student_id) != str(user.id):
        return error("Only the student in this mentorship can request reallotment.", 403)

    if enum_value(relationship.status) != "active":
        return error("Reallotment can only be requested for an active mentorship.", 409)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    reason_category = str(data.get("reason_category") or "").strip().lower()
    if reason_category not in REASON_CATEGORIES:
        return error(
            "A valid reason_category is required.",
            400,
            allowed_categories=REASON_CATEGORIES,
        )

    justification = str(
        data.get("detailed_justification") or data.get("reason") or ""
    ).strip()

    if len(justification) < 10:
        return error("detailed_justification must be at least 10 characters.", 400)
    if len(justification) > 2000:
        return error("detailed_justification cannot exceed 2000 characters.", 400)

    preferred_mentor = None
    raw_preferred = str(data.get("preferred_mentor_id") or "").strip()
    if raw_preferred:
        try:
            preferred_mentor = db.session.get(User, uuid.UUID(raw_preferred))
        except ValueError:
            return error("preferred_mentor_id must be a valid mentor id.", 400)
        problem = _preferred_mentor_problem(preferred_mentor, relationship.mentor_id)
        if problem:
            return error(problem, 400)

    open_request = (
        ReallotmentRequest.query
        .filter_by(
            student_id=user.id,
            current_mentor_id=relationship.mentor_id,
            status="pending_review",
        )
        .first()
    )
    if open_request is not None:
        return error(
            "An open reallotment request already exists for this mentorship.",
            409,
            request_id=str(open_request.id),
        )

    item = ReallotmentRequest(
        student_id=user.id,
        current_mentor_id=relationship.mentor_id,
        reason_category=reason_category,
        detailed_justification=justification,
        preferred_mentor_id=preferred_mentor.id if preferred_mentor else None,
        status="pending_review",
    )

    db.session.add(item)
    db.session.flush()  # assign item.id before it is written to the audit log
    record_audit(
        "reallotment.request",
        actor=user,
        entity_type="reallotment_request",
        entity_id=item.id,
        details={
            "relationship_id": str(relationship.id),
            "reason_category": reason_category,
            "preferred_mentor_id": str(preferred_mentor.id) if preferred_mentor else None,
        },
    )
    notifications.on_reallotment_requested(user, relationship.mentor_id)
    db.session.commit()

    return success(
        data={"reallotment_request": _request_brief(item)},
        message="Reallotment request submitted for admin review.",
        status=201,
    )


# ----------------------------------------------------------
# GET /api/v1/admin/reallotment-requests (API-037)
# ----------------------------------------------------------

@api_bp.route("/admin/reallotment-requests", methods=["GET"])
@roles_required("admin")
def list_reallotment_requests():
    page, per_page = get_pagination()
    query = ReallotmentRequest.query

    status = (request.args.get("status") or "").strip().lower()
    if status and status != "all":
        if status not in {"pending_review", "approved_reallotted", "declined"}:
            return error("Invalid status filter.", 400)
        query = query.filter_by(status=status)

    query = query.order_by(ReallotmentRequest.created_at.desc())
    items, meta = paginate_query(query, page, per_page)

    return success(
        data={
            "reallotment_requests": [_admin_brief(item) for item in items],
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# POST /api/v1/admin/reallotment-requests/{id}/approve (API-038)
# ----------------------------------------------------------

@api_bp.route("/admin/reallotment-requests/<uuid:request_id>/approve", methods=["POST"])
@roles_required("admin")
def approve_reallotment(request_id):
    user = current_user()
    item = db.session.get(ReallotmentRequest, request_id)

    if item is None:
        return error("Reallotment request not found.", 404)

    if enum_value(item.status) != "pending_review":
        return error(
            "Only pending reallotment requests can be approved.",
            409,
            current_status=enum_value(item.status),
        )

    data = json_body() or {}
    admin_notes = str(data.get("admin_notes") or "").strip() or None
    use_preferred = data.get("use_preferred") is True

    relationship = (
        MentorshipRelationship.query
        .filter_by(
            student_id=item.student_id,
            mentor_id=item.current_mentor_id,
            status="active",
        )
        .first()
    )

    if relationship is None:
        return error("Active mentorship for this request was not found.", 409)

    reserved_counts = _reserved_counts()
    new_mentor = None

    if use_preferred:
        if not item.preferred_mentor_id:
            return error("This request has no preferred mentor.", 400)
        preferred = (
            User.query.filter(User.id == item.preferred_mentor_id).with_for_update().first()
        )
        problem = _preferred_mentor_problem(preferred, item.current_mentor_id, reserved_counts)
        if problem:
            return error(problem, 409)
        new_mentor = preferred
    else:
        candidates = (
            User.query
            .join(MentorProfile, MentorProfile.user_id == User.id)
            .filter(
                User.role == "mentor",
                User.account_status == "active",
                User.id != item.current_mentor_id,
                MentorProfile.is_available.is_(True),
                MentorProfile.is_verified.is_(True),
                MentorProfile.active_mentee_count < MentorProfile.max_mentees,
            )
            .order_by(MentorProfile.active_mentee_count.asc(), User.id.asc())
            .with_for_update()
            .all()
        )
        for candidate in candidates:
            m_prof = candidate.mentor_profile
            reserved = reserved_counts.get(str(candidate.id), 0)
            if (m_prof.active_mentee_count or 0) + reserved < (m_prof.max_mentees or 0):
                new_mentor = candidate
                break

    if new_mentor is None:
        return error("No available mentor is currently able to take a new mentee.", 409)

    now = datetime.now(timezone.utc)

    relationship.status = "completed"
    relationship.ended_at = now
    relationship.end_reason = "reallotment_approved"
    cancel_open_sessions(relationship, "Cancelled because the student was moved to a new mentor.")

    old_mentor = db.session.get(User, item.current_mentor_id)
    if old_mentor is not None and old_mentor.mentor_profile is not None:
        old_mentor.mentor_profile.active_mentee_count = max(
            (old_mentor.mentor_profile.active_mentee_count or 0) - 1,
            0,
        )

    student = db.session.get(User, item.student_id)
    if student is not None and student.student_profile is not None:
        student.student_profile.has_active_mentor = False

    new_relationship = MentorshipRelationship(
        student_id=item.student_id,
        mentor_id=new_mentor.id,
        status="pending",
        started_at=now,
    )
    db.session.add(new_relationship)
    db.session.flush()  # assign new_relationship.id for the audit log

    item.status = "approved_reallotted"
    item.admin_notes = admin_notes
    item.resolved_at = now

    record_audit(
        "reallotment.approve",
        actor=user,
        entity_type="reallotment_request",
        entity_id=item.id,
        details={
            "student_id": str(item.student_id),
            "old_mentor_id": str(item.current_mentor_id),
            "new_mentor_id": str(new_mentor.id),
            "used_preferred_mentor": use_preferred,
            "old_relationship_id": str(relationship.id),
            "new_relationship_id": str(new_relationship.id),
        },
    )
    notifications.on_reallotment_approved(item.student_id, item.current_mentor_id, new_mentor)

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return success(
        data={
            "reallotment_request": _request_brief(item),
            "closed_relationship": relationship_brief(relationship),
            "new_relationship": relationship_brief(new_relationship),
            "new_mentor": mentor_brief(new_mentor),
        },
        message="Reallotment approved and a fresh blind allotment was created.",
    )


# ----------------------------------------------------------
# POST /api/v1/admin/reallotment-requests/{id}/decline (API-039)
# ----------------------------------------------------------

@api_bp.route("/admin/reallotment-requests/<uuid:request_id>/decline", methods=["POST"])
@roles_required("admin")
def decline_reallotment(request_id):
    user = current_user()
    item = db.session.get(ReallotmentRequest, request_id)

    if item is None:
        return error("Reallotment request not found.", 404)

    if enum_value(item.status) != "pending_review":
        return error(
            "Only pending reallotment requests can be declined.",
            409,
            current_status=enum_value(item.status),
        )

    data = json_body() or {}
    admin_notes = str(
        data.get("admin_notes") or data.get("decision_note") or ""
    ).strip()

    if not admin_notes:
        return error("A decision note (admin_notes) is required.", 400)

    item.status = "declined"
    item.admin_notes = admin_notes
    item.resolved_at = datetime.now(timezone.utc)

    record_audit(
        "reallotment.decline",
        actor=user,
        entity_type="reallotment_request",
        entity_id=item.id,
        details={
            "student_id": str(item.student_id),
            "mentor_id": str(item.current_mentor_id),
        },
    )
    notifications.on_reallotment_declined(item.student_id, admin_notes)

    db.session.commit()

    return success(
        data={"reallotment_request": _request_brief(item)},
        message="Reallotment request declined; the existing mentorship is unchanged.",
    )
