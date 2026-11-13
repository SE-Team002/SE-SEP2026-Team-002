
"""
MentorLink Flask Application Factory.
Initializes Flask app, extensions, logging, JWT, blueprints,
and database connection.
"""

import os

from pathlib import Path
from dotenv import load_dotenv

# Load backend/.env before reading application configuration
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

from flask import Flask, jsonify
from sqlalchemy import text

from app.config import get_config
from app.extensions import db, migrate, cors, jwt
from app.utils.logging import setup_logging
from app.api import api_bp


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

    # Validate JWT secret configuration
    if not app.config.get("JWT_SECRET_KEY"):
        raise RuntimeError(
            "JWT_SECRET_KEY is missing. Configure it in your environment."
        )

    # --------------------------------------------------
    # 2. Initialize Structured Logging
    # --------------------------------------------------
    setup_logging(app)

    # --------------------------------------------------
    # 3. Initialize CORS
    # --------------------------------------------------
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": "*"}},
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

    # Import model so SQLAlchemy and migrations discover the table
    from app.models.token_blocklist import TokenBlocklist


    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):

        token = TokenBlocklist.query.filter_by(
            jti=jwt_payload["jti"]
        ).first()

        return token is not None

    # --------------------------------------------------
    # 7. Register API Blueprints
    # --------------------------------------------------
    app.register_blueprint(api_bp)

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

    app.logger.info(
        "MentorLink Flask backend successfully initialized."
    )

    return app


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

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            'error': 'Not Found',
            'message': str(error)
        }), 404

    @app.errorhandler(500)
    def internal_error(error):
        app.logger.error(
            "Internal Server Error: %s",
            str(error)
        )

        return jsonify({
            'error': 'Internal Server Error',
            'message': 'An unexpected error occurred.'
        }), 500
