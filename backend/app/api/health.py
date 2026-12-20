"""
Health check endpoints for system liveness, readiness, and PostgreSQL connectivity.
"""
import time
from datetime import datetime, timezone
from flask import Blueprint, jsonify, current_app
from sqlalchemy import text
from app.extensions import db
from app.services.ai_client import active_providers
from app.services.embeddings import embedding_status

health_bp = Blueprint('health', __name__)

START_TIME = time.time()


@health_bp.route('/health', methods=['GET'])
@health_bp.route('/health/live', methods=['GET'])
def liveness():
    """
    Basic system liveness check.
    Returns 200 OK if the web server process is running.
    """
    uptime_seconds = int(time.time() - START_TIME)
    return jsonify({
        'status': 'healthy',
        'service': 'mentorlink-core-backend',
        'version': '1.0.0',
        'environment': current_app.config.get('ENV', 'development'),
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'uptime_seconds': uptime_seconds,
        'embedding_model': embedding_status(),
        # Provider names only (never keys), in the order they are tried.
        'ai': {'available': bool(active_providers()), 'providers': active_providers()},
    }), 200


@health_bp.route('/health/db', methods=['GET'])
@health_bp.route('/health/ready', methods=['GET'])
def readiness_db():
    """
    Database connection readiness check.
    Executes a SELECT 1 query to verify active PostgreSQL session and engine connectivity.
    """
    start_check = time.time()
    try:
        # Run a lightweight query using SQLAlchemy connection
        with db.engine.connect() as connection:
            result = connection.execute(text('SELECT 1')).scalar()
            
        latency_ms = round((time.time() - start_check) * 1000, 2)
        
        if result == 1:
            return jsonify({
                'status': 'ready',
                'database': 'connected',
                'dialect': db.engine.dialect.name,
                'latency_ms': latency_ms,
                'pool_status': {
                    'pool_size': getattr(db.engine.pool, 'size', lambda: 'n/a')(),
                    'checked_in': getattr(db.engine.pool, 'checkedin', lambda: 'n/a')(),
                    'checked_out': getattr(db.engine.pool, 'checkedout', lambda: 'n/a')(),
                },
                'timestamp': datetime.now(timezone.utc).isoformat()
            }), 200
        else:
            return jsonify({
                'status': 'unhealthy',
                'database': 'unexpected_response',
                'timestamp': datetime.now(timezone.utc).isoformat()
            }), 503

    except Exception as e:
        current_app.logger.error("Database connection health check failed: %s", str(e))
        return jsonify({
            'status': 'unhealthy',
            'database': 'disconnected',
            'error': 'Database connection could not be established',
            'timestamp': datetime.now(timezone.utc).isoformat()
        }), 503

