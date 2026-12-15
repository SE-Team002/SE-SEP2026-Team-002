"""Short mentoring answers grounded in the skill radar, transcript, and mentor report."""

import json
import re

import requests
from flask import current_app

from app.extensions import db
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.models.user import User
from app.services.mentorship import compute_skill_bridge, pair_role
from app.utils.auth import enum_value

TRANSCRIPT_START = "[TRANSCRIPT_V1]"
TRANSCRIPT_END = "[/TRANSCRIPT_V1]"
FINAL_REPORT_MILESTONE = "MENTORSHIP_FINAL_REPORT"
FINAL_REPORT_TITLE = "Final Mentorship Outcome Report"
ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"

SYSTEM_PROMPT = (
    "You are Spark, the helper inside MentorLink. "
    "Answer in short points. Put each fact on its own line, starting with '- '. "
    "A simple question gets two or three points. A detailed question can use more points. "
    "Do not write a paragraph. Do not use a long dash. "
    "Use the dossier for this student's skills, tasks, sessions, transcript, and report. "
    "Use the app guide for how MentorLink works, and name the screen. "
    "If a fact is in neither, say you do not have that on file. "
    "Stay faithful to the wording of the dossier. If a skill needs work, or the pace is early, say that. "
    "Do not claim they are ahead, fast, or doing better than the dossier says. "
    "Never mention another student's notes. Never invent scores, sessions, tasks, or steps. "
    "Write plain words. Do not use markdown, stars, or headings. "
    "When talking to a mentor, copy the student's name from the dossier. When talking to a student, say you."
)

APP_GUIDE = {
    "student": (
        "Sidebar screens are Dashboard, Discover, Mentorship, and Messages. Profile opens from the header. "
        "Discover lists alumni mentors for your degree. Send a mentorship request there. "
        "The mentor accepts it before the mentorship starts. A pending request shows on the dashboard. "
        "Dashboard shows your mentor, the next session, Join Session when a meeting is scheduled, your tasks, "
        "and the skill radar after your mentor turns on Show on dashboard. "
        "Mentorship holds your sessions and Request Reallotment. Messages is the chat with your mentor."
    ),
    "mentor": (
        "Sidebar screens are Dashboard, Mentees, Allotments, and Messages. Profile opens from the header. "
        "Allotments is where you accept or decline a student request when you have a free slot. "
        "On Dashboard, select one mentee first. Then use Schedule Session, or Join Session when a meeting is already set. "
        "Allot Task assigns work. Add Transcript records what they are comfortable with and still learning. "
        "Send Detailed Report writes the outcome report. Show on dashboard lets that student see the skill radar. "
        "Mentees lists your students. Messages is the chat. Spark on the dashboard only covers the selected mentee."
    ),
    "unpaired": (
        "Open Discover from the sidebar and request a mentor. "
        "The dashboard shows a skill radar only after a mentor accepts you and turns on Show on dashboard."
    ),
}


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

    sessions = []
    latest_note = None
    if relationship is not None:
        session_rows = (
            MentorshipSession.query.filter_by(relationship_id=relationship.id)
            .order_by(MentorshipSession.scheduled_at.desc())
            .limit(4)
            .all()
        )
        for sess in session_rows:
            when = sess.scheduled_at.date().isoformat() if sess.scheduled_at else ""
            sessions.append(
                {
                    "topic": _clip(sess.topic, 80),
                    "status": _clip(enum_value(sess.status), 20),
                    "when": when,
                }
            )
            if latest_note is None and (sess.mentor_feedback or "").strip():
                latest_note = _clip(sess.mentor_feedback, 240)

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
        "sessions": sessions,
        "latest_note": latest_note,
    }


def _trim_reply(text):
    cleaned = (text or "").replace("\r\n", "\n").replace("**", "")
    cleaned = cleaned.replace("—", ". ").replace("–", ". ")
    cleaned = re.sub(r"(?m)^#+\s*", "", cleaned)
    cleaned = re.sub(r"(?m)^\s*[\*\u2022]\s+", "- ", cleaned)
    lines = [re.sub(r"\s+", " ", line).strip(" -") for line in cleaned.split("\n")]
    lines = [line for line in lines if line]
    if len(lines) > 1:
        points = []
        for line in lines:
            body = line[2:].strip() if line.startswith("- ") else line
            if body:
                points.append(f"- {body}")
        return "\n".join(points)
    blob = re.sub(r"\s+", " ", " ".join(lines)).strip()
    sentences = [part.strip() for part in re.split(r"(?<=[.!?])\s+", blob) if part.strip()]
    if len(sentences) <= 1:
        return blob
    return "\n".join(f"- {sentence}" for sentence in sentences)


def other_student_names(relationship):
    """Names from this mentor's other pairs. Never sent to the model."""
    if relationship is None:
        return []
    rows = (
        MentorshipRelationship.query.filter(
            MentorshipRelationship.id != relationship.id,
            MentorshipRelationship.mentor_id == relationship.mentor_id,
        ).all()
    )
    names = []
    for row in rows:
        student = db.session.get(User, row.student_id)
        label = (student.display_name or "").strip() if student else ""
        if label:
            names.append(label)
    return names


def mentions_other_student(question, names):
    text = question or ""
    for name in names:
        cleaned = name.strip()
        if len(cleaned) >= 3 and cleaned.casefold() in text.casefold():
            return True
        first = cleaned.split()[0] if cleaned else ""
        if len(first) >= 4 and re.search(rf"\b{re.escape(first)}\b", text, re.IGNORECASE):
            return True
    return False


def complete_chat(context, message, history):
    del history  # Browser history is not a source of facts. The dossier is.
    api_key = (current_app.config.get("ANTHROPIC_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("missing_key")

    model = current_app.config.get("ANTHROPIC_MODEL") or "claude-haiku-4-5"
    question = _clip(message, 500)
    role = context.get("viewer_role")
    if role == "mentor":
        audience = "The mentor is asking. For this student, use the dossier. For how the app works, use the app guide."
    elif role == "student":
        audience = "The student is asking. Say you. For their progress, use the dossier. For how the app works, use the app guide."
    else:
        audience = "No mentorship is on file. Answer how to get started from the app guide."
    guide = APP_GUIDE.get(role) or APP_GUIDE["unpaired"]
    user_turn = (
        audience
        + "\nDossier for this pair only:\n"
        + json.dumps(context, ensure_ascii=True)
        + "\nApp guide:\n"
        + guide
        + "\n\nQuestion: "
        + question
    )
    payload = {
        "model": model,
        "max_tokens": 800,
        "temperature": 0.2,
        "system": SYSTEM_PROMPT,
        "messages": [{"role": "user", "content": user_turn}],
    }
    response = requests.post(
        ANTHROPIC_URL,
        headers={
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        },
        json=payload,
        timeout=40,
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
    rows = query.order_by(MentorshipRelationship.started_at.desc()).all()
    if len(rows) > 1:
        if str(role_name) == "mentor":
            return None, "Choose one mentee before asking Spark.", 409
        return None, "Choose one mentorship before asking Spark.", 409
    return (rows[0] if rows else None), None, None
