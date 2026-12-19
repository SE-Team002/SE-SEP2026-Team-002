"""Serve the built React app from Flask (single-service deployment).

Only active when ``FRONTEND_DIST`` points at a ``npm run build`` output folder
(the Docker image sets it). Local development keeps using the Vite dev server.
API routes, ``/socket.io`` and uploads are untouched: unknown ``/api/...``
paths still get the normal JSON 404.
"""

from pathlib import Path

from flask import abort, send_from_directory


def init_app(app):
    dist = app.config.get("FRONTEND_DIST")
    if not dist:
        return
    root = Path(dist).resolve()
    index = root / "index.html"
    if not index.is_file():
        app.logger.warning("FRONTEND_DIST=%s has no index.html; frontend not served.", dist)
        return

    def _serve(path=""):
        if path == "api" or path.startswith("api/"):
            abort(404)
        candidate = (root / path).resolve() if path else index
        if path and candidate.is_file() and root in candidate.parents:
            response = send_from_directory(root, path)
            # Vite puts a content hash in asset names, so they can be cached for good.
            if path.startswith("assets/"):
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            return response
        # Any other page path is a client-side route: hand it to React.
        response = send_from_directory(root, "index.html")
        response.headers["Cache-Control"] = "no-cache"
        return response

    app.add_url_rule("/", "frontend_index", _serve)
    app.add_url_rule("/<path:path>", "frontend_path", _serve)
    app.logger.info("Serving the built frontend from %s.", root)
