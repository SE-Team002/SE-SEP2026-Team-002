"""OpenAPI document and Swagger UI endpoints."""

import json
from pathlib import Path

import yaml
from flask import Response

from app.api import api_bp

SPEC_PATH = Path(__file__).resolve().parents[2] / "openapi.yaml"

SWAGGER_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MentorLink API Docs</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: "openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        displayRequestDuration: true,
        persistAuthorization: true,
        tryItOutEnabled: true
      });
    };
  </script>
</body>
</html>
"""


def _load_spec():
    return yaml.safe_load(SPEC_PATH.read_text(encoding="utf-8"))


@api_bp.route("/openapi.yaml", methods=["GET"])
def openapi_yaml():
    return Response(
        SPEC_PATH.read_text(encoding="utf-8"),
        mimetype="application/yaml",
    )


@api_bp.route("/openapi.json", methods=["GET"])
def openapi_json():
    return Response(
        json.dumps(_load_spec(), indent=2, ensure_ascii=False),
        mimetype="application/json",
    )


@api_bp.route("/docs", methods=["GET"])
def swagger_ui():
    return Response(SWAGGER_HTML, mimetype="text/html")
