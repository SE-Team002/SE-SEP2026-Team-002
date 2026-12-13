"""Suggest concrete session times from a mentor's weekly availability.

Mentor availability is stored as weekly wall-clock slots such as
``"Monday 18:00-19:00"`` or ``"Sat 10:00"``. This module turns those labels
into the next real dates, skips times that clash with sessions already
scheduled for the mentor or the student, and returns them in UTC (plus the
local wall-clock time for display).

Times are interpreted in ``APP_TIMEZONE`` (default ``Asia/Kolkata``), the
timezone mentors set their availability in.
"""

import re
from datetime import datetime, timedelta, timezone

from flask import current_app, has_app_context

from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.utils.validation import extract_available_slots

DEFAULT_TIMEZONE = "Asia/Kolkata"
LOOKAHEAD_DAYS = 21
MIN_LEAD = timedelta(hours=2)
MAX_SUGGESTIONS = 3

_DAY_INDEX = {
    "mon": 0, "tue": 1, "wed": 2, "thu": 3, "fri": 4, "sat": 5, "sun": 6,
}
_TIME_RE = re.compile(r"(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?", re.IGNORECASE)


def app_timezone():
    name = DEFAULT_TIMEZONE
    if has_app_context():
        name = current_app.config.get("APP_TIMEZONE") or DEFAULT_TIMEZONE
    try:
        from zoneinfo import ZoneInfo

        return ZoneInfo(name)
    except Exception:  # tzdata missing on some Windows installs
        return timezone(timedelta(hours=5, minutes=30), "IST")


def _days_for(token):
    token = token.lower()
    if token.startswith("weekday"):
        return [0, 1, 2, 3, 4]
    if token.startswith("weekend"):
        return [5, 6]
    index = _DAY_INDEX.get(token[:3])
    return [index] if index is not None else []


def parse_slot(label):
    """``"Monday 18:00-19:00"`` -> ([0], 18, 0, 60). Returns None if unreadable."""
    text = str(label or "").strip()
    if not text:
        return None
    day_token, _, time_part = text.partition(" ")
    days = _days_for(day_token)
    matches = [m for m in _TIME_RE.finditer(time_part) if m.group(1)]
    if not days or not matches:
        return None

    def _to_minutes(match, fallback_period=None):
        hour = int(match.group(1))
        minute = int(match.group(2) or 0)
        period = (match.group(3) or fallback_period or "").lower()
        if period == "pm" and hour < 12:
            hour += 12
        if period == "am" and hour == 12:
            hour = 0
        if hour > 23 or minute > 59:
            return None
        return hour * 60 + minute

    last_period = matches[-1].group(3)
    start = _to_minutes(matches[0], last_period)
    if start is None:
        return None
    length = None
    if len(matches) > 1:
        end = _to_minutes(matches[1])
        if end is not None and end > start:
            length = end - start
    return days, start // 60, start % 60, length


def _busy_intervals(relationship):
    """Scheduled sessions of this mentor (any mentee) and of this student."""
    rows = (
        MentorshipSession.query.join(
            MentorshipRelationship,
            MentorshipSession.relationship_id == MentorshipRelationship.id,
        )
        .filter(
            MentorshipSession.status == "scheduled",
            (MentorshipRelationship.mentor_id == relationship.mentor_id)
            | (MentorshipRelationship.student_id == relationship.student_id),
        )
        .all()
    )
    intervals = []
    for row in rows:
        start = row.scheduled_at
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        intervals.append((start, start + timedelta(minutes=row.duration_minutes or 30)))
    return intervals


def suggest_slots(relationship, mentor_profile, duration_minutes, now=None, limit=MAX_SUGGESTIONS):
    """Return up to ``limit`` free upcoming times from the mentor's availability."""
    availability = getattr(mentor_profile, "availability", None) or {}
    parsed = []
    for label in extract_available_slots(availability):
        slot = parse_slot(label)
        if slot:
            parsed.append((label, slot))
    if not parsed:
        return []

    tz = app_timezone()
    now = now or datetime.now(timezone.utc)
    earliest = now + MIN_LEAD
    busy = _busy_intervals(relationship)
    today = now.astimezone(tz).date()

    suggestions = []
    used_days = set()
    for offset in range(LOOKAHEAD_DAYS):
        day = today + timedelta(days=offset)
        day_candidates = []
        for label, (days, hour, minute, _length) in parsed:
            if day.weekday() not in days:
                continue
            local_start = datetime(day.year, day.month, day.day, hour, minute, tzinfo=tz)
            start = local_start.astimezone(timezone.utc)
            end = start + timedelta(minutes=duration_minutes)
            if start < earliest:
                continue
            if any(start < b_end and b_start < end for b_start, b_end in busy):
                continue
            day_candidates.append((local_start, start, label))
        for local_start, start, label in sorted(day_candidates):
            if day in used_days:
                break  # one suggestion per day keeps the choices spread out
            used_days.add(day)
            suggestions.append(
                {
                    "start": start.isoformat().replace("+00:00", "Z"),
                    "local": local_start.strftime("%Y-%m-%dT%H:%M"),
                    "label": local_start.strftime("%a %d %b, %H:%M"),
                    "timezone": str(tz),
                    "availability_slot": label,
                }
            )
        if len(suggestions) >= limit:
            break
    return suggestions[:limit]
