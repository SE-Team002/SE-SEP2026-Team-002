"""
Tests for health and database readiness endpoints.
"""

def test_liveness_health_check(client):
    """Test that /api/health returns 200 OK with system status."""
    response = client.get('/api/health')
    assert response.status_code == 200
    
    data = response.get_json()
    assert data['status'] == 'healthy'
    assert data['service'] == 'mentorlink-core-backend'
    assert 'uptime_seconds' in data
    assert 'timestamp' in data


def test_database_readiness_check(client):
    """Test that /api/health/db verifies database connectivity."""
    response = client.get('/api/health/db')
    assert response.status_code == 200
    
    data = response.get_json()
    assert data['status'] == 'ready'
    assert data['database'] == 'connected'
    assert 'latency_ms' in data
    assert 'dialect' in data


def test_404_not_found_handling(client):
    """Test that unknown routes return structured JSON error."""
    response = client.get('/api/non-existent-endpoint')
    assert response.status_code == 404
    data = response.get_json()
    assert 'error' in data


def test_liveness_and_readiness_aliases(client):
    """Test that /api/v1/health/live and /api/v1/health/ready return 200 OK."""
    live = client.get('/api/v1/health/live')
    assert live.status_code == 200
    assert live.get_json()['status'] == 'healthy'

    ready = client.get('/api/v1/health/ready')
    assert ready.status_code == 200
    assert ready.get_json()['status'] == 'ready'

