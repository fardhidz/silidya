"""Uji API tanpa database: hanya rute yang tidak menyentuh DB (lifespan tidak dijalankan)."""
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

client = TestClient(app)

def test_request_id_header_present():
    r = client.get("/api/v1/service-contacts")
    assert r.status_code == 200
    assert r.headers["X-Request-ID"].startswith("req_")

def test_service_contacts_inactive_when_unconfigured(monkeypatch):
    monkeypatch.setattr(settings, "wa_number", "")
    assert client.get("/api/v1/service-contacts").json()["active"] is False

def test_service_contacts_builds_wa_link(monkeypatch):
    monkeypatch.setattr(settings, "wa_number", "+62 812-0000-111")
    monkeypatch.setattr(settings, "wa_default_message", "Halo dunia")
    j = client.get("/api/v1/service-contacts").json()
    assert j["active"] and j["whatsapp_link"].startswith("https://wa.me/628120000111?text=Halo%20dunia")

def test_validation_error_uses_error_envelope():
    r = client.post("/api/v1/statistics/query", json={})
    assert r.status_code == 422
    body = r.json()["error"]
    assert body["code"] == "INVALID_REQUEST" and body["request_id"].startswith("req_") and body["details"]

def test_cors_allows_capacitor_origin():
    r = client.options("/api/v1/service-contacts", headers={"Origin": "https://localhost", "Access-Control-Request-Method": "GET"})
    assert r.headers.get("access-control-allow-origin") == "https://localhost"
