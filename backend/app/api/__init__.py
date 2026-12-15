
"""
API routing package.
Registers all resource blueprints under the /api prefix.
"""

from flask import Blueprint

# Create ONE main API Blueprint
api_bp = Blueprint(
    "api",
    __name__,
    url_prefix="/api"
)

# Import existing resource blueprints
from app.api.auth import auth_bp  # noqa: E402
from app.api.health import health_bp  # noqa: E402

# Import feature modules (each registers routes on api_bp)
from app.api import profiles  # noqa: E402,F401
from app.api import reference  # noqa: E402,F401
from app.api import mentorship  # noqa: E402,F401
from app.api import mentorship_requests  # noqa: E402,F401
from app.api import sessions  # noqa: E402,F401
from app.api import messages  # noqa: E402,F401
from app.api import reallotment  # noqa: E402,F401
from app.api import admin  # noqa: E402,F401
from app.api import notifications  # noqa: E402,F401
from app.api import assistant  # noqa: E402,F401
from app.api import docs  # noqa: E402,F401

# Register child blueprints
api_bp.register_blueprint(auth_bp)
api_bp.register_blueprint(health_bp)
