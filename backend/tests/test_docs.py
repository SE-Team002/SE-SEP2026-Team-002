"""Tests for the OpenAPI document and Swagger UI endpoints."""

import yaml


def test_openapi_yaml_is_served(client):
    response = client.get("/api/openapi.yaml")

    assert response.status_code == 200
    assert response.mimetype == "application/yaml"

    spec = yaml.safe_load(response.get_data(as_text=True))
    assert spec["openapi"] == "3.0.3"
    assert spec["info"]["title"] == "MentorLink Backend API"
    assert "/auth/login" in spec["paths"]
    assert "bearerAuth" in spec["components"]["securitySchemes"]


def test_openapi_json_is_served(client):
    response = client.get("/api/openapi.json")

    assert response.status_code == 200
    assert response.mimetype == "application/json"

    spec = response.get_json()
    assert spec["openapi"] == "3.0.3"
    assert "/docs" in spec["paths"]
    assert "/openapi.yaml" in spec["paths"]
    assert "/openapi.json" in spec["paths"]
    assert "/mentors" in spec["paths"]
    assert "/admin/mentorship-requests" not in spec["paths"]
    for health_path in ("/health", "/health/live", "/health/db", "/health/ready"):
        assert health_path in spec["paths"]


def test_swagger_ui_is_served(client):
    response = client.get("/api/docs")

    assert response.status_code == 200
    assert response.mimetype == "text/html"

    html = response.get_data(as_text=True)
    assert "SwaggerUIBundle" in html
    assert "openapi.json" in html
    assert "swagger-ui" in html


def test_docs_are_available_under_v1_alias(client):
    response = client.get("/api/v1/openapi.json")

    assert response.status_code == 200
    assert response.get_json()["openapi"] == "3.0.3"
