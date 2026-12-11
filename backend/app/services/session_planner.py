"""Personalised mentorship session planning.

Builds a suggested session plan (how many sessions and what each one covers)
for one mentorship from data already in the database:

* the student's skills, interests, target roles, mentoring needs and
  academic level (education background),
* the mentor's skills and specialisations,
* completed / scheduled sessions and the mentor's session feedback,
* progress reports (task completion and the qualitative progress status).

Skill gaps are ranked by how often the mentor's feedback or the student's goals
mention them, then by semantic similarity (all-MiniLM-L6-v2) to the student's
goals. The plan is recomputed on every request, so it adapts as sessions are
confirmed and progress reports arrive.

The mentor always has the final say: whatever topic the mentor actually
schedules becomes part of the plan, and the remaining suggestions shift around
it. Nothing here creates or changes sessions on its own.
"""

from datetime import datetime, timezone

from app.extensions import db
from app.models.progress import ProgressUpdate
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.embeddings import compute_embedding, cosine_similarity
from app.services.mentorship import _skill_mentioned, compute_skill_bridge
from app.utils.auth import enum_value
from app.utils.validation import iso

MAX_FOCUS_SESSIONS = 6
DEFAULT_DURATION = 45
FOUNDATION_DURATION = 60  # Foundation-level students get longer, slower sessions


def _session_text(session):
    return " ".join(filter(None, [session.topic, session.notes]))


def _rank_gaps_by_goal_similarity(gaps, goal_text):
    """Stable-sort gaps by semantic closeness to the student's goals.

    ``gaps`` arrive already ordered by explicit signals (feedback / goal
    mentions); similarity only breaks ties within that order, so an explicit
    signal is never overridden by the embedding model.
    """
    if len(gaps) < 2 or not goal_text.strip():
        return list(gaps)
    goal_vec = compute_embedding(goal_text)
    if not goal_vec:
        return list(gaps)
    scored = []
    for index, skill in enumerate(gaps):
        similarity = cosine_similarity(goal_vec, compute_embedding(skill) or [])
        explicit = 0 if _skill_mentioned(skill, goal_text) else 1
        scored.append((explicit, -similarity, index, skill))
    scored.sort()
    return [item[3] for item in scored]


def _needs_attention_skills(progress_rows, skills):
    """Skills mentioned in the newest progress report marked needs_attention."""
    for row in progress_rows:
        if (row.overall_progress or "") != "needs_attention":
            continue
        text = " ".join(filter(None, [row.goal_title, row.milestone, row.notes, row.recommendation]))
        return [skill for skill in skills if _skill_mentioned(skill, text)]
    return []


def _item(order, title, objective, focus_skill=None, status="suggested", duration=DEFAULT_DURATION, session=None):
    item = {
        "order": order,
        "title": title[:200],
        "focus_skill": focus_skill,
        "objective": objective,
        "status": status,
        "suggested_duration_minutes": duration,
        "session_id": str(session.id) if session is not None else None,
        "scheduled_at": iso(session.scheduled_at) if session is not None else None,
    }
    return item


def build_session_plan(relationship):
    """Return the suggested session plan for ``relationship``."""
    student = db.session.get(User, relationship.student_id)
    mentor = db.session.get(User, relationship.mentor_id)
    sp = getattr(student, "student_profile", None) if student else None

    bridge = compute_skill_bridge(student, relationship)
    rings = bridge["rings"]
    target_role = bridge.get("target_role") or "your target role"
    academic_level = (sp.academic_level or "").strip() if sp else ""
    duration = FOUNDATION_DURATION if academic_level.lower() == "foundation" else DEFAULT_DURATION

    sessions = (
        MentorshipSession.query.filter_by(relationship_id=relationship.id)
        .order_by(MentorshipSession.scheduled_at.asc())
        .all()
    )
    progress_rows = (
        ProgressUpdate.query.filter_by(relationship_id=relationship.id)
        .order_by(ProgressUpdate.created_at.desc())
        .all()
    )

    goal_text = " ".join(
        filter(
            None,
            [
                sp.mentoring_needs if sp else None,
                " ".join(sp.target_roles or []) if sp else None,
                " ".join(sp.career_interests or []) if sp else None,
                " ".join(sp.preferred_domains or []) if sp else None,
            ],
        )
    )

    # 1. Sessions that already exist come first, in date order. These are the
    #    mentor's (or student's) actual choices and always take precedence.
    items = []
    covered_text = []
    done_count = 0
    for session in sessions:
        status = enum_value(session.status)
        if status in {"cancelled", "no_show"}:
            continue
        is_done = status == "completed"
        done_count += 1 if is_done else 0
        covered_text.append(_session_text(session))
        items.append(
            _item(
                len(items) + 1,
                session.topic or "Mentorship session",
                "Completed and confirmed by both of you." if is_done else "Scheduled.",
                status="done" if is_done else "scheduled",
                duration=session.duration_minutes or duration,
                session=session,
            )
        )
    covered_blob = "\n".join(covered_text)

    # 2. Suggest what is still left: skills being worked on first, then gaps
    #    ranked by feedback/goal signals and similarity to the student's goals.
    in_progress = [s for s in rings.get("in_progress", []) if not _skill_mentioned(s, covered_blob)]
    gaps = _rank_gaps_by_goal_similarity(rings.get("target_gaps", []), goal_text)
    gaps = [s for s in gaps if not _skill_mentioned(s, covered_blob)]
    focus = (in_progress + gaps)[:MAX_FOCUS_SESSIONS]
    reinforce = _needs_attention_skills(progress_rows, rings.get("bridged", []) + rings.get("in_progress", []))

    suggestions = []
    if not items:
        suggestions.append(
            _item(
                0,
                "Kick-off: goals and skill mapping",
                f"Agree on goals for {target_role} and confirm the plan below.",
                duration=duration,
            )
        )
    for skill in reinforce:
        suggestions.append(
            _item(
                0,
                f"Revisit {skill}",
                f"The latest progress report flagged {skill} as needing attention; practise it again.",
                focus_skill=skill,
                duration=duration,
            )
        )
    for skill in focus:
        if skill in reinforce:
            continue
        foundation = academic_level.lower() == "foundation"
        suggestions.append(
            _item(
                0,
                f"{skill} fundamentals" if foundation else f"{skill} for {target_role}",
                (
                    f"Build the basics of {skill} with guided exercises."
                    if foundation
                    else f"Apply {skill} to a {target_role} style task and agree a deliverable."
                ),
                focus_skill=skill,
                duration=duration,
            )
        )
    if focus or not items:
        suggestions.append(
            _item(
                0,
                "Review and next milestone",
                f"Review progress towards {target_role} and set the next milestone.",
                duration=duration,
            )
        )

    for suggestion in suggestions:
        suggestion["order"] = len(items) + 1
        items.append(suggestion)

    next_suggested = next((i for i in items if i["status"] == "suggested"), None)
    return {
        "relationship_id": str(relationship.id),
        "student_name": student.display_name if student else None,
        "mentor_name": mentor.display_name if mentor else None,
        "target_role": target_role,
        "total_sessions": len(items),
        "completed_sessions": done_count,
        "scheduled_sessions": sum(1 for i in items if i["status"] == "scheduled"),
        "remaining_suggestions": sum(1 for i in items if i["status"] == "suggested"),
        "next_suggested": next_suggested,
        "items": items,
        "inputs": {
            "academic_level": academic_level or None,
            "target_role": target_role,
            "student_skills": list((sp.skills or []) if sp else []),
            "focus_skills": focus,
            "reinforce_skills": reinforce,
            "progress_reports": len(progress_rows),
        },
        "mentor_can_override": True,
        "generated_at": iso(datetime.now(timezone.utc)),
    }
