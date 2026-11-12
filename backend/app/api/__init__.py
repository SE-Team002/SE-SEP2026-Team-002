
"""
API routing package.
Registers all resource blueprints under the /api prefix.
"""

from flask import Blueprint

from app.api.health import health_bp
from app.api.auth import auth_bp


api_bp = Blueprint('api', __name__, url_prefix='/api')

# Register sub-blueprints
api_bp.register_blueprint(health_bp)
api_bp.register_blueprint(auth_bp)


