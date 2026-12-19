"""Canonical profile and onboarding-completeness endpoints."""

from flask import jsonify

from app.api import api_bp
from app.services.profile_upsert import (
    create_or_update_mentor_profile,
    create_or_update_student_profile,
)
from app.models.mentor import MentorProfile
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.student import StudentProfile
from app.services.drive_links import check_public_access, parse_drive_link
from app.services.profiles import (
    mentor_completeness,
    student_completeness,
    user_completeness,
)
from app.utils.auth import ONBOARDING_STATUSES, current_user, enum_value, roles_required
from app.utils.responses import error, success
from app.utils.validation import json_body


# ----------------------------------------------------------
# Student profile: PUT /api/v1/students/me/profile
# ----------------------------------------------------------

@api_bp.route("/students/me/profile", methods=["PUT"])
@roles_required("student")
def upsert_student_profile():
    user = current_user()
    data = json_body()

    if data is None:
        return error("A valid JSON request body is required.", 400)

    result, status_code = create_or_update_student_profile(
        user_id=str(user.id),
        data=data,
    )
    return jsonify(result), status_code


# ----------------------------------------------------------
# Student profile: GET /api/v1/students/me/profile
# ----------------------------------------------------------

@api_bp.route("/students/me/profile", methods=["GET"])
@roles_required("student")
def get_student_profile():
    user = current_user()
    profile = StudentProfile.query.filter_by(user_id=user.id).first()
    completeness = student_completeness(profile)

    return success(
        data={
            "profile": profile.to_dict() if profile is not None else None,
            "completeness": completeness,
        },
        message=(
            "Student profile has not been created yet."
            if profile is None
            else None
        ),
    )


# ----------------------------------------------------------
# Mentor profile: PUT /api/v1/mentors/me/profile
# ----------------------------------------------------------

@api_bp.route("/mentors/me/profile", methods=["PUT"])
@roles_required("mentor", allowed_statuses=ONBOARDING_STATUSES)
def upsert_mentor_profile():
    user = current_user()
    data = json_body()

    if data is None:
        return error("A valid JSON request body is required.", 400)

    result, status_code = create_or_update_mentor_profile(
        user_id=str(user.id),
        data=data,
    )
    return jsonify(result), status_code


# ----------------------------------------------------------
# Mentor profile: GET /api/v1/mentors/me/profile
# ----------------------------------------------------------

@api_bp.route("/mentors/me/profile", methods=["GET"])
@roles_required("mentor", allowed_statuses=ONBOARDING_STATUSES)
def get_mentor_profile():
    user = current_user()
    profile = MentorProfile.query.filter_by(user_id=user.id).first()
    completeness = mentor_completeness(profile)

    active_mentees = 0
    if profile is not None:
        active_mentees = profile.active_mentee_count or 0

    return success(
        data={
            "profile": profile.to_dict() if profile is not None else None,
            "completeness": completeness,
            "active_mentee_count": active_mentees,
            "remaining_capacity": (
                max((profile.max_mentees or 0) - active_mentees, 0)
                if profile is not None
                else 0
            ),
        },
        message=(
            "Mentor profile has not been created yet."
            if profile is None
            else None
        ),
    )


# ----------------------------------------------------------
# Completeness: GET /api/v1/profiles/me/completeness
# ----------------------------------------------------------

@api_bp.route("/profiles/me/completeness", methods=["GET"])
@roles_required()
def my_profile_completeness():
    user = current_user()
    return success(
        data={
            "user_id": str(user.id),
            "role": user_completeness(user)["role"],
            "completeness": user_completeness(user),
        }
    )


# ----------------------------------------------------------
# Student CV Upload: POST /api/v1/students/me/resume (retired)
# ----------------------------------------------------------

@api_bp.route("/students/me/resume", methods=["POST"])
@roles_required("student")
def upload_student_resume():
    """Resume files are no longer stored on the server.

    Students add a public Google Drive link as ``resume_url`` on their profile
    instead (validated in ``app.services.drive_links``).
    """
    return error(
        "Resume file uploads are no longer accepted. Add a Google Drive link to your "
        "resume on your profile instead (sharing: 'Anyone with the link').",
        410,
    )


# ----------------------------------------------------------
# GET /api/v1/students/{id}/resume
# ----------------------------------------------------------

@api_bp.route("/students/<uuid:student_id>/resume", methods=["GET"])
@roles_required("student", "mentor", "admin")
def get_student_resume(student_id):
    """Return a student's resume link after re-checking it is still shared.

    Visible to the student, admins, and mentors who have a request from or a
    mentorship with the student (same rule as the student's profile details).
    """
    user = current_user()
    role = enum_value(user.role)
    allowed = str(user.id) == str(student_id) or role == "admin"
    if not allowed and role == "mentor":
        allowed = (
            MentorshipRequest.query.filter_by(student_id=student_id, mentor_id=user.id).first()
            is not None
            or MentorshipRelationship.query.filter_by(
                student_id=student_id, mentor_id=user.id
            ).first()
            is not None
        )
    if not allowed:
        return error("You do not have permission to view this resume.", 403)

    profile = StudentProfile.query.filter_by(user_id=student_id).first()
    if profile is None or not profile.resume_url:
        return error("This student has not added a resume yet.", 404)

    link = parse_drive_link(profile.resume_url)
    if link is None:
        return success(
            data={
                "resume_url": None,
                "accessible": False,
                "status": "invalid",
                "message": "The saved resume is not a Google Drive link. Ask the student to add one.",
            }
        )
    status = check_public_access(link)
    messages = {
        "public": None,
        "restricted": "This resume is no longer shared. Ask the student to set it to 'Anyone with the link'.",
        "not_found": "This resume was removed from Google Drive.",
        "unavailable": "Google Drive could not be reached to check this resume. Try again shortly.",
    }
    return success(
        data={
            "resume_url": link["url"],
            # If Google cannot be reached, still hand out the link.
            "accessible": status in {"public", "unavailable"},
            "status": status,
            "message": messages.get(status),
        }
    )
