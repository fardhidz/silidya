import json
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
import httpx
from fastapi import FastAPI, Depends, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from . import models as m
from .config import settings
from .db import Base, engine, get_db
from .disclosure import Cell, apply_cell_rule, check_query_shape
from .schemas import StatQuery, AskRequest

@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.app_env == "development":
        Base.metadata.create_all(engine)  # hanya dev; produksi memakai migrasi Alembic
    yield

app = FastAPI(title="Si Lidya 2.0 API", version="0.1.1", lifespan=lifespan)
origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
if settings.app_env == "development" or "*" in origins:
    origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True if "*" not in origins else False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message

def _err(request: Request, status: int, code: str, message: str, details=None):
    rid = getattr(request.state, "request_id", "n/a")
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message,
                        "request_id": rid, "details": details or []}})

@app.middleware("http")
async def add_request_id(request: Request, call_next):
    request.state.request_id = f"req_{uuid.uuid4().hex[:12]}"
    resp = await call_next(request)
    resp.headers["X-Request-ID"] = request.state.request_id
    return resp

@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return _err(request, exc.status, exc.code, exc.message)

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return _err(request, 422, "INVALID_REQUEST", "Permintaan tidak valid.",
                [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()])

@app.get("/api/v1/health")
def health(db: Session = Depends(get_db)):
    db.execute(select(1))
    return {"status": "ok"}

@app.get("/api/v1/catalog")
def catalog(db: Session = Depends(get_db)):
    """Hanya dataset yang punya versi Published."""
    rows = db.execute(
        select(m.Dataset, m.DatasetVersion).join(m.DatasetVersion)
        .where(m.DatasetVersion.status == m.PublishStatus.published)
        .order_by(m.Dataset.code, m.DatasetVersion.published_at.desc().nulls_last())).all()
    seen, out = set(), []
    for ds, v in rows:
        if ds.code in seen:
            continue
        seen.add(ds.code)
        out.append({"code": ds.code, "title": ds.title, "subject": ds.subject, "source": ds.source,
                    "version": v.version, "published_at": v.published_at})
    return {"datasets": out}

@app.get("/api/v1/indicators/{code}")
def indicator(code: str, db: Session = Depends(get_db)):
    ind = db.scalar(select(m.Indicator).where(m.Indicator.code == code))
    if not ind:
        raise ApiError(404, "INDICATOR_NOT_FOUND", "Indikator tidak ditemukan.")
    return {"code": ind.code, "name": ind.name, "definition": ind.definition, "unit": ind.unit, "method": ind.method}

@app.get("/api/v1/service-contacts")
def service_contacts():
    """Nomor WA dikelola sebagai konfigurasi, bukan hard-code. Kosong = CTA belum aktif."""
    from urllib.parse import quote
    n = "".join(c for c in settings.wa_number if c.isdigit())
    link = f"https://wa.me/{n}?text={quote(settings.wa_default_message)}" if n else None
    return {"whatsapp_link": link, "hours": settings.wa_hours or None, "active": bool(link)}

@app.post("/api/v1/konsultasi/ask")
def konsultasi_ask(req: AskRequest):
    """Proxy Gemini: key hanya di server; jawaban dibatasi konteks data resmi BPS."""
    if not settings.gemini_api_key:
        raise ApiError(503, "AI_NOT_CONFIGURED", "API Gemini belum dikonfigurasi di server.")
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": f"KONTEKS DATA:\n{_grounding()}\n\nPERTANYAAN: {req.question}"}]}],
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 700},
    }
    try:
        r = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent",
            headers={"x-goog-api-key": settings.gemini_api_key}, json=payload, timeout=60,
        )
    except httpx.HTTPError:
        raise ApiError(502, "AI_UNREACHABLE", "Server tidak dapat menghubungi Gemini.")
    if r.status_code != 200:
        raise ApiError(502, "AI_UPSTREAM", f"Gemini menolak permintaan (HTTP {r.status_code}).")
    try:
        text = "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"]).strip()
    except (KeyError, IndexError, ValueError):
        raise ApiError(502, "AI_EMPTY", "Gemini tidak mengembalikan jawaban.")
    if not text:
        raise ApiError(502, "AI_EMPTY", "Gemini tidak mengembalikan jawaban.")
    return {"answer": text, "model": settings.gemini_model}

SYSTEM_PROMPT = (
    "Anda Si Lidya, asisten konsultasi statistik BPS Kota Jakarta Timur. "
    "Jawab dalam Bahasa Indonesia, ringkas, maksimal tiga paragraf pendek. "
    "KONTEKS DATA terdiri dari PENGETAHUAN DASAR (basis pengetahuan utama dari publikasi BPS) "
    "dan data aplikasi; ikuti aturan menjawab yang tercantum di dalamnya. "
    "Untuk angka, gunakan HANYA nilai yang tercantum pada KONTEKS DATA; sebutkan periode dan sumbernya. "
    "Bila ada perbedaan angka, utamakan PENGETAHUAN DASAR. "
    "Angka bertanda '~' atau berupa rentang adalah perkiraan — sampaikan sebagai perkiraan, bukan angka resmi. "
    "Bila angka yang diminta tidak ada dalam konteks, katakan belum tersedia dan arahkan ke menu "
    "Tabel Statistik, Topik Populer, website BPS Jakarta Timur, layanan PST, atau petugas layanan "
    "— jangan mengarang angka. "
    "Definisi dan metode boleh dijelaskan sesuai konteks atau konsep resmi statistik BPS."
)

def _grounding() -> str:
    """Pengetahuan dasar BPS sebagai sumber utama, ditambah data statis aplikasi."""
    chunks = []
    kb = Path(settings.knowledge_file)
    if not kb.is_absolute():
        kb = Path(__file__).resolve().parent.parent / kb
    try:
        chunks.append("PENGETAHUAN DASAR (sumber utama):\n" + kb.read_text(encoding="utf-8"))
    except OSError:
        pass
    base = Path(settings.grounding_dir)
    try:
        topics = json.loads((base / "content" / "topics.json").read_text(encoding="utf-8"))
        for t in topics.get("topik", []):
            figs = "; ".join(f"{f['label']}: {f['nilai']} (periode {f['periode']}, sumber {f['sumber']})"
                             for f in t.get("angka", []))
            chunks.append(f"- {t['nama']}: {t['ringkas']} | {figs}")
        faq = json.loads((base / "content" / "faq.json").read_text(encoding="utf-8"))
        chunks += [f"- T: {f['q']} J: {f['a']} (sumber {f['source']})" for f in faq]
        series = json.loads((base / "data" / "series.json").read_text(encoding="utf-8"))
        for i in series.get("indicators", []):
            pts = "; ".join(f"{p['year']}: {p['value']} {i['unit']} [{p['status']}]" for p in i["series"])
            chunks.append(f"- {i['name']} ({i['region']}): {pts}")
    except OSError:
        pass
    return "\n".join(chunks)[:16000]

@app.post("/api/v1/statistics/query")
def statistics_query(q: StatQuery, request: Request, db: Session = Depends(get_db)):
    ds = db.scalar(select(m.Dataset).where(m.Dataset.code == q.dataset_code))
    ver = db.scalar(select(m.DatasetVersion).where(
        m.DatasetVersion.dataset_id == (ds.id if ds else -1),
        m.DatasetVersion.status == m.PublishStatus.published)
        .order_by(m.DatasetVersion.published_at.desc().nulls_last()))
    if not ds or not ver:
        raise ApiError(404, "DATASET_NOT_FOUND", "Dataset tidak ditemukan atau belum diterbitkan.")
    shape_err = check_query_shape(len(q.periods), len(q.geography_codes), len(q.dimensions))
    if shape_err:
        raise ApiError(400, "QUERY_TOO_BROAD", shape_err)

    inds = db.scalars(select(m.Indicator).where(m.Indicator.code.in_(q.indicator_codes))).all()
    if len(inds) != len(set(q.indicator_codes)):
        raise ApiError(400, "INVALID_INDICATOR", "Ada kode indikator yang tidak dikenal.")
    ind_by_id = {i.id: i for i in inds}

    stmt = (select(m.Observation, m.Geography.code, m.Geography.name)
            .outerjoin(m.Geography, m.Observation.geography_id == m.Geography.id)
            .where(m.Observation.dataset_version_id == ver.id,
                   m.Observation.indicator_id.in_(ind_by_id.keys()),
                   m.Observation.period_code.in_(q.periods)))
    if q.geography_codes:
        stmt = stmt.where(m.Geography.code.in_(q.geography_codes))
    for k, v in q.dimensions.items():  # parameterized JSONB filter, kunci tervalidasi bind param
        stmt = stmt.where(m.Observation.dimension_json[k].astext == v)
    stmt = stmt.limit(settings.query_max_rows + 1)
    result = db.execute(stmt).all()
    if len(result) > settings.query_max_rows:
        raise ApiError(400, "RESULT_TOO_LARGE", "Hasil terlalu besar; persempit filter.")

    rows, suppressed = [], False
    for obs, gcode, gname in result:
        ind = ind_by_id[obs.indicator_id]
        cell = apply_cell_rule(Cell(float(obs.value_numeric) if obs.value_numeric is not None else None,
                                    obs.observation_status.value, ind.is_count))
        suppressed |= cell.status == "suppressed"
        rows.append({"indicator": ind.code, "geography_code": gcode, "geography": gname,
                     "period": obs.period_code, "dimensions": obs.dimension_json,
                     "value": cell.value, "status": cell.status})
    return {
        "request_id": request.state.request_id,
        "dataset": {"code": ds.code, "title": ds.title, "version": ver.version, "source": ds.source,
                    "published_at": ver.published_at},
        "metadata": {"indicators": [{"code": i.code, "name": i.name, "unit": i.unit,
                                     "definition": i.definition} for i in inds]},
        "rows": rows, "suppression_applied": suppressed,
    }
