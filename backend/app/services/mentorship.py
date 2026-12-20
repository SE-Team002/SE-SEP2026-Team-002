"""Mentorship serializers and access helpers."""

import re

from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.embeddings import compute_embedding, cosine_similarity, model_ready
from app.utils.auth import enum_value
from app.utils.validation import extract_available_slots, iso


def cancel_open_sessions(relationship, note):
    """Cancel a mentorship's scheduled sessions that have no attendance yet.

    Called when the mentorship ends so nobody can still join a session
    of a pairing that no longer exists. Returns the cancelled sessions.
    """
    sessions = MentorshipSession.query.filter(
        MentorshipSession.relationship_id == relationship.id,
        MentorshipSession.status == "scheduled",
        MentorshipSession.mentor_confirmed.isnot(True),
        MentorshipSession.student_confirmed.isnot(True),
    ).all()
    for session in sessions:
        session.status = "cancelled"
        session.notes = f"{session.notes}\n{note}" if session.notes else note
    return sessions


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
                "mentoring_needs": profile.mentoring_needs,
                "current_position": profile.current_position,
                "resume_url": profile.resume_url,
                "cgpa": float(profile.cgpa) if profile.cgpa is not None else None,
                "bio": profile.bio,
                "linkedin_url": profile.linkedin_url,
                "github_url": profile.github_url,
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


MEETING_LINK_MAX_LENGTH = 500


def clean_meeting_link(value):
    """Return ``(link_or_None, error_or_None)`` for a mentor-entered meeting link."""
    if value is None:
        return None, None
    if not isinstance(value, str):
        return None, "meeting_link must be text."
    link = value.strip()
    if not link:
        return None, None
    if len(link) > MEETING_LINK_MAX_LENGTH:
        return None, f"Meeting link cannot exceed {MEETING_LINK_MAX_LENGTH} characters."
    from urllib.parse import urlparse

    parsed = urlparse(link)
    if parsed.scheme != "https" or not parsed.netloc or any(ch.isspace() for ch in link):
        return None, "Enter a full https:// meeting link, e.g. https://meet.google.com/abc-defg-hij."
    return link, None


def relationship_brief(relationship, include_meeting_link=False):
    if relationship is None:
        return None
    brief = {
        "id": str(relationship.id),
        "status": enum_value(relationship.status),
        "started_at": iso(relationship.started_at),
        "ended_at": iso(relationship.ended_at),
        "end_reason": relationship.end_reason,
        "rejection_reason": relationship.rejection_reason,
        "request_id": str(relationship.request_id) if relationship.request_id else None,
        "skill_bridge_shared": bool(relationship.skill_bridge_shared),
    }
    if include_meeting_link:
        brief["meeting_link"] = relationship.meeting_link
    return brief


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


def session_brief(session, include_meeting_link=False):
    brief = {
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
    if include_meeting_link:
        # Every session of a pair uses the mentorship's meeting link.
        relationship = db.session.get(MentorshipRelationship, session.relationship_id)
        brief["meeting_link"] = relationship.meeting_link if relationship else None
    return brief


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


def pending_allotment_counts():
    """Map mentor_id (str) -> number of ``pending`` relationships awaiting that mentor.

    Pending allotments (from reallotment) hold a mentor slot until the mentor
    accepts or rejects them, so capacity checks must count them.
    """
    rows = (
        db.session.query(MentorshipRelationship.mentor_id, db.func.count(MentorshipRelationship.id))
        .filter(MentorshipRelationship.status == "pending")
        .group_by(MentorshipRelationship.mentor_id)
        .all()
    )
    return {str(mentor_id): count for mentor_id, count in rows}


def pair_role(relationship, user_id):
    """Return 'student', 'mentor' or None for the given relationship."""
    if relationship is None:
        return None
    if str(relationship.student_id) == str(user_id):
        return "student"
    if str(relationship.mentor_id) == str(user_id):
        return "mentor"
    return None


def _dedupe_skills(raw_skills):
    """Deduplicate skills while preserving first-seen display casing."""
    seen = set()
    ordered = []
    for item in raw_skills or []:
        label = str(item or "").strip()
        if not label:
            continue
        key = label.lower()
        if key not in seen:
            seen.add(key)
            ordered.append(label)
    return ordered


# Skills are free text typed by students and mentors, in any domain, so two
# labels can mean the same skill ("ML" / "Machine Learning", "Data Analysis" /
# "Data Analytics", "Excel" / "Spreadsheets"). Matching is lexical first
# (exact, spacing, acronym) and then semantic with the MiniLM model when it is
# loaded. The threshold was chosen from measured pairs: true synonyms score
# 0.73-0.83, while related-but-different skills stay below 0.70
# (e.g. Machine Learning / Deep Learning 0.69, Python / Java 0.45).
SEMANTIC_SKILL_THRESHOLD = 0.72
_SEMANTIC_MAX_WORDS = 8
_EMBEDDING_CACHE = {}
_EMBEDDING_CACHE_LIMIT = 2048


def _skill_key(label):
    """Lowercase a label and collapse punctuation/spacing: 'Power-BI ' -> 'power bi'."""
    return " ".join(re.split(r"[^a-z0-9+#]+", str(label or "").lower())).strip()


def _acronym(key):
    """'machine learning' -> 'ml'; single words have no acronym."""
    words = [w for w in key.split() if w not in {"and", "of", "the", "for", "&"}]
    return "".join(w[0] for w in words) if len(words) >= 2 else ""


def _cached_embedding(text):
    key = _skill_key(text)
    if key not in _EMBEDDING_CACHE:
        if len(_EMBEDDING_CACHE) >= _EMBEDDING_CACHE_LIMIT:
            _EMBEDDING_CACHE.clear()
        _EMBEDDING_CACHE[key] = compute_embedding(text, require_model=True)
    return _EMBEDDING_CACHE[key]


def _semantic_similarity(text_a, text_b):
    """MiniLM similarity in [0, 1], or None when the model is not loaded.

    The token-hash fallback is lexical only, so it is never used here.
    """
    if not model_ready():
        return None
    vec_a, vec_b = _cached_embedding(text_a), _cached_embedding(text_b)
    if not vec_a or not vec_b:
        return None
    return cosine_similarity(vec_a, vec_b)


def skills_equivalent(skill_a, skill_b):
    """True when two skill labels name the same skill."""
    key_a, key_b = _skill_key(skill_a), _skill_key(skill_b)
    if not key_a or not key_b:
        return False
    if key_a == key_b or key_a.replace(" ", "") == key_b.replace(" ", ""):
        return True
    if _acronym(key_a) == key_b.replace(" ", "") or _acronym(key_b) == key_a.replace(" ", ""):
        return True
    similarity = _semantic_similarity(key_a, key_b)
    return similarity is not None and similarity >= SEMANTIC_SKILL_THRESHOLD


def _skill_in(skill, pool):
    """True when ``skill`` matches any label in ``pool``."""
    return any(skills_equivalent(skill, other) for other in pool)


def _lexical_mention(needle, haystack):
    if re.search(rf"(?<![a-z0-9]){re.escape(needle)}(?![a-z0-9])", haystack):
        return True
    tokens = [t for t in needle.split() if len(t) >= 3]
    return len(tokens) >= 2 and all(
        re.search(rf"(?<![a-z0-9]){re.escape(tok)}(?![a-z0-9])", haystack)
        for tok in tokens
    )


def _skill_mentioned(skill, text_blob):
    """True when session/milestone text talks about ``skill``.

    Checks the label, its acronym ('ML' for 'Machine Learning') or its
    expansion, and then short phrases in the text that mean the same skill
    (e.g. a session titled 'Spreadsheets practice' counts for 'Excel').
    """
    needle = _skill_key(skill)
    if not needle or not text_blob:
        return False
    haystack = _skill_key(text_blob)
    if _lexical_mention(needle, haystack):
        return True
    acronym = _acronym(needle)
    if len(acronym) >= 2 and _lexical_mention(acronym, haystack):
        return True
    raw = str(skill).strip()
    if raw.isupper() and " " not in needle and 2 <= len(needle) <= 5:
        # 'ML' as the skill: look for a phrase of real words whose acronym is 'ml'.
        words = haystack.split()
        size = len(needle)
        for start in range(len(words) - size + 1):
            window = words[start:start + size]
            if all(len(w) >= 3 for w in window) and "".join(w[0] for w in window) == needle:
                return True
    if not model_ready():
        return False
    for segment in re.split(r"[\n.;,:|/()\-]+", str(text_blob)):
        segment = segment.strip()
        if segment and len(segment.split()) <= _SEMANTIC_MAX_WORDS:
            similarity = _semantic_similarity(needle, segment)
            if similarity is not None and similarity >= SEMANTIC_SKILL_THRESHOLD:
                return True
    return False


def _synthesize_next_topic(
    focus_skill,
    target_role,
    mentor_name,
    latest_feedback,
    latest_report,
    has_gaps,
):
    """Build an actionable next-session topic and 3-step agenda."""
    feedback_text = (latest_feedback.mentor_feedback or "").strip() if latest_feedback else ""
    recommendation_text = (latest_report.recommendation or "").strip() if latest_report else ""

    if focus_skill and feedback_text:
        title = f"{focus_skill} Deep-Dive & Feedback Follow-Up"
        reason = (
            f"Combines {mentor_name}'s latest session feedback with top target gap ({focus_skill})."
            if mentor_name
            else f"Addresses mentor feedback alongside target gap ({focus_skill})."
        )
        source = "feedback+gap"
    elif focus_skill and recommendation_text:
        title = f"{focus_skill} Practice & Milestone Review"
        reason = f"Aligns {focus_skill} with your mentor's latest recommendation."
        source = "recommendation+gap"
    elif focus_skill:
        title = f"Bridge Skill Gap: {focus_skill}"
        reason = (
            f"High-priority {target_role} skill held by {mentor_name}."
            if mentor_name and target_role
            else f"Key {target_role or 'career'} competency to cover next."
        )
        source = "gap"
    else:
        title = f"{target_role or 'Career'} Mock Review & Next Milestone"
        reason = "Your core mentor stack is aligned; focus on synthesis, mock interviews, and portfolio sign-off."
        source = "milestone_review"

    agenda = []
    if feedback_text:
        snippet = feedback_text[:110].rstrip(".")
        agenda.append(f"Follow up on feedback: \"{snippet}\"")
    elif recommendation_text:
        snippet = recommendation_text[:110].rstrip(".")
        agenda.append(f"Review recommendation: \"{snippet}\"")
    else:
        agenda.append("Recap milestone progress and unblock open questions (10m)")

    if focus_skill:
        agenda.append(
            f"Applied {focus_skill} walkthrough tailored to {target_role or 'target industry role'} (25m)"
        )
        agenda.append(f"Set concrete {focus_skill} deliverable for next confirmed sync (10m)")
    else:
        agenda.append(f"Mock review & architecture Q&A for {target_role or 'target role'} (25m)")
        agenda.append("Confirm next progress milestone and feedback targets (10m)")

    return {
        "title": title[:200],
        "focus_skill": focus_skill,
        "reason": reason,
        "source": source,
        "suggested_duration_minutes": 45,
        "agenda": agenda,
        "all_gaps_bridged": not has_gaps,
    }


# Radar scoring. Each spoke starts from where the skill sits (already known,
# covered in a completed session, being worked on, or still a gap) and is then
# moved by evidence: confirmed sessions, completed tasks and the mentor's
# qualitative progress status. No numeric ratings are used.
_TIER_BASE_SCORE = {
    "shared_core": 0.70,
    "bridged": 0.65,
    "in_progress": 0.35,
    "target_gaps": 0.10,
}
_SESSION_STEP, _SESSION_CAP = 0.10, 0.20
_TASK_STEP, _TASK_CAP = 0.10, 0.20
_STATUS_ADJUSTMENT = {"excellent": 0.08, "on_track": 0.04, "needs_attention": -0.08}


def skill_evidence(skill, completed_session_texts=(), task_texts=(), status_reports=()):
    """Count the progress evidence that mentions ``skill``.

    ``status_reports`` is a newest-first list of (text, overall_progress) pairs.
    """
    latest_status = None
    for text, status in status_reports:
        if status and _skill_mentioned(skill, text):
            latest_status = status
            break
    return {
        "sessions_completed": sum(1 for t in completed_session_texts if _skill_mentioned(skill, t)),
        "tasks_completed": sum(1 for t in task_texts if _skill_mentioned(skill, t)),
        "latest_status": latest_status,
    }


def score_skill(tier, evidence=None):
    """Return the 0-1 radar score for one skill from its tier and evidence."""
    evidence = evidence or {}
    score = _TIER_BASE_SCORE.get(tier, 0.10)
    score += min(_SESSION_STEP * evidence.get("sessions_completed", 0), _SESSION_CAP)
    score += min(_TASK_STEP * evidence.get("tasks_completed", 0), _TASK_CAP)
    score += _STATUS_ADJUSTMENT.get(evidence.get("latest_status"), 0)
    return round(min(max(score, 0.05), 1.0), 2)


def _build_radar_axes(
    shared_core,
    bridged,
    in_progress,
    target_gaps,
    mentor_keys,
    evidence_for=None,
    goal_blob="",
):
    """Build radar spokes: ``target_score`` (where the student is heading) vs
    ``current_score`` (evidence-based progress), both in [0, 1]."""
    axes = []
    seen = []

    def _add(skill, tier):
        if _skill_in(skill, seen):
            return
        seen.append(skill)
        evidence = evidence_for(skill) if evidence_for else {}
        is_target = _skill_in(skill, mentor_keys) or _skill_mentioned(skill, goal_blob)
        axes.append(
            {
                "skill": skill,
                "tier": tier,
                "target_score": 1.0 if is_target else 0.85,
                "current_score": score_skill(tier, evidence),
                "evidence": evidence,
            }
        )

    for skill in shared_core:
        _add(skill, "shared_core")
    for skill in bridged:
        _add(skill, "bridged")
    for skill in in_progress:
        _add(skill, "in_progress")
    for skill in target_gaps:
        _add(skill, "target_gaps")

    # A radar needs at least three spokes to draw a shape.
    fallback_benchmarks = ["Problem Solving", "Communication", "Goal Setting"]
    for bench in fallback_benchmarks:
        if len(axes) >= 3:
            break
        _add(bench, "target_gaps")

    return axes[:10]


def _build_gap_preview_for_unpaired(user):
    """Build a Skill-Bridge preview when the caller does not have an active pair yet."""
    role = enum_value(user.role)
    if role == "mentor":
        mp = getattr(user, "mentor_profile", None)
        mentor_stack = _dedupe_skills((mp.skills or []) + (mp.specializations or [])) if mp else []
        return {
            "paired": False,
            "perspective": "mentor",
            "relationship_id": None,
            "student_name": None,
            "mentor_name": user.display_name,
            "mentor_role": mp.current_role if mp else "Mentor",
            "mentor_company": mp.company if mp else None,
            "target_role": "Incoming Mentees",
            "alignment_percent": 0,
            "counts": {
                "shared_core": 0,
                "bridged": 0,
                "in_progress": 0,
                "target_gaps": len(mentor_stack),
                "mentor_stack_total": len(mentor_stack),
            },
            "rings": {
                "shared_core": [],
                "bridged": [],
                "in_progress": [],
                "target_gaps": mentor_stack,
            },
            "nodes": [
                {"skill": s, "tier": "target_gaps", "ring": "outer", "source": "mentor_strength"}
                for s in mentor_stack[:9]
            ],
            "axes": _build_radar_axes([], [], [], mentor_stack, {s.lower() for s in mentor_stack}),
            "latest_signal": None,
            "next_topic": {
                "title": "Review Incoming Student Allotments",
                "focus_skill": mentor_stack[0] if mentor_stack else None,
                "reason": "Pair with a student from your Allotment Inbox to activate the live Skill-Bridge.",
                "source": "unpaired",
                "suggested_duration_minutes": 45,
                "agenda": [
                    "Check pending student requests matching your expertise",
                    "Accept a mentee aligned with your available time slots",
                    "Schedule an introductory skill-mapping sync",
                ],
                "all_gaps_bridged": False,
            },
        }

    sp = getattr(user, "student_profile", None)
    student_skills = _dedupe_skills(sp.skills if sp else [])
    # A brand-new student may not have a profile yet.
    target_role = (
        ((sp.target_roles if sp else None) or [None])[0]
        or ((sp.career_interests if sp else None) or [None])[0]
        or "Target Alumni Role"
    )

    candidate_mentors = MentorProfile.query.filter_by(is_available=True).all()
    best_mentor = None
    best_overlap = -1
    target_tokens = {
        tok
        for tok in re.split(r"[^a-z0-9]+", str(target_role).lower())
        if len(tok) >= 2
    }
    for mp in candidate_mentors:
        m_stack = _dedupe_skills((mp.skills or []) + (mp.specializations or []))
        overlap = len([s for s in student_skills if _skill_in(s, m_stack)])
        role_bonus = 2 if any(t in (mp.current_role or "").lower() for t in target_tokens) else 0
        score = overlap + role_bonus
        if score > best_overlap:
            best_overlap = score
            best_mentor = mp

    # The gaps below come from this benchmark mentor's stack, so name the
    # student's target role that fits that mentor (same rule as paired plans).
    if best_mentor is not None and sp is not None and sp.target_roles:
        target_role = _target_role_for_pair(sp.target_roles, best_mentor) or target_role

    benchmark_user = db.session.get(User, best_mentor.user_id) if best_mentor else None
    mentor_stack = (
        _dedupe_skills((best_mentor.skills or []) + (best_mentor.specializations or []))
        if best_mentor
        else ["Problem Solving", "Communication", "Interview Readiness"]
    )
    shared = [s for s in student_skills if _skill_in(s, mentor_stack)]
    if not shared and student_skills:
        shared = student_skills[:3]
    gaps = [s for s in mentor_stack if not _skill_in(s, student_skills)]
    total = max(1, len(mentor_stack))
    overlap_with_benchmark = len([s for s in mentor_stack if _skill_in(s, student_skills)])
    alignment = min(100, round(overlap_with_benchmark * 100 / total)) if student_skills else 0

    nodes = [
        {"skill": s, "tier": "shared_core", "ring": "inner", "source": "student_stack"}
        for s in shared[:4]
    ] + [
        {"skill": s, "tier": "target_gaps", "ring": "outer", "source": "target_benchmark"}
        for s in gaps[:5]
    ]

    top_gap = gaps[0] if gaps else None
    return {
        "paired": False,
        "perspective": "student",
        "relationship_id": None,
        "student_name": user.display_name,
        "mentor_name": benchmark_user.display_name if benchmark_user else None,
        "mentor_role": best_mentor.current_role if best_mentor else None,
        "mentor_company": best_mentor.company if best_mentor else None,
        "target_role": target_role,
        "alignment_percent": alignment,
        "counts": {
            "shared_core": len(shared),
            "bridged": 0,
            "in_progress": 0,
            "target_gaps": len(gaps),
            "mentor_stack_total": len(mentor_stack),
        },
        "rings": {
            "shared_core": shared,
            "bridged": [],
            "in_progress": [],
            "target_gaps": gaps,
        },
        "nodes": nodes,
        "axes": _build_radar_axes(shared, [], [], gaps, {s.lower() for s in mentor_stack}),
        "latest_signal": None,
        "next_topic": _synthesize_next_topic(
            focus_skill=top_gap,
            target_role=target_role,
            mentor_name=benchmark_user.display_name if benchmark_user else None,
            latest_feedback=None,
            latest_report=None,
            has_gaps=bool(gaps),
        ),
    }


# Words that appear in many job titles and say little about the field.
_GENERIC_ROLE_WORDS = {"engineer", "analyst", "developer", "manager", "scientist", "specialist", "lead", "senior", "junior"}


def _role_words(text):
    return {w for w in re.findall(r"[a-z0-9+#]+", (text or "").lower()) if w not in _GENERIC_ROLE_WORDS}


def _target_role_for_pair(target_roles, mentor_profile):
    """Pick the student's target role that this mentor can best help with.

    The suggested skills come from the mentor's stack, so the plan should name
    the target role that matches the mentor (e.g. an ML Engineer mentor ->
    "ML Engineer", even if the student listed "Data Analyst" first). Ties keep
    the student's own order.
    """
    roles = [r.strip() for r in (target_roles or []) if isinstance(r, str) and r.strip()]
    if not roles:
        return None
    if mentor_profile is None:
        return roles[0]

    mentor_role = (mentor_profile.current_role or "").strip().lower()
    mentor_words = _role_words(" ".join(filter(None, [
        mentor_profile.current_role,
        mentor_profile.industry,
        " ".join(mentor_profile.skills or []),
        " ".join(mentor_profile.specializations or []),
    ])))

    def score(role):
        lowered = role.lower()
        if mentor_role and (lowered == mentor_role or lowered in mentor_role or mentor_role in lowered):
            return 100
        return len(_role_words(role) & mentor_words)

    best = max(roles, key=lambda r: (score(r), -roles.index(r)))
    return best


def compute_skill_bridge(user, relationship=None):
    """Compute Skill-Bridge rings, alignment score, and synthesized next topic."""
    if relationship is None:
        return _build_gap_preview_for_unpaired(user)

    student = db.session.get(User, relationship.student_id)
    mentor = db.session.get(User, relationship.mentor_id)
    sp = getattr(student, "student_profile", None) if student else None
    mp = getattr(mentor, "mentor_profile", None) if mentor else None

    student_skills = _dedupe_skills(sp.skills if sp else [])
    mentor_stack = _dedupe_skills(((mp.skills or []) + (mp.specializations or [])) if mp else [])
    mentor_keys = {s.lower() for s in mentor_stack}

    sessions = (
        MentorshipSession.query.filter_by(relationship_id=relationship.id)
        .order_by(MentorshipSession.scheduled_at.desc())
        .all()
    )
    progress_rows = (
        ProgressUpdate.query.filter_by(relationship_id=relationship.id)
        .order_by(ProgressUpdate.created_at.desc())
        .all()
    )

    completed_texts = []
    active_texts = []
    completed_session_texts = []
    task_texts = []
    status_reports = []
    latest_feedback = None
    latest_report = None

    for sess in sessions:
        status_val = enum_value(sess.status)
        if status_val == "completed" and sess.mentor_confirmed and sess.student_confirmed:
            session_text = " ".join(filter(None, [sess.topic, sess.notes]))
            completed_texts.append(session_text)
            completed_session_texts.append(session_text)
        elif status_val == "scheduled":
            active_texts.append(" ".join(filter(None, [sess.topic, sess.notes])))
        if latest_feedback is None and (sess.mentor_feedback or "").strip():
            latest_feedback = sess

    for upd in progress_rows:
        achieved_snippet = " ".join(
            filter(None, [upd.goal_title, upd.milestone, upd.goals_achieved])
        )
        pending_snippet = " ".join(
            filter(None, [upd.goal_title, upd.milestone, upd.notes])
        )
        report_text = " ".join(
            filter(None, [upd.goal_title, upd.milestone, upd.notes, upd.goals_achieved])
        )
        if upd.task_completed:
            task_texts.append(report_text)
        if upd.overall_progress:
            status_reports.append((report_text, upd.overall_progress))
        if upd.task_completed or upd.overall_progress in {"on_track", "excellent"}:
            completed_texts.append(achieved_snippet)
        else:
            active_texts.append(pending_snippet)
        if latest_report is None and (
            (upd.recommendation or "").strip() or (upd.goals_achieved or "").strip()
        ):
            latest_report = upd

    completed_blob = "\n".join(completed_texts)
    active_blob = "\n".join(active_texts)
    guidance_signal_blob = " ".join(
        filter(
            None,
            [
                latest_feedback.mentor_feedback if latest_feedback else None,
                latest_report.recommendation if latest_report else None,
            ],
        )
    )

    shared_core = [s for s in mentor_stack if _skill_in(s, student_skills)]
    for s in student_skills:
        if not _skill_in(s, mentor_stack):
            shared_core.append(s)

    bridged = []
    in_progress = []
    target_gaps = []

    goal_blob = " ".join(
        filter(
            None,
            [
                sp.mentoring_needs if sp else None,
                " ".join(sp.target_roles or []) if sp else None,
                " ".join(sp.career_interests or []) if sp else None,
            ],
        )
    )

    for skill in mentor_stack:
        if _skill_in(skill, student_skills):
            continue
        if _skill_mentioned(skill, completed_blob):
            bridged.append(skill)
        elif _skill_mentioned(skill, active_blob):
            in_progress.append(skill)
        else:
            target_gaps.append(skill)

    target_gaps.sort(
        key=lambda s: (
            0 if _skill_mentioned(s, guidance_signal_blob) else 1,
            0 if _skill_mentioned(s, goal_blob) else 1,
            s.lower(),
        )
    )

    overlap_with_mentor = len([s for s in mentor_stack if _skill_in(s, student_skills)])
    denominator = max(1, len(mentor_stack))
    weighted = overlap_with_mentor + 0.9 * len(bridged) + 0.4 * len(in_progress)
    alignment_percent = min(100, round((weighted / denominator) * 100)) if mentor_stack else (
        100 if student_skills else 0
    )

    target_role = (
        _target_role_for_pair(sp.target_roles if sp else None, mp)
        or (mp.current_role if mp else None)
        or ((sp.career_interests or [None])[0] if sp else None)
        or "Target Role"
    )

    nodes = (
        [{"skill": s, "tier": "shared_core", "ring": "inner", "source": "overlap"} for s in shared_core[:4]]
        + [{"skill": s, "tier": "bridged", "ring": "inner", "source": "session"} for s in bridged[:3]]
        + [{"skill": s, "tier": "in_progress", "ring": "middle", "source": "active"} for s in in_progress[:3]]
        + [{"skill": s, "tier": "target_gaps", "ring": "outer", "source": "mentor_only"} for s in target_gaps[:5]]
    )

    latest_signal = None
    if latest_feedback is not None:
        latest_signal = {
            "type": "session_feedback",
            "author": mentor.display_name if mentor else "Mentor",
            "text": latest_feedback.mentor_feedback,
            "date": iso(latest_feedback.mentor_confirmed_at or latest_feedback.scheduled_at),
        }
    elif latest_report is not None:
        latest_signal = {
            "type": "progress_report",
            "author": mentor.display_name if mentor else "Mentor",
            "text": latest_report.recommendation or latest_report.goals_achieved,
            "date": iso(latest_report.created_at),
        }

    focus_skill = target_gaps[0] if target_gaps else (in_progress[0] if in_progress else None)

    return {
        "paired": True,
        "perspective": pair_role(relationship, user.id) or enum_value(user.role),
        "relationship_id": str(relationship.id),
        "skill_bridge_shared": bool(relationship.skill_bridge_shared),
        "student_name": student.display_name if student else "Student",
        "mentor_name": mentor.display_name if mentor else "Mentor",
        "mentor_role": mp.current_role if mp else "Mentor",
        "mentor_company": mp.company if mp else None,
        "target_role": target_role,
        "alignment_percent": alignment_percent,
        "counts": {
            "shared_core": len(shared_core),
            "bridged": len(bridged),
            "in_progress": len(in_progress),
            "target_gaps": len(target_gaps),
            "mentor_stack_total": len(mentor_stack),
        },
        "rings": {
            "shared_core": shared_core,
            "bridged": bridged,
            "in_progress": in_progress,
            "target_gaps": target_gaps,
        },
        "nodes": nodes[:10],
        "axes": _build_radar_axes(
            shared_core,
            bridged,
            in_progress,
            target_gaps,
            mentor_keys,
            evidence_for=lambda skill: skill_evidence(
                skill, completed_session_texts, task_texts, status_reports
            ),
            goal_blob=goal_blob,
        ),
        "latest_signal": latest_signal,
        "next_topic": _synthesize_next_topic(
            focus_skill=focus_skill,
            target_role=target_role,
            mentor_name=mentor.display_name if mentor else "your mentor",
            latest_feedback=latest_feedback,
            latest_report=latest_report,
            has_gaps=bool(target_gaps),
        ),
    }
