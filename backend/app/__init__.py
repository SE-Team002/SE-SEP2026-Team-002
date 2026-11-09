"""
MentorLink Flask Application Factory.
Initializes Flask app, extensions, logging, blueprints, and database connection.
"""
import os
from flask import Flask, jsonify
from sqlalchemy import text
from app.config import get_config
from app.extensions import db, migrate, cors
from app.utils.logging import setup_logging
from app.api import api_bp


def create_app(config_object=None):
    """
    Application Factory Pattern:
    Creates and configures an instance of the Flask application.
    """
    app = Flask(__name__)

    # Load configuration
    if config_object is None:
        config_object = get_config()
    app.config.from_object(config_object)

    # Initialize structured logging
    setup_logging(app)

    # Initialize CORS (supports React Vite frontend at localhost:5173 / localhost:4173)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": "*"}},
        supports_credentials=True
    )

    # Test and configure Database Engine with automatic SQLite fallback if enabled
    configure_database(app)

    # Initialize SQLAlchemy & Flask-Migrate
    db.init_app(app)
    migrate.init_app(app, db)

    # Register Blueprints
    app.register_blueprint(api_bp)

    # Register Global Error Handlers
    register_error_handlers(app)

    # Register teardown
    @app.teardown_appcontext
    def shutdown_session(exception=None):
        db.session.remove()

    app.logger.info("MentorLink Flask backend successfully initialized.")
    return app


def configure_database(app):
    """
    Verifies PostgreSQL connectivity.
    If PostgreSQL is unreachable and USE_SQLITE_FALLBACK is True,
    gracefully switches to local SQLite so developers can work without blocker.
    """
    from sqlalchemy import create_engine
    target_uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')

    if target_uri.startswith('postgresql') and app.config.get('USE_SQLITE_FALLBACK', True):
        try:
            test_engine = create_engine(target_uri, connect_args={'connect_timeout': 2})
            with test_engine.connect() as conn:
                conn.execute(text('SELECT 1'))
            app.logger.info("Successfully connected to primary PostgreSQL database.")
        except Exception as e:
            fallback_path = os.path.join(app.root_path, 'mentorlink_dev.db')
            fallback_uri = f'sqlite:///{fallback_path}'
            app.logger.warning(
                "PostgreSQL not reachable (%s). Falling back to local SQLite at %s for development.",
                str(e).split('\n')[0],
                fallback_path
            )
            app.config['SQLALCHEMY_DATABASE_URI'] = fallback_uri
            app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {}


def register_error_handlers(app):
    """Standardized JSON error responses."""
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({'error': 'Not Found', 'message': str(error)}), 404

    @app.errorhandler(500)
    def internal_error(error):
        app.logger.error("Internal Server Error: %s", str(error))
        return jsonify({'error': 'Internal Server Error', 'message': 'An unexpected error occurred.'}), 500

