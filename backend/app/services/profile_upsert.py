"""Create-or-update helpers for student and mentor profiles."""

import math
from datetime import datetime, timezone
from urllib.parse import urlparse
from uuid import UUID

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.student import StudentProfile
from app.services.drive_links import validate_resume_link
from app.services.embeddings import (
    build_mentor_profile_text,
    build_student_profile_text,
    compute_embedding,
)


# Self-registered mentors are hidden from students until an admin verifies
# them. (Tests that are not about verification switch this on.)
NEW_MENTOR_PROFILE_VERIFIED = False

STUDENT_LINK_HOSTS = {"linkedin_url": "linkedin.com", "github_url": "github.com"}
BIO_MAX = 1000


def _clean_profile_link(field, value):
    """Return (clean_url_or_None, error_message_or_None) for a LinkedIn/GitHub link."""
    if value is None:
        return None, None
    if not isinstance(value, str) or len(value.strip()) > 300:
        return None, f"{field} must be a link up to 300 characters"
    value = value.strip()
    if not value:
        return None, None
    if "://" not in value:
        value = "https://" + value
    parsed = urlparse(value)
    host = (parsed.hostname or "").lower()
    expected = STUDENT_LINK_HOSTS[field]
    if parsed.scheme not in {"http", "https"} or not (host == expected or host.endswith("." + expected)):
        site = "LinkedIn" if field == "linkedin_url" else "GitHub"
        return None, f"{field} must be a {site} link ({expected})"
    return value, None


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
        "current_position",
        "resume_url",
        "cgpa",
        "bio",
        "linkedin_url",
        "github_url",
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

        if field == "current_position" and value is not None:
            if not isinstance(value, str) or len(value.strip()) > 150:
                return {
                    "status": "error",
                    "message": "current_position must be text up to 150 characters"
                }, 400
            value = value.strip() or None

        if field == "cgpa":
            if value in (None, ""):
                value = None
            else:
                try:
                    value = round(float(value), 2)
                except (TypeError, ValueError):
                    value = -1
                if isinstance(data[field], bool) or not math.isfinite(value) or not 0 <= value <= 10:
                    return {
                        "status": "error",
                        "message": "cgpa must be a number between 0 and 10"
                    }, 400

        if field == "bio" and value is not None:
            if not isinstance(value, str) or len(value.strip()) > BIO_MAX:
                return {
                    "status": "error",
                    "message": f"bio must be text up to {BIO_MAX} characters"
                }, 400
            value = value.strip() or None

        if field in STUDENT_LINK_HOSTS:
            value, problem = _clean_profile_link(field, value)
            if problem:
                return {"status": "error", "message": problem, "field": field}, 400

        if field == "resume_url" and value is not None:
            if not isinstance(value, str):
                return {
                    "status": "error",
                    "message": "resume_url must be a Google Drive link"
                }, 400
            value = value.strip() or None
            # Only re-check with Google when the link actually changes, so a
            # normal profile save does not depend on Google being reachable.
            current = profile.resume_url if not is_new else None
            if value is not None and value != current:
                clean_url, problem = validate_resume_link(value)
                if problem is not None:
                    message, status_code = problem
                    return {
                        "status": "error",
                        "message": message,
                        "field": "resume_url",
                    }, status_code
                value = clean_url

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
    profile.embedding = compute_embedding(build_student_profile_text(profile), require_model=True)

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

    if "industry" in data:
        if not isinstance(data["industry"], str) or not data["industry"].strip():
            return {
                "status": "error",
                "message": "industry is required"
            }, 400
        data = {**data, "industry": data["industry"].strip()}
        if len(data["industry"]) > 100:
            return {
                "status": "error",
                "message": "industry cannot exceed 100 characters"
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
        profile = MentorProfile(user_id=user_uuid, is_verified=NEW_MENTOR_PROFILE_VERIFIED)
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

    profile.embedding = compute_embedding(build_mentor_profile_text(profile), require_model=True)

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
