"""Canonical profile and onboarding-completeness endpoints."""

from flask import jsonify, request

from app.api import api_bp
from app.services.profile_upsert import (
    create_or_update_mentor_profile,
    create_or_update_student_profile,
)
from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.student import StudentProfile
from app.services.profiles import (
    mentor_completeness,
    student_completeness,
    user_completeness,
)
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.uploads import RESUME_ALLOWED_EXTENSIONS, save_uploaded_file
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
@roles_required("mentor")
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
@roles_required("mentor")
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
# Student CV Upload: POST /api/v1/students/me/resume
# ----------------------------------------------------------

@api_bp.route("/students/me/resume", methods=["POST"])
@roles_required("student")
def upload_student_resume():
    user = current_user()
    file_storage = request.files.get("file")

    meta, upload_err = save_uploaded_file(
        file_storage,
        scope="resumes",
        owner_id=str(user.id),
        allowed_extensions=RESUME_ALLOWED_EXTENSIONS,
    )
    if upload_err:
        return error(upload_err, 400)

    profile = StudentProfile.query.filter_by(user_id=user.id).first()
    if profile is None:
        profile = StudentProfile(user_id=user.id)
        db.session.add(profile)

    profile.resume_url = meta["url"]
    db.session.commit()

    return success(
        data={
            "resume_url": meta["url"],
            "attachment": meta,
            "profile": profile.to_dict(),
        },
        message="Resume uploaded successfully.",
    )
