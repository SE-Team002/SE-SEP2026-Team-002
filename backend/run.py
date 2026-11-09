"""
Entry point for the MentorLink Flask application.
Runs the API server on port 8000.
"""
import os
from app import create_app
from app.extensions import db

app = create_app()

if __name__ == '__main__':
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('FLASK_DEBUG', '1') == '1'

    # Auto-create tables in development mode if using SQLite fallback
    with app.app_context():
        if 'sqlite' in app.config['SQLALCHEMY_DATABASE_URI']:
            db.create_all()

    print(f"\n🚀 MentorLink Backend Server running on http://127.0.0.1:{port}")
    print(f"📊 Health Check endpoint: http://127.0.0.1:{port}/api/health")
    print(f"🗄️  Database Health endpoint: http://127.0.0.1:{port}/api/health/db\n")

    app.run(host='0.0.0.0', port=port, debug=debug)

