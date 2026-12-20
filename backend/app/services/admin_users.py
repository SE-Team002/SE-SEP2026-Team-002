"""Admin user management: participant and mentor listings, onboarding, updates."""

import re
import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import selectinload
from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.user import User
from app.services.admin_common import (
    ACCOUNT_STATUSES,
    MENTOR_CATEGORIES,
    USER_ROLES,
    AdminError,
    mentor_payload,
    paginate_list,
)
from app.services.embeddings import build_mentor_profile_text, compute_embedding
from app.services.mentorship import cancel_open_sessions
from app.services.profiles import user_completeness
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import enum_value
from app.utils.validation import MAX_MENTOR_CAPACITY, paginate_query

INACTIVE_STATUSES = {"suspended", "deactivated"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MENTOR_TEXT_FIELDS = (
    "current_role", "company", "industry", "degree_track",
    "csr_partner_org", "bio", "linkedin_url", "preferred_communication",
)


def _refresh_embedding(profile):
    profile.embedding = compute_embedding(build_mentor_profile_text(profile), require_model=True)


# ----------------------------------------------------------
# Listings
# ----------------------------------------------------------

def list_participants(role, account_status, search, onboarding_filter, page, per_page):
    query = User.query

    if role:
        if role not in USER_ROLES:
            raise AdminError("Invalid role filter.")
        query = query.filter_by(role=role)

    if account_status:
        query = query.filter_by(account_status=account_status)

    if search:
        like = f"%{search}%"
        query = query.filter(db.or_(User.email.ilike(like), User.display_name.ilike(like)))

    if onboarding_filter and onboarding_filter not in {"complete", "incomplete"}:
        raise AdminError("onboarding_status must be complete or incomplete.")

    query = query.options(
        selectinload(User.student_profile),
        selectinload(User.mentor_profile),
    ).order_by(User.display_name.asc())

    if onboarding_filter:
        # Completeness is computed from profile fields in Python, so this
        # filter cannot be pushed into SQL; page after filtering.
        want_complete = onboarding_filter == "complete"
        users = [
            item for item in query.all()
            if user_completeness(item)["is_complete"] == want_complete
        ]
        users, meta = paginate_list(users, page, per_page)
    else:
        users, meta = paginate_query(query, page, per_page)

    rows = []
    for item in users:
        row = item.to_dict()
        row["onboarding"] = user_completeness(item)
        item_role = enum_value(item.role)
        if item_role == "student":
            row["student_profile"] = item.student_profile.to_dict() if item.student_profile else None
        elif item_role == "mentor":
            row["mentor_profile"] = item.mentor_profile.to_dict() if item.mentor_profile else None
        rows.append(row)

    return {"participants": rows, "pagination": meta}


def list_mentors(availability, category, search, page, per_page):
    query = User.query.filter(User.role == "mentor")
    if availability in {"true", "false"} or category:
        query = query.join(MentorProfile, MentorProfile.user_id == User.id)
        if availability in {"true", "false"}:
            query = query.filter(MentorProfile.is_available.is_(availability == "true"))
        if category:
            query = query.filter(MentorProfile.category == category)
    if search:
        like = f"%{search}%"
        query = query.filter(db.or_(User.display_name.ilike(like), User.email.ilike(like)))

    query = query.options(selectinload(User.mentor_profile)).order_by(User.display_name.asc())
    mentors, meta = paginate_query(query, page, per_page)
    return {"mentors": [mentor_payload(m) for m in mentors], "pagination": meta}


# ----------------------------------------------------------
# Mentor onboarding and updates
# ----------------------------------------------------------

def get_mentor(user_id):
    user = db.session.get(User, user_id) if user_id is not None else None
    if user is None or enum_value(user.role) != "mentor":
        raise AdminError("Mentor not found.", 404)
    return user


def onboard_mentor(data, actor):
    required = ["email", "password", "display_name", "current_role", "company", "industry"]
    missing = [field for field in required if not data.get(field)]
    if missing:
        raise AdminError("Missing required fields.", missing_fields=missing)

    email = str(data["email"]).strip().lower()
    if not EMAIL_RE.match(email):
        raise AdminError("Invalid email address.")

    password = data["password"]
    if not isinstance(password, str) or len(password) < 8:
        raise AdminError("Password must contain at least 8 characters.")

    if User.query.filter_by(email=email).first() is not None:
        raise AdminError("Email is already registered.", 409)

    category = str(data.get("category") or "bs_alumni").lower()
    if category not in MENTOR_CATEGORIES:
        raise AdminError("Invalid mentor category.", allowed_categories=sorted(MENTOR_CATEGORIES))

    for field in ("skills", "specializations"):
        if field in data and not isinstance(data[field], list):
            raise AdminError(f"{field} must be a list.")

    if "availability" in data and not isinstance(data["availability"], (dict, list)):
        raise AdminError("availability must be an object or list.")

    max_mentees = data.get("max_mentees", 1)
    if (
        isinstance(max_mentees, bool)
        or not isinstance(max_mentees, int)
        or max_mentees < 1
        or max_mentees > MAX_MENTOR_CAPACITY
    ):
        raise AdminError(f"max_mentees must be an integer between 1 and {MAX_MENTOR_CAPACITY}.")

    user = User(
        email=email,
        password_hash=generate_password_hash(password),
        display_name=str(data["display_name"]).strip(),
        role="mentor",
        account_status="active",
    )
    db.session.add(user)
    db.session.flush()

    profile = MentorProfile(
        user_id=user.id,
        category=category,
        degree_track=data.get("degree_track"),
        graduation_year=data.get("graduation_year"),
        csr_partner_org=data.get("csr_partner_org"),
        current_role=str(data["current_role"]).strip(),
        company=str(data["company"]).strip(),
        industry=str(data["industry"]).strip(),
        years_experience=int(data.get("years_experience") or 0),
        skills=data.get("skills") or [],
        specializations=data.get("specializations") or [],
        availability=data.get("availability") or {},
        bio=data.get("bio"),
        linkedin_url=data.get("linkedin_url"),
        is_available=bool(data.get("is_available", True)),
        max_mentees=max_mentees,
        preferred_communication=data.get("preferred_communication") or "async_messaging",
        is_verified=bool(data.get("is_verified", True)),
    )
    _refresh_embedding(profile)
    db.session.add(profile)

    record_audit(
        "admin.mentor.onboard",
        actor=actor,
        entity_type="user",
        entity_id=user.id,
        details={"email": email},
    )

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return mentor_payload(user)


def onboard_external_mentor(data, actor):
    data = dict(data)
    data["category"] = "iic_csr_sponsor"
    if not data.get("csr_partner_org") and data.get("company"):
        data["csr_partner_org"] = data["company"]
    return onboard_mentor(data, actor)


def _apply_profile_updates(profile, data):
    if "category" in data:
        category = str(data["category"]).lower()
        if category not in MENTOR_CATEGORIES:
            raise AdminError("Invalid mentor category.")
        profile.category = category

    for field in MENTOR_TEXT_FIELDS:
        if field in data:
            setattr(profile, field, data[field])

    for field in ("years_experience", "graduation_year"):
        if field in data:
            value = data[field]
            if value is not None and (isinstance(value, bool) or not isinstance(value, int)):
                raise AdminError(f"{field} must be an integer.")
            if value is not None and value < 0:
                raise AdminError(f"{field} cannot be negative.")
            setattr(profile, field, value)

    for field in ("skills", "specializations"):
        if field in data:
            if not isinstance(data[field], list):
                raise AdminError(f"{field} must be a list.")
            setattr(profile, field, data[field])

    if "availability" in data:
        if not isinstance(data["availability"], (dict, list)):
            raise AdminError("availability must be an object or list.")
        profile.availability = data["availability"]

    for field in ("is_available", "is_verified"):
        if field in data:
            if not isinstance(data[field], bool):
                raise AdminError(f"{field} must be a boolean.")
            setattr(profile, field, data[field])

    if "max_mentees" in data:
        max_mentees = data["max_mentees"]
        if isinstance(max_mentees, bool) or not isinstance(max_mentees, int):
            raise AdminError("max_mentees must be an integer.")
        if max_mentees > MAX_MENTOR_CAPACITY:
            raise AdminError(f"max_mentees cannot exceed {MAX_MENTOR_CAPACITY}.")
        if max_mentees < max(profile.active_mentee_count or 0, 1):
            raise AdminError("max_mentees cannot be below the current active mentee count.")
        profile.max_mentees = max_mentees


def update_mentor(user, data, actor):
    profile = user.mentor_profile
    profile_fields = set(data) - {"display_name", "account_status"}

    if profile is None and profile_fields:
        raise AdminError("Mentor profile not found.", 404)

    if "display_name" in data:
        display_name = str(data["display_name"]).strip()
        if not display_name or len(display_name) > 150:
            raise AdminError("display_name must be 1-150 characters.")
        user.display_name = display_name

    released = None
    if "account_status" in data:
        account_status = str(data["account_status"]).strip().lower()
        if account_status not in ACCOUNT_STATUSES:
            raise AdminError("Invalid account_status.")
        previous_status = enum_value(user.account_status)
        was_active = previous_status == "active"
        user.account_status = account_status
        if was_active and account_status in INACTIVE_STATUSES:
            released = _release_mentor_mentees(user, account_status, actor)
        if previous_status == "pending_approval" and account_status == "active":
            notifications.on_mentor_account_approved(user)
        elif previous_status in INACTIVE_STATUSES and account_status == "active":
            restore_mentor_mentees(user, actor)
            notifications.on_mentor_account_reactivated(user)

    if profile is not None:
        _apply_profile_updates(profile, data)
        if profile_fields:
            _refresh_embedding(profile)

    record_audit(
        "admin.mentor.update",
        actor=actor,
        entity_type="user",
        entity_id=user.id,
        details={"fields": sorted(data.keys()), **({"released": released} if released else {})},
    )
    db.session.commit()
    return mentor_payload(user)


def _release_mentor_mentees(mentor, account_status, actor):
    """Free a suspended/deactivated mentor's students so they can be re-matched.

    Ends the mentor's active and pending mentorships, returns each student to
    the matching pool, and cancels requests still waiting in the mentor's inbox.
    Records relationship IDs so they can be restored if the mentor is re-activated.
    """
    now = datetime.now(timezone.utc)
    end_reason = f"mentor_{account_status}"

    relationships = (
        MentorshipRelationship.query
        .filter(
            MentorshipRelationship.mentor_id == mentor.id,
            MentorshipRelationship.status.in_(["active", "pending"]),
        )
        .all()
    )
    # Remember each mentorship's status so reactivation can put it back.
    released_statuses = {}
    for relationship in relationships:
        released_statuses[str(relationship.id)] = enum_value(relationship.status)
        relationship.status = "cancelled"
        relationship.ended_at = now
        relationship.end_reason = end_reason
        cancel_open_sessions(relationship, f"Cancelled because the mentor account was {account_status}.")
        student = db.session.get(User, relationship.student_id)
        student_profile = getattr(student, "student_profile", None) if student else None
        if student_profile is not None:
            student_profile.has_active_mentor = False
            student_profile.seeking_mentor = True
        notifications.on_mentor_released(relationship.student_id, mentor)

    if mentor.mentor_profile is not None:
        mentor.mentor_profile.active_mentee_count = 0

    open_requests = MentorshipRequest.query.filter_by(mentor_id=mentor.id, status="submitted").all()
    for item in open_requests:
        item.status = "cancelled"
        item.admin_notes = f"Cancelled because the mentor account was {account_status}."
        notifications.on_open_request_cancelled(item.student_id, mentor)

    record_audit(
        "admin.mentor.release_mentees",
        actor=actor,
        entity_type="user",
        entity_id=mentor.id,
        details={
            "account_status": account_status,
            "relationship_ids": list(released_statuses),
            "relationship_statuses": released_statuses,
            "cancelled_request_ids": [str(r.id) for r in open_requests],
        },
    )
    return {"relationships": len(relationships), "requests": len(open_requests)}


def _latest_release(mentor):
    """The audit row of the mentor's most recent suspension or deactivation."""
    from app.models.audit import AuditLog

    return (
        AuditLog.query
        .filter_by(action="admin.mentor.release_mentees", entity_id=str(mentor.id))
        .order_by(AuditLog.created_at.desc())
        .first()
    )


def _student_has_moved_on(student_id, relationship_id):
    """True if the student found another mentor or asked for one meanwhile."""
    other = (
        MentorshipRelationship.query
        .filter(
            MentorshipRelationship.student_id == student_id,
            MentorshipRelationship.id != relationship_id,
            MentorshipRelationship.status.in_(["active", "pending"]),
        )
        .first()
    )
    if other is not None:
        return True
    return (
        MentorshipRequest.query.filter_by(student_id=student_id, status="submitted").first()
        is not None
    )


def restore_mentor_mentees(mentor, actor):
    """Give a reactivated mentor back the mentees their last suspension released.

    Only mentorships ended by the latest suspension/deactivation come back,
    each to the status it had (active or pending allotment). A mentorship is
    skipped if the student has since found or requested another mentor, if
    the student's account is no longer active, or if it would take the mentor
    over capacity. Each restored student is notified once.
    """
    release = _latest_release(mentor)
    statuses = dict((release.details or {}).get("relationship_statuses") or {}) if release else {}
    if not statuses and release is not None:
        # Released before statuses were recorded: those were active or pending.
        statuses = {rid: "active" for rid in (release.details or {}).get("relationship_ids") or []}

    profile = mentor.mentor_profile
    capacity = (profile.max_mentees or 0) if profile is not None else 0
    active_now = MentorshipRelationship.query.filter_by(mentor_id=mentor.id, status="active").count()

    restored, skipped = [], []
    for rel_id, previous_status in statuses.items():
        try:
            relationship = db.session.get(MentorshipRelationship, uuid.UUID(str(rel_id)))
        except ValueError:
            relationship = None
        if (
            relationship is None
            or str(relationship.mentor_id) != str(mentor.id)
            or enum_value(relationship.status) != "cancelled"
            or relationship.end_reason not in {"mentor_suspended", "mentor_deactivated"}
        ):
            continue

        student = db.session.get(User, relationship.student_id)
        new_status = "pending" if previous_status == "pending" else "active"
        if (
            student is None
            or enum_value(student.account_status) != "active"
            or _student_has_moved_on(relationship.student_id, relationship.id)
            or (new_status == "active" and active_now >= capacity)
        ):
            skipped.append(str(relationship.id))
            continue

        relationship.status = new_status
        relationship.ended_at = None
        relationship.end_reason = None
        if new_status == "active":
            active_now += 1
            student_profile = getattr(student, "student_profile", None)
            if student_profile is not None:
                student_profile.has_active_mentor = True
                student_profile.seeking_mentor = False
        restored.append(str(relationship.id))
        notifications.on_mentor_relationship_restored(relationship.student_id, mentor, new_status)

    if profile is not None:
        profile.active_mentee_count = active_now

    record_audit(
        "admin.mentor.restore_mentees",
        actor=actor,
        entity_type="user",
        entity_id=mentor.id,
        details={"restored_ids": restored, "skipped_ids": skipped},
    )
    return {"restored": len(restored), "skipped": len(skipped)}


def verify_mentor(user, is_verified, actor):
    profile = user.mentor_profile
    if profile is None:
        raise AdminError("Mentor profile not found.", 404)
    if not isinstance(is_verified, bool):
        raise AdminError("is_verified must be a boolean.")

    was_verified = bool(profile.is_verified)
    profile.is_verified = is_verified
    if is_verified and not was_verified:
        notifications.on_mentor_verified(user)
    record_audit(
        "admin.mentor.verify",
        actor=actor,
        entity_type="user",
        entity_id=user.id,
        details={"is_verified": is_verified},
    )
    db.session.commit()
    return mentor_payload(user)
