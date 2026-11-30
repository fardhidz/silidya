import os
import sys

os.chdir(r"C:\proyek\sidlya-2.0-v0.3\sidlya-full\backend")
sys.path.insert(0, r"C:\proyek\sidlya-2.0-v0.3\sidlya-full\backend")

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
resp = client.post("/api/v1/konsultasi/ask", json={"question": "Berapa jumlah penduduk Jakarta Timur?"})
print("Endpoint status:", resp.status_code)
print("Response JSON:", resp.json())
