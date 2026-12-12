"""Student-led mentor discovery and admin-approved mentorship requests."""

import re

from datetime import datetime, timezone

from flask import request
from sqlalchemy import func

from app.api import api_bp
from app.extensions import db
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.user import User
from app.services.matching import score_student_mentor_pair
from app.services.mentorship import (
    mentor_brief,
    mentorship_request_brief,
    relationship_brief,
    student_brief,
)
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import current_user, enum_value, roles_required
from app.utils.responses import error, success
from app.utils.validation import (
    get_pagination,
    json_body,
    pagination_meta,
    parse_uuid,
)

FLOW_STATUSES = {"pending_mentor", "pending_admin", "approved", "rejected"}
_WORD_RE = re.compile(r"[a-z0-9+.#-]{2,}")


def _now():
    return datetime.now(timezone.utc)


def _paginate(items, page, per_page):
    return items[(page - 1) * per_page: page * per_page], pagination_meta(
        page,
        per_page,
        len(items),
    )


def _skills(value):
    if value is None:
        return []
    if not isinstance(value, list):
        return None

    cleaned = []
    for item in value:
        if not isinstance(item, str):
            return None
        item = item.strip()
        if not item:
            continue
        if len(item) > 100:
            return None
        if item not in cleaned:
            cleaned.append(item)
    return cleaned[:50]


def _student_open_request(mentor_id, student_id):
    return (
        MentorshipRequest.query
        .filter_by(student_id=student_id, mentor_id=mentor_id)
        .filter(MentorshipRequest.status.in_(["submitted", "accepted"]))
        .order_by(MentorshipRequest.submitted_at.desc())
        .first()
    )


def _student_relationship(student_id, status):
    return (
        MentorshipRelationship.query
        .filter_by(student_id=student_id, status=status)
        .order_by(MentorshipRelationship.started_at.desc())
        .first()
    )


def _tokenize_terms(values):
    terms = set()
    for val in values or []:
        if isinstance(val, str):
            for tok in _WORD_RE.findall(val.lower()):
                terms.add(tok)
    return terms


def _slot_matches(mentor_slot: str, preferred_slots: list) -> bool:
    """Match exact time-slot labels or coarse bucket names (weekends, weekdays_evening, etc.)."""
    ms = mentor_slot.lower().strip()
    is_weekend = any(d in ms for d in ("sat", "sun", "weekend"))
    is_weekday = any(d in ms for d in ("mon", "tue", "wed", "thu", "fri", "weekday"))
    is_evening = any(t in ms for t in ("17:", "18:", "19:", "20:", "21:", "evening"))
    is_morning = any(t in ms for t in ("08:", "09:", "10:", "11:", "morning"))

    for pref in preferred_slots:
        p = str(pref).lower().strip()
        if not p:
            continue
        if p == ms or p in ms or ms in p:
            return True
        if p == "weekends" and is_weekend:
            return True
        if p == "weekdays" and is_weekday:
            return True
        if p == "weekdays_evening" and is_weekday and is_evening:
            return True
        if p == "weekdays_morning" and is_weekday and is_morning:
            return True
    return False


def _pending_request_counts_by_mentor():
    return {
        str(mentor_id): count
        for mentor_id, count in (
            db.session.query(MentorshipRequest.mentor_id, func.count(MentorshipRequest.id))
            .filter(MentorshipRequest.status == "submitted")
            .group_by(MentorshipRequest.mentor_id)
            .all()
        )
    }


def _score_mentor_candidate(user, student_profile, open_requests, pending_inbox_count=0):
    profile = getattr(user, "mentor_profile", None)
    if profile is None:
        return None

    data = mentor_brief(user)
    empty_slots = max((profile.max_mentees or 0) - (profile.active_mentee_count or 0), 0)
    remaining_request_slots = max(empty_slots - pending_inbox_count, 0)
    is_inbox_frozen = empty_slots > 0 and remaining_request_slots == 0

    scores = score_student_mentor_pair(
        student_profile,
        profile,
        available_slots=data.get("available_slots") or [],
    )
    open_request = open_requests.get(str(user.id))

    data.update(
        {
            "available_slots_count": empty_slots,
            "pending_requests_count": pending_inbox_count,
            "remaining_request_slots": remaining_request_slots,
            "is_inbox_frozen": is_inbox_frozen,
            "is_open": bool(profile.is_available and remaining_request_slots > 0),
            **scores,
            "has_open_request": open_request is not None,
            "open_request_id": str(open_request.id) if open_request else None,
            "open_request_status": (
                mentorship_request_brief(open_request)["flow_status"]
                if open_request else None
            ),
        }
    )
    return data


@api_bp.route("/mentors", methods=["GET"])
@roles_required("student")
def browse_mentors():
    user = current_user()
    page, per_page = get_pagination()

    search = (request.args.get("search") or "").strip().lower()
    skill = (request.args.get("skill") or "").strip().lower()
    industry = (request.args.get("industry") or "").strip().lower()
    available_only = str(request.args.get("available", "")).lower() in {
        "1", "true", "yes",
    }

    profile = getattr(user, "student_profile", None)
    open_requests = {
        str(item.mentor_id): item
        for item in (
            MentorshipRequest.query
            .filter_by(student_id=user.id)
            .filter(MentorshipRequest.status.in_(["submitted", "accepted"]))
            .all()
        )
    }

    mentors = (
        User.query
        .filter_by(role="mentor", account_status="active")
        .order_by(User.display_name.asc())
        .all()
    )
    pending_counts = _pending_request_counts_by_mentor()

    results = []
    for mentor in mentors:
        profile_data = getattr(mentor, "mentor_profile", None)
        if profile_data is None or not profile_data.is_verified:
            continue
        pending_count = pending_counts.get(str(mentor.id), 0)
        remaining_slots = max(
            (profile_data.max_mentees or 0) - (profile_data.active_mentee_count or 0) - pending_count,
            0,
        )
        if available_only and (
            not profile_data.is_available
            or remaining_slots <= 0
        ):
            continue
        if industry and industry not in (profile_data.industry or "").lower():
            continue
        mentor_skills = [
            value for value in (profile_data.skills or [])
            if isinstance(value, str)
        ]
        if skill and not any(
            skill in value.lower() for value in mentor_skills
        ):
            continue
        haystack = " ".join(
            str(value or "")
            for value in (
                mentor.display_name,
                profile_data.current_role,
                profile_data.company,
                profile_data.industry,
                " ".join(mentor_skills),
            )
        ).lower()
        if search and search not in haystack:
            continue

        candidate = _score_mentor_candidate(
            mentor,
            profile,
            open_requests,
            pending_inbox_count=pending_count,
        )
        if candidate is not None:
            results.append(candidate)

    results.sort(
        key=lambda item: (
            -int(item.get("match_score") or 0),
            -int(item.get("shared_skill_count") or 0),
            (item.get("display_name") or "").lower(),
        )
    )
    page_items, meta = _paginate(results, page, per_page)

    return success(
        data={
            "mentors": page_items,
            "pagination": meta,
            "filters": {
                "search": search or None,
                "skill": skill or None,
                "industry": industry or None,
                "available": available_only,
            },
        }
    )


@api_bp.route("/students/me/suggested-mentors", methods=["GET"])
@roles_required("student")
def suggested_mentors():
    """Recommend verified, open mentors ranked by skills, time slots, and career goal match."""
    user = current_user()
    page, per_page = get_pagination()
    profile = getattr(user, "student_profile", None)

    open_requests = {
        str(item.mentor_id): item
        for item in (
            MentorshipRequest.query
            .filter_by(student_id=user.id)
            .filter(MentorshipRequest.status.in_(["submitted", "accepted"]))
            .all()
        )
    }

    mentors = (
        User.query
        .filter_by(role="mentor", account_status="active")
        .order_by(User.display_name.asc())
        .all()
    )
    pending_counts = _pending_request_counts_by_mentor()

    ranked = []
    for mentor in mentors:
        m_profile = getattr(mentor, "mentor_profile", None)
        if m_profile is None or not m_profile.is_verified or not m_profile.is_available:
            continue
        pending_count = pending_counts.get(str(mentor.id), 0)
        remaining_slots = (m_profile.max_mentees or 0) - (m_profile.active_mentee_count or 0) - pending_count
        if remaining_slots <= 0:
            continue
        candidate = _score_mentor_candidate(
            mentor,
            profile,
            open_requests,
            pending_inbox_count=pending_count,
        )
        if candidate is not None:
            ranked.append(candidate)

    ranked.sort(
        key=lambda item: (
            -float(item.get("match_score") or 0),
            -float(item.get("cosine_similarity") or 0),
            -int(item.get("shared_skill_count") or 0),
            -int(item.get("slot_match_count") or 0),
            (item.get("display_name") or "").lower(),
        )
    )

    limit_param = request.args.get("limit")
    if limit_param is not None and limit_param != "":
        try:
            limit_val = int(limit_param)
        except ValueError:
            return error("limit must be a positive integer.", 400)
        if limit_val < 1:
            return error("limit must be a positive integer.", 400)
        ranked = ranked[:min(limit_val, 50)]

    page_items, meta = _paginate(ranked, page, per_page)
    return success(
        data={
            "mentors": page_items,
            "pagination": meta,
            "scoring_weights": {
                "skills_overlap": 3,
                "slot_overlap": 2,
                "goal_overlap": 2,
                "cosine_similarity": 5,
            },
        }
    )


@api_bp.route("/students/me/mentorship-requests", methods=["GET"])
@roles_required("student")
def list_student_mentorship_requests():
    user = current_user()
    page, per_page = get_pagination()
    status = (request.args.get("status") or "all").strip().lower()

    if status != "all" and status not in FLOW_STATUSES:
        return error(
            "Invalid request status filter.",
            400,
            allowed_statuses=sorted(FLOW_STATUSES | {"all"}),
        )

    items = (
        MentorshipRequest.query
        .filter_by(student_id=user.id)
        .order_by(MentorshipRequest.submitted_at.desc())
        .all()
    )
    serialized = [
        mentorship_request_brief(item, include_mentor=True)
        for item in items
    ]

    if status != "all":
        serialized = [
            item for item in serialized if item["flow_status"] == status
        ]

    page_items, meta = _paginate(serialized, page, per_page)
    return success(data={"requests": page_items, "pagination": meta})


@api_bp.route("/students/me/mentorship-requests", methods=["POST"])
@roles_required("student")
def submit_mentorship_request():
    user = current_user()
    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    mentor_id = parse_uuid(data.get("mentor_id"))
    if mentor_id is None:
        return error("mentor_id is required.", 400)

    problem = str(
        data.get("problem_statement") or data.get("request_summary") or ""
    ).strip()
    if not problem:
        return error("problem_statement is required.", 400)
    if len(problem) > 4000:
        return error("problem_statement cannot exceed 4000 characters.", 400)

    career_goal = str(data.get("career_goal") or "").strip()
    if not career_goal:
        return error("career_goal is required.", 400)
    if len(career_goal) > 1000:
        return error("career_goal cannot exceed 1000 characters.", 400)

    expected_outcome = str(data.get("expected_outcome") or "").strip()
    if not expected_outcome:
        return error("expected_outcome is required.", 400)
    if len(expected_outcome) > 2000:
        return error("expected_outcome cannot exceed 2000 characters.", 400)

    requested_skills = _skills(
        data.get("requested_skills") or data.get("skills")
    )
    requested_topics = _skills(
        data.get("requested_topics") or data.get("skills")
    )
    if requested_skills is None or requested_topics is None:
        return error(
            "requested_skills and requested_topics must be lists of strings.",
            400,
        )

    student_profile = getattr(user, "student_profile", None)
    if student_profile is None:
        return error("Complete your student profile before requesting a mentor.", 400)

    mentor = db.session.get(User, mentor_id)
    if (
        mentor is None
        or enum_value(mentor.role) != "mentor"
        or enum_value(mentor.account_status) != "active"
    ):
        return error("Mentor not found.", 404)

    mentor_profile = getattr(mentor, "mentor_profile", None)
    if mentor_profile is None:
        return error("Mentor profile is not available.", 400)
    if not mentor_profile.is_verified:
        return error("This mentor is not verified for mentoring yet.", 409)
    if not mentor_profile.is_available:
        return error("This mentor is not accepting new mentees.", 409)

    slots = (mentor_profile.max_mentees or 0) - (
        mentor_profile.active_mentee_count or 0
    )
    if slots <= 0:
        return error(
            "This mentor is at capacity.",
            409,
            max_mentees=mentor_profile.max_mentees,
            active_mentees=mentor_profile.active_mentee_count,
        )

    pending_inbox_count = (
        MentorshipRequest.query
        .filter_by(mentor_id=mentor.id, status="submitted")
        .count()
    )
    remaining_request_slots = max(slots - pending_inbox_count, 0)
    if remaining_request_slots <= 0:
        return error(
            "This mentor's request inbox is frozen because all open slots have pending requests.",
            409,
            max_mentees=mentor_profile.max_mentees,
            active_mentees=mentor_profile.active_mentee_count,
            empty_slots=slots,
            pending_requests_count=pending_inbox_count,
            remaining_request_slots=0,
            is_inbox_frozen=True,
        )

    active_relationship = _student_relationship(user.id, "active")
    if active_relationship is not None:
        return error("You already have an active mentorship.", 409)

    pending_relationship = _student_relationship(user.id, "pending")
    if pending_relationship is not None:
        pending_mentor = db.session.get(User, pending_relationship.mentor_id)
        pending_mentor_name = (
            pending_mentor.display_name
            if pending_mentor is not None
            else "your assigned mentor"
        )
        return error(
            f"You already have a pending mentor allotment with {pending_mentor_name}. "
            "It becomes active once that mentor accepts it, so you cannot request "
            "another mentor until then.",
            409,
            pending_relationship_id=str(pending_relationship.id),
            pending_mentor_id=str(pending_relationship.mentor_id),
        )

    existing = _student_open_request(mentor.id, user.id)
    if existing is not None:
        return error(
            "You already have an open request for this mentor.",
            409,
            existing_request_id=str(existing.id),
            existing_status=mentorship_request_brief(existing)["flow_status"],
        )

    item = MentorshipRequest(
        student_id=user.id,
        mentor_id=mentor.id,
        request_summary=problem,
        requested_topics=requested_topics,
        requested_skills=requested_skills,
        career_goal=career_goal,
        expected_outcome=expected_outcome,
        status="submitted",
    )
    db.session.add(item)
    db.session.flush()

    record_audit(
        "mentorship_request.submit",
        actor=user,
        entity_type="mentorship_request",
        entity_id=item.id,
        details={
            "student_id": str(user.id),
            "mentor_id": str(mentor.id),
        },
    )
    notifications.on_request_submitted(user, mentor)

    db.session.commit()

    return success(
        data={
            "request": mentorship_request_brief(
                item,
                include_mentor=True,
            )
        },
        message="Mentorship request submitted to the mentor.",
        status=201,
    )


@api_bp.route("/mentors/me/mentorship-requests", methods=["GET"])
@roles_required("mentor")
def list_mentor_mentorship_requests():
    user = current_user()
    page, per_page = get_pagination()
    status = (request.args.get("status") or "all").strip().lower()

    if status != "all" and status not in FLOW_STATUSES:
        return error(
            "Invalid request status filter.",
            400,
            allowed_statuses=sorted(FLOW_STATUSES | {"all"}),
        )

    items = (
        MentorshipRequest.query
        .filter_by(mentor_id=user.id)
        .order_by(MentorshipRequest.submitted_at.desc())
        .all()
    )
    serialized = [
        mentorship_request_brief(item, include_student=True)
        for item in items
    ]

    if status != "all":
        serialized = [
            item for item in serialized if item["flow_status"] == status
        ]

    page_items, meta = _paginate(serialized, page, per_page)
    return success(data={"requests": page_items, "pagination": meta})


@api_bp.route(
    "/mentorship-requests/<uuid:request_id>/mentor-decision",
    methods=["POST"],
)
@roles_required("mentor")
def mentor_decide_request(request_id):
    user = current_user()
    item = db.session.get(MentorshipRequest, request_id)

    if item is None:
        return error("Mentorship request not found.", 404)
    if str(item.mentor_id) != str(user.id):
        return error("Only the requested mentor can decide this request.", 403)
    if enum_value(item.status) != "submitted":
        return error(
            "This request is no longer waiting for the mentor.",
            409,
            current_status=mentorship_request_brief(item)["flow_status"],
        )

    data = json_body() or {}
    decision = str(data.get("decision") or "").strip().lower()
    if decision not in {"accept", "decline"}:
        return error("decision must be 'accept' or 'decline'.", 400)

    note = str(
        data.get("message") or data.get("mentor_response") or ""
    ).strip()
    if len(note) > 2000:
        return error("message cannot exceed 2000 characters.", 400)

    now = _now()
    item.mentor_decided_at = now
    item.decision_at = now

    if decision == "decline":
        if len(note) < 5:
            return error(
                "A proper reason (at least 5 characters) is required when declining a mentorship request.",
                400,
            )
        item.mentor_response = note
        item.status = "declined"
        record_audit(
            "mentorship_request.mentor_decline",
            actor=user,
            entity_type="mentorship_request",
            entity_id=item.id,
            details={
                "student_id": str(item.student_id),
                "mentor_id": str(item.mentor_id),
                "reason": note,
            },
        )
        notifications.on_request_mentor_declined(item.student_id, user, note)
        db.session.commit()
        return success(
            data={"request": mentorship_request_brief(item, include_student=True)},
            message="Mentorship request declined.",
        )

    item.mentor_response = note or "Accepted. Mentorship activated."

    profile = getattr(user, "mentor_profile", None)
    if profile is None:
        return error("Complete your mentor profile before accepting requests.", 400)
    if not profile.is_available:
        return error("You are not accepting new mentees.", 409)

    slots = (profile.max_mentees or 0) - (profile.active_mentee_count or 0)
    if slots <= 0:
        return error(
            "Mentor capacity has been reached.",
            409,
            capacity=profile.max_mentees,
            active_mentees=profile.active_mentee_count,
        )

    if _student_relationship(item.student_id, "active") is not None:
        return error("The student already has an active mentorship.", 409)

    # Phase 1: Activate mentorship immediately upon mentor acceptance (no admin bottleneck)
    relationship = MentorshipRelationship(
        request_id=item.id,
        student_id=item.student_id,
        mentor_id=item.mentor_id,
        status="active",
        started_at=now,
    )
    db.session.add(relationship)
    db.session.flush()
    item.status = "accepted"
    profile.active_mentee_count = (profile.active_mentee_count or 0) + 1

    student = db.session.get(User, item.student_id)
    if student is not None and student.student_profile is not None:
        student.student_profile.has_active_mentor = True

    stale_requests = (
        MentorshipRequest.query
        .filter_by(student_id=item.student_id, status="submitted")
        .filter(MentorshipRequest.id != item.id)
        .all()
    )
    for stale in stale_requests:
        stale.status = "cancelled"
        stale.admin_notes = "Cancelled because another mentorship was activated."

    record_audit(
        "mentorship_request.mentor_accept",
        actor=user,
        entity_type="mentorship_request",
        entity_id=item.id,
        details={
            "student_id": str(item.student_id),
            "mentor_id": str(item.mentor_id),
            "relationship_id": str(relationship.id),
            "direct_activation": True,
        },
    )
    notifications.on_request_mentor_accepted(student or item.student_id, user)

    db.session.commit()

    return success(
        data={
            "request": mentorship_request_brief(item, include_student=True),
            "relationship": relationship_brief(relationship),
            "student": student_brief(student),
        },
        message="Mentor accepted and mentorship activated.",
    )


@api_bp.route("/admin/mentorship-requests", methods=["GET"])
@roles_required("admin")
def admin_list_mentorship_requests():
    page, per_page = get_pagination()
    status = (request.args.get("status") or "pending_admin").strip().lower()

    if status != "all" and status not in FLOW_STATUSES:
        return error(
            "Invalid request status filter.",
            400,
            allowed_statuses=sorted(FLOW_STATUSES | {"all"}),
        )

    items = (
        MentorshipRequest.query
        .order_by(MentorshipRequest.submitted_at.desc())
        .all()
    )
    serialized = [
        mentorship_request_brief(
            item,
            include_student=True,
            include_mentor=True,
        )
        for item in items
    ]
    counts = {
        value: sum(1 for item in serialized if item["flow_status"] == value)
        for value in sorted(FLOW_STATUSES)
    }

    if status != "all":
        serialized = [
            item for item in serialized if item["flow_status"] == status
        ]

    page_items, meta = _paginate(serialized, page, per_page)
    return success(
        data={
            "requests": page_items,
            "pagination": meta,
            "status_counts": counts,
        }
    )


@api_bp.route(
    "/admin/mentorship-requests/<uuid:request_id>/decision",
    methods=["POST"],
)
@roles_required("admin")
def admin_decide_mentorship_request(request_id):
    user = current_user()
    item = db.session.get(MentorshipRequest, request_id)

    if item is None:
        return error("Mentorship request not found.", 404)
    if enum_value(item.status) != "accepted":
        return error(
            "Only mentor-accepted requests can be reviewed.",
            409,
            current_status=mentorship_request_brief(item)["flow_status"],
        )

    relationship = (
        MentorshipRelationship.query
        .filter_by(request_id=item.id)
        .order_by(MentorshipRelationship.started_at.desc())
        .first()
    )
    if relationship is None:
        return error("Match not found for this request.", 409)

    data = json_body() or {}
    decision = str(data.get("decision") or "").strip().lower()
    if decision not in {"approve", "reject"}:
        return error("decision must be 'approve' or 'reject'.", 400)

    rel_status = enum_value(relationship.status)
    if decision == "approve" and rel_status not in {"pending", "active"}:
        return error(
            "This match is already closed.",
            409,
            relationship_status=rel_status,
        )
    if decision == "approve" and rel_status == "active" and item.admin_decided_at is not None:
        return error(
            "This match has already been approved.",
            409,
            relationship_status=rel_status,
        )
    if decision == "reject" and rel_status not in {"pending", "active"}:
        return error(
            "This match is already closed.",
            409,
            relationship_status=rel_status,
        )

    notes = str(data.get("notes") or data.get("admin_notes") or "").strip()
    if len(notes) > 2000:
        return error("notes cannot exceed 2000 characters.", 400)
    if decision == "reject" and rel_status == "active" and not notes:
        return error("Please give a reason for ending an active mentorship.", 400)

    now = _now()
    item.admin_id = user.id
    item.admin_notes = notes or (
        "Approved by program administration."
        if decision == "approve"
        else "Declined by program administration."
    )
    item.admin_decided_at = now

    if decision == "reject":
        was_active = rel_status == "active"
        item.status = "declined"
        relationship.status = "cancelled"
        relationship.ended_at = now
        relationship.end_reason = "admin_declined"
        relationship.rejection_reason = item.admin_notes

        if was_active:
            mentor = db.session.get(User, item.mentor_id)
            mentor_profile = getattr(mentor, "mentor_profile", None) if mentor else None
            if mentor_profile is not None:
                mentor_profile.active_mentee_count = max(
                    (mentor_profile.active_mentee_count or 0) - 1, 0
                )
            student = db.session.get(User, item.student_id)
            if student is not None and student.student_profile is not None:
                other_active = (
                    MentorshipRelationship.query
                    .filter_by(student_id=item.student_id, status="active")
                    .filter(MentorshipRelationship.id != relationship.id)
                    .first()
                )
                student.student_profile.has_active_mentor = other_active is not None
        record_audit(
            "mentorship_request.admin_decline",
            actor=user,
            entity_type="mentorship_request",
            entity_id=item.id,
            details={
                "student_id": str(item.student_id),
                "mentor_id": str(item.mentor_id),
                "relationship_id": str(relationship.id),
            },
        )
        notifications.on_request_admin_declined(item.student_id, item.mentor_id, notes or None, was_active=was_active)
        db.session.commit()
        return success(
            data={
                "request": mentorship_request_brief(
                    item,
                    include_student=True,
                    include_mentor=True,
                ),
                "relationship": relationship_brief(relationship),
            },
            message="Mentorship match declined.",
        )

    if rel_status == "active":
        # Mentor acceptance already activated the match (no admin bottleneck);
        # approval here records the admin's sign-off without changing capacity.
        record_audit(
            "mentorship_request.admin_approve",
            actor=user,
            entity_type="mentorship_request",
            entity_id=item.id,
            details={
                "student_id": str(item.student_id),
                "mentor_id": str(item.mentor_id),
                "relationship_id": str(relationship.id),
                "already_active": True,
            },
        )
        notifications.on_request_admin_approved(item.student_id, item.mentor_id)
        db.session.commit()
        return success(
            data={
                "request": mentorship_request_brief(
                    item,
                    include_student=True,
                    include_mentor=True,
                ),
                "relationship": relationship_brief(relationship),
            },
            message="Mentorship match approved.",
        )

    mentor = db.session.get(User, item.mentor_id)
    mentor_profile = getattr(mentor, "mentor_profile", None) if mentor else None
    if mentor_profile is None:
        return error("Mentor profile is not available.", 409)

    slots = (mentor_profile.max_mentees or 0) - (
        mentor_profile.active_mentee_count or 0
    )
    if slots <= 0:
        return error(
            "Mentor capacity has been reached.",
            409,
            capacity=mentor_profile.max_mentees,
            active_mentees=mentor_profile.active_mentee_count,
        )

    other_active = (
        MentorshipRelationship.query
        .filter_by(student_id=item.student_id, status="active")
        .filter(MentorshipRelationship.id != relationship.id)
        .first()
    )
    if other_active is not None:
        return error("The student already has an active mentorship.", 409)

    relationship.status = "active"
    relationship.started_at = now
    relationship.ended_at = None
    relationship.end_reason = None
    relationship.rejection_reason = None
    mentor_profile.active_mentee_count = (mentor_profile.active_mentee_count or 0) + 1

    student = db.session.get(User, item.student_id)
    if student is not None and student.student_profile is not None:
        student.student_profile.has_active_mentor = True

    stale_requests = (
        MentorshipRequest.query
        .filter_by(student_id=item.student_id, status="submitted")
        .filter(MentorshipRequest.id != item.id)
        .all()
    )
    for stale in stale_requests:
        stale.status = "cancelled"
        stale.admin_notes = "Cancelled because another mentorship was approved."

    record_audit(
        "mentorship_request.admin_approve",
        actor=user,
        entity_type="mentorship_request",
        entity_id=item.id,
        details={
            "student_id": str(item.student_id),
            "mentor_id": str(item.mentor_id),
            "relationship_id": str(relationship.id),
        },
    )
    notifications.on_request_admin_approved(item.student_id, item.mentor_id)

    db.session.commit()

    return success(
        data={
            "request": mentorship_request_brief(
                item,
                include_student=True,
                include_mentor=True,
            ),
            "relationship": relationship_brief(relationship),
            "student": student_brief(student),
        },
        message="Mentorship match approved and activated.",
    )
