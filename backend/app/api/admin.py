"""Administration, reporting and CSV export endpoints."""

import csv
import io
import re
from collections import Counter
from datetime import datetime, timedelta, timezone

from flask import Response, request
from werkzeug.security import generate_password_hash

from app.api import api_bp
from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.message import Message
from app.models.progress import ProgressUpdate
from app.models.relationship import (
    MentorshipRelationship,
    ReallotmentRequest,
)
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.embeddings import build_mentor_profile_text, compute_embedding
from app.services.matching import run_batch_allotment
from app.services.mentorship import (
    mentor_brief,
    progress_brief,
    relationship_brief,
    session_brief,
    student_brief,
)
from app.services.profiles import user_completeness
from app.utils.audit import record_audit
from app.utils.auth import current_user, enum_value, roles_required
from app.utils.responses import error, success
from app.utils.validation import MAX_MENTOR_CAPACITY
from app.utils.validation import (
    get_pagination,
    iso,
    json_body,
    pagination_meta,
    parse_datetime,
    parse_uuid,
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MENTOR_CATEGORIES = {"bs_alumni", "btech_alumni", "ms_alumni", "iic_csr_sponsor"}
RELATIONSHIP_STATUSES = {"pending", "active", "paused", "completed", "cancelled"}


def _paginate_list(items, page, per_page):
    total = len(items)
    start = (page - 1) * per_page
    return items[start:start + per_page], pagination_meta(page, per_page, total)


def _mentor_payload(user):
    data = mentor_brief(user)
    if data is None:
        return None
    data["onboarding"] = user_completeness(user)
    data["created_at"] = iso(user.created_at)
    return data


def _session_counts(relationship_id):
    query = MentorshipSession.query.filter_by(relationship_id=relationship_id)
    total = query.count()
    completed = query.filter_by(status="completed").count()
    scheduled = query.filter_by(status="scheduled").count()
    return {"total": total, "completed": completed, "scheduled": scheduled}


def _parse_range():
    try:
        date_from = parse_datetime(request.args.get("from"))
        date_to = parse_datetime(request.args.get("to"))
    except (TypeError, ValueError):
        return None, None, error("from/to must be valid ISO-8601 datetimes.", 400)
    return date_from, date_to, None


# ----------------------------------------------------------
# GET /api/v1/admin/dashboard/statistics
# ----------------------------------------------------------

@api_bp.route("/admin/dashboard/statistics", methods=["GET"])
@roles_required("admin")
def dashboard_statistics():
    role_counts = {
        role: User.query.filter_by(role=role).count()
        for role in ("student", "mentor", "admin")
    }
    status_counts = {
        status: User.query.filter_by(account_status=status).count()
        for status in ("active", "pending_approval", "suspended", "deactivated")
    }

    connection_counts = {
        status: MentorshipRelationship.query.filter_by(status=status).count()
        for status in ("pending", "active", "paused", "completed", "cancelled")
    }

    total_sessions = MentorshipSession.query.count()
    completed_sessions = MentorshipSession.query.filter_by(status="completed").count()
    confirmed_sessions = MentorshipSession.query.filter(
        MentorshipSession.status == "completed",
        MentorshipSession.mentor_confirmed.is_(True),
        MentorshipSession.student_confirmed.is_(True),
    ).count()

    return success(
        data={
            "total_users": User.query.count(),
            "role_counts": role_counts,
            "account_status_counts": status_counts,
            "connection_health": connection_counts,
            "sessions": {
                "total": total_sessions,
                "completed": completed_sessions,
                "attendance_confirmed": confirmed_sessions,
                "attendance_rate": (
                    round(confirmed_sessions * 100 / completed_sessions, 2)
                    if completed_sessions else 0.0
                ),
            },
            "pending_reallotment_requests": ReallotmentRequest.query.filter_by(
                status="pending_review"
            ).count(),
            "message_count": Message.query.count(),
            "generated_at": iso(datetime.now(timezone.utc)),
        }
    )


# ----------------------------------------------------------
# GET /api/v1/admin/dashboard/activity
# ----------------------------------------------------------

@api_bp.route("/admin/dashboard/activity", methods=["GET"])
@roles_required("admin")
def dashboard_activity_heatmap():
    """Return a real GitHub-style 7x17 contribution matrix of mutual sessions and messages."""
    term_starts = {"jan": 1, "may": 5, "sep": 9}
    day_names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

    try:
        year = int(request.args.get("year") or datetime.now(timezone.utc).year)
    except ValueError:
        return error("year must be an integer.", 400)

    if year < 1970 or year > 2100:
        return error("year must be between 1970 and 2100.", 400)

    term = (request.args.get("term") or "sep").strip().lower()
    if term not in term_starts:
        return error("term must be one of jan, may, sep.", 400)

    contrib_type = (request.args.get("type") or "all").strip().lower()
    if contrib_type not in {"all", "meetings", "messages"}:
        return error("type must be one of all, meetings, messages.", 400)

    user_filter = (request.args.get("role") or "all").strip().lower()
    if user_filter not in {"all", "mentees", "mentors"}:
        return error("role must be one of all, mentees, mentors.", 400)

    start_dt = datetime(year, term_starts[term], 1, tzinfo=timezone.utc).date()
    end_dt = start_dt + timedelta(days=17 * 7 - 1)

    meeting_counts = Counter()
    message_counts = Counter()

    if contrib_type in {"all", "meetings"}:
        completed_sessions = MentorshipSession.query.filter(
            MentorshipSession.status == "completed",
            MentorshipSession.mentor_confirmed.is_(True),
            MentorshipSession.student_confirmed.is_(True),
        ).all()
        for sess in completed_sessions:
            dt = sess.scheduled_at or sess.completed_at
            if dt is None:
                continue
            d = dt.date()
            if start_dt <= d <= end_dt:
                meeting_counts[d] += 1

    if contrib_type in {"all", "messages"}:
        sender_roles = {}
        if user_filter != "all":
            sender_roles = {
                str(u.id): enum_value(u.role)
                for u in User.query.filter(User.role.in_(["student", "mentor"])).all()
            }
        target_role = "student" if user_filter == "mentees" else "mentor" if user_filter == "mentors" else None
        for msg in Message.query.all():
            if target_role and sender_roles.get(str(msg.sender_id)) != target_role:
                continue
            if msg.sent_at is None:
                continue
            d = msg.sent_at.date()
            if start_dt <= d <= end_dt:
                message_counts[d] += 1

    matrix = []
    total_contributions = 0
    total_meetings = 0
    total_messages = 0

    for d_idx in range(7):
        row = []
        for w_idx in range(17):
            cell_date = start_dt + timedelta(days=w_idx * 7 + d_idx)
            m_cnt = meeting_counts.get(cell_date, 0)
            msg_cnt = message_counts.get(cell_date, 0)
            count = m_cnt + msg_cnt

            if count >= 7:
                level = 4
            elif count >= 4:
                level = 3
            elif count >= 2:
                level = 2
            elif count >= 1:
                level = 1
            else:
                level = 0

            total_contributions += count
            total_meetings += m_cnt
            total_messages += msg_cnt

            row.append(
                {
                    "dayIndex": d_idx,
                    "weekIndex": w_idx,
                    "dayName": day_names[d_idx],
                    "date": cell_date.strftime("%b %d, %Y"),
                    "isoDate": cell_date.isoformat(),
                    "level": level,
                    "count": count,
                    "meetingsCount": m_cnt,
                    "messagesCount": msg_cnt,
                }
            )
        matrix.append(row)

    return success(
        data={
            "year": year,
            "term": term,
            "type": contrib_type,
            "role": user_filter,
            "total_contributions": total_contributions,
            "mutual_sessions": total_meetings,
            "messages_count": total_messages,
            "matrix": matrix,
        }
    )


# ----------------------------------------------------------
# GET /api/v1/admin/participants
# ----------------------------------------------------------

@api_bp.route("/admin/participants", methods=["GET"])
@roles_required("admin")
def list_participants():
    page, per_page = get_pagination()
    query = User.query

    role = (request.args.get("role") or "").strip().lower()
    if role:
        if role not in {"student", "mentor", "admin"}:
            return error("Invalid role filter.", 400)
        query = query.filter_by(role=role)

    account_status = (request.args.get("account_status") or "").strip().lower()
    if account_status:
        query = query.filter_by(account_status=account_status)

    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(
            db.or_(
                User.email.ilike(like),
                User.display_name.ilike(like),
            )
        )

    onboarding_filter = (request.args.get("onboarding_status") or "").strip().lower()
    if onboarding_filter and onboarding_filter not in {"complete", "incomplete"}:
        return error("onboarding_status must be complete or incomplete.", 400)

    users = query.order_by(User.display_name.asc()).all()

    serialized = []
    for item in users:
        completeness = user_completeness(item)
        if onboarding_filter == "complete" and not completeness["is_complete"]:
            continue
        if onboarding_filter == "incomplete" and completeness["is_complete"]:
            continue

        row = item.to_dict()
        row["onboarding"] = completeness
        if enum_value(item.role) == "student":
            row["student_profile"] = (
                item.student_profile.to_dict() if item.student_profile else None
            )
        elif enum_value(item.role) == "mentor":
            row["mentor_profile"] = (
                item.mentor_profile.to_dict() if item.mentor_profile else None
            )
        serialized.append(row)

    items, meta = _paginate_list(serialized, page, per_page)
    return success(data={"participants": items, "pagination": meta})


# ----------------------------------------------------------
# GET /api/v1/admin/mentors
# ----------------------------------------------------------

@api_bp.route("/admin/mentors", methods=["GET"])
@roles_required("admin")
def list_mentors():
    page, per_page = get_pagination()
    mentors = User.query.filter_by(role="mentor").order_by(User.display_name.asc()).all()

    availability = (request.args.get("is_available") or "").strip().lower()
    category = (request.args.get("category") or "").strip().lower()
    search = (request.args.get("search") or "").strip().lower()

    rows = []
    for mentor in mentors:
        profile = mentor.mentor_profile
        if availability in {"true", "false"}:
            if profile is None or bool(profile.is_available) != (availability == "true"):
                continue
        if category:
            if profile is None or enum_value(profile.category) != category:
                continue
        if search:
            haystack = f"{mentor.display_name} {mentor.email}".lower()
            if search not in haystack:
                continue
        rows.append(_mentor_payload(mentor))

    items, meta = _paginate_list(rows, page, per_page)
    return success(data={"mentors": items, "pagination": meta})


# ----------------------------------------------------------
# POST /api/v1/admin/mentors
# ----------------------------------------------------------

@api_bp.route("/admin/mentors", methods=["POST"])
@roles_required("admin")
def onboard_mentor():
    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    required = ["email", "password", "display_name", "current_role", "company", "industry"]
    missing = [field for field in required if not data.get(field)]
    if missing:
        return error("Missing required fields.", 400, missing_fields=missing)

    email = str(data["email"]).strip().lower()
    if not EMAIL_RE.match(email):
        return error("Invalid email address.", 400)

    password = data["password"]
    if not isinstance(password, str) or len(password) < 8:
        return error("Password must contain at least 8 characters.", 400)

    if User.query.filter_by(email=email).first() is not None:
        return error("Email is already registered.", 409)

    category = str(data.get("category") or "bs_alumni").lower()
    if category not in MENTOR_CATEGORIES:
        return error("Invalid mentor category.", 400, allowed_categories=sorted(MENTOR_CATEGORIES))

    for field in ("skills", "specializations"):
        if field in data and not isinstance(data[field], list):
            return error(f"{field} must be a list.", 400)

    if "availability" in data and not isinstance(data["availability"], (dict, list)):
        return error("availability must be an object or list.", 400)

    max_mentees = data.get("max_mentees", 1)
    if (
        isinstance(max_mentees, bool)
        or not isinstance(max_mentees, int)
        or max_mentees < 1
        or max_mentees > MAX_MENTOR_CAPACITY
    ):
        return error(
            f"max_mentees must be an integer between 1 and {MAX_MENTOR_CAPACITY}.",
            400,
        )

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
    profile.embedding = compute_embedding(build_mentor_profile_text(profile))
    db.session.add(profile)

    record_audit(
        "admin.mentor.onboard",
        actor=current_user(),
        entity_type="user",
        entity_id=user.id,
        details={"email": email},
    )

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    return success(
        data={"mentor": _mentor_payload(user)},
        message="Mentor onboarded.",
        status=201,
    )


# ----------------------------------------------------------
# PATCH /api/v1/admin/mentors/{user_id}
# ----------------------------------------------------------

def _update_mentor(user, data):
    profile = user.mentor_profile
    profile_fields = set(data) - {"display_name", "account_status"}

    if profile is None and profile_fields:
        return error("Mentor profile not found.", 404)

    if "display_name" in data:
        display_name = str(data["display_name"]).strip()
        if not display_name or len(display_name) > 150:
            return error("display_name must be 1-150 characters.", 400)
        user.display_name = display_name

    if "account_status" in data:
        account_status = str(data["account_status"]).strip().lower()
        if account_status not in {"active", "pending_approval", "suspended", "deactivated"}:
            return error("Invalid account_status.", 400)
        user.account_status = account_status

    if profile is None:
        record_audit(
            "admin.mentor.update",
            actor=current_user(),
            entity_type="user",
            entity_id=user.id,
            details={"fields": sorted(data.keys())},
        )
        db.session.commit()
        return success(data={"mentor": _mentor_payload(user)}, message="Mentor updated.")

    if "category" in data:
        category = str(data["category"]).lower()
        if category not in MENTOR_CATEGORIES:
            return error("Invalid mentor category.", 400)
        profile.category = category

    for field in ("current_role", "company", "industry", "degree_track", "csr_partner_org", "bio", "linkedin_url", "preferred_communication"):
        if field in data:
            setattr(profile, field, data[field])

    for field in ("years_experience", "graduation_year"):
        if field in data:
            value = data[field]
            if value is not None and (isinstance(value, bool) or not isinstance(value, int)):
                return error(f"{field} must be an integer.", 400)
            if value is not None and value < 0:
                return error(f"{field} cannot be negative.", 400)
            setattr(profile, field, value)

    for field in ("skills", "specializations"):
        if field in data:
            if not isinstance(data[field], list):
                return error(f"{field} must be a list.", 400)
            setattr(profile, field, data[field])

    if "availability" in data:
        if not isinstance(data["availability"], (dict, list)):
            return error("availability must be an object or list.", 400)
        profile.availability = data["availability"]

    for field in ("is_available", "is_verified"):
        if field in data:
            if not isinstance(data[field], bool):
                return error(f"{field} must be a boolean.", 400)
            setattr(profile, field, data[field])

    if "max_mentees" in data:
        max_mentees = data["max_mentees"]
        if isinstance(max_mentees, bool) or not isinstance(max_mentees, int):
            return error("max_mentees must be an integer.", 400)
        if max_mentees > MAX_MENTOR_CAPACITY:
            return error(
                f"max_mentees cannot exceed {MAX_MENTOR_CAPACITY}.",
                400,
            )
        if max_mentees < max(profile.active_mentee_count or 0, 1):
            return error(
                "max_mentees cannot be below the current active mentee count.",
                400,
            )
        profile.max_mentees = max_mentees

    if profile is not None and profile_fields:
        profile.embedding = compute_embedding(build_mentor_profile_text(profile))

    record_audit(
        "admin.mentor.update",
        actor=current_user(),
        entity_type="user",
        entity_id=user.id,
        details={"fields": sorted(data.keys())},
    )
    db.session.commit()

    return success(data={"mentor": _mentor_payload(user)}, message="Mentor updated.")


@api_bp.route("/admin/mentors/<uuid:user_id>", methods=["PATCH"])
@roles_required("admin")
def update_mentor(user_id):
    user = db.session.get(User, user_id)
    if user is None or enum_value(user.role) != "mentor":
        return error("Mentor not found.", 404)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    return _update_mentor(user, data)


@api_bp.route("/admin/mentors", methods=["PATCH"])
@roles_required("admin")
def update_mentor_by_body():
    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    user_id = parse_uuid(data.get("user_id") or data.get("mentor_id"))
    if user_id is None:
        return error("user_id is required.", 400)

    user = db.session.get(User, user_id)
    if user is None or enum_value(user.role) != "mentor":
        return error("Mentor not found.", 404)

    return _update_mentor(user, data)


# ----------------------------------------------------------
# POST /api/v1/admin/mentors/external (API-068)
# ----------------------------------------------------------

@api_bp.route("/admin/mentors/external", methods=["POST"])
@roles_required("admin")
def onboard_external_mentor():
    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    data["category"] = "iic_csr_sponsor"
    if not data.get("csr_partner_org") and data.get("company"):
        data["csr_partner_org"] = data["company"]

    return onboard_mentor()


# ----------------------------------------------------------
# POST /api/v1/admin/mentors/{id}/verify (API-069)
# ----------------------------------------------------------

@api_bp.route("/admin/mentors/<uuid:mentor_id>/verify", methods=["POST"])
@roles_required("admin")
def verify_mentor(mentor_id):
    user = db.session.get(User, mentor_id)
    if user is None or enum_value(user.role) != "mentor":
        return error("Mentor not found.", 404)

    profile = user.mentor_profile
    if profile is None:
        return error("Mentor profile not found.", 404)

    data = json_body() or {}
    is_verified = data.get("is_verified", True)
    if not isinstance(is_verified, bool):
        return error("is_verified must be a boolean.", 400)

    profile.is_verified = is_verified
    record_audit(
        "admin.mentor.verify",
        actor=current_user(),
        entity_type="user",
        entity_id=user.id,
        details={"is_verified": is_verified},
    )
    db.session.commit()

    return success(
        data={"mentor": _mentor_payload(user)},
        message="Mentor verification status updated.",
    )


# ----------------------------------------------------------
# GET /api/v1/admin/connections
# ----------------------------------------------------------

@api_bp.route("/admin/connections", methods=["GET"])
@roles_required("admin")
def list_connections():
    page, per_page = get_pagination()

    status = (request.args.get("status") or "").strip().lower()
    if status and status not in RELATIONSHIP_STATUSES | {"all"}:
        return error("Invalid status filter.", 400)

    search = (request.args.get("search") or "").strip().lower()

    query = MentorshipRelationship.query
    if status and status != "all":
        query = query.filter_by(status=status)

    relationships = query.order_by(MentorshipRelationship.started_at.desc()).all()

    rows = []
    for relationship in relationships:
        student = db.session.get(User, relationship.student_id)
        mentor = db.session.get(User, relationship.mentor_id)

        if search:
            haystack = " ".join(
                filter(
                    None,
                    [
                        getattr(student, "display_name", ""),
                        getattr(student, "email", ""),
                        getattr(mentor, "display_name", ""),
                        getattr(mentor, "email", ""),
                    ],
                )
            ).lower()
            if search not in haystack:
                continue

        counts = _session_counts(relationship.id)
        last_session = (
            MentorshipSession.query
            .filter_by(relationship_id=relationship.id)
            .order_by(MentorshipSession.scheduled_at.desc())
            .first()
        )

        rows.append(
            {
                "relationship": relationship_brief(relationship),
                "student": student_brief(student),
                "mentor": mentor_brief(mentor),
                "session_summary": counts,
                "last_session_at": (
                    last_session.scheduled_at.isoformat()
                    if last_session and last_session.scheduled_at
                    else None
                ),
            }
        )

    items, meta = _paginate_list(rows, page, per_page)
    return success(
        data={
            "connections": items,
            "connection_health": {
                key: MentorshipRelationship.query.filter_by(status=key).count()
                for key in RELATIONSHIP_STATUSES
            },
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# GET /api/v1/admin/reports/summary
# ----------------------------------------------------------

@api_bp.route("/admin/reports/summary", methods=["GET"])
@roles_required("admin")
def reports_summary():
    date_from, date_to, range_error = _parse_range()
    if range_error:
        return range_error

    users_query = User.query
    relationships_query = MentorshipRelationship.query
    sessions_query = MentorshipSession.query

    if date_from is not None:
        users_query = users_query.filter(User.created_at >= date_from)
        relationships_query = relationships_query.filter(
            MentorshipRelationship.started_at >= date_from
        )
        sessions_query = sessions_query.filter(MentorshipSession.scheduled_at >= date_from)

    if date_to is not None:
        users_query = users_query.filter(User.created_at <= date_to)
        relationships_query = relationships_query.filter(
            MentorshipRelationship.started_at <= date_to
        )
        sessions_query = sessions_query.filter(MentorshipSession.scheduled_at <= date_to)

    new_users = users_query.all()
    connections = relationships_query.all()
    sessions = sessions_query.all()

    students = User.query.filter_by(role="student").all()
    mentors = User.query.filter_by(role="mentor").all()

    mentor_industries = Counter()
    for mentor in mentors:
        profile = mentor.mentor_profile
        if profile and profile.industry:
            mentor_industries[profile.industry] += 1

    student_domains = Counter()
    for student in students:
        profile = student.student_profile
        if not profile:
            continue
        for domain in (profile.target_industries or []) + (profile.preferred_domains or []):
            student_domains[domain] += 1

    completed_sessions = [s for s in sessions if enum_value(s.status) == "completed"]
    confirmed = [
        s for s in completed_sessions
        if s.mentor_confirmed and s.student_confirmed
    ]

    connection_health = Counter(enum_value(item.status) for item in connections)
    progress_rows = ProgressUpdate.query.filter(
        ProgressUpdate.overall_progress.isnot(None)
    ).all()
    progress_counts = Counter(row.overall_progress for row in progress_rows)
    feedback_sessions_count = sum(1 for s in sessions if s.mentor_feedback)

    return success(
        data={
            "range": {
                "from": iso(date_from) if date_from else None,
                "to": iso(date_to) if date_to else None,
            },
            "participation": {
                "total_students": len(students),
                "total_mentors": len(mentors),
                "students_with_active_mentor": sum(
                    1 for student in students
                    if student.student_profile and student.student_profile.has_active_mentor
                ),
                "mentors_available": sum(
                    1 for mentor in mentors
                    if mentor.mentor_profile and mentor.mentor_profile.is_available
                ),
                "mentors_at_capacity": sum(
                    1 for mentor in mentors
                    if mentor.mentor_profile
                    and (mentor.mentor_profile.active_mentee_count or 0)
                    >= (mentor.mentor_profile.max_mentees or 0)
                ),
            },
            "new_users": {
                "total": len(new_users),
                "students": sum(1 for user in new_users if enum_value(user.role) == "student"),
                "mentors": sum(1 for user in new_users if enum_value(user.role) == "mentor"),
            },
            "connection_health": {
                "active": connection_health.get("active", 0),
                "pending": connection_health.get("pending", 0),
                "completed": connection_health.get("completed", 0),
                "cancelled": connection_health.get("cancelled", 0),
                "paused": connection_health.get("paused", 0),
            },
            "sessions": {
                "total": len(sessions),
                "completed": len(completed_sessions),
                "attendance_confirmed": len(confirmed),
                "feedback_logged": feedback_sessions_count,
                "attendance_rate": (
                    round(len(confirmed) * 100 / len(completed_sessions), 2)
                    if completed_sessions else 0.0
                ),
            },
            "progress_reports": {
                "total": len(progress_rows),
                "on_track": progress_counts.get("on_track", 0),
                "needs_attention": progress_counts.get("needs_attention", 0),
                "excellent": progress_counts.get("excellent", 0),
            },
            "domain_breakdown": {
                "mentor_industries": dict(mentor_industries.most_common()),
                "student_domains": dict(student_domains.most_common()),
            },
            "generated_at": iso(datetime.now(timezone.utc)),
        }
    )


# ----------------------------------------------------------
# GET /api/v1/admin/progress-reports
# ----------------------------------------------------------

@api_bp.route("/admin/progress-reports", methods=["GET"])
@roles_required("admin")
def admin_list_progress_reports():
    page, per_page = get_pagination()
    status_filter = (request.args.get("overall_progress") or "").strip().lower()
    if status_filter and status_filter not in {"on_track", "needs_attention", "excellent"}:
        return error("Invalid overall_progress filter.", 400)

    rel_id_filter = request.args.get("relationship_id")
    query = ProgressUpdate.query.filter(ProgressUpdate.overall_progress.isnot(None))
    if status_filter:
        query = query.filter_by(overall_progress=status_filter)
    if rel_id_filter:
        parsed = parse_uuid(rel_id_filter)
        if parsed is None:
            return error("Invalid relationship_id.", 400)
        query = query.filter_by(relationship_id=parsed)

    rows = query.order_by(ProgressUpdate.created_at.desc()).all()
    reports = []
    for row in rows:
        rel = db.session.get(MentorshipRelationship, row.relationship_id)
        item = progress_brief(row)
        if rel is not None:
            item["student"] = student_brief(db.session.get(User, rel.student_id))
            item["mentor"] = mentor_brief(db.session.get(User, rel.mentor_id))
        reports.append(item)

    page_items, meta = _paginate_list(reports, page, per_page)

    feedback_sessions = (
        MentorshipSession.query
        .filter(MentorshipSession.mentor_feedback.isnot(None))
        .order_by(MentorshipSession.mentor_confirmed_at.desc())
        .limit(20)
        .all()
    )
    session_feedback = []
    for sess in feedback_sessions:
        rel = db.session.get(MentorshipRelationship, sess.relationship_id)
        entry = session_brief(sess)
        if rel is not None:
            entry["student"] = student_brief(db.session.get(User, rel.student_id))
            entry["mentor"] = mentor_brief(db.session.get(User, rel.mentor_id))
        session_feedback.append(entry)

    return success(
        data={
            "reports": page_items,
            "session_feedback": session_feedback,
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# GET /api/v1/admin/reports/export.csv
# ----------------------------------------------------------

@api_bp.route("/admin/reports/export.csv", methods=["GET"])
@roles_required("admin")
def export_csv():
    date_from, date_to, range_error = _parse_range()
    if range_error:
        return range_error

    role = (request.args.get("role") or "").strip().lower()
    account_status = (request.args.get("account_status") or "").strip().lower()

    query = User.query
    if role:
        if role not in {"student", "mentor", "admin"}:
            return error("Invalid role filter.", 400)
        query = query.filter_by(role=role)
    if account_status:
        query = query.filter_by(account_status=account_status)
    if date_from is not None:
        query = query.filter(User.created_at >= date_from)
    if date_to is not None:
        query = query.filter(User.created_at <= date_to)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "user_id",
            "display_name",
            "email",
            "role",
            "account_status",
            "onboarding_complete",
            "missing_fields",
            "mentor_category",
            "mentor_company",
            "mentor_industry",
            "connection_status",
            "total_sessions",
            "completed_sessions",
        ]
    )

    for user in query.order_by(User.display_name.asc()).all():
        completeness = user_completeness(user)
        role_value = enum_value(user.role)

        relationship = (
            MentorshipRelationship.query
            .filter(
                db.or_(
                    MentorshipRelationship.student_id == user.id,
                    MentorshipRelationship.mentor_id == user.id,
                )
            )
            .order_by(MentorshipRelationship.started_at.desc())
            .first()
        )

        counts = _session_counts(relationship.id) if relationship else {"total": 0, "completed": 0}

        profile = user.mentor_profile if role_value == "mentor" else None

        def _csv_safe(value):
            text = "" if value is None else str(value)
            if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
                return f"'{text}"
            return text

        writer.writerow(
            [
                _csv_safe(str(user.id)),
                _csv_safe(user.display_name),
                _csv_safe(user.email),
                _csv_safe(role_value),
                _csv_safe(enum_value(user.account_status)),
                "yes" if completeness["is_complete"] else "no",
                _csv_safe(";".join(completeness["missing_fields"])),
                _csv_safe(enum_value(profile.category) if profile and profile.category else ""),
                _csv_safe(profile.company if profile else ""),
                _csv_safe(profile.industry if profile else ""),
                _csv_safe(enum_value(relationship.status) if relationship else "none"),
                counts["total"],
                counts["completed"],
            ]
        )

    record_audit(
        "admin.report.export",
        actor=current_user(),
        entity_type="report",
        entity_id="participants_csv",
        details={"role": role or "all", "account_status": account_status or "all"},
    )
    db.session.commit()

    filename = f"mentorlink_participants_{datetime.now(timezone.utc).strftime('%Y%m%d')}.csv"

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
        },
    )


# ----------------------------------------------------------
# POST /api/v1/admin/allotments/run (API-019)
# ----------------------------------------------------------

@api_bp.route("/admin/allotments/run", methods=["POST"])
@roles_required("admin")
def run_allotments():
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    elif not isinstance(data, dict):
        return error("Request body must be a JSON object.", 400)

    dry_run = data.get("dry_run", False)
    if not isinstance(dry_run, bool):
        return error("dry_run must be a boolean.", 400)

    min_score = data.get("min_score", 0.0)
    if isinstance(min_score, bool) or not isinstance(min_score, (int, float)) or min_score < 0:
        return error("min_score must be a non-negative number.", 400)

    student_ids = None
    if "student_ids" in data and data["student_ids"] is not None:
        if not isinstance(data["student_ids"], list):
            return error("student_ids must be a list of UUIDs.", 400)
        parsed_ids = []
        for raw_id in data["student_ids"]:
            parsed = parse_uuid(raw_id)
            if parsed is None:
                return error(f"Invalid student UUID: {raw_id}", 400)
            parsed_ids.append(parsed)
        student_ids = parsed_ids

    result = run_batch_allotment(
        actor=current_user(),
        dry_run=dry_run,
        min_score=float(min_score),
        student_ids=student_ids,
    )
    msg = "Batch allotment dry run completed." if dry_run else "Batch allotment completed."
    return success(data=result, message=msg)
