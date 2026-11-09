"""
API routing package.
Registers all resource blueprints under the /api and /api/v1 prefixes.
"""
from flask import Blueprint
from app.api.health import health_bp

api_bp = Blueprint('api', __name__, url_prefix='/api')

# Register sub-blueprints
api_bp.register_blueprint(health_bp)

