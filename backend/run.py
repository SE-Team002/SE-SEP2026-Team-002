"""
Entry point for the MentorLink Flask application (development server).

Debug mode and binding to all interfaces are opt-in:
    FLASK_DEBUG=1   enables the debugger and auto-reload
    HOST=0.0.0.0    exposes the server on the local network

For production run a real server instead, e.g.:
    gunicorn -w 1 -k gthread --threads 50 -b 0.0.0.0:8000 run:app
"""
import os

from flask_migrate import upgrade

from app import create_app
from app.extensions import socketio

app = create_app()

if __name__ == '__main__':
    host = os.getenv('HOST', '127.0.0.1')
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('FLASK_DEBUG', '0') == '1'

    if debug and host not in ('127.0.0.1', 'localhost', '::1'):
        print("WARNING: debug mode on a non-local interface exposes the Werkzeug debugger.")

    # Apply migrations automatically for the local SQLite development database.
    with app.app_context():
        if 'sqlite' in app.config['SQLALCHEMY_DATABASE_URI']:
            try:
                upgrade()
            except Exception:
                app.logger.exception("Automatic database migration failed.")

    print(f"\nMentorLink Backend Server running on http://{host}:{port} (debug={'on' if debug else 'off'})")
    print(f"Health Check endpoint: http://{host}:{port}/api/health")
    print(f"Database Health endpoint: http://{host}:{port}/api/health/db\n")

    # socketio.run serves both HTTP and the chat WebSocket. Werkzeug is only
    # meant for local development; see the module docstring for production.
    socketio.run(app, host=host, port=port, debug=debug, allow_unsafe_werkzeug=True)
