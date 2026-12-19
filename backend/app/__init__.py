
"""
MentorLink Flask Application Factory.
Initializes Flask app, extensions, logging, JWT, blueprints,
and database connection.
"""

import os
import uuid

from pathlib import Path
from dotenv import load_dotenv

# Load backend/.env before reading application configuration
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

from flask import Flask, g, jsonify, request
from sqlalchemy import text

from app.config import get_config
from app.extensions import db, migrate, cors, jwt, limiter, socketio
from app.utils.logging import setup_logging
from app.api import api_bp

# Import every model so create_all / Alembic can discover the tables.
from app import models as _models  # noqa: F401


def _json_error(status, message, code=None, **extra):
    """Shared JSON error envelope with the current request id."""
    body = {
        "success": False,
        "status": "error",
        "error": message,
        "message": message,
        "request_id": getattr(g, "request_id", None),
    }
    if code is not None:
        body["code"] = code
    if extra:
        body.update(extra)
    return jsonify(body), status


class _V1AliasMiddleware:
    """Expose every /api route under /api/v1 as well."""

    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        path = environ.get("PATH_INFO", "")
        if path == "/api/v1" or path.startswith("/api/v1/"):
            environ["PATH_INFO"] = "/api" + path[len("/api/v1"):]
        return self.wsgi_app(environ, start_response)


def create_app(config_object=None):
    """
    Application Factory Pattern:
    Creates and configures an instance of the Flask application.
    """

    app = Flask(__name__)

    # --------------------------------------------------
    # 1. Load Configuration
    # --------------------------------------------------
    if config_object is None:
        config_object = get_config()

    app.config.from_object(config_object)

    validate_secrets(app)

    # --------------------------------------------------
    # 2. Initialize Structured Logging
    # --------------------------------------------------
    setup_logging(app)

    jwt_secret_bytes = len(str(app.config["JWT_SECRET_KEY"]).encode("utf-8"))
    if jwt_secret_bytes < 32:
        app.logger.warning(
            "JWT_SECRET_KEY is %d bytes; RFC 7518 recommends at least 32 bytes for HS256.",
            jwt_secret_bytes,
        )

    # --------------------------------------------------
    # 2b. Request correlation id
    # --------------------------------------------------
    @app.before_request
    def assign_request_id():
        g.request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())

    @app.after_request
    def attach_request_id(response):
        request_id = getattr(g, "request_id", None)
        if request_id:
            response.headers["X-Request-ID"] = request_id
        return response

    @app.after_request
    def attach_security_headers(response):
        headers = response.headers
        headers.setdefault("X-Content-Type-Options", "nosniff")
        headers.setdefault("X-Frame-Options", "DENY")
        headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        # API JSON and file downloads never need to run scripts or be framed.
        # HTML pages (the API docs) keep their own scripts working.
        if response.mimetype != "text/html":
            headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        if request.is_secure:
            headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response

    # --------------------------------------------------
    # 3. Initialize CORS
    # --------------------------------------------------
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS") or []}},
        supports_credentials=True
    )

    # --------------------------------------------------
    # 4. Configure Database with SQLite Fallback
    # --------------------------------------------------
    configure_database(app)

    # --------------------------------------------------
    # 5. Initialize Database & Migration
    # --------------------------------------------------
    db.init_app(app)
    migrate.init_app(app, db)

    # --------------------------------------------------
    # 6. Initialize JWT Authentication
    # --------------------------------------------------
    jwt.init_app(app)
    limiter.init_app(app)

    from app import realtime  # noqa: F401  (registers Socket.IO handlers)

    socketio.init_app(
        app,
        async_mode="threading",
        cors_allowed_origins=app.config.get("SOCKETIO_CORS_ORIGINS") or [],
    )

    # Import model so SQLAlchemy and migrations discover the table
    from app.models.token_blocklist import TokenBlocklist


    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):

        token = TokenBlocklist.query.filter_by(
            jti=jwt_payload["jti"]
        ).first()

        return token is not None

    # --------------------------------------------------
    # 6b. JSON responses for JWT failures
    # --------------------------------------------------
    @jwt.unauthorized_loader
    def missing_token(reason):
        return _json_error(401, "Authentication required.", "missing_token", reason=reason)

    @jwt.invalid_token_loader
    def invalid_token(reason):
        return _json_error(401, "Invalid authentication token.", "invalid_token", reason=reason)

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return _json_error(401, "Authentication token has expired.", "expired_token")

    @jwt.revoked_token_loader
    def revoked_token(jwt_header, jwt_payload):
        return _json_error(401, "Authentication token has been revoked.", "revoked_token")

    @jwt.needs_fresh_token_loader
    def fresh_token_required(jwt_header, jwt_payload):
        return _json_error(401, "A fresh authentication token is required.", "fresh_token_required")

    # --------------------------------------------------
    # 7. Register API Blueprints
    # --------------------------------------------------
    app.register_blueprint(api_bp)

    # Reminder emails one hour before sessions (and the matching CLI command).
    from app.services import session_reminders

    session_reminders.init_app(app)

    # --------------------------------------------------
    # 8. Register Global Error Handlers
    # --------------------------------------------------
    register_error_handlers(app)

    # --------------------------------------------------
    # 9. Register Teardown
    # --------------------------------------------------
    @app.teardown_appcontext
    def shutdown_session(exception=None):
        db.session.remove()

    # --------------------------------------------------
    # 10. Expose routes under /api/v1 as well as /api
    # --------------------------------------------------
    app.wsgi_app = _V1AliasMiddleware(app.wsgi_app)

    # Behind a load balancer (Cloud Run, Azure, nginx) trust its X-Forwarded-*
    # headers so rate limits use the real client IP and HTTPS is detected.
    proxy_hops = int(app.config.get("TRUST_PROXY_HOPS") or 0)
    if proxy_hops > 0:
        from werkzeug.middleware.proxy_fix import ProxyFix

        app.wsgi_app = ProxyFix(
            app.wsgi_app, x_for=proxy_hops, x_proto=proxy_hops, x_host=proxy_hops
        )

    # Single-service deployments: Flask also serves the built React app.
    from app import frontend

    frontend.init_app(app)

    if not app.config.get("TESTING"):
        from app.services.embeddings import warmup_embedding_model_async

        warmup_embedding_model_async(logger=app.logger)

    app.logger.info(
        "MentorLink Flask backend successfully initialized."
    )

    return app


PLACEHOLDER_SECRET_PREFIX = "change-this"
SECRET_HELP = (
    "Copy backend/.env.example to backend/.env and set it, e.g. generate one with: "
    "python -c \"import secrets; print(secrets.token_urlsafe(48))\""
)


def validate_secrets(app):
    """Refuse to start without secrets, or with the .env.example placeholders in production."""
    for name in ("SECRET_KEY", "JWT_SECRET_KEY"):
        value = str(app.config.get(name) or "").strip()
        if not value:
            raise RuntimeError(f"{name} is missing. {SECRET_HELP}")
        is_production = not app.config.get("DEBUG") and not app.config.get("TESTING")
        if is_production and value.startswith(PLACEHOLDER_SECRET_PREFIX):
            raise RuntimeError(
                f"{name} still has the .env.example placeholder value. {SECRET_HELP}"
            )
    is_production = not app.config.get("DEBUG") and not app.config.get("TESTING")
    if is_production and not os.getenv("DATABASE_URL"):
        raise RuntimeError(
            "DATABASE_URL is missing. Production needs a real PostgreSQL connection string."
        )


def configure_database(app):
    """
    Verifies PostgreSQL connectivity.

    If PostgreSQL is unreachable and USE_SQLITE_FALLBACK is True,
    switches to local SQLite for development.
    """

    from sqlalchemy import create_engine

    target_uri = app.config.get(
        'SQLALCHEMY_DATABASE_URI', ''
    )

    if (
        target_uri.startswith('postgresql')
        and app.config.get('USE_SQLITE_FALLBACK', True)
    ):
        try:
            test_engine = create_engine(
                target_uri,
                connect_args={'connect_timeout': 2}
            )

            try:
                with test_engine.connect() as conn:
                    conn.execute(text('SELECT 1'))

                app.logger.info(
                    "Successfully connected to primary PostgreSQL database."
                )

            finally:
                test_engine.dispose()

        except Exception as e:

            fallback_path = os.path.join(
                app.root_path,
                'mentorlink_dev.db'
            )

            fallback_uri = f'sqlite:///{fallback_path}'

            app.logger.warning(
                "PostgreSQL not reachable (%s). "
                "Falling back to local SQLite at %s for development.",
                str(e).split('\n')[0],
                fallback_path
            )

            app.config['SQLALCHEMY_DATABASE_URI'] = fallback_uri
            app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {}


def register_error_handlers(app):
    """
    Standardized JSON error responses.
    """

    def description(error, fallback):
        return getattr(error, "description", None) or fallback

    @app.errorhandler(400)
    def bad_request(error):
        return _json_error(400, description(error, "Bad request."), "bad_request")

    @app.errorhandler(401)
    def unauthorized(error):
        return _json_error(401, description(error, "Authentication required."), "unauthorized")

    @app.errorhandler(403)
    def forbidden(error):
        return _json_error(403, description(error, "Forbidden."), "forbidden")

    @app.errorhandler(404)
    def not_found(error):
        return _json_error(404, description(error, "Resource not found."), "not_found")

    @app.errorhandler(405)
    def method_not_allowed(error):
        return _json_error(405, description(error, "Method not allowed."), "method_not_allowed")

    @app.errorhandler(409)
    def conflict(error):
        return _json_error(409, description(error, "Request conflict."), "conflict")

    @app.errorhandler(415)
    def unsupported_media_type(error):
        return _json_error(415, description(error, "Unsupported media type."), "unsupported_media_type")

    @app.errorhandler(422)
    def unprocessable(error):
        return _json_error(422, description(error, "Unprocessable request."), "unprocessable_entity")

    @app.errorhandler(429)
    def too_many_requests(error):
        # The limiter's own text ("10 per 1 minute") is not meant for users;
        # keep it as ``limit`` for debugging and show a plain message instead.
        return _json_error(
            429,
            "Too many attempts. Please wait a minute and try again.",
            "too_many_requests",
            limit=description(error, None),
        )

    @app.errorhandler(500)
    def internal_error(error):
        app.logger.error("Internal Server Error: %s", str(error))
        return _json_error(
            500,
            "An unexpected error occurred.",
            "internal_server_error",
        )
