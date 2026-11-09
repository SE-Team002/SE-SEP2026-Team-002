"""
Flask extensions initialization module.
Instances are initialized here and bound to the Flask app inside the app factory.
"""
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_cors import CORS

# SQLAlchemy ORM instance
db = SQLAlchemy()

# Database migration engine (Alembic wrapper)
migrate = Migrate()

# Cross-Origin Resource Sharing handler
cors = CORS()

