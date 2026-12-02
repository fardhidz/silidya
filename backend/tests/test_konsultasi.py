"""Uji endpoint konsultasi AI tanpa jaringan: konfigurasi, validasi, dan proxy Gemini."""
from pathlib import Path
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
    assert "KONTEKS DATA:" in seen["body"]["systemInstruction"]["parts"][0]["text"]
    assert seen["body"]["contents"][0]["parts"][0]["text"] == "PERTANYAAN: Apa itu IPM?"
    assert j["meta"]["kb_loaded"] is True and j["meta"]["truncated"] is False

def _capture(monkeypatch, finish=None):
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")
    seen = {}

    class Resp:
        status_code = 200
        def json(self):
            c = {"content": {"parts": [{"text": "ok"}]}}
            if finish:
                c["finishReason"] = finish
            return {"candidates": [c]}

    def fake_post(url, **kw):
        seen["system"] = kw["json"]["systemInstruction"]["parts"][0]["text"]
        seen["user"] = kw["json"]["contents"][0]["parts"][0]["text"]
        seen["cfg"] = kw["json"]["generationConfig"]
        return Resp()

    monkeypatch.setattr(httpx, "post", fake_post)
    return seen

def test_ask_grounding_includes_knowledge_base(monkeypatch):
    seen = _capture(monkeypatch)
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Berapa IPM 2024?"})
    assert r.status_code == 200
    assert "PENGETAHUAN DASAR (sumber utama):" in seen["system"]
    assert "84,76" in seen["system"]  # IPM Jaktim 2024 (seri baru) dari KB v2
    assert "PENGETAHUAN DASAR" not in seen["user"]

def test_knowledge_base_is_sent_in_full_not_truncated(monkeypatch):
    """Regresi: batas 16.000 char dulu memotong KB v2 (21k) sehingga bagian 11-15 tidak sampai ke Gemini."""
    seen = _capture(monkeypatch)
    client.post("/api/v1/konsultasi/ask", json={"question": "Bagaimana tren kemiskinan?"})
    kb = Path(settings.knowledge_file if Path(settings.knowledge_file).is_absolute()
              else Path(__file__).resolve().parent.parent / settings.knowledge_file).read_text(encoding="utf-8")
    assert kb.strip() in seen["system"]
    for heading in ("RINGKASAN TREN", "DEFINISI INDIKATOR", "CONTOH BENTUK JAWABAN IDEAL"):
        assert heading in seen["system"]

def test_ask_uses_roomy_output_budget(monkeypatch):
    seen = _capture(monkeypatch)
    client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert seen["cfg"]["maxOutputTokens"] >= 2048

def test_ask_flags_truncated_answer(monkeypatch):
    _capture(monkeypatch, finish="MAX_TOKENS")
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.json()["meta"]["truncated"] is True

def test_ask_missing_knowledge_file_fails_loudly(monkeypatch):
    """Dulu: KB hilang -> tetap 200 dengan jawaban generik 'belum tersedia'. Sekarang 503 yang jelas."""
    monkeypatch.setattr(settings, "gemini_api_key", "key-uji")
    monkeypatch.setattr(settings, "knowledge_file", "knowledge/tidak_ada.txt")
    called = []
    monkeypatch.setattr(httpx, "post", lambda url, **kw: called.append(1))
    r = client.post("/api/v1/konsultasi/ask", json={"question": "Apa itu IPM?"})
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "KB_NOT_LOADED"
    assert not called  # Gemini tidak dipanggil tanpa KB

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