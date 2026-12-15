"""One local dossier per mentorship. Private facts for that pair only."""

import json
import os
import tempfile
import threading
from pathlib import Path

from flask import current_app

_locks = {}
_guard = threading.Lock()

DOSSIER_KEYS = (
    "viewer_role",
    "student",
    "mentor",
    "target_role",
    "pace",
    "skills",
    "next_focus",
    "transcript",
    "mentor_report",
    "recent_tasks",
    "sessions",
    "latest_note",
)


def _lock_for(key):
    with _guard:
        lock = _locks.get(key)
        if lock is None:
            lock = threading.Lock()
            _locks[key] = lock
        return lock


def cache_dir():
    if current_app.config.get("TESTING"):
        folder = Path(tempfile.gettempdir()) / "mentorlink-spark-cache-test"
    else:
        folder = Path(current_app.instance_path) / "spark_cache"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def dossier_path(relationship_id):
    return _path_for(relationship_id)


def _path_for(relationship_id):
    safe = str(relationship_id)
    if not safe or "/" in safe or "\\" in safe or safe in {".", ".."}:
        raise ValueError("invalid relationship id")
    return cache_dir() / f"{safe}.json"


def _public_dossier(dossier):
    return {key: dossier.get(key) for key in DOSSIER_KEYS}


def _read(target):
    with target.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    if not isinstance(payload, dict):
        raise ValueError("spark cache was not a dossier")
    return _public_dossier(payload)


def publish_dossier(relationship_id, dossier):
    """Write one pair's facts atomically, then return the stored copy."""
    stored = _public_dossier(dossier)
    target = _path_for(relationship_id)
    with _lock_for(str(relationship_id)):
        tmp_path = target.parent / f".{target.stem}.tmp"
        with tmp_path.open("w", encoding="utf-8") as handle:
            json.dump(stored, handle, ensure_ascii=True, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_path, target)
        return _read(target)


def load_dossier(relationship_id):
    target = _path_for(relationship_id)
    with _lock_for(str(relationship_id)):
        return _read(target)
