"""Small validation and pagination helpers shared by API modules."""

import uuid
from datetime import datetime, timezone

from flask import request

DEFAULT_PER_PAGE = 20
MAX_PER_PAGE = 100
MAX_MENTOR_CAPACITY = 4


def parse_uuid(value):
    try:
        return uuid.UUID(str(value))
    except (TypeError, ValueError, AttributeError):
        return None


def json_body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


def get_pagination(default_per_page=DEFAULT_PER_PAGE, max_per_page=MAX_PER_PAGE):
    try:
        page = int(request.args.get("page", 1))
    except (TypeError, ValueError):
        page = 1

    try:
        per_page = int(request.args.get("per_page", default_per_page))
    except (TypeError, ValueError):
        per_page = default_per_page

    page = max(1, page)
    per_page = max(1, min(max_per_page, per_page))
    return page, per_page


def pagination_meta(page, per_page, total):
    pages = (total + per_page - 1) // per_page if per_page else 0
    return {
        "page": page,
        "per_page": per_page,
        "total": total,
        "pages": pages,
        "has_next": page < pages,
        "has_prev": page > 1,
    }


def paginate_query(query, page, per_page):
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    return items, pagination_meta(page, per_page, total)


def parse_datetime(value):
    """Parse an ISO-8601 value into a timezone-aware UTC datetime."""
    if value is None or value == "":
        return None

    if isinstance(value, datetime):
        dt = value
    else:
        text = str(value).strip()
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        dt = datetime.fromisoformat(text)

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)

    return dt.astimezone(timezone.utc)


def iso(dt):
    if not dt:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat()


def _clean_str_list(items):
    seen = set()
    result = []
    for item in items or []:
        text = str(item).strip()
        if text and text not in seen:
            seen.add(text)
            result.append(text)
    return result


def extract_available_slots(availability):
    """Normalize mentor availability into a clean list of readable slot labels."""
    if isinstance(availability, list):
        return _clean_str_list(availability)
    if isinstance(availability, dict):
        if isinstance(availability.get("slots"), list):
            return _clean_str_list(availability["slots"])
        days = availability.get("days")
        time_slots = availability.get("time_slots")
        if isinstance(days, list) or isinstance(time_slots, list):
            day_list = _clean_str_list(days or [])
            time_list = _clean_str_list(time_slots or [])
            if day_list and time_list:
                return [f"{d} {t}" for d in day_list for t in time_list]
            return day_list or time_list

        slots = []
        for day, times in availability.items():
            if isinstance(times, list):
                for t in times:
                    val = f"{day} {t}".strip()
                    if val:
                        slots.append(val)
            elif times:
                slots.append(f"{day} {times}".strip())
        return slots
    return []


def normalize_mentor_availability(availability=None, available_slots=None):
    """Normalize mentor availability payload into consistent days, time_slots, and slots."""
    if available_slots is not None:
        cleaned_slots = _clean_str_list(available_slots)
        days = _clean_str_list(
            availability.get("days", []) if isinstance(availability, dict) else []
        )
        time_slots = _clean_str_list(
            availability.get("time_slots", []) if isinstance(availability, dict) else []
        )
        if not days or not time_slots:
            derived_days = []
            derived_times = []
            for slot in cleaned_slots:
                parts = slot.split(None, 1)
                if len(parts) == 2:
                    derived_days.append(parts[0])
                    derived_times.append(parts[1])
            if not days:
                days = _clean_str_list(derived_days)
            if not time_slots:
                time_slots = _clean_str_list(derived_times)
        return {"days": days, "time_slots": time_slots, "slots": cleaned_slots}

    if isinstance(availability, list):
        return _clean_str_list(availability)

    if isinstance(availability, dict):
        has_structured_keys = any(k in availability for k in ("days", "time_slots", "slots"))
        if not has_structured_keys:
            return availability
        days = _clean_str_list(availability.get("days") or [])
        time_slots = _clean_str_list(availability.get("time_slots") or [])
        if isinstance(availability.get("slots"), list):
            slots = _clean_str_list(availability["slots"])
            if not days or not time_slots:
                derived_days = []
                derived_times = []
                for slot in slots:
                    parts = slot.split(None, 1)
                    if len(parts) == 2:
                        derived_days.append(parts[0])
                        derived_times.append(parts[1])
                if not days:
                    days = _clean_str_list(derived_days)
                if not time_slots:
                    time_slots = _clean_str_list(derived_times)
        else:
            slots = [f"{d} {t}" for d in days for t in time_slots] if days and time_slots else (days or time_slots)
        return {"days": days, "time_slots": time_slots, "slots": slots}

    return {}
