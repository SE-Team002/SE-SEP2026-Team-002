"""
Entry point for the MentorLink Flask application.
Runs the API server on port 8000.
"""
import os
from flask_migrate import upgrade

from app import create_app

app = create_app()

if __name__ == '__main__':
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('FLASK_DEBUG', '1') == '1'

    # Apply migrations automatically for the local SQLite development database.
    with app.app_context():
        if 'sqlite' in app.config['SQLALCHEMY_DATABASE_URI']:
            try:
                upgrade()
            except Exception:
                app.logger.exception("Automatic database migration failed.")

    print(f"\nMentorLink Backend Server running on http://127.0.0.1:{port}")
    print(f"Health Check endpoint: http://127.0.0.1:{port}/api/health")
    print(f"Database Health endpoint: http://127.0.0.1:{port}/api/health/db\n")

    app.run(host='0.0.0.0', port=port, debug=debug)

