"""
Flask extensions initialization module.
Instances are initialized here and bound to the Flask app inside the app factory.
"""
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_socketio import SocketIO

# SQLAlchemy ORM instance
db = SQLAlchemy()

jwt = JWTManager()

# Database migration engine (Alembic wrapper)
migrate = Migrate()

# Cross-Origin Resource Sharing handler
cors = CORS()


# Request rate limiting (per client IP). Limits are declared per-route;
# there is no global default limit.
limiter = Limiter(key_func=get_remote_address)

# Real-time chat transport (see app/realtime.py).
socketio = SocketIO()
