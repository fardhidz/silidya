"""Uji endpoint konsultasi AI tanpa jaringan: konfigurasi, validasi, dan proxy Gemini."""
import httpx
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

client = TestClient(app)

def test_ask_unconfigured_returns_503(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "")
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "AI_NOT_CONFIGURED"

def test_ask_rejects_short_question():
    r = client.post("/api/v1/konsultasi/ask", json={"question": "ab"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "INVALID_REQUEST"

def test_ask_proxies_gemini_answer(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")
    seen = {}

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "IPM adalah ukuran kualitas hidup."}]}}]}

    def fake_post(url, **kw):
        seen["url"] = url
        seen["key"] = kw["headers"]["x-goog-api-key"]
        seen["body"] = kw["json"]
        return Resp()

    monkeypatch.setattr(httpx, "post", fake_post)
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 200
    j = r.json()
    assert j["answer"] == "IPM adalah ukuran kualitas hidup."
    assert j["model"] == settings.gemini_model
    assert seen["key"] == "key-uji"
    assert ":generateContent" in seen["url"]
    assert "KONTEKS DATA:" in seen["body"]["contents"][0]["parts"][0]["text"]
    assert "PERTANYAAN: Apa itu IPM?" in seen["body"]["contents"][0]["parts"][0]["text"]

def test_ask_grounding_includes_knowledge_base(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")
    seen = {}

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}

    def fake_post(url, **kw):
        seen["text"] = kw["json"]["contents"][0]["parts"][0]["text"]
        return Resp()

    monkeypatch.setattr(httpx, "post", fake_post)
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Berapa IPM 2024?"})
    assert r.status_code == 200
    assert "PENGETAHUAN DASAR (sumber utama):" in seen["text"]
    assert "84,55" in seen["text"]  # IPM Jaktim 2024 dari knowledge base
    assert seen["text"].index("PENGETAHUAN DASAR") < seen["text"].index("PERTANYAAN:")

def test_ask_missing_knowledge_file_still_works(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")
    monkeypatch.setattr(settings, "knowledge_file", "knowledge/tidak_ada.txt")

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}

    monkeypatch.setattr(httpx, "post", lambda url, **kw: Resp())
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 200

def test_ask_upstream_failure_maps_to_502(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")

    def boom(url, **kw):
        raise httpx.ConnectError("tidak ada jaringan")

    monkeypatch.setattr(httpx, "post", boom)
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 502
    assert r.json()["error"]["code"] == "AI_UNREACHABLE"

def test_ask_empty_candidate_maps_to_502(monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")

    class Resp:
        status_code = 200
        def json(self):
            return {"candidates": []}

    monkeypatch.setattr(httpx, "post", lambda url, **kw: Resp())
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 502
    assert r.json()["error"]["code"] == "AI_EMPTY"