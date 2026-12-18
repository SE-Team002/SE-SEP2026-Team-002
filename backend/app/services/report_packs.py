"""Structured report packs for branded MentorLink downloads."""

from datetime import datetime, timezone

from app.extensions import db
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.session import MentorshipSession
from app.models.student import StudentProfile
from app.models.user import User
from app.services.admin_common import session_counts
from app.services.admin_connections import connection_health
from app.services.admin_reports import progress_reports, reports_summary
from app.services.mentorship import (
    compute_skill_bridge,
    mentor_brief,
    mentorship_request_brief,
    progress_brief,
    relationship_brief,
    session_brief,
    student_brief,
)
from app.services.profiles import user_completeness
from app.services.report_narrative import generate_narrative
from app.utils.audit import record_audit
from app.utils.auth import enum_value
from app.utils.validation import iso


SKIP_TASK_MILESTONES = {
    "MENTORSHIP_FINAL_REPORT",
    "MENTEE_TRANSCRIPT_V1",
    "MENTORLINK_PRE_CALL_PULSE",
    "MENTORLINK_ARTIFACT_PIN",
}


def _now_iso():
    return iso(datetime.now(timezone.utc))


def executive_pack(date_from, date_to):
    summary = reports_summary(date_from, date_to)
    recent = progress_reports(None, None, 1, 8)
    participation = summary.get("participation") or {}
    sessions = summary.get("sessions") or {}
    health = summary.get("connection_health") or {}
    facts = {
        "window": summary.get("range"),
        "participants": (participation.get("total_students") or 0)
        + (participation.get("total_mentors") or 0),
        "students": participation.get("total_students"),
        "mentors": participation.get("total_mentors"),
        "students_with_active_mentor": participation.get("students_with_active_mentor"),
        "mentors_available": participation.get("mentors_available"),
        "mentors_at_capacity": participation.get("mentors_at_capacity"),
        "active_pairs": health.get("active"),
        "pending_pairs": health.get("pending"),
        "completed_pairs": health.get("completed"),
        "sessions_total": sessions.get("total"),
        "sessions_completed": sessions.get("completed"),
        "attendance_rate": sessions.get("attendance_rate"),
        "progress_reports": (summary.get("progress_reports") or {}).get("total"),
        "student_domains": (summary.get("domain_breakdown") or {}).get("student_domains"),
        "mentor_industries": (summary.get("domain_breakdown") or {}).get("mentor_industries"),
    }
    return {
        "kind": "executive",
        "generated_at": summary.get("generated_at") or _now_iso(),
        "summary": summary,
        "recent_reports": recent.get("reports") or [],
        "narrative": generate_narrative("executive", facts),
    }


def participants_pack(actor):
    rows = []
    for user in User.query.order_by(User.display_name.asc()).all():
        completeness = user_completeness(user)
        role_value = enum_value(user.role)
        relationship = (
            MentorshipRelationship.query.filter(
                db.or_(
                    MentorshipRelationship.student_id == user.id,
                    MentorshipRelationship.mentor_id == user.id,
                )
            )
            .order_by(MentorshipRelationship.started_at.desc())
            .first()
        )
        counts = session_counts(relationship.id) if relationship else {"total": 0, "completed": 0}
        profile = user.mentor_profile if role_value == "mentor" else None
        rows.append(
            {
                "user_id": str(user.id),
                "display_name": user.display_name or "",
                "email": user.email or "",
                "role": role_value,
                "account_status": enum_value(user.account_status),
                "onboarding_complete": "yes" if completeness["is_complete"] else "no",
                "missing_fields": ";".join(completeness["missing_fields"]),
                "mentor_category": enum_value(profile.category) if profile and profile.category else "",
                "mentor_company": profile.company if profile else "",
                "mentor_industry": profile.industry if profile else "",
                "connection_status": enum_value(relationship.status) if relationship else "none",
                "total_sessions": counts["total"],
                "completed_sessions": counts["completed"],
            }
        )

    role_counts = {"student": 0, "mentor": 0, "admin": 0}
    incomplete = 0
    for row in rows:
        if row["role"] in role_counts:
            role_counts[row["role"]] += 1
        if row["onboarding_complete"] != "yes":
            incomplete += 1

    record_audit(
        "admin.report.export",
        actor=actor,
        entity_type="report",
        entity_id="participants_pack",
        details={"rows": len(rows)},
    )
    db.session.commit()

    facts = {
        "row_count": len(rows),
        "students": role_counts["student"],
        "mentors": role_counts["mentor"],
        "admins": role_counts["admin"],
        "incomplete_onboarding": incomplete,
    }
    return {
        "kind": "participants",
        "generated_at": _now_iso(),
        "rows": rows,
        "counts": facts,
        "narrative": generate_narrative("participants", facts),
    }


def allotments_pack():
    connections = []
    for relationship in MentorshipRelationship.query.order_by(
        MentorshipRelationship.started_at.desc()
    ).all():
        student = db.session.get(User, relationship.student_id)
        mentor = db.session.get(User, relationship.mentor_id)
        last_session = (
            MentorshipSession.query.filter_by(relationship_id=relationship.id)
            .order_by(MentorshipSession.scheduled_at.desc())
            .first()
        )
        connections.append(
            {
                "relationship": relationship_brief(relationship),
                "student": student_brief(student),
                "mentor": mentor_brief(mentor),
                "session_summary": session_counts(relationship.id),
                "last_session_at": iso(last_session.scheduled_at)
                if last_session and last_session.scheduled_at
                else None,
            }
        )

    health = connection_health()
    facts = {
        "row_count": len(connections),
        "active_pairs": health.get("active"),
        "pending_pairs": health.get("pending"),
        "completed_pairs": health.get("completed"),
        "paused_pairs": health.get("paused"),
        "cancelled_pairs": health.get("cancelled"),
        "sessions_completed": sum(
            (row.get("session_summary") or {}).get("completed") or 0 for row in connections
        ),
    }
    return {
        "kind": "allotments",
        "generated_at": _now_iso(),
        "connection_health": health,
        "connections": connections,
        "narrative": generate_narrative("allotments", facts),
    }


def student_summary_pack(user):
    profile = StudentProfile.query.filter_by(user_id=user.id).first()
    latest_request = (
        MentorshipRequest.query.filter_by(student_id=user.id)
        .order_by(MentorshipRequest.submitted_at.desc())
        .first()
    )
    relationship = (
        MentorshipRelationship.query.filter_by(student_id=user.id, status="active")
        .order_by(MentorshipRelationship.started_at.desc())
        .first()
    )
    if relationship is None:
        relationship = (
            MentorshipRelationship.query.filter_by(student_id=user.id)
            .order_by(MentorshipRelationship.started_at.desc())
            .first()
        )

    mentor = db.session.get(User, relationship.mentor_id) if relationship else None
    sessions = []
    progress = []
    skill_bridge = None
    if relationship is not None:
        sessions = [
            session_brief(row)
            for row in MentorshipSession.query.filter_by(relationship_id=relationship.id)
            .order_by(MentorshipSession.scheduled_at.asc())
            .all()
        ]
        progress = [
            progress_brief(row)
            for row in ProgressUpdate.query.filter_by(relationship_id=relationship.id)
            .order_by(ProgressUpdate.created_at.asc())
            .all()
        ]
        skill_bridge = compute_skill_bridge(user, relationship)

    tasks = _tasks_from_progress(progress)
    reports = [row for row in progress if row.get("overall_progress")]
    final_report = next(
        (row for row in reversed(progress) if row.get("milestone") == "MENTORSHIP_FINAL_REPORT"),
        None,
    )
    axes = (skill_bridge or {}).get("axes") or []
    completed_sessions = [row for row in sessions if row.get("status") == "completed"]

    facts = {
        "student": user.display_name,
        "ask": (profile.mentoring_needs if profile else None)
        or (latest_request.request_summary if latest_request else None),
        "skills": (profile.skills if profile else None) or [],
        "career_goal": latest_request.career_goal if latest_request else None,
        "expected_outcome": latest_request.expected_outcome if latest_request else None,
        "mentor": mentor.display_name if mentor else None,
        "sessions_total": len(sessions),
        "sessions_completed": len(completed_sessions),
        "tasks_total": len(tasks),
        "tasks_done": sum(1 for task in tasks if task["done"]),
        "alignment_percent": (skill_bridge or {}).get("alignment_percent"),
        "target_role": (skill_bridge or {}).get("target_role"),
        "radar": [
            {
                "skill": axis.get("skill"),
                "current_score": axis.get("current_score"),
                "target_score": axis.get("target_score"),
            }
            for axis in axes[:8]
        ],
        "latest_report": {
            "overall_progress": reports[-1].get("overall_progress"),
            "goals_achieved": reports[-1].get("goals_achieved"),
        }
        if reports
        else None,
    }
    return {
        "kind": "student",
        "generated_at": _now_iso(),
        "student": {
            "id": str(user.id),
            "display_name": user.display_name,
            "email": user.email,
        },
        "profile": profile.to_dict() if profile is not None else None,
        "request": mentorship_request_brief(latest_request, include_mentor=True)
        if latest_request
        else None,
        "mentorship": relationship_brief(relationship) if relationship else None,
        "mentor": mentor_brief(mentor) if mentor else None,
        "sessions": sessions,
        "progress": progress,
        "tasks": tasks,
        "progress_reports": reports,
        "final_report": final_report,
        "skill_bridge": skill_bridge,
        "narrative": generate_narrative("student", facts),
    }


def _tasks_from_progress(progress):
    by_title = {}
    for entry in progress:
        milestone = entry.get("milestone") or ""
        if entry.get("overall_progress") or milestone in SKIP_TASK_MILESTONES:
            continue
        title = (entry.get("goal_title") or milestone or "Mentorship milestone").strip()
        key = title.lower()
        done = bool(entry.get("task_completed") or entry.get("progress_percent") == 100)
        current = by_title.get(key)
        if current is None:
            by_title[key] = {
                "title": title,
                "category": milestone or "General",
                "due": entry.get("notes") or "",
                "done": done,
                "progress_percent": entry.get("progress_percent") or 0,
            }
        elif done:
            current["done"] = True
            current["progress_percent"] = 100
    return list(by_title.values())
