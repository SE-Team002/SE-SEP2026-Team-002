"""Admin dashboards, reports, progress-report listing and CSV export."""

import csv
import io
from collections import Counter
from datetime import datetime, timedelta, timezone

from sqlalchemy import func

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.message import Message
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship, ReallotmentRequest
from app.models.session import MentorshipSession
from app.models.student import StudentProfile
from app.models.user import User
from app.services.admin_common import USER_ROLES, AdminError, session_counts
from app.services.mentorship import (
    mentor_brief,
    progress_brief,
    session_brief,
    student_brief,
)
from app.services.profiles import user_completeness
from app.utils.audit import record_audit
from app.utils.auth import enum_value
from app.utils.validation import iso, paginate_query, parse_uuid

TERM_STARTS = {"jan": 1, "may": 5, "sep": 9}
DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
HEATMAP_WEEKS = 17
PROGRESS_STATUSES = {"on_track", "needs_attention", "excellent"}


def _count_by(query, column):
    return {
        enum_value(key): count
        for key, count in query.with_entities(column, func.count()).group_by(column)
    }


def _attach_pair(item, relationship_id):
    rel = db.session.get(MentorshipRelationship, relationship_id)
    if rel is not None:
        item["student"] = student_brief(db.session.get(User, rel.student_id))
        item["mentor"] = mentor_brief(db.session.get(User, rel.mentor_id))
    return item


# ----------------------------------------------------------
# Dashboard
# ----------------------------------------------------------

def dashboard_statistics():
    role_counts = _count_by(User.query, User.role)
    status_counts = _count_by(User.query, User.account_status)
    connection_counts = _count_by(MentorshipRelationship.query, MentorshipRelationship.status)

    total_sessions = MentorshipSession.query.count()
    completed_query = MentorshipSession.query.filter(MentorshipSession.status == "completed")
    completed_sessions = completed_query.count()
    confirmed_sessions = completed_query.filter(
        MentorshipSession.mentor_confirmed.is_(True),
        MentorshipSession.student_confirmed.is_(True),
    ).count()

    return {
        "total_users": User.query.count(),
        "role_counts": {role: role_counts.get(role, 0) for role in ("student", "mentor", "admin")},
        "account_status_counts": {
            status: status_counts.get(status, 0)
            for status in ("active", "pending_approval", "suspended", "deactivated")
        },
        "connection_health": {
            status: connection_counts.get(status, 0)
            for status in ("pending", "active", "paused", "completed", "cancelled")
        },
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


def _heat_level(count):
    if count >= 7:
        return 4
    if count >= 4:
        return 3
    if count >= 2:
        return 2
    if count >= 1:
        return 1
    return 0


def activity_heatmap(year_raw, term, contrib_type, user_filter):
    """GitHub-style 7 x 17 matrix of confirmed sessions and messages for one term."""
    try:
        year = int(year_raw or datetime.now(timezone.utc).year)
    except ValueError:
        raise AdminError("year must be an integer.") from None
    if year < 1970 or year > 2100:
        raise AdminError("year must be between 1970 and 2100.")
    if term not in TERM_STARTS:
        raise AdminError("term must be one of jan, may, sep.")
    if contrib_type not in {"all", "meetings", "messages"}:
        raise AdminError("type must be one of all, meetings, messages.")
    if user_filter not in {"all", "mentees", "mentors"}:
        raise AdminError("role must be one of all, mentees, mentors.")

    start_dt = datetime(year, TERM_STARTS[term], 1, tzinfo=timezone.utc).date()
    end_dt = start_dt + timedelta(days=HEATMAP_WEEKS * 7 - 1)
    # Pad the SQL window by a day on each side; exact bucketing happens below.
    range_start = datetime.combine(start_dt - timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
    range_end = datetime.combine(end_dt + timedelta(days=2), datetime.min.time(), tzinfo=timezone.utc)

    def bucket(counter, values):
        for value in values:
            if value is None:
                continue
            day = value.date()
            if start_dt <= day <= end_dt:
                counter[day] += 1

    meeting_counts = Counter()
    message_counts = Counter()

    if contrib_type in {"all", "meetings"}:
        session_dt = func.coalesce(MentorshipSession.scheduled_at, MentorshipSession.completed_at)
        rows = (
            db.session.query(session_dt)
            .filter(
                MentorshipSession.status == "completed",
                MentorshipSession.mentor_confirmed.is_(True),
                MentorshipSession.student_confirmed.is_(True),
                session_dt >= range_start,
                session_dt < range_end,
            )
            .all()
        )
        bucket(meeting_counts, (dt for (dt,) in rows))

    if contrib_type in {"all", "messages"}:
        target_role = {"mentees": "student", "mentors": "mentor"}.get(user_filter)
        message_query = db.session.query(Message.sent_at).filter(
            Message.sent_at >= range_start,
            Message.sent_at < range_end,
        )
        if target_role:
            message_query = message_query.join(User, User.id == Message.sender_id).filter(
                User.role == target_role
            )
        bucket(message_counts, (sent_at for (sent_at,) in message_query.all()))

    matrix = []
    for d_idx in range(7):
        row = []
        for w_idx in range(HEATMAP_WEEKS):
            cell_date = start_dt + timedelta(days=w_idx * 7 + d_idx)
            m_cnt = meeting_counts.get(cell_date, 0)
            msg_cnt = message_counts.get(cell_date, 0)
            row.append({
                "dayIndex": d_idx,
                "weekIndex": w_idx,
                "dayName": DAY_NAMES[d_idx],
                "date": cell_date.strftime("%b %d, %Y"),
                "isoDate": cell_date.isoformat(),
                "level": _heat_level(m_cnt + msg_cnt),
                "count": m_cnt + msg_cnt,
                "meetingsCount": m_cnt,
                "messagesCount": msg_cnt,
            })
        matrix.append(row)

    total_meetings = sum(meeting_counts.values())
    total_messages = sum(message_counts.values())
    return {
        "year": year,
        "term": term,
        "type": contrib_type,
        "role": user_filter,
        "total_contributions": total_meetings + total_messages,
        "mutual_sessions": total_meetings,
        "messages_count": total_messages,
        "matrix": matrix,
    }


# ----------------------------------------------------------
# Reports summary
# ----------------------------------------------------------

def reports_summary(date_from, date_to):
    users_query = User.query
    relationships_query = MentorshipRelationship.query
    sessions_query = MentorshipSession.query

    if date_from is not None:
        users_query = users_query.filter(User.created_at >= date_from)
        relationships_query = relationships_query.filter(MentorshipRelationship.started_at >= date_from)
        sessions_query = sessions_query.filter(MentorshipSession.scheduled_at >= date_from)

    if date_to is not None:
        users_query = users_query.filter(User.created_at <= date_to)
        relationships_query = relationships_query.filter(MentorshipRelationship.started_at <= date_to)
        sessions_query = sessions_query.filter(MentorshipSession.scheduled_at <= date_to)

    new_user_roles = _count_by(users_query, User.role)
    connection_health = _count_by(relationships_query, MentorshipRelationship.status)

    sessions_total = sessions_query.count()
    completed_query = sessions_query.filter(MentorshipSession.status == "completed")
    completed_count = completed_query.count()
    confirmed_count = completed_query.filter(
        MentorshipSession.mentor_confirmed.is_(True),
        MentorshipSession.student_confirmed.is_(True),
    ).count()
    feedback_sessions_count = sessions_query.filter(
        MentorshipSession.mentor_feedback.isnot(None),
        MentorshipSession.mentor_feedback != "",
    ).count()

    student_profiles = StudentProfile.query.join(User, User.id == StudentProfile.user_id).filter(
        User.role == "student"
    )
    mentor_profiles = MentorProfile.query.join(User, User.id == MentorProfile.user_id).filter(
        User.role == "mentor"
    )

    mentor_industries = Counter({
        industry: count
        for industry, count in mentor_profiles.filter(MentorProfile.industry.isnot(None))
        .filter(MentorProfile.industry != "")
        .with_entities(MentorProfile.industry, func.count())
        .group_by(MentorProfile.industry)
    })

    # Domains are JSON lists, so they are counted in Python, but only those
    # two columns are loaded.
    student_domains = Counter()
    for targets, preferred in student_profiles.with_entities(
        StudentProfile.target_industries, StudentProfile.preferred_domains
    ):
        for domain in (targets or []) + (preferred or []):
            student_domains[domain] += 1

    progress_counts = {
        key: count
        for key, count in db.session.query(
            ProgressUpdate.overall_progress, func.count(ProgressUpdate.id)
        )
        .filter(ProgressUpdate.overall_progress.isnot(None))
        .group_by(ProgressUpdate.overall_progress)
    }

    return {
        "range": {
            "from": iso(date_from) if date_from else None,
            "to": iso(date_to) if date_to else None,
        },
        "participation": {
            "total_students": User.query.filter(User.role == "student").count(),
            # Same rule as the admin dashboard: pending, rejected and suspended
            # mentor accounts are not counted as mentors.
            "total_mentors": User.query.filter(
                User.role == "mentor", User.account_status == "active"
            ).count(),
            "students_with_active_mentor": student_profiles.filter(
                StudentProfile.has_active_mentor.is_(True)
            ).count(),
            # Only mentors students can actually be matched with.
            "mentors_available": mentor_profiles.filter(
                User.account_status == "active",
                MentorProfile.is_verified.is_(True),
                MentorProfile.is_available.is_(True),
            ).count(),
            "mentors_at_capacity": mentor_profiles.filter(
                User.account_status == "active",
                func.coalesce(MentorProfile.active_mentee_count, 0)
                >= func.coalesce(MentorProfile.max_mentees, 0)
            ).count(),
        },
        "new_users": {
            "total": sum(new_user_roles.values()),
            "students": new_user_roles.get("student", 0),
            "mentors": new_user_roles.get("mentor", 0),
        },
        "connection_health": {
            key: connection_health.get(key, 0)
            for key in ("active", "pending", "completed", "cancelled", "paused")
        },
        "sessions": {
            "total": sessions_total,
            "completed": completed_count,
            "attendance_confirmed": confirmed_count,
            "feedback_logged": feedback_sessions_count,
            "attendance_rate": (
                round(confirmed_count * 100 / completed_count, 2) if completed_count else 0.0
            ),
        },
        "progress_reports": {
            "total": sum(progress_counts.values()),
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


# ----------------------------------------------------------
# Progress reports
# ----------------------------------------------------------

def progress_reports(status_filter, relationship_id_raw, page, per_page):
    if status_filter and status_filter not in PROGRESS_STATUSES:
        raise AdminError("Invalid overall_progress filter.")

    query = ProgressUpdate.query.filter(ProgressUpdate.overall_progress.isnot(None))
    if status_filter:
        query = query.filter_by(overall_progress=status_filter)
    if relationship_id_raw:
        parsed = parse_uuid(relationship_id_raw)
        if parsed is None:
            raise AdminError("Invalid relationship_id.")
        query = query.filter_by(relationship_id=parsed)

    rows, meta = paginate_query(query.order_by(ProgressUpdate.created_at.desc()), page, per_page)
    reports = [_attach_pair(progress_brief(row), row.relationship_id) for row in rows]

    feedback_sessions = (
        MentorshipSession.query
        .filter(MentorshipSession.mentor_feedback.isnot(None))
        .order_by(MentorshipSession.mentor_confirmed_at.desc())
        .limit(20)
        .all()
    )
    session_feedback = [
        _attach_pair(session_brief(sess), sess.relationship_id) for sess in feedback_sessions
    ]

    return {"reports": reports, "session_feedback": session_feedback, "pagination": meta}


# ----------------------------------------------------------
# CSV export
# ----------------------------------------------------------

CSV_HEADER = [
    "user_id", "display_name", "email", "role", "account_status",
    "onboarding_complete", "missing_fields", "mentor_category", "mentor_company",
    "mentor_industry", "connection_status", "total_sessions", "completed_sessions",
]


def csv_safe(value):
    """Neutralise spreadsheet formula injection (OWASP CSV injection)."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def participants_csv(role, account_status, date_from, date_to, actor):
    """Return (csv_text, filename) for the participant export."""
    query = User.query
    if role:
        if role not in USER_ROLES:
            raise AdminError("Invalid role filter.")
        query = query.filter_by(role=role)
    if account_status:
        query = query.filter_by(account_status=account_status)
    if date_from is not None:
        query = query.filter(User.created_at >= date_from)
    if date_to is not None:
        query = query.filter(User.created_at <= date_to)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(CSV_HEADER)

    for user in query.order_by(User.display_name.asc()).all():
        completeness = user_completeness(user)
        role_value = enum_value(user.role)
        relationship = (
            MentorshipRelationship.query
            .filter(db.or_(
                MentorshipRelationship.student_id == user.id,
                MentorshipRelationship.mentor_id == user.id,
            ))
            .order_by(MentorshipRelationship.started_at.desc())
            .first()
        )
        counts = session_counts(relationship.id) if relationship else {"total": 0, "completed": 0}
        profile = user.mentor_profile if role_value == "mentor" else None

        writer.writerow([
            csv_safe(str(user.id)),
            csv_safe(user.display_name),
            csv_safe(user.email),
            csv_safe(role_value),
            csv_safe(enum_value(user.account_status)),
            "yes" if completeness["is_complete"] else "no",
            csv_safe(";".join(completeness["missing_fields"])),
            csv_safe(enum_value(profile.category) if profile and profile.category else ""),
            csv_safe(profile.company if profile else ""),
            csv_safe(profile.industry if profile else ""),
            csv_safe(enum_value(relationship.status) if relationship else "none"),
            counts["total"],
            counts["completed"],
        ])

    record_audit(
        "admin.report.export",
        actor=actor,
        entity_type="report",
        entity_id="participants_csv",
        details={"role": role or "all", "account_status": account_status or "all"},
    )
    db.session.commit()

    filename = f"mentorlink_participants_{datetime.now(timezone.utc).strftime('%Y%m%d')}.csv"
    return output.getvalue(), filename
