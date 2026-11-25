"""Mentorship serializers and access helpers."""

from app.extensions import db
from app.models.relationship import MentorshipRelationship
from app.models.user import User
from app.utils.auth import enum_value
from app.utils.validation import iso


def user_brief(user):
    if user is None:
        return None
    return {
        "id": str(user.id),
        "display_name": user.display_name,
        "email": user.email,
        "role": enum_value(user.role),
        "account_status": enum_value(user.account_status),
    }


def extract_available_slots(availability):
    """Normalize mentor availability into a clean list of readable slot labels."""
    if isinstance(availability, list):
        return [str(slot).strip() for slot in availability if str(slot).strip()]
    if isinstance(availability, dict):
        if isinstance(availability.get("slots"), list):
            return [str(slot).strip() for slot in availability["slots"] if str(slot).strip()]
        days = availability.get("days")
        time_slots = availability.get("time_slots")
        if isinstance(days, list) or isinstance(time_slots, list):
            day_list = [str(d).strip() for d in (days or []) if str(d).strip()]
            time_list = [str(t).strip() for t in (time_slots or []) if str(t).strip()]
            if day_list and time_list:
                return [f"{d} {t}" for d in day_list for t in time_list]
            return day_list or time_list

        slots = []
        for day, times in availability.items():
            if isinstance(times, list):
                for t in times:
                    val = f"{day} {t}".strip()
                    if val:
                        slots.append(val)
            elif times:
                slots.append(f"{day} {times}".strip())
        return slots
    return []


def student_brief(user):
    data = user_brief(user)
    if data is None:
        return None

    profile = getattr(user, "student_profile", None)
    if profile is not None:
        data.update(
            {
                "cohort": profile.cohort,
                "program": profile.program,
                "academic_level": profile.academic_level,
                "skills": profile.skills or [],
                "career_interests": profile.career_interests or [],
                "target_roles": profile.target_roles or [],
                "target_industries": profile.target_industries or [],
                "preferred_domains": profile.preferred_domains or [],
                "preferred_slots": profile.preferred_slots or [],
                "resume_url": profile.resume_url,
                "has_active_mentor": bool(profile.has_active_mentor),
            }
        )
    return data


def mentor_brief(user):
    data = user_brief(user)
    if data is None:
        return None

    profile = getattr(user, "mentor_profile", None)
    if profile is not None:
        availability = profile.availability or {}
        data.update(
            {
                "category": enum_value(profile.category) if profile.category else None,
                "degree_track": profile.degree_track,
                "graduation_year": profile.graduation_year,
                "csr_partner_org": profile.csr_partner_org,
                "current_role": profile.current_role,
                "company": profile.company,
                "industry": profile.industry,
                "years_experience": profile.years_experience,
                "skills": profile.skills or [],
                "specializations": profile.specializations or [],
                "bio": profile.bio,
                "linkedin_url": profile.linkedin_url,
                "is_available": bool(profile.is_available),
                "max_mentees": profile.max_mentees,
                "active_mentee_count": profile.active_mentee_count,
                "preferred_communication": profile.preferred_communication,
                "is_verified": bool(profile.is_verified),
                "availability": availability,
                "available_slots": extract_available_slots(availability),
            }
        )
    return data


def relationship_brief(relationship):
    if relationship is None:
        return None
    return {
        "id": str(relationship.id),
        "status": enum_value(relationship.status),
        "started_at": iso(relationship.started_at),
        "ended_at": iso(relationship.ended_at),
        "end_reason": relationship.end_reason,
        "rejection_reason": relationship.rejection_reason,
        "request_id": str(relationship.request_id) if relationship.request_id else None,
    }


def _request_flow_status(request_status, relationship_status):
    if request_status == "submitted":
        return "pending_mentor"
    if request_status == "accepted" and relationship_status == "pending":
        return "pending_admin"
    if request_status == "accepted" and relationship_status == "active":
        return "approved"
    if request_status in {"declined", "cancelled"}:
        return "rejected"
    return request_status


def mentorship_request_brief(request, include_student=False, include_mentor=False):
    if request is None:
        return None

    relationship = (
        MentorshipRelationship.query
        .filter_by(request_id=request.id)
        .order_by(MentorshipRelationship.started_at.desc())
        .first()
    )
    request_status = enum_value(request.status)
    relationship_status = enum_value(relationship.status) if relationship else None

    data = {
        "id": str(request.id),
        "student_id": str(request.student_id),
        "mentor_id": str(request.mentor_id),
        "request_summary": request.request_summary,
        "problem_statement": request.request_summary,
        "requested_topics": request.requested_topics or [],
        "requested_skills": request.requested_skills or [],
        "career_goal": request.career_goal,
        "expected_outcome": request.expected_outcome,
        "mentor_response": request.mentor_response,
        "admin_notes": request.admin_notes,
        "status": request_status,
        "flow_status": _request_flow_status(request_status, relationship_status),
        "relationship_id": str(relationship.id) if relationship else None,
        "relationship_status": relationship_status,
        "submitted_at": iso(request.submitted_at),
        "mentor_decided_at": iso(request.mentor_decided_at),
        "admin_decided_at": iso(request.admin_decided_at),
    }

    if include_student:
        data["student"] = student_brief(db.session.get(User, request.student_id))
    if include_mentor:
        data["mentor"] = mentor_brief(db.session.get(User, request.mentor_id))
    return data


def session_brief(session):
    return {
        "id": str(session.id),
        "relationship_id": str(session.relationship_id),
        "topic": session.topic,
        "notes": session.notes,
        "scheduled_at": iso(session.scheduled_at),
        "duration_minutes": session.duration_minutes,
        "status": enum_value(session.status),
        "mentor_confirmed": bool(session.mentor_confirmed),
        "student_confirmed": bool(session.student_confirmed),
        "mentor_feedback": session.mentor_feedback,
        "mentor_confirmed_at": iso(session.mentor_confirmed_at),
        "student_confirmed_at": iso(session.student_confirmed_at),
        "completed_at": iso(session.completed_at),
        "created_by": str(session.created_by) if session.created_by else None,
        "created_at": iso(session.created_at),
    }


def message_brief(message):
    return {
        "id": str(message.id),
        "relationship_id": str(message.relationship_id),
        "sender_id": str(message.sender_id),
        "body": message.body,
        "attachment_url": message.attachment_url,
        "attachment_name": message.attachment_name,
        "file_type": message.file_type,
        "file_size": message.file_size,
        "sent_at": iso(message.sent_at),
        "read_at": iso(message.read_at),
    }


def progress_brief(update):
    return {
        "id": str(update.id),
        "relationship_id": str(update.relationship_id),
        "goal_title": update.goal_title,
        "milestone": update.milestone,
        "notes": update.notes,
        "progress_percent": update.progress_percent,
        "task_completed": bool(update.task_completed),
        "overall_progress": update.overall_progress,
        "goals_achieved": update.goals_achieved,
        "recommendation": update.recommendation,
        "created_by": str(update.created_by) if update.created_by else None,
        "created_at": iso(update.created_at),
    }


def get_relationship(relationship_id):
    return db.session.get(MentorshipRelationship, relationship_id)


def pair_role(relationship, user_id):
    """Return 'student', 'mentor' or None for the given relationship."""
    if relationship is None:
        return None
    if str(relationship.student_id) == str(user_id):
        return "student"
    if str(relationship.mentor_id) == str(user_id):
        return "mentor"
    return None
