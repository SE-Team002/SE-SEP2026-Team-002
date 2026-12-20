"""Shared AI client with automatic fallback across providers and models.

Every AI feature (Spark, session prep/plan, study guides, transcript analysis,
report narratives) calls ``complete_text`` or ``complete_json`` here. Keys stay
on the server; callers pass facts only.

Providers are tried in the order of ``AI_CHAIN`` (default
``anthropic,openrouter,groq,gemini,custom``); a provider without a key or
models is skipped. Within a provider, its models are tried in the listed order.
The next model is tried when one is rate-limited, down, times out, or returns
an empty/unusable reply. A bad key or no credits skips the rest of that
provider. If only one model is configured, a bad reply is retried once.

Anthropic uses its Messages API. OpenRouter, Groq, Gemini and ``custom`` use
the OpenAI-compatible chat-completions format.
"""

import json
import re
import time

import requests
from flask import current_app

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"

DEFAULT_CHAIN = "anthropic,openrouter,groq,gemini,custom"

# name -> (base URL or config key holding it, key setting, models setting, default models)
COMPAT_PROVIDERS = {
    "openrouter": (
        "https://openrouter.ai/api/v1",
        "OPENROUTER_API_KEY",
        "OPENROUTER_MODELS",
        "z-ai/glm-5.3:free,google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free",
    ),
    "groq": (
        "https://api.groq.com/openai/v1",
        "GROQ_API_KEY",
        "GROQ_MODELS",
        "openai/gpt-oss-120b,qwen/qwen3.8-27b",
    ),
    "gemini": (
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "GEMINI_API_KEY",
        "GEMINI_MODELS",
        "",
    ),
    # Any other OpenAI-compatible service: set AI_BASE_URL, AI_API_KEY, AI_MODELS.
    "custom": ("@AI_BASE_URL", "AI_API_KEY", "AI_MODELS", ""),
}

_THINK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


class AIUnavailable(RuntimeError):
    """Raised when no configured model could give a usable answer."""


class _AttemptFailed(Exception):
    def __init__(self, reason, skip_provider=False):
        super().__init__(reason)
        self.reason = reason
        self.skip_provider = skip_provider


def _cfg(name, default=""):
    return str(current_app.config.get(name) or default).strip()


def _split(value):
    return [part.strip() for part in str(value or "").split(",") if part.strip()]


def _attempts():
    """Ordered (provider, model, base_url, key) tuples for configured providers."""
    out = []
    for provider in _split(_cfg("AI_CHAIN", DEFAULT_CHAIN)):
        provider = provider.lower()
        if provider == "anthropic":
            key = _cfg("ANTHROPIC_API_KEY")
            model = _cfg("ANTHROPIC_MODEL", "claude-haiku-4-5")
            if key and model:
                out.append(("anthropic", model, ANTHROPIC_URL, key))
            continue
        spec = COMPAT_PROVIDERS.get(provider)
        if spec is None:
            continue
        base, key_name, models_name, default_models = spec
        if base.startswith("@"):
            base = _cfg(base[1:])
        key = _cfg(key_name)
        models = _split(_cfg(models_name, default_models))
        if not (base and key and models):
            continue
        for model in models:
            out.append((provider, model, base.rstrip("/") + "/chat/completions", key))
    return out


def is_configured():
    """True when at least one provider has a key and a model."""
    return bool(_attempts())


def active_providers():
    """Provider names that will be tried, in order (for health/status output)."""
    seen = []
    for provider, *_ in _attempts():
        if provider not in seen:
            seen.append(provider)
    return seen


def _clean_reply(text):
    text = _THINK_RE.sub("", text or "")
    # A reasoning model may leave an unclosed <think> block when cut off.
    if "<think>" in text.lower():
        text = text[: text.lower().index("<think>")]
    return text.strip()


def _error_detail(response):
    """Short provider error message for the log (never contains our key)."""
    try:
        body = response.json()
    except Exception:
        return ""
    error = body.get("error") if isinstance(body, dict) else None
    if isinstance(error, dict):
        return str(error.get("message") or "")[:200]
    if isinstance(error, str):
        return error[:200]
    return ""


def _status_failure(status, provider, detail=""):
    suffix = f": {detail}" if detail else ""
    if status in (401, 403):
        return _AttemptFailed(f"{provider}_auth_{status}{suffix}", skip_provider=True)
    if status == 402:
        return _AttemptFailed(f"{provider}_no_credits{suffix}", skip_provider=True)
    return _AttemptFailed(f"{provider}_{status}{suffix}")


def _call_anthropic(url, key, model, system_prompt, user_content, max_tokens, temperature, timeout):
    payload = {
        "model": model,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "system": system_prompt,
        "messages": [{"role": "user", "content": user_content}],
    }
    try:
        response = requests.post(
            url,
            headers={
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json=payload,
            timeout=timeout,
        )
    except requests.RequestException as exc:
        raise _AttemptFailed("anthropic_request_failed") from exc
    if response.status_code >= 400:
        raise _status_failure(response.status_code, "anthropic", _error_detail(response))
    body = response.json()
    parts = [
        block.get("text", "")
        for block in body.get("content") or []
        if isinstance(block, dict) and block.get("type") == "text"
    ]
    return " ".join(part for part in parts if part)


def _call_compat(provider, url, key, model, system_prompt, user_content, max_tokens, temperature, timeout):
    # Reasoning models spend tokens thinking before they answer; give them room.
    payload = {
        "model": model,
        "max_tokens": min(max(max_tokens * 4, 2000), 8000),
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
    }
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    if provider == "openrouter":
        headers["X-Title"] = "MentorLink"
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=timeout)
    except requests.RequestException as exc:
        raise _AttemptFailed(f"{provider}_request_failed") from exc
    if response.status_code >= 400:
        raise _status_failure(response.status_code, provider, _error_detail(response))
    try:
        body = response.json()
    except ValueError as exc:
        raise _AttemptFailed(f"{provider}_bad_body") from exc
    # OpenRouter can report an error inside a 200 response.
    if isinstance(body, dict) and body.get("error"):
        code = body["error"].get("code") if isinstance(body["error"], dict) else None
        if isinstance(code, int):
            raise _status_failure(code, provider, str(body["error"].get("message") or "")[:200])
        raise _AttemptFailed(f"{provider}_error_in_body")
    choices = body.get("choices") if isinstance(body, dict) else None
    if not choices:
        raise _AttemptFailed(f"{provider}_no_choices")
    choice = choices[0] or {}
    if choice.get("error"):
        raise _AttemptFailed(f"{provider}_choice_error")
    content = (choice.get("message") or {}).get("content")
    if isinstance(content, list):
        content = " ".join(
            part.get("text", "") for part in content if isinstance(part, dict)
        )
    return content or ""


def _run(system_prompt, user_content, max_tokens, temperature, parse=None):
    """Try each provider/model until one returns a usable reply.

    Returns (result, provider, model). ``parse`` turns text into the result and
    raises ValueError (or AIUnavailable) when the reply is unusable.
    """
    attempts = _attempts()
    if not attempts:
        raise AIUnavailable("missing_key")
    if len(attempts) == 1:
        attempts = attempts * 2  # one retry when only one model is configured

    timeout = float(_cfg("AI_TIMEOUT_SECONDS", "45") or 45)
    deadline = time.monotonic() + float(_cfg("AI_TOTAL_TIMEOUT_SECONDS", "90") or 90)
    skipped = set()
    failures = []

    for provider, model, url, key in attempts:
        if provider in skipped:
            continue
        remaining = deadline - time.monotonic()
        if remaining <= 1:
            failures.append("deadline")
            break
        try:
            if provider == "anthropic":
                raw = _call_anthropic(
                    url, key, model, system_prompt, user_content, max_tokens, temperature,
                    min(timeout, remaining),
                )
            else:
                raw = _call_compat(
                    provider, url, key, model, system_prompt, user_content, max_tokens,
                    temperature, min(timeout, remaining),
                )
            text = _clean_reply(raw)
            if not text:
                raise _AttemptFailed(f"{provider}_empty_reply")
            result = parse(text) if parse else text
        except _AttemptFailed as exc:
            failures.append(f"{model}: {exc.reason}")
            if exc.skip_provider:
                skipped.add(provider)
            current_app.logger.warning("AI %s/%s failed (%s); trying next", provider, model, exc.reason)
            continue
        except (ValueError, AIUnavailable) as exc:
            failures.append(f"{model}: unusable_reply")
            current_app.logger.warning("AI %s/%s gave an unusable reply (%s); trying next", provider, model, exc)
            continue

        if failures:
            current_app.logger.info("AI answered by %s/%s after: %s", provider, model, "; ".join(failures))
        else:
            current_app.logger.info("AI answered by %s/%s", provider, model)
        return result, provider, model

    raise AIUnavailable("all_failed: " + "; ".join(failures))


def parse_json_object(raw):
    """Parse a JSON object from a model reply, tolerating code fences and extra prose."""
    cleaned = (raw or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        value = json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if not match:
            raise AIUnavailable("bad_json")
        try:
            value = json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise AIUnavailable("bad_json") from exc
    if not isinstance(value, dict):
        raise AIUnavailable("bad_json")
    return value


def complete_text(system_prompt, user_content, max_tokens=700, temperature=0.3, parse=None):
    """Return the plain-text reply (or ``parse(text)``), or raise AIUnavailable."""
    result, _, _ = _run(system_prompt, user_content, max_tokens, temperature, parse=parse)
    return result


def complete_text_with_source(system_prompt, user_content, max_tokens=700, temperature=0.3, parse=None):
    """Like complete_text, but also returns (provider, model) that answered."""
    return _run(system_prompt, user_content, max_tokens, temperature, parse=parse)


def complete_json(system_prompt, user_content, max_tokens=800, temperature=0.3):
    """Return a parsed JSON object; a model that breaks the format is skipped."""
    return complete_text(
        system_prompt, user_content, max_tokens=max_tokens, temperature=temperature,
        parse=parse_json_object,
    )
