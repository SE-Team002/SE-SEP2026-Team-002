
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

# Import modules that register routes on api_bp
from app.api import routes

# Import existing resource blueprints
from app.api.auth import auth_bp
from app.api.health import health_bp

# Register child blueprints
api_bp.register_blueprint(auth_bp)
api_bp.register_blueprint(health_bp)
