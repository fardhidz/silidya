import os
import sys
from pathlib import Path

# Add backend directory to path
sys.path.insert(0, r"C:\proyek\sidlya-2.0-v0.3\sidlya-full\backend")
from app.config import settings
import httpx

print("API Key configured:", bool(settings.gemini_api_key))
print("Key length:", len(settings.gemini_api_key) if settings.gemini_api_key else 0)
print("Key prefix:", settings.gemini_api_key[:10] if settings.gemini_api_key else "None")
print("Model:", settings.gemini_model)

url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
headers = {"x-goog-api-key": settings.gemini_api_key}
payload = {"contents": [{"role": "user", "parts": [{"text": "Halo"}]}]}

try:
    r = httpx.post(url, headers=headers, json=payload, timeout=10)
    print("Status:", r.status_code)
    print("Response:", r.text)
except Exception as e:
    print("Request exception:", repr(e))
