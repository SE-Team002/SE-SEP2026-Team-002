
from datetime import datetime, timezone
from uuid import UUID
from flask import jsonify, request
from flask_jwt_extended import (
    jwt_required,
    get_jwt,
    get_jwt_identity,
    decode_token
)

from app.api import api_bp
from app.extensions import db
from app.models.token_blocklist import TokenBlocklist
from app.services.embeddings import (
    build_mentor_profile_text,
    build_student_profile_text,
    compute_embedding,
)
from app.models.student import StudentProfile
from app.models.mentor import MentorProfile
from app.utils.audit import record_audit

#Get the current user information from the JWT token
@api_bp.route("/current-user", methods=["GET"])
@jwt_required()
def get_current_user():

    identity = get_jwt_identity()
    claims = get_jwt()

    return jsonify({
        "status": "success",
        "user": {
            "user_id": identity,
            "username": claims.get("username"),
            "email": claims.get("email"),
            "role": claims.get("role")
        }
    }), 200

#Create or update a student profile

def create_or_update_student_profile(user_id, data):
    """
    Create a new student profile or update an existing one.
    """

    allowed_fields = {
        "cohort",
        "academic_level",
        "program",
        "skills",
        "career_interests",
        "target_roles",
        "target_industries",
        "preferred_domains",
        "preferred_slots",
        "mentoring_needs",
        "resume_url",
        "has_active_mentor",
        "seeking_mentor",
    }

    # Validate UUID
    try:
        user_uuid = UUID(str(user_id))
    except (ValueError, TypeError, AttributeError):
        return {
            "status": "error",
            "message": "Invalid user ID"
        }, 400

    # Find existing student profile
    profile = StudentProfile.query.filter_by(
        user_id=user_uuid
    ).first()

    is_new = profile is None

    if is_new:
        profile = StudentProfile(user_id=user_uuid)

    # Validate and update provided fields
    for field in allowed_fields:

        if field not in data:
            continue

        value = data[field]

        # JSON list fields
        if field in {
            "skills",
            "career_interests",
            "target_roles",
            "target_industries",
            "preferred_domains",
            "preferred_slots",
        }:
            if not isinstance(value, list):
                return {
                    "status": "error",
                    "message": f"{field} must be a list"
                }, 400

        if field == "resume_url" and value is not None:
            if not isinstance(value, str) or len(value) > 500:
                return {
                    "status": "error",
                    "message": "resume_url must be a string up to 500 characters"
                }, 400

        # Boolean fields
        if field in {"has_active_mentor", "seeking_mentor"}:
            if not isinstance(value, bool):
                return {
                    "status": "error",
                    "message": f"{field} must be boolean"
                }, 400

        setattr(profile, field, value)

    # Update timestamp & embedding
    profile.profile_updated_at = datetime.now(timezone.utc)
    profile.embedding = compute_embedding(build_student_profile_text(profile))

    try:
        db.session.add(profile)
        db.session.commit()

        return {
            "status": "success",
            "message": (
                "Student profile created successfully"
                if is_new
                else "Student profile updated successfully"
            ),
            "action": "created" if is_new else "updated",
            "profile": profile.to_dict()
        }, 201 if is_new else 200

    except Exception:
        db.session.rollback()
        raise


# API to create or update the authenticated student's profile

@api_bp.route("/student-profile", methods=["POST", "PUT"])
@jwt_required()
def save_student_profile():

    try:
        identity = get_jwt_identity()
        claims = get_jwt()

        # Validate user role
        if claims.get("role") != "student":
            return jsonify({
                "status": "error",
                "message": "Only students can manage student profiles"
            }), 403

        # Read request payload
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "status": "error",
                "message": "Invalid JSON request body"
            }), 400

        # Create or update profile
        result, status_code = create_or_update_student_profile(
            user_id=identity,
            data=data
        )

        return jsonify(result), status_code

    except Exception:
        db.session.rollback()

        from flask import current_app
        current_app.logger.exception(
            "Student profile API failed"
        )

        return jsonify({
            "status": "error",
            "message": "Unable to process student profile"
        }), 500

#Terminate the current user's session by revoking their JWT token
@api_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():

    try:
        access_claims = get_jwt()
        identity = str(get_jwt_identity())

        tokens_to_revoke = [
            {
                "jti": access_claims["jti"],
                "type": access_claims["type"]
            }
        ]

        data = request.get_json(silent=True) or {}
        refresh_token = data.get("refresh_token")

        if refresh_token:
            try:
                refresh_claims = decode_token(refresh_token)
            except Exception:
                return jsonify({
                    "status": "error",
                    "message": "Invalid refresh token"
                }), 400

            if refresh_claims.get("type") != "refresh":
                return jsonify({
                    "status": "error",
                    "message": "Invalid refresh token"
                }), 400

            if str(refresh_claims.get("sub")) != identity:
                return jsonify({
                    "status": "error",
                    "message": "Refresh token does not belong to this user"
                }), 403

            tokens_to_revoke.append({
                "jti": refresh_claims["jti"],
                "type": refresh_claims["type"]
            })

        for token in tokens_to_revoke:

            existing = TokenBlocklist.query.filter_by(
                jti=token["jti"]
            ).first()

            if not existing:
                db.session.add(
                    TokenBlocklist(
                        jti=token["jti"],
                        token_type=token["type"],
                        user_identity=identity,
                        revoked_at=datetime.now(timezone.utc)
                    )
                )

        record_audit(
            "auth.logout",
            actor_role=access_claims.get("role"),
            entity_type="user",
            entity_id=identity,
            details={"revoked_tokens": len(tokens_to_revoke)},
        )

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Logout successful",
            "revoked_tokens": len(tokens_to_revoke)
        }), 200

    except Exception:
        db.session.rollback()

        from flask import current_app
        current_app.logger.exception("Logout failed")

        return jsonify({
            "status": "error",
            "message": "Unable to logout"
        }), 500



# Backwards-compatible alias: POST /api/auth/logout
@api_bp.route("/auth/logout", methods=["POST"])
@jwt_required()
def logout_alias():
    return logout()


def create_or_update_mentor_profile(user_id, data):
    """
    Create a new mentor profile or update an existing one.
    """
    from app.utils.validation import MAX_MENTOR_CAPACITY, normalize_mentor_availability

    allowed_fields = {
        "category",
        "degree_track",
        "graduation_year",
        "csr_partner_org",
        "current_role",
        "company",
        "industry",
        "years_experience",
        "skills",
        "specializations",
        "availability",
        "bio",
        "linkedin_url",
        "is_available",
        "max_mentees",
        "preferred_communication"
    }

    # Validate UUID
    try:
        user_uuid = UUID(str(user_id))
    except (ValueError, TypeError, AttributeError):
        return {
            "status": "error",
            "message": "Invalid user ID"
        }, 400

    # Validate category
    valid_categories = {
        "bs_alumni",
        "btech_alumni",
        "ms_alumni",
        "iic_csr_sponsor"
    }

    if "category" in data:
        if data["category"] not in valid_categories:
            return {
                "status": "error",
                "message": "Invalid mentor category"
            }, 400

    # Validate JSON list fields
    for field in ["skills", "specializations"]:
        if field in data and not isinstance(data[field], list):
            return {
                "status": "error",
                "message": f"{field} must be a list"
            }, 400

    # Validate availability (object of days/time slots, or a list)
    if "availability" in data:
        avail = data["availability"]
        if not isinstance(avail, (dict, list)):
            return {
                "status": "error",
                "message": "availability must be an object or list"
            }, 400
        if isinstance(avail, dict):
            for key in ("days", "time_slots", "slots"):
                if key in avail:
                    val = avail[key]
                    if not isinstance(val, list) or not all(isinstance(item, str) for item in val):
                        return {
                            "status": "error",
                            "message": f"availability.{key} must be a list of strings"
                        }, 400

    if "available_slots" in data:
        if not isinstance(data["available_slots"], list) or not all(
            isinstance(slot, str) for slot in data["available_slots"]
        ):
            return {
                "status": "error",
                "message": "available_slots must be a list of strings"
            }, 400

    # Validate boolean fields
    if "is_available" in data:
        if not isinstance(data["is_available"], bool):
            return {
                "status": "error",
                "message": "is_available must be boolean"
            }, 400

    # Validate integer fields
    for field in ["graduation_year", "years_experience", "max_mentees"]:
        if field in data:
            value = data[field]

            if isinstance(value, bool) or not isinstance(value, int):
                return {
                    "status": "error",
                    "message": f"{field} must be an integer"
                }, 400

            if value < 0:
                return {
                    "status": "error",
                    "message": f"{field} cannot be negative"
                }, 400

    if "max_mentees" in data and (data["max_mentees"] < 1 or data["max_mentees"] > MAX_MENTOR_CAPACITY):
        return {
            "status": "error",
            "message": f"max_mentees must be between 1 and {MAX_MENTOR_CAPACITY}"
        }, 400

    # Find existing mentor profile
    profile = MentorProfile.query.filter_by(
        user_id=user_uuid
    ).first()

    is_new = profile is None

    if is_new:
        profile = MentorProfile(user_id=user_uuid)
    elif "max_mentees" in data and data["max_mentees"] < (profile.active_mentee_count or 0):
        return {
            "status": "error",
            "message": "max_mentees cannot be below active_mentee_count"
        }, 400

    # Required fields for creating a profile
    required_fields = [
        "current_role",
        "company",
        "industry"
    ]

    if is_new:
        for field in required_fields:
            if not data.get(field):
                return {
                    "status": "error",
                    "message": f"{field} is required"
                }, 400

    # Update only supplied fields
    for field in allowed_fields:

        if field not in data:
            continue

        setattr(profile, field, data[field])

    if "availability" in data or "available_slots" in data:
        profile.availability = normalize_mentor_availability(
            availability=data.get("availability"),
            available_slots=data.get("available_slots"),
        )

    profile.embedding = compute_embedding(build_mentor_profile_text(profile))

    try:
        db.session.add(profile)
        db.session.commit()

        return {
            "status": "success",
            "message": (
                "Mentor profile created successfully"
                if is_new
                else "Mentor profile updated successfully"
            ),
            "action": "created" if is_new else "updated",
            "profile": profile.to_dict()
        }, 201 if is_new else 200

    except Exception:
        db.session.rollback()
        raise

#Create or update the authenticated mentor's profile
@api_bp.route("/mentor-profile", methods=["POST", "PUT"])
@jwt_required()
def save_mentor_profile():

    try:
        identity = get_jwt_identity()
        claims = get_jwt()

        # Validate mentor role
        if claims.get("role") != "mentor":
            return jsonify({
                "status": "error",
                "message": "Only mentors can manage mentor profiles"
            }), 403

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "status": "error",
                "message": "Request body must be valid JSON"
            }), 400

        result, status_code = create_or_update_mentor_profile(
            user_id=identity,
            data=data
        )

        return jsonify(result), status_code

    except Exception:
        db.session.rollback()

        from flask import current_app
        current_app.logger.exception(
            "Mentor profile API failed"
        )

        return jsonify({
            "status": "error",
            "message": "Unable to process mentor profile"
        }), 500

