"""Single-container deployment: Flask serves the built React app, trusts the
Cloud Run proxy, and can send email before replying."""

from app import create_app
from app.config import TestingConfig
from app.extensions import db
from app.services import mailer


def _make_app(tmp_path, **overrides):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id=root></div>", encoding="utf-8")
    (dist / "assets" / "app-123.js").write_text("console.log(1)", encoding="utf-8")

    class Config(TestingConfig):
        FRONTEND_DIST = str(dist)

    for key, value in overrides.items():
        setattr(Config, key, value)
    app = create_app(config_object=Config)
    with app.app_context():
        db.create_all()
    return app


def test_built_frontend_is_served_with_client_side_routes(tmp_path):
    client = _make_app(tmp_path).test_client()

    home = client.get("/")
    assert home.status_code == 200 and b"id=root" in home.data

    deep_link = client.get("/dashboard/student/mentorship")
    assert deep_link.status_code == 200 and b"id=root" in deep_link.data
    assert deep_link.headers["Cache-Control"] == "no-cache"

    asset = client.get("/assets/app-123.js")
    assert asset.status_code == 200
    assert "immutable" in asset.headers["Cache-Control"]


def test_api_routes_are_not_swallowed_by_the_frontend(tmp_path):
    client = _make_app(tmp_path).test_client()

    assert client.get("/api/health").status_code == 200
    unknown = client.get("/api/v1/does-not-exist")
    assert unknown.status_code == 404
    assert unknown.is_json


def test_no_frontend_routes_without_a_build(client):
    assert client.get("/dashboard").status_code == 404


def test_proxy_headers_are_trusted_when_configured(tmp_path):
    app = _make_app(tmp_path, TRUST_PROXY_HOPS=1)

    @app.get("/_whoami")
    def whoami():
        from flask import request

        return {"ip": request.remote_addr, "secure": request.is_secure}

    res = app.test_client().get(
        "/_whoami",
        headers={"X-Forwarded-For": "203.0.113.7", "X-Forwarded-Proto": "https"},
    )
    assert res.get_json() == {"ip": "203.0.113.7", "secure": True}


def test_email_can_be_sent_before_replying(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "_smtp_send", lambda items: sent.append(len(items)))
    started = []
    monkeypatch.setattr(mailer.threading, "Thread", lambda *a, **k: started.append(k) or None)

    item = {"to": "a@x.test", "subject": "s", "text": "t", "settings": {"enabled": True, "async": False}}
    mailer.send_now([item])

    assert sent == [1] and started == []


def test_plain_postgres_urls_use_the_installed_driver():
    from app.config import normalize_database_url

    host = "u:p@/db?host=/cloudsql/proj:region:inst"
    assert normalize_database_url(f"postgresql://{host}") == f"postgresql+psycopg2://{host}"
    assert normalize_database_url(f"postgres://{host}") == f"postgresql+psycopg2://{host}"
    assert normalize_database_url(f"postgresql+psycopg2://{host}") == f"postgresql+psycopg2://{host}"
    assert normalize_database_url("sqlite:///:memory:") == "sqlite:///:memory:"
    assert normalize_database_url("") == ""
