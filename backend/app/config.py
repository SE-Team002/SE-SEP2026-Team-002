
import os
from pathlib import Path
from datetime import timedelta
from dotenv import dotenv_values, load_dotenv

# Base directory of the backend
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables
load_dotenv(BASE_DIR / ".env")

# AI settings written in backend/.env win over the same names set elsewhere
# (e.g. a Windows user variable), so the keys in .env are the ones used.
# A setting left empty in .env stays empty.
_DOTENV_FILE = dotenv_values(BASE_DIR / ".env")


def _ai_setting(name, default=""):
    if name in _DOTENV_FILE:
        return (_DOTENV_FILE.get(name) or "").strip()
    return os.getenv(name, default)


def normalize_database_url(url):
    """Use the installed psycopg2 driver for plain PostgreSQL URLs.

    SQLAlchemy 2.1 maps ``postgresql://`` to psycopg 3, which is not
    installed, and no longer accepts the ``postgres://`` alias that some
    hosts hand out. Explicit drivers and other databases are left alone.
    """
    if not url:
        return url
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg2://" + url[len(prefix):]
    return url


class Config:
    """Base configuration class."""

    # No fallback values: create_app() refuses to start without real secrets.
    SECRET_KEY = os.getenv("SECRET_KEY")

    # JWT Configuration
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=30)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=7)
    # Access tokens travel in the Authorization header; the refresh token is
    # also set as an httpOnly cookie so the SPA never has to persist it.
    JWT_TOKEN_LOCATION = ["headers", "cookies"]
    JWT_HEADER_TYPE = "Bearer"
    JWT_REFRESH_COOKIE_NAME = "mentorlink_refresh"
    JWT_REFRESH_COOKIE_PATH = "/api"
    JWT_COOKIE_SAMESITE = "Strict"
    JWT_COOKIE_SECURE = os.getenv("JWT_COOKIE_SECURE", "false").lower() == "true"
    # SameSite=Strict blocks cross-site sends, so the double-submit CSRF
    # token is not required for the refresh/logout cookie flow.
    JWT_COOKIE_CSRF_PROTECT = False

    GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_ALLOWED_DOMAIN = os.getenv("GOOGLE_ALLOWED_DOMAIN", "iitm.ac.in")
    # Mentors sign up with Google in the real app. Password-based mentor
    # registration remains available only to automated test fixtures.
    ALLOW_PASSWORD_MENTOR_REGISTRATION = (
        os.getenv("ALLOW_PASSWORD_MENTOR_REGISTRATION", "false").lower() == "true"
    )
    # Comma-separated emails that sign in with Google as admins, even from
    # outside GOOGLE_ALLOWED_DOMAIN (e.g. the team Gmail that sends email).
    ADMIN_EMAILS = {
        email.strip().lower()
        for email in os.getenv("ADMIN_EMAILS", "").split(",")
        if email.strip()
    }

    PORT = int(os.getenv("PORT", 8000))
    DEBUG = False
    TESTING = False
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", str(BASE_DIR / "uploads"))
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024  # 10 MB max upload size

    # Rate limiting (Flask-Limiter). Use a shared store such as
    # redis://host:6379 when running more than one worker process.
    RATELIMIT_ENABLED = True
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_HEADERS_ENABLED = True

    # Socket.IO: origins allowed to open the chat WebSocket directly. The Vite
    # dev server proxies /socket.io, so same-origin requests always work.
    SOCKETIO_CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "SOCKETIO_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # HTTP CORS: browser origins allowed to call /api with credentials (the
    # refresh-token cookie). A wildcard is not allowed alongside credentials.
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip() and origin.strip() != "*"
    ]

    # Timezone mentors set their weekly availability in; used to turn
    # "Monday 18:00-19:00" into real session times.
    APP_TIMEZONE = os.getenv("APP_TIMEZONE", "Asia/Kolkata")

    # Email notifications over SMTP (e.g. a Gmail account + app password).
    # With MAIL_ENABLED=false emails are written to the server log instead.
    MAIL_ENABLED = os.getenv("MAIL_ENABLED", "false").lower() == "true"
    SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
    SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    MAIL_FROM_EMAIL = os.getenv("MAIL_FROM_EMAIL", "") or os.getenv("SMTP_USERNAME", "")
    MAIL_FROM_NAME = os.getenv("MAIL_FROM_NAME", "MentorLink")

    # Email both members one hour before a session (background check inside the app).
    SESSION_REMINDERS_ENABLED = os.getenv("SESSION_REMINDERS_ENABLED", "true").lower() == "true"
    SESSION_REMINDER_INTERVAL_SECONDS = int(os.getenv("SESSION_REMINDER_INTERVAL_SECONDS", 300))
    # Public address of the web app, used for links inside emails.
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

    # Folder with the built React app (``npm run build``). When set, Flask also
    # serves the website, so the whole app runs as one service (see Dockerfile).
    FRONTEND_DIST = os.getenv("FRONTEND_DIST", "")

    # Number of proxies in front of the app (Cloud Run: 1). Lets Flask see the
    # real client IP for rate limiting and know the request was HTTPS.
    TRUST_PROXY_HOPS = int(os.getenv("TRUST_PROXY_HOPS", "0"))

    # Send emails on a background thread (default). Set to false on hosts that
    # pause the CPU after each response (Cloud Run with request-based billing).
    MAIL_SEND_ASYNC = os.getenv("MAIL_SEND_ASYNC", "true").lower() == "true"

    # AI providers. Server-side only; the browser never receives these keys.
    # Providers are tried in AI_CHAIN order; one without a key is skipped, and
    # each provider's models are tried in the listed order (comma-separated).
    AI_CHAIN = _ai_setting("AI_CHAIN", "anthropic,openrouter,groq,gemini,custom")
    AI_TIMEOUT_SECONDS = _ai_setting("AI_TIMEOUT_SECONDS", "45")
    AI_TOTAL_TIMEOUT_SECONDS = _ai_setting("AI_TOTAL_TIMEOUT_SECONDS", "90")
    ANTHROPIC_API_KEY = _ai_setting("ANTHROPIC_API_KEY")
    ANTHROPIC_MODEL = _ai_setting("ANTHROPIC_MODEL", "claude-haiku-4-5")
    OPENROUTER_API_KEY = _ai_setting("OPENROUTER_API_KEY")
    OPENROUTER_MODELS = _ai_setting("OPENROUTER_MODELS")
    GROQ_API_KEY = _ai_setting("GROQ_API_KEY")
    GROQ_MODELS = _ai_setting("GROQ_MODELS")
    GEMINI_API_KEY = _ai_setting("GEMINI_API_KEY")
    GEMINI_MODELS = _ai_setting("GEMINI_MODELS")
    AI_BASE_URL = _ai_setting("AI_BASE_URL")
    AI_API_KEY = _ai_setting("AI_API_KEY")
    AI_MODELS = _ai_setting("AI_MODELS")

    # Database settings
    USE_SQLITE_FALLBACK = (
        os.getenv("USE_SQLITE_FALLBACK", "true").lower() == "true"
    )

    POSTGRES_URL = normalize_database_url(os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://postgres:postgres@localhost:5432/mentorlink_db"
    ))

    SQLALCHEMY_DATABASE_URI = POSTGRES_URL
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 1800,
    }


class DevelopmentConfig(Config):
    """Development configuration."""

    DEBUG = True

    SQLALCHEMY_DATABASE_URI = normalize_database_url(os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://postgres:postgres@localhost:5432/mentorlink_db"
    ))


class TestingConfig(Config):
    """Testing configuration."""

    TESTING = True
    DEBUG = True
    SECRET_KEY = "testing-secret-key-at-least-32-bytes-long"
    JWT_SECRET_KEY = "testing-jwt-secret-key-at-least-32-bytes-long"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=30)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=7)
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    # Tests register with placeholder addresses; tests of the IITM-only
    # student rule set this explicitly.
    GOOGLE_ALLOWED_DOMAIN = ""
    ALLOW_PASSWORD_MENTOR_REGISTRATION = True
    RATELIMIT_ENABLED = False
    MAIL_ENABLED = False
    # Never call a real AI service from tests, whatever keys .env holds.
    ANTHROPIC_API_KEY = ""
    OPENROUTER_API_KEY = ""
    GROQ_API_KEY = ""
    GEMINI_API_KEY = ""
    AI_API_KEY = ""


class ProductionConfig(Config):
    """Production configuration."""

    DEBUG = False
    TESTING = False
    JWT_COOKIE_SECURE = True
    # Never write production data to a throwaway SQLite file.
    USE_SQLITE_FALLBACK = False
    TRUST_PROXY_HOPS = int(os.getenv("TRUST_PROXY_HOPS", "1"))

    # Small managed databases allow few connections (Cloud SQL micro: ~25),
    # so keep the pool modest; raise it with env vars on bigger plans.
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_size": int(os.getenv("DB_POOL_SIZE", "5")),
        "max_overflow": int(os.getenv("DB_MAX_OVERFLOW", "5")),
        "pool_pre_ping": True,
        "pool_recycle": 1800,
    }


config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
}


def get_config():
    """Returns the active configuration based on FLASK_ENV."""

    env = os.getenv("FLASK_ENV", "development").lower()

    return config_by_name.get(env, DevelopmentConfig)
