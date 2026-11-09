"""
Pytest configuration and fixtures for testing the Flask backend.
"""
import pytest
from app import create_app
from app.config import TestingConfig
from app.extensions import db


@pytest.fixture
def app():
    """Create application configured for testing with in-memory SQLite."""
    test_app = create_app(config_object=TestingConfig)

    with test_app.app_context():
        db.create_all()
        yield test_app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    """A test client for the app."""
    return app.test_client()

