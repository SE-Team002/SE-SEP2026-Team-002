"""Professional report narratives. The Anthropic key never leaves the server."""

import json
import re

import requests
from flask import current_app

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"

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
    cleaned = (text or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    payload = json.loads(cleaned)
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
    api_key = (current_app.config.get("ANTHROPIC_API_KEY") or "").strip()
    if not api_key:
        return _fallback(kind, safe_facts)

    model = current_app.config.get("ANTHROPIC_MODEL") or "claude-haiku-4-5"
    user_turn = (
        f"Report kind: {kind}\n"
        "Write the MentorLink report narrative from this dossier only:\n"
        + json.dumps(safe_facts, ensure_ascii=True, default=str)
    )
    payload = {
        "model": model,
        "max_tokens": 700,
        "temperature": 0.2,
        "system": SYSTEM_PROMPT,
        "messages": [{"role": "user", "content": user_turn}],
    }
    try:
        response = requests.post(
            ANTHROPIC_URL,
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json=payload,
            timeout=25,
        )
        if response.status_code >= 400:
            raise RuntimeError(f"anthropic_{response.status_code}")
        body = response.json()
        parts = [
            block.get("text", "")
            for block in body.get("content") or []
            if isinstance(block, dict) and block.get("type") == "text"
        ]
        narrative, highlights = _parse_model_json(" ".join(parts))
        return {
            "narrative": narrative,
            "highlights": highlights or _fallback(kind, safe_facts)["highlights"],
            "generated_with": "anthropic",
        }
    except Exception:
        current_app.logger.exception("Report narrative generation failed")
        return _fallback(kind, safe_facts)
