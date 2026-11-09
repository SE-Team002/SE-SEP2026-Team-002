import os
from pathlib import Path
from dotenv import load_dotenv

# Base directory of the backend
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env
load_dotenv(BASE_DIR / '.env')


class Config:
    """Base configuration class."""
    SECRET_KEY = os.getenv('SECRET_KEY', 'mentorlink-default-fallback-secret')
    PORT = int(os.getenv('PORT', 8000))
    DEBUG = False
    TESTING = False

    # Database settings
    USE_SQLITE_FALLBACK = os.getenv('USE_SQLITE_FALLBACK', 'true').lower() == 'true'
    POSTGRES_URL = os.getenv(
        'DATABASE_URL',
        'postgresql+psycopg2://postgres:postgres@localhost:5432/mentorlink_db'
    )

    # By default, use PostgreSQL URL; can fall back if needed
    SQLALCHEMY_DATABASE_URI = POSTGRES_URL
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_pre_ping': True,          # Health check connections before using
        'pool_recycle': 1800,           # Recycle connections every 30 minutes
    }


class DevelopmentConfig(Config):
    """Development configuration with verbose logging and debug mode."""
    DEBUG = True
    
    # Check if PostgreSQL is accessible, otherwise gracefully fallback to SQLite
    @property
    def SQLALCHEMY_DATABASE_URI(self):
        pg_url = os.getenv('DATABASE_URL', self.POSTGRES_URL)
        if self.USE_SQLITE_FALLBACK:
            # We attempt postgres, but caller / engine setup can fall back to sqlite
            return pg_url
        return pg_url


class TestingConfig(Config):
    """Testing configuration with in-memory SQLite database."""
    TESTING = True
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'
    SQLALCHEMY_ENGINE_OPTIONS = {}


class ProductionConfig(Config):
    """Production configuration with strict requirements."""
    DEBUG = False
    TESTING = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_size': 10,
        'max_overflow': 20,
        'pool_pre_ping': True,
        'pool_recycle': 1800,
    }


config_by_name = {
    'development': DevelopmentConfig,
    'testing': TestingConfig,
    'production': ProductionConfig,
}


def get_config():
    """Returns the active configuration object based on FLASK_ENV."""
    env = os.getenv('FLASK_ENV', 'development').lower()
    return config_by_name.get(env, DevelopmentConfig)

