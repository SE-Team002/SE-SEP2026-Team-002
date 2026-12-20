"""Unit tests for shared validation, pagination, datetime, and availability helpers."""

from datetime import datetime, timezone
import uuid

from app.utils.validation import (
    extract_available_slots,
    iso,
    normalize_mentor_availability,
    pagination_meta,
    parse_datetime,
    parse_uuid,
)


def test_parse_uuid_accepts_valid_and_rejects_invalid():
    raw = str(uuid.uuid4())
    assert str(parse_uuid(raw)) == raw
    assert parse_uuid("not-a-uuid") is None
    assert parse_uuid(None) is None


def test_pagination_meta_computes_bounds():
    meta = pagination_meta(page=2, per_page=10, total=25)
    assert meta == {
        "page": 2,
        "per_page": 10,
        "total": 25,
        "pages": 3,
        "has_next": True,
        "has_prev": True,
    }
    first_page = pagination_meta(page=1, per_page=20, total=0)
    assert first_page["pages"] == 0
    assert first_page["has_next"] is False
    assert first_page["has_prev"] is False


def test_parse_datetime_and_iso_normalize_to_utc():
    parsed = parse_datetime("2026-12-20T18:30:00Z")
    assert parsed == datetime(2026, 12, 20, 18, 30, 0, tzinfo=timezone.utc)

    naive = datetime(2026, 12, 20, 12, 0, 0)
    assert parse_datetime(naive).tzinfo == timezone.utc
    assert iso(naive) == "2026-12-20T12:00:00+00:00"
    assert parse_datetime("") is None
    assert iso(None) is None


def test_extract_and_normalize_mentor_availability():
    assert extract_available_slots(["Mon 19:00", "Mon 19:00", "  Wed 20:00  "]) == [
        "Mon 19:00",
        "Wed 20:00",
    ]
    assert extract_available_slots({"days": ["Mon", "Wed"], "time_slots": ["19:00"]}) == [
        "Mon 19:00",
        "Wed 19:00",
    ]

    normalized = normalize_mentor_availability(
        availability={"days": [], "time_slots": []},
        available_slots=["Mon 19:00", "Sat 10:00", "Mon 19:00"],
    )
    assert normalized == {
        "days": ["Mon", "Sat"],
        "time_slots": ["19:00", "10:00"],
        "slots": ["Mon 19:00", "Sat 10:00"],
    }
