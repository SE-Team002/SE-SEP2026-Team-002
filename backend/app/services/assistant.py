"""Short mentoring answers grounded in the skill radar, transcript, and mentor report."""

import json
import re

import requests
from flask import current_app

from app.extensions import db
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship
from app.services.mentorship import compute_skill_bridge, pair_role

TRANSCRIPT_START = "[TRANSCRIPT_V1]"
TRANSCRIPT_END = "[/TRANSCRIPT_V1]"
FINAL_REPORT_MILESTONE = "MENTORSHIP_FINAL_REPORT"
FINAL_REPORT_TITLE = "Final Mentorship Outcome Report"
ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"

SYSTEM_PROMPT = (
    "You are Spark. Write the way a classmate would text. Two short sentences. "
    "Use only the notes. First sentence: one thing going well. Second sentence: the next thing to practice. "
    "If the asker is the mentor, use the student's name. If the asker is the student, say you. "
    "Mentor example: Rohan's Python is in good shape. Next session, work on Blockchain with him. "
    "Student example: Your Python is in good shape. Next, spend time on Blockchain. "
    "Do not praise, hype, or add advice beyond those two sentences. "
    "Never use numbers, decimals, or the words alignment, target, tier, core, gap, currently, hey, solid, level, or fast. "
    "No bullets, headings, or dashes."
)


def _where(current, target):
    try:
        current_value = float(current)
        target_value = float(target) if target is not None else 1.0
    except (TypeError, ValueError):
        return "unclear"
    if target_value <= 0:
        target_value = 1.0
    ratio = current_value / target_value
    if ratio >= 0.8:
        return "in good shape"
    if ratio >= 0.45:
        return "partway there"
    return "needs work"


def _pace(percent):
    try:
        value = int(percent)
    except (TypeError, ValueError):
        return None
    if value >= 75:
        return "close to the role they want"
    if value >= 40:
        return "partway to the role they want"
    return "early for the role they want"


def _clip(value, limit):
    text = re.sub(r"\s+", " ", str(value or "")).strip()
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def _decode_transcript(notes):
    raw = notes or ""
    start = raw.find(TRANSCRIPT_START)
    end = raw.find(TRANSCRIPT_END, start + len(TRANSCRIPT_START)) if start >= 0 else -1
    if start < 0 or end < 0:
        return None
    try:
        payload = json.loads(raw[start + len(TRANSCRIPT_START) : end])
    except (TypeError, ValueError):
        return None
    if not isinstance(payload, dict):
        return None
    return {
        "summary": _clip(payload.get("sm"), 240),
        "comfortable_with": [_clip(item, 40) for item in (payload.get("ss") or [])[:5]],
        "still_learning": [_clip(item, 40) for item in (payload.get("fg") or [])[:5]],
        "topics": [_clip(item, 40) for item in (payload.get("ct") or [])[:6]],
        "milestones": [
            _clip(item.get("t"), 80)
            for item in (payload.get("ml") or [])[:3]
            if isinstance(item, dict) and item.get("t")
        ],
    }


def _is_final_report(row):
    milestone = (row.milestone or "").strip()
    title = (row.goal_title or "").strip()
    return milestone == FINAL_REPORT_MILESTONE or title == FINAL_REPORT_TITLE


def _report_brief(row):
    if row is None:
        return None
    return {
        "title": _clip(row.goal_title, 120),
        "status": _clip(row.overall_progress, 40),
        "achieved": _clip(row.goals_achieved, 400),
        "recommendation": _clip(row.recommendation or row.notes, 400),
    }


def _topic_brief(topic):
    if isinstance(topic, dict):
        return {
            "title": _clip(topic.get("title"), 120),
            "reason": _clip(topic.get("reason"), 180),
            "focus_skill": _clip(topic.get("focus_skill"), 60),
        }
    if isinstance(topic, str) and topic.strip():
        return {"title": _clip(topic, 120)}
    return None


def build_context(user, relationship):
    """Facts Spark may use, written so the reply cannot echo raw scores."""
    role = pair_role(relationship, user.id) if relationship is not None else None
    bridge = compute_skill_bridge(user, relationship)
    skills = []
    for axis in (bridge.get("axes") or [])[:8]:
        skills.append(
            {
                "skill": _clip(axis.get("skill"), 40),
                "where": _where(axis.get("current_score"), axis.get("target_score")),
            }
        )

    transcript = None
    report = None
    tasks = []
    if relationship is not None:
        rows = (
            ProgressUpdate.query.filter_by(relationship_id=relationship.id)
            .order_by(ProgressUpdate.created_at.desc())
            .all()
        )
        for row in rows:
            if transcript is None:
                transcript = _decode_transcript(row.notes)
            if report is None and (_is_final_report(row) or row.goals_achieved or row.recommendation):
                report = _report_brief(row)
            if (
                len(tasks) < 5
                and not _is_final_report(row)
                and TRANSCRIPT_START not in (row.notes or "")
            ):
                tasks.append(
                    {
                        "title": _clip(row.goal_title, 80),
                        "done": bool(row.task_completed),
                    }
                )
            if transcript and report and len(tasks) >= 5:
                break

    return {
        "viewer_role": role or "unpaired",
        "student": bridge.get("student_name"),
        "mentor": bridge.get("mentor_name"),
        "target_role": bridge.get("target_role"),
        "pace": _pace(bridge.get("alignment_percent")),
        "skills": skills,
        "next_focus": _topic_brief(bridge.get("next_topic")),
        "transcript": transcript,
        "mentor_report": report,
        "recent_tasks": tasks,
    }


def _trim_reply(text):
    cleaned = (text or "").replace("—", ", ").replace("–", ", ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    sentences = [part.strip() for part in re.split(r"(?<=[.!?])\s+", cleaned) if part.strip()]
    if not sentences:
        return cleaned
    return " ".join(sentences[:2])


def _history_messages(history):
    cleaned = []
    for item in history or []:
        if not isinstance(item, dict):
            continue
        role = item.get("role")
        text = _clip(item.get("text"), 300)
        if role not in {"user", "assistant"} or not text:
            continue
        if cleaned and cleaned[-1]["role"] == role:
            continue
        cleaned.append({"role": role, "content": text})
        if len(cleaned) == 6:
            break
    while cleaned and cleaned[0]["role"] != "user":
        cleaned.pop(0)
    return cleaned


def complete_chat(context, message, history):
    api_key = (current_app.config.get("ANTHROPIC_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("missing_key")

    model = current_app.config.get("ANTHROPIC_MODEL") or "claude-haiku-4-5"
    question = _clip(message, 500)
    if context.get("viewer_role") == "mentor":
        audience = "The mentor is asking. Talk to the mentor about the student."
    elif context.get("viewer_role") == "student":
        audience = "The student is asking. Talk to the student as you."
    else:
        audience = "No mentorship is on file. Say that plainly."
    user_turn = audience + "\nNotes:\n" + json.dumps(context, ensure_ascii=True) + "\n\nQuestion: " + question
    payload = {
        "model": model,
        "max_tokens": 70,
        "temperature": 0.2,
        "system": SYSTEM_PROMPT,
        "messages": [*_history_messages(history), {"role": "user", "content": user_turn}],
    }
    response = requests.post(
        ANTHROPIC_URL,
        headers={
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        },
        json=payload,
        timeout=20,
    )
    if response.status_code >= 400:
        raise RuntimeError(f"anthropic_{response.status_code}")
    body = response.json()
    parts = [
        block.get("text", "")
        for block in body.get("content") or []
        if isinstance(block, dict) and block.get("type") == "text"
    ]
    reply = _trim_reply(" ".join(parts))
    if not reply:
        raise RuntimeError("empty_reply")
    return reply


def resolve_relationship(user, relationship_id):
    """Return (relationship, error_message, status). A missing pair is allowed."""
    if relationship_id:
        relationship = db.session.get(MentorshipRelationship, relationship_id)
        if relationship is None:
            return None, "Mentorship not found.", 404
        if pair_role(relationship, user.id) is None:
            return None, "Only the mentor and student in this mentorship can use Spark.", 403
        return relationship, None, None

    role = getattr(user, "role", None)
    role_name = getattr(role, "value", role)
    query = MentorshipRelationship.query.filter_by(status="active")
    if str(role_name) == "student":
        query = query.filter_by(student_id=user.id)
    elif str(role_name) == "mentor":
        query = query.filter_by(mentor_id=user.id)
    else:
        return None, None, None
    return query.order_by(MentorshipRelationship.started_at.desc()).first(), None, None
