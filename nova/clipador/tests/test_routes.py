from fastapi.testclient import TestClient

from main import app


client = TestClient(app)


def test_root_returns_html():
    response = client.get('/')
    assert response.status_code == 200
    assert 'text/html' in response.headers['content-type']


def test_video_analyze_requires_payload():
    response = client.post('/api/video/analyze', json={})
    assert response.status_code == 422


def test_clip_create_requires_payload():
    response = client.post('/api/clip/create', json={})
    assert response.status_code == 422
