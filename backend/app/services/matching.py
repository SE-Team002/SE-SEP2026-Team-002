"""Hybrid student-mentor matching and batch allotment service (API-019)."""

import math
import re
from datetime import datetime, timezone

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.student import StudentProfile
from app.models.user import User
from app.services.embeddings import (
    build_mentor_profile_text,
    build_student_profile_text,
    compute_embedding,
    cosine_similarity,
    model_ready,
)
from app.services.mentorship import extract_available_slots, pending_allotment_counts
from app.utils.audit import record_audit

_WORD_RE = re.compile(r"[a-z0-9+.#-]{2,}")


def tokenize_terms(values) -> set[str]:
    terms = set()
    for val in values or []:
        if isinstance(val, str):
            for tok in _WORD_RE.findall(val.lower()):
                terms.add(tok)
    return terms


def slot_matches(mentor_slot: str, preferred_slots: list) -> bool:
    """Match exact time-slot labels or coarse bucket names (weekends, weekdays_evening, etc.)."""
    ms = mentor_slot.lower().strip()
    is_weekend = any(d in ms for d in ("sat", "sun", "weekend"))
    is_weekday = any(d in ms for d in ("mon", "tue", "wed", "thu", "fri", "weekday"))
    is_evening = any(t in ms for t in ("17:", "18:", "19:", "20:", "21:", "evening"))
    is_morning = any(t in ms for t in ("08:", "09:", "10:", "11:", "morning"))

    for pref in preferred_slots:
        p = str(pref).lower().strip()
        if not p:
            continue
        if p == ms or p in ms or ms in p:
            return True
        if p == "weekends" and is_weekend:
            return True
        if p == "weekdays" and is_weekday:
            return True
        if p == "weekdays_evening" and is_weekday and is_evening:
            return True
        if p == "weekdays_morning" and is_weekday and is_morning:
            return True
    return False


def score_student_mentor_pair(student_profile, mentor_profile, available_slots=None) -> dict:
    """Compute hybrid rule + cosine similarity score for a (student_profile, mentor_profile) pair."""
    # Onboarding asks students for interest areas from the same list mentors
    # pick their expertise from, so those count as skills to match on too.
    student_skills = {
        value.strip().lower()
        for value in (
            (
                list(student_profile.skills or [])
                + list(student_profile.career_interests or [])
                + list(student_profile.preferred_domains or [])
            )
            if student_profile
            else []
        )
        if isinstance(value, str) and value.strip()
    }
    student_slots = [
        value for value in ((student_profile.preferred_slots or []) if student_profile else [])
        if isinstance(value, str) and value.strip()
    ]
    student_goal_terms = tokenize_terms(
        (
            list(student_profile.career_interests or [])
            + list(student_profile.target_roles or [])
            + list(student_profile.preferred_domains or [])
            + ([student_profile.mentoring_needs] if student_profile.mentoring_needs else [])
        )
        if student_profile
        else []
    )

    shared = []
    for skill in list(mentor_profile.skills or []) + list(mentor_profile.specializations or []):
        if (
            isinstance(skill, str)
            and skill.strip().lower() in student_skills
            and skill not in shared
        ):
            shared.append(skill)
    if available_slots is None:
        available_slots = extract_available_slots(mentor_profile.availability or {})
    matched_slots = [
        slot for slot in available_slots if slot_matches(slot, student_slots)
    ] if student_slots else []

    mentor_goal_terms = tokenize_terms(
        list(mentor_profile.specializations or [])
        + [
            mentor_profile.current_role,
            mentor_profile.industry,
            mentor_profile.degree_track,
            mentor_profile.bio,
        ]
    )
    goal_overlap = len(student_goal_terms & mentor_goal_terms)
    skill_overlap = len(shared)
    slot_overlap = len(matched_slots)

    # Stored vectors come from the model; only trust them while the model is
    # loaded, otherwise compute both sides with the same fallback.
    use_stored = model_ready()
    student_vec = (
        getattr(student_profile, "embedding", None)
        if use_stored and student_profile is not None else None
    )
    if student_vec is None and student_profile is not None:
        student_vec = compute_embedding(build_student_profile_text(student_profile))

    mentor_vec = getattr(mentor_profile, "embedding", None) if use_stored else None
    if mentor_vec is None:
        mentor_vec = compute_embedding(build_mentor_profile_text(mentor_profile))

    cos_sim = cosine_similarity(student_vec, mentor_vec)
    cosine_bonus = round(cos_sim * 5, 2)
    match_score = round(
        (skill_overlap * 3) + (slot_overlap * 2) + (goal_overlap * 2) + cosine_bonus,
        2,
    )
    # Map the open-ended score to 0-99 %. Same order as match_score, and no
    # floor, so a mentor with nothing in common no longer shows "50% match".
    match_percent = min(99, int(round(100 * (1 - math.exp(-match_score / 8)))))

    return {
        "shared_skills": shared,
        "shared_skill_count": skill_overlap,
        "matched_slots": matched_slots,
        "slot_match_count": slot_overlap,
        "goal_match_count": goal_overlap,
        "cosine_similarity": cos_sim,
        "match_score": match_score,
        "match_percent": match_percent,
        "match_breakdown": {
            "skills_overlap": skill_overlap,
            "slot_overlap": slot_overlap,
            "goal_overlap": goal_overlap,
            "cosine_similarity": cos_sim,
        },
    }


def run_batch_allotment(actor=None, dry_run=False, min_score=0.0, student_ids=None) -> dict:
    """Greedily match unmatched students (seeking_mentor=True) to available mentors."""
    student_query = (
        User.query.join(StudentProfile, StudentProfile.user_id == User.id)
        .filter(User.role == "student", User.account_status == "active")
        .order_by(User.id.asc())
    )
    if student_ids:
        student_query = student_query.filter(User.id.in_(student_ids))
    if not dry_run:
        student_query = student_query.with_for_update()

    locked_students = student_query.all()

    mentor_query = (
        User.query.join(MentorProfile, MentorProfile.user_id == User.id)
        .filter(
            User.role == "mentor",
            User.account_status == "active",
            MentorProfile.is_available.is_(True),
            MentorProfile.is_verified.is_(True),
        )
        .order_by(User.id.asc())
    )
    if not dry_run:
        mentor_query = mentor_query.with_for_update()

    locked_mentors = mentor_query.all()

    active_student_ids = {
        row[0]
        for row in db.session.query(MentorshipRelationship.student_id)
        .filter(MentorshipRelationship.status == "active")
        .all()
    }

    eligible_students = []
    skipped_not_seeking_count = 0
    for user in locked_students:
        profile = user.student_profile
        if profile is None:
            continue
        if profile.has_active_mentor or user.id in active_student_ids:
            continue
        if not profile.seeking_mentor:
            skipped_not_seeking_count += 1
            continue
        eligible_students.append((user, profile))

    pending_counts = pending_allotment_counts()
    mentor_pool = {}
    for mentor_user in locked_mentors:
        m_profile = mentor_user.mentor_profile
        remaining = max(
            (m_profile.max_mentees or 0)
            - (m_profile.active_mentee_count or 0)
            - pending_counts.get(str(mentor_user.id), 0),
            0,
        )
        if remaining > 0:
            mentor_pool[mentor_user.id] = {
                "user": mentor_user,
                "profile": m_profile,
                "remaining": remaining,
                "slots": extract_available_slots(m_profile.availability or {}),
            }

    candidate_pairs = []
    for s_user, s_profile in eligible_students:
        for m_id, m_entry in mentor_pool.items():
            scores = score_student_mentor_pair(
                s_profile, m_entry["profile"], available_slots=m_entry["slots"]
            )
            if scores["match_score"] < min_score:
                continue
            candidate_pairs.append(
                {
                    "student_user": s_user,
                    "student_profile": s_profile,
                    "mentor_entry": m_entry,
                    "scores": scores,
                }
            )

    candidate_pairs.sort(
        key=lambda item: (
            item["scores"]["match_score"],
            item["scores"]["cosine_similarity"],
            item["scores"]["shared_skill_count"],
            -(item["mentor_entry"]["profile"].active_mentee_count or 0),
        ),
        reverse=True,
    )

    matched_student_ids = set()
    allotments = []
    now = datetime.now(timezone.utc)

    for pair in candidate_pairs:
        s_user = pair["student_user"]
        s_profile = pair["student_profile"]
        m_entry = pair["mentor_entry"]
        m_user = m_entry["user"]
        m_profile = m_entry["profile"]

        if s_user.id in matched_student_ids or m_entry["remaining"] <= 0:
            continue

        matched_student_ids.add(s_user.id)
        m_entry["remaining"] -= 1

        relationship_id = None
        if not dry_run:
            relationship = MentorshipRelationship(
                request_id=None,
                student_id=s_user.id,
                mentor_id=m_user.id,
                status="active",
                started_at=now,
            )
            db.session.add(relationship)
            db.session.flush()
            relationship_id = str(relationship.id)

            m_profile.active_mentee_count = (m_profile.active_mentee_count or 0) + 1
            s_profile.has_active_mentor = True

            stale_requests = (
                MentorshipRequest.query
                .filter_by(student_id=s_user.id, status="submitted")
                .all()
            )
            for stale in stale_requests:
                stale.status = "cancelled"
                stale.admin_notes = "Cancelled because student was matched in batch allotment."

        allotments.append(
            {
                "relationship_id": relationship_id,
                "student_id": str(s_user.id),
                "student_name": s_user.display_name,
                "mentor_id": str(m_user.id),
                "mentor_name": m_user.display_name,
                "match_score": pair["scores"]["match_score"],
                "cosine_similarity": pair["scores"]["cosine_similarity"],
                "match_breakdown": pair["scores"]["match_breakdown"],
            }
        )

    unmatched_reason = (
        "no_available_mentor_capacity" if not mentor_pool else "no_qualifying_mentor_or_capacity"
    )
    unmatched_students = [
        {
            "student_id": str(s_user.id),
            "display_name": s_user.display_name,
            "reason": unmatched_reason,
        }
        for s_user, _ in eligible_students
        if s_user.id not in matched_student_ids
    ]

    if not dry_run:
        record_audit(
            "admin.allotments.run",
            actor=actor,
            entity_type="allotment_batch",
            entity_id="batch",
            details={
                "matched_count": len(allotments),
                "unmatched_count": len(unmatched_students),
                "skipped_not_seeking_count": skipped_not_seeking_count,
                "min_score": min_score,
            },
        )
        db.session.commit()

    return {
        "dry_run": bool(dry_run),
        "matched_count": len(allotments),
        "unmatched_count": len(unmatched_students),
        "skipped_not_seeking_count": skipped_not_seeking_count,
        "allotments": allotments,
        "unmatched_students": unmatched_students,
    }
