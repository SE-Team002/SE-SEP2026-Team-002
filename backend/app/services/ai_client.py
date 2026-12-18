"""Shared Anthropic client. The API key stays on the server; callers pass facts only."""

import json
import re

import requests
from flask import current_app

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"


class AIUnavailable(RuntimeError):
    """Raised when the model cannot be reached or no key is configured."""


def is_configured():
    return bool((current_app.config.get("ANTHROPIC_API_KEY") or "").strip())


def _model():
    return current_app.config.get("ANTHROPIC_MODEL") or "claude-haiku-4-5"


def complete_text(system_prompt, user_content, max_tokens=700, temperature=0.3):
    """Return the plain-text reply from the model, or raise AIUnavailable."""
    api_key = (current_app.config.get("ANTHROPIC_API_KEY") or "").strip()
    if not api_key:
        raise AIUnavailable("missing_key")

    payload = {
        "model": _model(),
        "max_tokens": max_tokens,
        "temperature": temperature,
        "system": system_prompt,
        "messages": [{"role": "user", "content": user_content}],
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
            timeout=30,
        )
    except requests.RequestException as exc:
        raise AIUnavailable("request_failed") from exc

    if response.status_code >= 400:
        raise AIUnavailable(f"anthropic_{response.status_code}")

    body = response.json()
    parts = [
        block.get("text", "")
        for block in body.get("content") or []
        if isinstance(block, dict) and block.get("type") == "text"
    ]
    text = " ".join(part for part in parts if part).strip()
    if not text:
        raise AIUnavailable("empty_reply")
    return text


def complete_json(system_prompt, user_content, max_tokens=800, temperature=0.3):
    """Return a parsed JSON object from the model, or raise AIUnavailable."""
    raw = complete_text(system_prompt, user_content, max_tokens=max_tokens, temperature=temperature)
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    # Fall back to the first {...} block if the model added prose around it.
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError as exc:
                raise AIUnavailable("bad_json") from exc
        raise AIUnavailable("bad_json")
