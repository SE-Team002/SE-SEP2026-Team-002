"""Profile completeness rules for students and mentors."""

from app.utils.auth import enum_value
from app.utils.validation import extract_available_slots

STUDENT_REQUIRED_TEXT = ["cohort", "academic_level", "program", "mentoring_needs"]
STUDENT_REQUIRED_LISTS = ["skills", "career_interests", "target_roles"]

MENTOR_REQUIRED_TEXT = ["current_role", "company", "industry"]
MENTOR_REQUIRED_LISTS = ["skills"]


def has_value(value):
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, (list, tuple, set, dict)):
        return len(value) > 0
    return True


def student_missing_fields(profile):
    missing = []
    for field in STUDENT_REQUIRED_TEXT:
        if profile is None or not has_value(getattr(profile, field, None)):
            missing.append(field)
    for field in STUDENT_REQUIRED_LISTS:
        if profile is None or not has_value(getattr(profile, field, None)):
            missing.append(field)
    return missing


def student_completeness(profile):
    missing = student_missing_fields(profile)
    total = len(STUDENT_REQUIRED_TEXT) + len(STUDENT_REQUIRED_LISTS)
    completed = total - len(missing)
    return {
        "role": "student",
        "profile_exists": profile is not None,
        "is_complete": not missing,
        "missing_fields": missing,
        "completion_percentage": round(completed * 100 / total) if total else 0,
        "eligible_for_allotment": (
            profile is not None
            and not missing
            and not bool(profile.has_active_mentor)
        ),
    }


def mentor_missing_fields(profile):
    missing = []
    for field in MENTOR_REQUIRED_TEXT:
        if profile is None or not has_value(getattr(profile, field, None)):
            missing.append(field)
    for field in MENTOR_REQUIRED_LISTS:
        if profile is None or not has_value(getattr(profile, field, None)):
            missing.append(field)

    if profile is None or not extract_available_slots(getattr(profile, "availability", None)):
        missing.append("availability")

    if profile is None or not getattr(profile, "max_mentees", 0):
        missing.append("max_mentees")

    return missing


def mentor_completeness(profile):
    missing = mentor_missing_fields(profile)
    total = len(MENTOR_REQUIRED_TEXT) + len(MENTOR_REQUIRED_LISTS) + 2
    completed = total - len(missing)

    eligible = False
    if profile is not None and not missing:
        active = profile.active_mentee_count or 0
        capacity = profile.max_mentees or 0
        eligible = bool(profile.is_available) and bool(profile.is_verified) and active < capacity

    return {
        "role": "mentor",
        "profile_exists": profile is not None,
        "is_complete": not missing,
        "missing_fields": missing,
        "completion_percentage": round(completed * 100 / total) if total else 0,
        "eligible_for_allotment": eligible,
    }


def user_completeness(user):
    role = enum_value(getattr(user, "role", None))
    if role == "student":
        return student_completeness(getattr(user, "student_profile", None))
    if role == "mentor":
        return mentor_completeness(getattr(user, "mentor_profile", None))
    return {
        "role": role or "unknown",
        "profile_exists": True,
        "is_complete": True,
        "missing_fields": [],
        "completion_percentage": 100,
        "eligible_for_allotment": False,
    }
