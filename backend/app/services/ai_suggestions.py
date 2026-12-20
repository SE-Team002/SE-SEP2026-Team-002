"""AI-written session prep notes and session-plan suggestions.

Grounded in one mentorship's dossier (skill radar, transcript, sessions, report).
Never reads another pair's data; the model only sees the facts we assemble.
"""

from app.services.ai_client import AIUnavailable, complete_json
from app.services.assistant import build_context

MAX_NOTE = 600

PREP_SYSTEM = (
    "You help an IIT Madras BS student get ready for their next mentoring session. "
    "Use only the dossier facts. Do not invent scores, sessions, or achievements. "
    "Write in the student's own voice, first person, plain and specific. "
    "Return JSON only with keys message and questions. "
    "message is 2 to 4 sentences the student can send to their mentor before the call. "
    "questions is a list of 3 short, concrete questions to raise in the session. "
    "No markdown, no headings, no long dashes."
)

GUIDES_SYSTEM = (
    "You help a mentor recommend study guides and resources for an IIT Madras BS student. "
    "Use only the dossier facts to decide what the student needs next. "
    "Do not invent URLs, course names, or links. Suggest topics, not fake web addresses. "
    "This is non-evaluative mentoring: never assign grades, ratings, or numeric scores. "
    "Return JSON only with key guides, a list of 3 or 4 items. "
    "Each item has keys title, category, focus_skill, note, and search_query. "
    "title is a short resource title (max 70 characters). "
    "category must be copied exactly from the provided allowed categories. "
    "focus_skill is the skill this guide builds. "
    "note is one sentence on why it helps this student. "
    "search_query is 3 to 6 plain words to find the resource online. "
    "No markdown, no headings, no long dashes."
)

PLAN_SYSTEM = (
    "You help a mentor plan the next 1:1 mentoring session for an IIT Madras BS student. "
    "Use only the dossier facts. Do not invent scores, sessions, or achievements. "
    "This is non-evaluative mentoring: never assign grades, ratings, or numeric scores. "
    "Return JSON only with keys title, objective, agenda, and focus_skill. "
    "title is a short session title (max 80 characters). "
    "objective is one or two sentences on the outcome of the session. "
    "agenda is a list of 3 to 4 concrete steps, each with a rough time in minutes in brackets. "
    "focus_skill is the single skill this session should move forward. "
    "No markdown, no headings, no long dashes."
)


TRANSCRIPT_SYSTEM = (
    "You read a mentoring transcript for an IIT Madras BS student: call notes, a meeting "
    "transcript, or coursework grades. Find what the student is already good at and what they "
    "still need to work on, then suggest next milestones and lessons. "
    "Use only what the transcript and the dossier say. Do not invent skills, grades, or events. "
    "This is non-evaluative mentoring: never assign grades, ratings, or numeric scores. "
    "Name skills in short, standard form (e.g. Python, SQL, Docker, System Design), max 32 characters. "
    "Return JSON only with keys source_type, summary, strong_skills, focus_gap_skills, "
    "topics, milestones, and lessons. "
    "source_type is academic (grades or coursework), meeting (call or chat notes), or mixed. "
    "summary is one or two plain sentences, max 240 characters. "
    "strong_skills is up to 5 skills the student shows clearly. "
    "focus_gap_skills is up to 5 skills the student needs to work on, most important first. "
    "topics is up to 6 courses or topics mentioned. "
    "milestones is 1 to 3 items with keys title (max 72 characters), domain (max 32), "
    "timeframe (like 3-5 days or 1 week), and rationale (one short sentence, max 96). "
    "lessons is 1 to 3 items with keys title (max 72), focus_skill, objective (one sentence, "
    "max 110), and minutes (30 to 90). "
    "No markdown, no headings, no long dashes."
)

TRANSCRIPT_MAX_CHARS = 12000
SOURCE_TYPES = {"academic", "meeting", "mixed"}


def analyze_transcript(user, relationship, text, is_new_mentee=False):
    """Read a mentee transcript and return skills, milestones and lessons."""
    context = build_context(user, relationship)
    ask = {
        "student": context.get("student"),
        "target_role": context.get("target_role"),
        "skills_on_file": context.get("skills"),
        "recent_tasks": context.get("recent_tasks"),
        "new_mentee": bool(is_new_mentee),
    }
    user_turn = (
        "Dossier:\n"
        + _json(ask)
        + "\n\nTranscript:\n"
        + str(text)[:TRANSCRIPT_MAX_CHARS]
    )
    data = complete_json(TRANSCRIPT_SYSTEM, user_turn, max_tokens=1200, temperature=0.2)

    strong = _skill_list(data.get("strong_skills"), 5)
    gaps = _skill_list(data.get("focus_gap_skills"), 5)
    gap_keys = {g.lower() for g in gaps}
    strong = [s for s in strong if s.lower() not in gap_keys]

    milestones = []
    for item in (data.get("milestones") or [])[:3]:
        if not isinstance(item, dict) or not _clip(item.get("title"), 72):
            continue
        milestones.append(
            {
                "title": _clip(item.get("title"), 72),
                "domain": _clip(item.get("domain"), 32) or "Skill Growth",
                "timeframe": _clip(item.get("timeframe"), 24) or "1 week",
                "rationale": _clip(item.get("rationale"), 96) or "Suggested from the transcript.",
            }
        )

    lessons = []
    for item in (data.get("lessons") or [])[:3]:
        if not isinstance(item, dict) or not _clip(item.get("title"), 72):
            continue
        try:
            minutes = int(item.get("minutes") or 45)
        except (TypeError, ValueError):
            minutes = 45
        lessons.append(
            {
                "title": _clip(item.get("title"), 72),
                "focus_skill": _clip(item.get("focus_skill"), 32) or (gaps[0] if gaps else "Skill Focus"),
                "objective": _clip(item.get("objective"), 110),
                "minutes": max(30, min(90, minutes)),
            }
        )

    summary = _clip(data.get("summary"), 240)
    if not summary and not strong and not gaps:
        raise AIUnavailable("empty_reply")

    source_type = str(data.get("source_type") or "").strip().lower()
    return {
        "source_type": source_type if source_type in SOURCE_TYPES else "mixed",
        "summary": summary,
        "strong_skills": strong,
        "focus_gap_skills": gaps,
        "topics": _skill_list(data.get("topics"), 6),
        "milestones": milestones,
        "lessons": lessons,
    }


def _skill_list(value, count):
    if not isinstance(value, list):
        return []
    seen = set()
    out = []
    for item in value:
        label = _clip(item, 32)
        if label and label.lower() not in seen:
            seen.add(label.lower())
            out.append(label)
    return out[:count]


def _clip(value, limit):
    text = "" if value is None else str(value).strip()
    return text[:limit]


def _point_text(item):
    """Accept a plain string or a {step/title, time/duration} object."""
    if isinstance(item, dict):
        body = item.get("step") or item.get("title") or item.get("task") or item.get("item") or ""
        when = item.get("time") or item.get("duration") or item.get("minutes") or ""
        body = str(body).strip()
        when = str(when).strip()
        if body and when and f"({when})" not in body and when not in body:
            return f"{body} ({when})"
        return body or when
    return str(item).strip()


def _as_points(value, limit, count):
    if not isinstance(value, list):
        return []
    points = [_clip(_point_text(item), limit) for item in value if _point_text(item)]
    return [p for p in points if p][:count]


def draft_session_prep(user, relationship, note=None, intent=None):
    """Draft a prep message and questions the student can take into the session."""
    context = build_context(user, relationship)
    ask = {
        "student": context.get("student"),
        "mentor": context.get("mentor"),
        "target_role": context.get("target_role"),
        "pace": context.get("pace"),
        "skills": context.get("skills"),
        "next_focus": context.get("next_focus"),
        "recent_tasks": context.get("recent_tasks"),
        "sessions": context.get("sessions"),
        "latest_note": context.get("latest_note"),
        "student_draft": _clip(note, MAX_NOTE) or None,
        "intent": _clip(intent, 80) or None,
    }
    user_turn = (
        "Draft the student's session prep from this dossier only:\n"
        + _json(ask)
    )
    data = complete_json(PREP_SYSTEM, user_turn, max_tokens=600, temperature=0.4)
    message = _clip(data.get("message"), 900)
    questions = _as_points(data.get("questions"), 160, 3)
    if not message and not questions:
        raise AIUnavailable("empty_reply")
    return {"message": message, "questions": questions}


def suggest_study_guides(user, relationship, categories=None):
    """Suggest study guides the mentor can share, tailored to the mentee's gaps."""
    context = build_context(user, relationship)
    allowed = [c for c in (categories or []) if isinstance(c, str) and c.strip()][:12]
    ask = {
        "student": context.get("student"),
        "target_role": context.get("target_role"),
        "pace": context.get("pace"),
        "skills": context.get("skills"),
        "next_focus": context.get("next_focus"),
        "recent_tasks": context.get("recent_tasks"),
        "allowed_categories": allowed or None,
    }
    user_turn = (
        "Recommend study guides for this student from this dossier only:\n" + _json(ask)
    )
    data = complete_json(GUIDES_SYSTEM, user_turn, max_tokens=800, temperature=0.4)
    raw = data.get("guides")
    guides = []
    if isinstance(raw, list):
        fallback_category = allowed[0] if allowed else None
        for item in raw[:4]:
            if not isinstance(item, dict):
                continue
            title = _clip(item.get("title"), 70)
            if not title:
                continue
            category = _clip(item.get("category"), 60)
            if allowed and category not in allowed:
                category = fallback_category
            guides.append(
                {
                    "title": title,
                    "category": category or fallback_category,
                    "focus_skill": _clip(item.get("focus_skill"), 60) or None,
                    "note": _clip(item.get("note"), 300),
                    "search_query": _clip(item.get("search_query"), 120),
                }
            )
    if not guides:
        raise AIUnavailable("empty_reply")
    return {"guides": guides}


def suggest_session_plan(user, relationship, focus_skill=None, note=None):
    """Suggest a title, objective and agenda for the mentor's next session."""
    context = build_context(user, relationship)
    ask = {
        "student": context.get("student"),
        "mentor": context.get("mentor"),
        "target_role": context.get("target_role"),
        "pace": context.get("pace"),
        "skills": context.get("skills"),
        "next_focus": context.get("next_focus"),
        "recent_tasks": context.get("recent_tasks"),
        "sessions": context.get("sessions"),
        "mentor_report": context.get("mentor_report"),
        "latest_note": context.get("latest_note"),
        "requested_focus": _clip(focus_skill, 60) or None,
        "mentor_note": _clip(note, MAX_NOTE) or None,
    }
    user_turn = (
        "Plan the mentor's next session from this dossier only:\n"
        + _json(ask)
    )
    data = complete_json(PLAN_SYSTEM, user_turn, max_tokens=700, temperature=0.4)
    title = _clip(data.get("title"), 80)
    objective = _clip(data.get("objective"), 400)
    agenda = _as_points(data.get("agenda"), 160, 4)
    if not title and not agenda:
        raise AIUnavailable("empty_reply")
    return {
        "title": title or "Next mentoring session",
        "objective": objective,
        "agenda": agenda,
        "focus_skill": _clip(data.get("focus_skill"), 60) or (_clip(focus_skill, 60) or None),
    }


def _json(payload):
    import json

    return json.dumps(payload, ensure_ascii=True, default=str)
