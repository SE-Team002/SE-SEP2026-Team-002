"""Mentorship sessions, attendance, progress and dashboard metrics."""

from datetime import datetime, timezone
import uuid as _uuid

from flask import current_app, request

from app.api import api_bp
from app.extensions import db, limiter
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.models.session_plan import SessionPlanEdit
from app.services.mentorship import (
    clean_meeting_link,
    compute_skill_bridge,
    pair_role,
    progress_brief,
    session_brief,
)
from app.services.session_planner import build_session_plan
from app.services.ai_client import AIUnavailable, is_configured
from app.services.ai_suggestions import (
    analyze_transcript,
    draft_session_prep,
    suggest_session_plan,
    suggest_study_guides,
)
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import current_role, current_user, roles_required

OVERALL_PROGRESS_VALUES = {"on_track", "needs_attention", "excellent"}
NON_TASK_MILESTONES = {
    "MENTEE_TRANSCRIPT_V1",
    "MENTORSHIP_FINAL_REPORT",
    "MENTORLINK_PRE_CALL_PULSE",
    "MENTORLINK_ARTIFACT_PIN",
}
NON_TASK_TITLES = {
    "mentee transcript context",
    "final mentorship outcome report",
}


def _is_task_record(milestone, goal_title):
    if (milestone or "") in NON_TASK_MILESTONES:
        return False
    return (goal_title or "").strip().casefold() not in NON_TASK_TITLES
FORBIDDEN_RATING_KEYS = ("rating", "ratings", "score", "stars", "rating_fields")
from app.utils.responses import error, success
from app.utils.validation import (
    get_pagination,
    iso,
    json_body,
    paginate_query,
    parse_datetime,
)


def _relationship(relationship_id):
    return db.session.get(MentorshipRelationship, relationship_id)


def _membership_error(relationship, user):
    role = pair_role(relationship, user.id)
    if role is None:
        return error("Only the mentor and student in this mentorship can access it.", 403)
    return None


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/sessions (API-029)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/sessions", methods=["POST"])
@roles_required("student", "mentor")
def create_session(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    if str(relationship.status) != "active":
        return error("Sessions can only be scheduled for an active mentorship.", 409)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    topic = str(data.get("topic") or "").strip()
    if not topic:
        return error("Session topic is required.", 400)
    if len(topic) > 255:
        return error("Session topic cannot exceed 255 characters.", 400)

    try:
        scheduled_at = parse_datetime(data.get("scheduled_at"))
    except (TypeError, ValueError):
        return error("scheduled_at must be a valid ISO-8601 datetime.", 400)

    if scheduled_at is None:
        return error("scheduled_at is required.", 400)

    if scheduled_at <= datetime.now(timezone.utc):
        return error("scheduled_at must be in the future.", 400)

    duration = data.get("duration_minutes", 30)
    if isinstance(duration, bool) or not isinstance(duration, int):
        return error("duration_minutes must be an integer.", 400)
    if duration < 15 or duration > 480:
        return error("duration_minutes must be between 15 and 480.", 400)

    notes = data.get("notes")
    if notes is not None:
        notes = str(notes)
        if len(notes) > 2000:
            return error("Notes cannot exceed 2000 characters.", 400)

    session = MentorshipSession(
        relationship_id=relationship.id,
        created_by=user.id,
        topic=topic,
        notes=notes,
        scheduled_at=scheduled_at,
        duration_minutes=duration,
        status="scheduled",
    )

    db.session.add(session)
    notifications.on_session_scheduled(session, relationship, user)
    db.session.commit()

    return success(
        data={"session": session_brief(session, include_meeting_link=True)},
        message="Session scheduled.",
        status=201,
    )


# ----------------------------------------------------------
# GET /api/v1/mentorships/{id}/sessions (API-030)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/sessions", methods=["GET"])
@roles_required("student", "mentor")
def list_sessions(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    page, per_page = get_pagination()
    query = MentorshipSession.query.filter_by(relationship_id=relationship.id)

    status = (request.args.get("status") or "").strip().lower()
    if status:
        if status not in {"scheduled", "completed", "cancelled", "no_show"}:
            return error("Invalid session status filter.", 400)
        query = query.filter_by(status=status)

    try:
        date_from = parse_datetime(request.args.get("from"))
        date_to = parse_datetime(request.args.get("to"))
    except (TypeError, ValueError):
        return error("from/to must be valid ISO-8601 datetimes.", 400)

    if date_from is not None:
        query = query.filter(MentorshipSession.scheduled_at >= date_from)
    if date_to is not None:
        query = query.filter(MentorshipSession.scheduled_at <= date_to)

    query = query.order_by(MentorshipSession.scheduled_at.asc())
    items, meta = paginate_query(query, page, per_page)

    return success(
        data={
            "sessions": [session_brief(item, include_meeting_link=True) for item in items],
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# POST /api/v1/sessions/{id}/attendance (API-031)
# ----------------------------------------------------------

@api_bp.route("/sessions/<uuid:session_id>/attendance", methods=["POST"])
@roles_required("student", "mentor")
def confirm_attendance(session_id):
    user = current_user()
    role = current_role()
    session = db.session.get(MentorshipSession, session_id)

    if session is None:
        return error("Session not found.", 404)

    relationship = _relationship(session.relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    if str(relationship.status) != "active":
        return error("Attendance can only be recorded for an active mentorship.", 409)

    if str(session.status) in {"cancelled", "no_show"}:
        return error("Cannot confirm attendance for a cancelled or no-show session.", 409)

    data = json_body() or {}
    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    confirmed = data.get("confirmed", True)

    if not isinstance(confirmed, bool):
        return error("confirmed must be a boolean.", 400)

    if not confirmed:
        return error("Only positive attendance confirmations are accepted.", 400)

    conducted_at_raw = data.get("conducted_at") or data.get("scheduled_at")
    conducted_at = None
    if conducted_at_raw is not None:
        try:
            conducted_at = parse_datetime(conducted_at_raw)
        except (TypeError, ValueError):
            return error("conducted_at must be a valid ISO-8601 datetime.", 400)

    now = datetime.now(timezone.utc)

    if conducted_at is not None:
        if conducted_at > now:
            return error("conducted_at cannot be in the future.", 400)
    else:
        start = session.scheduled_at
        if start is not None and start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)  # SQLite returns naive UTC
        if start is not None and start > now:
            return error(
                "Attendance can only be confirmed after the session's scheduled time.",
                409,
                scheduled_at=iso(session.scheduled_at),
            )

    if conducted_at is not None:
        session.scheduled_at = conducted_at

    if role == "student":
        if session.student_confirmed:
            return success(
                data={"session": session_brief(session, include_meeting_link=True)},
                message="Student attendance was already confirmed.",
            )
        session.student_confirmed = True
        session.student_confirmed_at = now
    else:
        if session.mentor_confirmed:
            return success(
                data={"session": session_brief(session, include_meeting_link=True)},
                message="Mentor attendance was already confirmed.",
            )
        feedback_notes = str(
            data.get("feedback_notes") or data.get("mentor_feedback") or ""
        ).strip()
        if not feedback_notes:
            return error(
                "Mentor attendance confirmation requires feedback_notes.",
                400,
            )
        if len(feedback_notes) > 2000:
            return error("feedback_notes cannot exceed 2000 characters.", 400)
        session.mentor_confirmed = True
        session.mentor_confirmed_at = now
        session.mentor_feedback = feedback_notes

    if session.mentor_confirmed and session.student_confirmed:
        if str(session.status) == "scheduled":
            session.status = "completed"
        session.completed_at = conducted_at or session.completed_at or now

    notifications.on_attendance_confirmed(session, relationship, user)
    db.session.commit()

    return success(
        data={"session": session_brief(session, include_meeting_link=True)},
        message="Attendance confirmed.",
    )


# ----------------------------------------------------------
# POST /api/v1/sessions/{id}/log (API-060)
# ----------------------------------------------------------

@api_bp.route("/sessions/<uuid:session_id>/log", methods=["POST"])
@roles_required("student", "mentor")
def submit_session_log(session_id):
    user = current_user()
    session = db.session.get(MentorshipSession, session_id)
    if session is None:
        return error("Session not found.", 404)

    relationship = _relationship(session.relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    # Strictly disallow numerical star ratings (non-judgmental policy)
    for forbidden in ("rating", "ratings", "score", "stars", "rating_fields"):
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    topic_summary = str(data.get("topic_summary") or data.get("topic") or "").strip()
    if topic_summary:
        if len(topic_summary) > 255:
            return error("topic_summary cannot exceed 255 characters.", 400)
        session.topic = topic_summary

    action_items = data.get("action_items")
    notes_text = str(data.get("notes") or "").strip()
    if action_items:
        if isinstance(action_items, list):
            items_str = "\n".join(f"- {str(item).strip()}" for item in action_items if str(item).strip())
        else:
            items_str = str(action_items).strip()
        combined_notes = f"{notes_text}\n\nAction Items:\n{items_str}".strip() if notes_text else f"Action Items:\n{items_str}".strip()
    else:
        combined_notes = notes_text

    if combined_notes:
        if len(combined_notes) > 4000:
            return error("Session notes and action items cannot exceed 4000 characters.", 400)
        session.notes = combined_notes

    duration = data.get("duration_minutes")
    if not topic_summary and not combined_notes and duration is None:
        return error(
            "At least one of topic_summary, notes, action_items, or duration_minutes is required.",
            400,
        )

    if duration is not None:
        if isinstance(duration, bool) or not isinstance(duration, int) or duration < 15 or duration > 480:
            return error("duration_minutes must be an integer between 15 and 480.", 400)
        session.duration_minutes = duration

    db.session.commit()

    return success(
        data={
            "session_id": str(session.id),
            "topic": session.topic,
            "notes": session.notes,
            "duration_minutes": session.duration_minutes,
            "status": str(session.status),
            "mentor_confirmed": session.mentor_confirmed,
            "student_confirmed": session.student_confirmed,
        },
        message="Session log recorded successfully.",
    )


# ----------------------------------------------------------
# GET /api/v1/sessions/{id}/log (API-061)
# ----------------------------------------------------------

@api_bp.route("/sessions/<uuid:session_id>/log", methods=["GET"])
@roles_required("student", "mentor")
def get_session_log(session_id):
    user = current_user()
    session = db.session.get(MentorshipSession, session_id)
    if session is None:
        return error("Session not found.", 404)

    relationship = _relationship(session.relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    return success(
        data={
            "session_id": str(session.id),
            "topic": session.topic,
            "notes": session.notes,
            "duration_minutes": session.duration_minutes,
            "status": str(session.status),
            "scheduled_at": iso(session.scheduled_at),
            "completed_at": iso(session.completed_at),
            "mentor_confirmed": session.mentor_confirmed,
            "student_confirmed": session.student_confirmed,
        }
    )


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/progress (API-032)
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/progress", methods=["POST"])
@roles_required("student", "mentor")
def create_progress_update(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    if str(relationship.status) != "active":
        return error("Progress updates can only be recorded for an active mentorship.", 409)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    goal_title = str(data.get("goal_title") or "").strip()
    if not goal_title:
        return error("goal_title is required.", 400)
    if len(goal_title) > 255:
        return error("goal_title cannot exceed 255 characters.", 400)

    milestone = data.get("milestone")
    if milestone is not None:
        milestone = str(milestone)
        if len(milestone) > 255:
            return error("milestone cannot exceed 255 characters.", 400)

    notes = data.get("notes")
    if notes is not None:
        notes = str(notes)
        if len(notes) > 2000:
            return error("notes cannot exceed 2000 characters.", 400)

    progress_percent = data.get("progress_percent", 0)
    if isinstance(progress_percent, bool) or not isinstance(progress_percent, int):
        return error("progress_percent must be an integer.", 400)
    if progress_percent < 0 or progress_percent > 100:
        return error("progress_percent must be between 0 and 100.", 400)

    task_completed = data.get("task_completed", False)
    if not isinstance(task_completed, bool):
        return error("task_completed must be a boolean.", 400)

    # A new allocation starts at 0% and is incomplete. Later progress and
    # completion updates for the same task are allowed. Transcripts, reports,
    # session updates and shared links can repeat their titles.
    is_allocation = (
        not task_completed
        and progress_percent == 0
        and _is_task_record(milestone, goal_title)
    )
    if is_allocation:
        MentorshipRelationship.query.filter_by(id=relationship.id).with_for_update().first()
        existing = ProgressUpdate.query.filter_by(relationship_id=relationship.id).all()
        wanted = goal_title.casefold()
        if any(
            _is_task_record(item.milestone, item.goal_title)
            and (item.goal_title or "").strip().casefold() == wanted
            for item in existing
        ):
            return error("This task has already been allotted.", 409)

    update = ProgressUpdate(
        relationship_id=relationship.id,
        created_by=user.id,
        goal_title=goal_title,
        milestone=milestone,
        notes=notes,
        progress_percent=progress_percent,
        task_completed=task_completed,
    )

    db.session.add(update)
    db.session.commit()

    return success(
        data={"progress": progress_brief(update)},
        message="Progress update recorded.",
        status=201,
    )


# ----------------------------------------------------------
# GET /api/v1/mentorships/{id}/progress
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/progress", methods=["GET"])
@roles_required("student", "mentor")
def list_progress_updates(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    page, per_page = get_pagination()
    query = (
        ProgressUpdate.query
        .filter_by(relationship_id=relationship.id)
        .order_by(ProgressUpdate.created_at.desc())
    )
    items, meta = paginate_query(query, page, per_page)

    return success(
        data={
            "progress": [progress_brief(item) for item in items],
            "pagination": meta,
        }
    )


# ----------------------------------------------------------
# GET /api/v1/dashboard/me/session-metrics (API-033)
# ----------------------------------------------------------

@api_bp.route("/dashboard/me/session-metrics", methods=["GET"])
@roles_required("student", "mentor")
def session_metrics():
    user = current_user()
    role = current_role()

    # Only the current mentorship counts: once one ends, its sessions
    # leave the dashboard and the counters start again from zero.
    relationship_query = MentorshipRelationship.query.filter_by(status="active")
    if role == "student":
        relationship_query = relationship_query.filter_by(student_id=user.id)
    else:
        relationship_query = relationship_query.filter_by(mentor_id=user.id)

    relationship_ids = [row.id for row in relationship_query.all()]
    now = datetime.now(timezone.utc)

    if not relationship_ids:
        return success(
            data={
                "metrics": {
                    "relationship_count": 0,
                    "total_sessions": 0,
                    "conducted_sessions": 0,
                    "scheduled_sessions": 0,
                    "attendance_rate": 0.0,
                },
                "next_session": None,
            }
        )

    session_query = MentorshipSession.query.filter(
        MentorshipSession.relationship_id.in_(relationship_ids)
    )
    total_sessions = session_query.count()
    conducted_sessions = session_query.filter_by(status="completed").count()
    scheduled_sessions = session_query.filter_by(status="scheduled").count()

    completed_confirmed = session_query.filter(
        MentorshipSession.status == "completed",
        MentorshipSession.mentor_confirmed.is_(True),
        MentorshipSession.student_confirmed.is_(True),
    ).count()

    attendance_rate = (
        round(completed_confirmed * 100 / conducted_sessions, 2)
        if conducted_sessions
        else 0.0
    )

    next_session = (
        session_query.filter(
            MentorshipSession.status == "scheduled",
            MentorshipSession.scheduled_at >= now,
        )
        .order_by(MentorshipSession.scheduled_at.asc())
        .first()
    )

    return success(
        data={
            "metrics": {
                "relationship_count": len(relationship_ids),
                "total_sessions": total_sessions,
                "conducted_sessions": conducted_sessions,
                "scheduled_sessions": scheduled_sessions,
                "attendance_rate": attendance_rate,
            },
            "next_session": session_brief(next_session, include_meeting_link=True) if next_session else None,
            "generated_at": iso(now),
        }
    )


# ----------------------------------------------------------
# GET /api/v1/dashboard/me/skill-bridge
# ----------------------------------------------------------

@api_bp.route("/dashboard/me/skill-bridge", methods=["GET"])
@roles_required("student", "mentor")
def skill_bridge_radar():
    """Return Skill-Bridge orbit alignment, gap rings, and next recommended topic."""
    user = current_user()
    role = current_role()
    raw_rel_id = (request.args.get("relationship_id") or "").strip()

    relationship = None
    if raw_rel_id:
        try:
            rel_uuid = _uuid.UUID(raw_rel_id)
        except ValueError:
            return error("relationship_id must be a valid UUID.", 400)
        relationship = _relationship(rel_uuid)
        if relationship is None:
            return error("Mentorship not found.", 404)
        denied = _membership_error(relationship, user)
        if denied:
            return denied
    else:
        query = MentorshipRelationship.query.filter_by(status="active")
        if role == "student":
            query = query.filter_by(student_id=user.id)
        else:
            query = query.filter_by(mentor_id=user.id)
        relationship = query.order_by(MentorshipRelationship.started_at.desc()).first()

    return success(data=compute_skill_bridge(user, relationship))


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/skill-bridge-visibility
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/skill-bridge-visibility", methods=["POST"])
@roles_required("mentor")
def set_skill_bridge_visibility(relationship_id):
    """Let the mentor show or hide the skill bridge on this student's dashboard."""
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can share the skill bridge.", 403)
    if str(relationship.status) != "active":
        return error("Skill bridge can only be shared for an active mentorship.", 409)

    data = json_body() or {}
    shared = data.get("shared")
    if not isinstance(shared, bool):
        return error("shared must be true or false.", 400)

    relationship.skill_bridge_shared = shared
    db.session.commit()
    return success(
        data={
            "relationship_id": str(relationship.id),
            "skill_bridge_shared": bool(relationship.skill_bridge_shared),
        },
        message="Skill bridge is now visible on the student dashboard." if shared else "Skill bridge hidden from the student dashboard.",
    )


# ----------------------------------------------------------
# PUT /api/v1/mentorships/{id}/meeting-link
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/meeting-link", methods=["PUT"])
@roles_required("mentor")
def set_meeting_link(relationship_id):
    """The mentor sets one video-call link used for every session with this student."""
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can set the meeting link.", 403)
    if str(relationship.status) != "active":
        return error("A meeting link can only be set for an active mentorship.", 409)

    data = json_body() or {}
    if "meeting_link" not in data:
        return error("meeting_link is required (use null or an empty string to remove it).", 400)
    link, problem = clean_meeting_link(data.get("meeting_link"))
    if problem:
        return error(problem, 400)

    changed = link != relationship.meeting_link
    relationship.meeting_link = link
    if changed:
        record_audit(
            "mentorship.meeting_link",
            actor=user,
            entity_type="mentorship",
            entity_id=relationship.id,
            details={"set": link is not None},
        )
        if link:
            notifications.on_meeting_link_set(relationship, user)
    db.session.commit()
    return success(
        data={"relationship_id": str(relationship.id), "meeting_link": relationship.meeting_link},
        message="Meeting link saved." if link else "Meeting link removed.",
    )


# ----------------------------------------------------------
# POST /api/v1/sessions/{id}/cancel
# ----------------------------------------------------------

@api_bp.route("/sessions/<uuid:session_id>/cancel", methods=["POST"])
@roles_required("mentor")
def cancel_session(session_id):
    """Mentor cancels a scheduled session that has not been attended yet.

    The session is kept (status ``cancelled``) so both sides can still see it;
    the session plan drops it and suggests that topic again if still needed.
    """
    user = current_user()
    session = db.session.get(MentorshipSession, session_id)
    if session is None:
        return error("Session not found.", 404)

    relationship = _relationship(session.relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can cancel its sessions.", 403)
    if str(relationship.status) != "active":
        return error("Sessions can only be cancelled for an active mentorship.", 409)
    if str(session.status) != "scheduled":
        return error("Only scheduled sessions can be cancelled.", 409)
    if session.mentor_confirmed or session.student_confirmed:
        return error("Attendance has already been recorded for this session.", 409)

    data = json_body() or {}
    reason = str(data.get("reason") or "").strip()
    if len(reason) > 500:
        return error("Reason cannot exceed 500 characters.", 400)

    session.status = "cancelled"
    if reason:
        note = f"Cancelled by mentor: {reason}"
        session.notes = f"{session.notes}\n{note}" if session.notes else note

    record_audit(
        "mentorship.session.cancel",
        actor=user,
        entity_type="mentorship_session",
        entity_id=session.id,
        details={"relationship_id": str(relationship.id), "reason": reason or None},
    )
    notifications.on_session_cancelled(session, relationship, user, reason or None)
    db.session.commit()
    return success(data={"session": session_brief(session, include_meeting_link=True)}, message="Session cancelled.")


# ----------------------------------------------------------
# POST /api/v1/sessions/{id}/reschedule
# ----------------------------------------------------------

@api_bp.route("/sessions/<uuid:session_id>/reschedule", methods=["POST"])
@roles_required("mentor")
def reschedule_session(session_id):
    """Mentor moves a scheduled session to a new time.

    The same session is updated, so there is one "Session rescheduled" email
    and the student's calendar event moves instead of being replaced. A
    "Rescheduled from ... to ..." line is added to the notes, which the
    dashboards use to show the session as rescheduled.
    """
    user = current_user()
    session = db.session.get(MentorshipSession, session_id)
    if session is None:
        return error("Session not found.", 404)

    relationship = _relationship(session.relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can reschedule its sessions.", 403)
    if str(relationship.status) != "active":
        return error("Sessions can only be rescheduled for an active mentorship.", 409)
    if str(session.status) != "scheduled":
        return error("Only scheduled sessions can be rescheduled.", 409)
    if session.mentor_confirmed or session.student_confirmed:
        return error("Attendance has already been recorded for this session.", 409)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    try:
        scheduled_at = parse_datetime(data.get("scheduled_at"))
    except (TypeError, ValueError):
        return error("scheduled_at must be a valid ISO-8601 datetime.", 400)
    if scheduled_at is None:
        return error("scheduled_at is required.", 400)
    if scheduled_at <= datetime.now(timezone.utc):
        return error("scheduled_at must be in the future.", 400)

    topic = session.topic
    if data.get("topic") is not None:
        topic = str(data.get("topic")).strip()
        if not topic:
            return error("Session topic cannot be empty.", 400)
        if len(topic) > 255:
            return error("Session topic cannot exceed 255 characters.", 400)

    duration = session.duration_minutes or 30
    if data.get("duration_minutes") is not None:
        duration = data.get("duration_minutes")
        if isinstance(duration, bool) or not isinstance(duration, int):
            return error("duration_minutes must be an integer.", 400)
        if duration < 15 or duration > 480:
            return error("duration_minutes must be between 15 and 480.", 400)

    reason = str(data.get("reason") or "").strip()
    if len(reason) > 500:
        return error("Reason cannot exceed 500 characters.", 400)

    old_time = session.scheduled_at
    note = (
        f"Rescheduled from {notifications.when_text(old_time)} "
        f"to {notifications.when_text(scheduled_at)}"
    )
    if reason:
        note = f"{note}: {reason}"

    session.scheduled_at = scheduled_at
    session.topic = topic
    session.duration_minutes = duration
    session.notes = f"{session.notes}\n{note}" if session.notes else note

    record_audit(
        "mentorship.session.reschedule",
        actor=user,
        entity_type="mentorship_session",
        entity_id=session.id,
        details={
            "relationship_id": str(relationship.id),
            "old_scheduled_at": iso(old_time),
            "new_scheduled_at": iso(scheduled_at),
            "reason": reason or None,
        },
    )
    notifications.on_session_rescheduled(session, relationship, user, old_time, reason or None)
    db.session.commit()
    return success(data={"session": session_brief(session, include_meeting_link=True)}, message="Session rescheduled.")


# ----------------------------------------------------------
# GET /api/v1/mentorships/{id}/session-plan
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/session-plan", methods=["GET"])
@roles_required("student", "mentor")
def get_session_plan(relationship_id):
    """Suggested, personalised session plan for an active mentorship.

    The plan is advisory: the mentor decides what is actually scheduled, and
    scheduled sessions always take precedence over suggestions.
    """
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    if str(relationship.status) != "active":
        return error("A session plan is only available for an active mentorship.", 409)

    return success(data={"plan": build_session_plan(relationship)})


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/session-prep/ai-draft
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/session-prep/ai-draft", methods=["POST"])
@limiter.limit("12 per minute")
@roles_required("student", "mentor")
def ai_session_prep(relationship_id):
    """Draft a session-prep message and questions for this mentorship."""
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    denied = _membership_error(relationship, user)
    if denied:
        return denied
    if str(relationship.status) != "active":
        return error("Session prep is only available for an active mentorship.", 409)
    if not is_configured():
        return error("AI drafting is not available right now.", 503)

    data = json_body() or {}
    note = data.get("note")
    intent = data.get("intent")
    if note is not None and not isinstance(note, str):
        return error("note must be a string.", 400)
    if intent is not None and not isinstance(intent, str):
        return error("intent must be a string.", 400)
    if isinstance(note, str) and len(note) > 2000:
        return error("note cannot exceed 2000 characters.", 400)

    try:
        draft = draft_session_prep(user, relationship, note=note, intent=intent)
    except AIUnavailable:
        current_app.logger.exception("Session-prep AI draft failed")
        return error("Could not draft that just now. Try again in a moment.", 502)
    return success(data=draft)


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/session-plan/ai-suggest
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/session-plan/ai-suggest", methods=["POST"])
@limiter.limit("12 per minute")
@roles_required("mentor")
def ai_session_plan_suggest(relationship_id):
    """Suggest a title, objective and agenda for the mentor's next session."""
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can generate a session plan.", 403)
    if str(relationship.status) != "active":
        return error("A session plan is only available for an active mentorship.", 409)
    if not is_configured():
        return error("AI planning is not available right now.", 503)

    data = json_body() or {}
    focus_skill = data.get("focus_skill")
    note = data.get("note")
    if focus_skill is not None and not isinstance(focus_skill, str):
        return error("focus_skill must be a string.", 400)
    if note is not None and not isinstance(note, str):
        return error("note must be a string.", 400)
    if isinstance(note, str) and len(note) > 2000:
        return error("note cannot exceed 2000 characters.", 400)

    try:
        suggestion = suggest_session_plan(user, relationship, focus_skill=focus_skill, note=note)
    except AIUnavailable:
        current_app.logger.exception("Session-plan AI suggestion failed")
        return error("Could not generate a plan just now. Try again in a moment.", 502)
    return success(data=suggestion)


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/study-guides/ai-suggest
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/study-guides/ai-suggest", methods=["POST"])
@limiter.limit("12 per minute")
@roles_required("mentor")
def ai_study_guides_suggest(relationship_id):
    """Suggest study guides the mentor can share with this mentee."""
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can suggest study guides.", 403)
    if str(relationship.status) != "active":
        return error("Study guides are only available for an active mentorship.", 409)
    if not is_configured():
        return error("AI suggestions are not available right now.", 503)

    data = json_body() or {}
    categories = data.get("categories")
    if categories is not None and not isinstance(categories, list):
        return error("categories must be a list of strings.", 400)

    try:
        suggestion = suggest_study_guides(user, relationship, categories=categories)
    except AIUnavailable:
        current_app.logger.exception("Study-guide AI suggestion failed")
        return error("Could not suggest guides just now. Try again in a moment.", 502)
    return success(data=suggestion)


# ----------------------------------------------------------
# POST /api/v1/mentorships/{id}/transcript/ai-analyze
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/transcript/ai-analyze", methods=["POST"])
@limiter.limit("12 per minute")
@roles_required("mentor")
def ai_transcript_analyze(relationship_id):
    """Read a mentee transcript with AI: strengths, gaps, milestones and lessons.

    Returns the analysis only; the frontend saves it as the transcript record.
    """
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return error("Only the mentor in this mentorship can analyze a transcript.", 403)
    if str(relationship.status) != "active":
        return error("Transcripts can only be analyzed for an active mentorship.", 409)
    if not is_configured():
        return error("AI transcript analysis is not available right now.", 503)

    data = json_body() or {}
    text = data.get("text")
    if not isinstance(text, str) or len(text.strip()) < 10:
        return error("text is required (at least 10 characters).", 400)
    if len(text) > 50000:
        return error("text cannot exceed 50000 characters.", 400)

    try:
        analysis = analyze_transcript(
            user, relationship, text.strip(), is_new_mentee=bool(data.get("is_new_mentee"))
        )
    except AIUnavailable:
        current_app.logger.exception("Transcript AI analysis failed")
        return error("Could not analyze the transcript just now. Try again in a moment.", 502)
    return success(data=analysis)


def _plan_edit_target(relationship_id, item_key):
    """Shared checks for editing one suggestion of a mentorship's plan.

    Suggestions the mentor removed are not in ``items`` but can still be
    edited (restored) or reset.
    """
    user = current_user()
    relationship = _relationship(relationship_id)
    if relationship is None:
        return None, None, error("Mentorship not found.", 404)
    if pair_role(relationship, user.id) != "mentor":
        return None, None, error("Only the mentor in this mentorship can edit its session plan.", 403)
    if str(relationship.status) != "active":
        return None, None, error("A session plan is only available for an active mentorship.", 409)
    plan = build_session_plan(relationship)
    item = next((i for i in plan["items"] if i.get("key") == item_key), None)
    if item is None and any(d["key"] == item_key for d in plan.get("dismissed_items", [])):
        return user, relationship, None
    if item is None:
        return None, None, error("This plan item no longer exists. Reload the plan.", 404)
    if item["status"] != "suggested":
        return None, None, error(
            "Only suggested sessions can be edited. Change scheduled sessions from the session itself.",
            409,
        )
    return user, relationship, None


# ----------------------------------------------------------
# PATCH /api/v1/mentorships/{id}/session-plan/items/{key}
# ----------------------------------------------------------

@api_bp.route(
    "/mentorships/<uuid:relationship_id>/session-plan/items/<string:item_key>",
    methods=["PATCH"],
)
@roles_required("mentor")
def edit_session_plan_item(relationship_id, item_key):
    """Save the mentor's change to one AI-suggested session.

    Fields: title, objective, duration_minutes, and dismissed (true removes
    the suggestion from the plan, false brings it back).
    """
    user, relationship, denied = _plan_edit_target(relationship_id, item_key)
    if denied:
        return denied

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)
    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    fields = {}
    if "title" in data:
        title = str(data.get("title") or "").strip()
        if not title:
            return error("Title cannot be empty.", 400)
        if len(title) > 200:
            return error("Title cannot exceed 200 characters.", 400)
        fields["title"] = title
    if "objective" in data:
        objective = str(data.get("objective") or "").strip()
        if len(objective) > 1000:
            return error("Objective cannot exceed 1000 characters.", 400)
        fields["objective"] = objective
    if "duration_minutes" in data:
        duration = data.get("duration_minutes")
        if isinstance(duration, bool) or not isinstance(duration, int):
            return error("duration_minutes must be an integer.", 400)
        if duration < 15 or duration > 480:
            return error("duration_minutes must be between 15 and 480.", 400)
        fields["duration_minutes"] = duration
    if "dismissed" in data:
        if not isinstance(data.get("dismissed"), bool):
            return error("dismissed must be true or false.", 400)
        fields["dismissed"] = data["dismissed"]
    if not fields:
        return error("Send at least one of title, objective, duration_minutes or dismissed.", 400)

    edit = SessionPlanEdit.query.filter_by(
        relationship_id=relationship.id, item_key=item_key
    ).first()
    if edit is None:
        edit = SessionPlanEdit(relationship_id=relationship.id, item_key=item_key)
        db.session.add(edit)
    for name, value in fields.items():
        setattr(edit, name, value)
    edit.updated_by = user.id
    db.session.flush()

    record_audit(
        "mentorship.session_plan.edit",
        actor=user,
        entity_type="session_plan_edit",
        entity_id=edit.id,
        details={
            "relationship_id": str(relationship.id),
            "item_key": item_key,
            "fields": sorted(fields),
        },
    )
    db.session.commit()
    return success(
        data={"plan": build_session_plan(relationship)},
        message="Plan updated.",
    )


# ----------------------------------------------------------
# DELETE /api/v1/mentorships/{id}/session-plan/items/{key}
# ----------------------------------------------------------

@api_bp.route(
    "/mentorships/<uuid:relationship_id>/session-plan/items/<string:item_key>",
    methods=["DELETE"],
)
@roles_required("mentor")
def reset_session_plan_item(relationship_id, item_key):
    """Discard the mentor's edit and go back to the AI suggestion."""
    user, relationship, denied = _plan_edit_target(relationship_id, item_key)
    if denied:
        return denied

    edit = SessionPlanEdit.query.filter_by(
        relationship_id=relationship.id, item_key=item_key
    ).first()
    if edit is not None:
        record_audit(
            "mentorship.session_plan.reset",
            actor=user,
            entity_type="session_plan_edit",
            entity_id=edit.id,
            details={"relationship_id": str(relationship.id), "item_key": item_key},
        )
        db.session.delete(edit)
        db.session.commit()
    return success(
        data={"plan": build_session_plan(relationship)},
        message="Restored the AI suggestion.",
    )


# ----------------------------------------------------------
# POST / GET /api/v1/mentorships/{id}/progress-reports
# ----------------------------------------------------------

@api_bp.route("/mentorships/<uuid:relationship_id>/progress-reports", methods=["POST"])
@roles_required("mentor")
def create_progress_report(relationship_id):
    user = current_user()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    denied = _membership_error(relationship, user)
    if denied:
        return denied

    if str(relationship.status) != "active":
        return error("Progress reports can only be submitted for an active mentorship.", 409)

    data = json_body()
    if data is None:
        return error("A valid JSON request body is required.", 400)

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    for forbidden in FORBIDDEN_RATING_KEYS:
        if forbidden in data:
            return error(
                "Numerical ratings are prohibited under MentorLink non-judgmental mentorship policy.",
                400,
            )

    overall_progress = str(data.get("overall_progress") or "").strip().lower()
    if overall_progress not in OVERALL_PROGRESS_VALUES:
        return error(
            "overall_progress must be 'on_track', 'needs_attention', or 'excellent'.",
            400,
            allowed_values=sorted(OVERALL_PROGRESS_VALUES),
        )

    goals_achieved = str(data.get("goals_achieved") or "").strip()
    recommendation = str(data.get("recommendation") or "").strip()
    if not goals_achieved:
        return error("goals_achieved is required.", 400)
    if not recommendation:
        return error("recommendation is required.", 400)
    if len(goals_achieved) > 2000 or len(recommendation) > 2000:
        return error("goals_achieved and recommendation cannot exceed 2000 characters.", 400)

    goal_title = str(data.get("goal_title") or "Session Progress Report").strip()
    milestone = data.get("milestone")
    default_percent = {"excellent": 95, "on_track": 70, "needs_attention": 40}[overall_progress]

    report = ProgressUpdate(
        relationship_id=relationship.id,
        created_by=user.id,
        goal_title=goal_title[:255],
        milestone=str(milestone)[:255] if milestone else f"Status: {overall_progress.replace('_', ' ').title()}",
        notes=recommendation,
        progress_percent=default_percent,
        task_completed=(overall_progress == "excellent"),
        overall_progress=overall_progress,
        goals_achieved=goals_achieved,
        recommendation=recommendation,
    )
    db.session.add(report)
    db.session.flush()

    record_audit(
        "mentorship.progress_report",
        actor=user,
        entity_type="progress_update",
        entity_id=report.id,
        details={
            "relationship_id": str(relationship.id),
            "overall_progress": overall_progress,
        },
    )
    notifications.on_progress_report(relationship, user)
    db.session.commit()

    return success(
        data={"report": progress_brief(report)},
        message="Progress report recorded.",
        status=201,
    )


@api_bp.route("/mentorships/<uuid:relationship_id>/progress-reports", methods=["GET"])
@roles_required("student", "mentor", "admin")
def list_progress_reports(relationship_id):
    user = current_user()
    role = current_role()
    relationship = _relationship(relationship_id)

    if relationship is None:
        return error("Mentorship not found.", 404)

    if role != "admin":
        denied = _membership_error(relationship, user)
        if denied:
            return denied

    page, per_page = get_pagination()
    query = (
        ProgressUpdate.query
        .filter_by(relationship_id=relationship.id)
        .filter(ProgressUpdate.overall_progress.isnot(None))
        .order_by(ProgressUpdate.created_at.desc())
    )
    items, meta = paginate_query(query, page, per_page)

    return success(
        data={
            "reports": [progress_brief(item) for item in items],
            "pagination": meta,
        }
    )
