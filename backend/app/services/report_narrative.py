"""Professional report narratives. AI keys never leave the server."""

import json

from flask import current_app

from app.services.ai_client import complete_text_with_source, is_configured, parse_json_object

SYSTEM_PROMPT = (
    "You write short professional reports for MentorLink, the IIT Madras BS mentoring platform. "
    "Use only the facts in the dossier. Do not invent numbers, names, scores, or outcomes. "
    "If a figure is missing, omit it. "
    "Return JSON only, with keys narrative and highlights. "
    "narrative is 2 to 4 sentences in a formal tone. "
    "highlights is a list of 3 to 5 short factual points. "
    "Do not use markdown."
)


def _clip_text(value, limit=400):
    text = "" if value is None else str(value).strip()
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def _fallback(kind, facts):
    title = {
        "executive": "This executive snapshot summarises MentorLink participation, pairing, session delivery, and progress for the selected window.",
        "participants": "This participant register lists MentorLink accounts, onboarding completeness, and current mentorship status.",
        "allotments": "This allotment register lists MentorLink pairs, session delivery, and the latest meeting on record.",
        "student": "This mentoring summary records the student's ask, skills, sessions, progress, and skill radar for the current cycle.",
    }.get(kind, "This MentorLink report summarises the figures recorded for the selected window.")

    highlights = []
    for key, label in (
        ("participants", "Participants"),
        ("active_pairs", "Active pairs"),
        ("students", "Students"),
        ("mentors", "Mentors"),
        ("sessions_completed", "Sessions completed"),
        ("attendance_rate", "Attendance rate"),
        ("alignment_percent", "Skill alignment"),
        ("row_count", "Rows"),
    ):
        if key in facts and facts[key] not in (None, ""):
            highlights.append(f"{label}: {facts[key]}")
        if len(highlights) >= 4:
            break
    if not highlights:
        highlights = ["Figures in this report come from the live MentorLink records."]
    return {
        "narrative": title,
        "highlights": highlights,
        "generated_with": "template",
    }


def _parse_model_json(text):
    payload = parse_json_object(text)
    narrative = _clip_text(payload.get("narrative"), 900)
    highlights = payload.get("highlights") or []
    if not isinstance(highlights, list):
        highlights = []
    points = [_clip_text(item, 180) for item in highlights if str(item).strip()]
    if not narrative:
        raise ValueError("empty_narrative")
    return narrative, points[:5]


def generate_narrative(kind, facts):
    """Return a narrative dict. Falls back to a template if the model is unavailable."""
    safe_facts = facts if isinstance(facts, dict) else {}
    if not is_configured():
        return _fallback(kind, safe_facts)

    user_turn = (
        f"Report kind: {kind}\n"
        "Write the MentorLink report narrative from this dossier only:\n"
        + json.dumps(safe_facts, ensure_ascii=True, default=str)
    )
    try:
        (narrative, highlights), provider, _ = complete_text_with_source(
            SYSTEM_PROMPT, user_turn, max_tokens=700, temperature=0.2, parse=_parse_model_json,
        )
        return {
            "narrative": narrative,
            "highlights": highlights or _fallback(kind, safe_facts)["highlights"],
            "generated_with": provider,
        }
    except Exception:
        current_app.logger.exception("Report narrative generation failed")
        return _fallback(kind, safe_facts)
