"""
Pytest configuration and fixtures for testing the Flask backend.
"""
import pytest
from app import create_app
from app.config import TestingConfig
from app.extensions import db


def pytest_configure(config):
    config.addinivalue_line(
        "markers",
        "mentor_verification: new mentor profiles start unverified, as in production",
    )


@pytest.fixture(autouse=True)
def _mentor_profiles_start_verified(request, monkeypatch):
    """Most tests are not about admin verification, so let self-registered
    mentors be matchable straight away. Tests marked ``mentor_verification``
    keep the real behaviour (unverified until an admin verifies)."""
    if request.node.get_closest_marker("mentor_verification") is None:
        monkeypatch.setattr("app.services.profile_upsert.NEW_MENTOR_PROFILE_VERIFIED", True)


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

