"""The AI client falls back across models and providers, and never needs a real key."""

import pytest

from app.services import ai_client
from app.services.ai_client import AIUnavailable, complete_json, complete_text


class _Response:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


def _chat(text):
    return _Response(200, {"choices": [{"message": {"content": text}}]})


@pytest.fixture
def ai_config(app):
    keys = (
        "ANTHROPIC_API_KEY", "OPENROUTER_API_KEY", "OPENROUTER_MODELS", "GROQ_API_KEY",
        "GROQ_MODELS", "GEMINI_API_KEY", "GEMINI_MODELS", "AI_BASE_URL", "AI_API_KEY",
        "AI_MODELS", "AI_CHAIN",
    )
    saved = {k: app.config.get(k) for k in keys}
    for k in keys:
        app.config[k] = ""
    app.config["AI_CHAIN"] = "anthropic,openrouter,groq,gemini,custom"
    yield app.config
    app.config.update(saved)


def _record(monkeypatch, replies):
    """Serve replies in order and record (url, model) of each call."""
    calls = []
    queue = list(replies)

    def fake_post(url, headers=None, json=None, timeout=None):
        calls.append((url, json.get("model"), headers))
        return queue.pop(0)

    monkeypatch.setattr("app.services.ai_client.requests.post", fake_post)
    return calls


def test_no_provider_means_unavailable(app, ai_config):
    with app.app_context():
        assert ai_client.is_configured() is False
        with pytest.raises(AIUnavailable):
            complete_text("sys", "hi")


def test_rate_limited_model_falls_back_to_next_model(app, ai_config, monkeypatch):
    ai_config["OPENROUTER_API_KEY"] = "or-key"
    ai_config["OPENROUTER_MODELS"] = "first:free,second:free"
    calls = _record(monkeypatch, [_Response(429, {"error": {"code": 429}}), _chat("hello")])
    with app.app_context():
        assert complete_text("sys", "hi") == "hello"
    assert [model for _, model, _ in calls] == ["first:free", "second:free"]
    assert calls[0][0] == "https://openrouter.ai/api/v1/chat/completions"
    assert calls[0][2]["Authorization"] == "Bearer or-key"


def test_bad_key_skips_provider_and_uses_next_provider(app, ai_config, monkeypatch):
    ai_config["OPENROUTER_API_KEY"] = "bad"
    ai_config["OPENROUTER_MODELS"] = "a:free,b:free"
    ai_config["GROQ_API_KEY"] = "groq-key"
    ai_config["GROQ_MODELS"] = "openai/gpt-oss-120b"
    calls = _record(monkeypatch, [_Response(401, {"error": {"code": 401}}), _chat("from groq")])
    with app.app_context():
        assert complete_text("sys", "hi") == "from groq"
    # b:free is never tried after the 401: the whole provider is skipped.
    assert [model for _, model, _ in calls] == ["a:free", "openai/gpt-oss-120b"]
    assert calls[1][0] == "https://api.groq.com/openai/v1/chat/completions"


def test_error_inside_200_body_and_broken_json_fall_through(app, ai_config, monkeypatch):
    ai_config["OPENROUTER_API_KEY"] = "or-key"
    ai_config["OPENROUTER_MODELS"] = "a:free,b:free,c:free"
    calls = _record(
        monkeypatch,
        [
            _Response(200, {"error": {"code": 429, "message": "Rate limit exceeded"}}),
            _chat("not json at all"),
            _chat('<think>plan the answer</think>```json\n{"title": "Python review"}\n```'),
        ],
    )
    with app.app_context():
        assert complete_json("sys", "hi") == {"title": "Python review"}
    assert len(calls) == 3


def test_single_model_gets_one_retry(app, ai_config, monkeypatch):
    ai_config["ANTHROPIC_API_KEY"] = "anthropic-key"
    calls = _record(
        monkeypatch,
        [
            _Response(529, {}),
            _Response(200, {"content": [{"type": "text", "text": "second try"}]}),
        ],
    )
    with app.app_context():
        assert complete_text("sys", "hi") == "second try"
    assert len(calls) == 2
    assert calls[0][2]["x-api-key"] == "anthropic-key"


def test_all_failing_raises_unavailable(app, ai_config, monkeypatch):
    ai_config["GROQ_API_KEY"] = "groq-key"
    ai_config["GROQ_MODELS"] = "x,y"
    _record(monkeypatch, [_Response(503, {}), _Response(500, {})])
    with app.app_context():
        with pytest.raises(AIUnavailable):
            complete_text("sys", "hi")


def test_chain_order_and_custom_provider(app, ai_config, monkeypatch):
    ai_config["AI_CHAIN"] = "custom,openrouter"
    ai_config["AI_BASE_URL"] = "https://llm.example.test/v1/"
    ai_config["AI_API_KEY"] = "custom-key"
    ai_config["AI_MODELS"] = "my-model"
    ai_config["OPENROUTER_API_KEY"] = "or-key"
    calls = _record(monkeypatch, [_chat("custom answer")])
    with app.app_context():
        assert ai_client.active_providers() == ["custom", "openrouter"]
        assert complete_text("sys", "hi") == "custom answer"
    assert calls[0][0] == "https://llm.example.test/v1/chat/completions"


def test_health_lists_provider_names_not_keys(client, app, ai_config):
    ai_config["GROQ_API_KEY"] = "secret-groq-key"
    response = client.get("/api/health")
    body = response.get_json()
    assert body["ai"] == {"available": True, "providers": ["groq"]}
    assert "secret-groq-key" not in response.get_data(as_text=True)


def test_spark_works_with_openrouter_only(client, app, ai_config, monkeypatch):
    from tests.test_ai_features import _activate
    from tests.test_api_flows import setup_student_and_mentor

    _, student_headers, mentor_headers = setup_student_and_mentor(client, app)
    relationship_id = _activate(client, app, student_headers, mentor_headers)
    ai_config["OPENROUTER_API_KEY"] = "or-key"
    ai_config["OPENROUTER_MODELS"] = "a:free,b:free"
    _record(monkeypatch, [_Response(429, {}), _chat("Practice SQL next. Then review joins.")])

    asked = client.post(
        "/api/v1/assistant/chat",
        headers=student_headers,
        json={"message": "What should I practice?", "relationship_id": relationship_id},
    )
    assert asked.status_code == 200, asked.get_json()
    assert asked.get_json()["data"]["reply"] == "- Practice SQL next.\n- Then review joins."
