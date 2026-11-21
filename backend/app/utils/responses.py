"""Standard JSON response envelopes used across the API."""

from flask import jsonify


def success(data=None, message=None, status=200, **extra):
    """Return a consistent success envelope."""
    payload = {"success": True, "status": "success"}
    if message is not None:
        payload["message"] = message
    if data is not None:
        payload["data"] = data
    if extra:
        payload.update(extra)
    return jsonify(payload), status


def error(message, status=400, code=None, **extra):
    """Return a consistent error envelope."""
    payload = {"success": False, "status": "error", "message": message}
    if code is not None:
        payload["code"] = code
    if extra:
        payload.update(extra)
    return jsonify(payload), status
