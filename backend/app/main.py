import json
import logging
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

log = logging.getLogger("sidlya.konsultasi")

@asynccontextmanager
async def lifespan(_: FastAPI):
    _, meta = _grounding()  # gagal-keras di log saat start, bukan diam-diam saat user bertanya
    log.info("Grounding AI: kb_loaded=%s chars=%s", meta["kb_loaded"], meta["chars"])
    if not meta["kb_loaded"]:
        log.error("KNOWLEDGE BASE TIDAK TERBACA (%s). Jawaban AI akan ditolak (503).", meta["kb_path"])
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
    grounding, meta = _grounding()
    if not meta["kb_loaded"]:
        # Tanpa knowledge base, Gemini hanya menebak/menolak generik. Lebih baik gagal jelas.
        log.error("Permintaan ditolak: knowledge base tidak terbaca di %s", meta["kb_path"])
        raise ApiError(503, "KB_NOT_LOADED", "Basis pengetahuan belum termuat di server.")
    payload = {
        # KB di systemInstruction (bukan di pesan user): diperlakukan sebagai aturan+data, bukan input pengguna.
        "systemInstruction": {"parts": [{"text": f"{SYSTEM_PROMPT}\n\nKONTEKS DATA:\n{grounding}"}]},
        "contents": [{"role": "user", "parts": [{"text": f"PERTANYAAN: {req.question}"}]}],
        "generationConfig": {"temperature": settings.gemini_temperature,
                             "maxOutputTokens": settings.gemini_max_output_tokens},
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
        body = r.json()
        cand = body["candidates"][0]
        text = "".join(p.get("text", "") for p in cand["content"]["parts"]).strip()
    except (KeyError, IndexError, ValueError, TypeError):
        raise ApiError(502, "AI_EMPTY", "Gemini tidak mengembalikan jawaban.")
    if not text:
        raise ApiError(502, "AI_EMPTY", "Gemini tidak mengembalikan jawaban.")
    finish = cand.get("finishReason", "")
    truncated = finish == "MAX_TOKENS"
    if truncated:
        log.warning("Jawaban terpotong MAX_TOKENS (limit=%s). Naikkan GEMINI_MAX_OUTPUT_TOKENS.",
                    settings.gemini_max_output_tokens)
    return {"answer": text, "model": settings.gemini_model,
            "meta": {"kb_loaded": True, "grounding_chars": meta["chars"], "truncated": truncated}}

SYSTEM_PROMPT = (
    "Anda Si Lidya, asisten konsultasi statistik BPS Kota Jakarta Timur. "
    "Jawab dalam Bahasa Indonesia. "
    "KONTEKS DATA adalah PENGETAHUAN DASAR (basis pengetahuan utama dari publikasi BPS). "
    "Bagian 'ATURAN MENJAWAB' di dalamnya WAJIB diikuti dan mengalahkan gaya jawaban umum: "
    "untuk indikator, sajikan nilai terbaru DAN deret waktu (tabel markdown) beserta kolom selisih yang sudah ada, "
    "lalu 1-2 kalimat interpretasi tren; jangan menjawab dengan satu angka tunggal. "
    "Gunakan format markdown sederhana (tabel, daftar, tebal) bila membantu; hindari kepanjangan di luar data yang diminta. "
    "Untuk angka, gunakan HANYA nilai yang tercantum pada KONTEKS DATA; sebutkan periode dan sumbernya. "
    "Perhatikan satuan: jumlah penduduk miskin (ribu jiwa) berbeda dari garis kemiskinan (Rp/kapita/bulan) dan persentase (P0). "
    "Angka bertanda '~' atau berupa rentang adalah perkiraan; sampaikan sebagai perkiraan, bukan angka resmi. "
    "Jangan menampilkan kode status mentah (R/S/L) kepada pengguna. "
    "Bila data yang diminta tidak ada dalam konteks, katakan belum tersedia, tampilkan data terdekat yang ada, "
    "dan arahkan ke website BPS Jakarta Timur atau layanan PST; jangan mengarang angka. "
    "Definisi dan metode boleh dijelaskan sesuai konteks atau konsep resmi statistik BPS."
)

_GROUNDING_CACHE: dict = {"key": None, "val": None}

def _kb_path() -> Path:
    kb = Path(settings.knowledge_file)
    return kb if kb.is_absolute() else Path(__file__).resolve().parent.parent / kb

def _app_chunks() -> list[str]:
    """Data statis aplikasi. Default MATI: duplikat KB dan pernah bertentangan dengannya."""
    chunks: list[str] = []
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
    except (OSError, ValueError, KeyError) as e:
        log.warning("Data aplikasi untuk grounding tidak terbaca: %s", e)
    return chunks

def _grounding() -> tuple[str, dict]:
    """(teks konteks, meta). KB utuh (tanpa dipotong diam-diam); di-cache per mtime file."""
    kb_path = _kb_path()
    try:
        mtime = kb_path.stat().st_mtime_ns
    except OSError:
        mtime = None
    key = (str(kb_path), mtime, settings.include_app_grounding, settings.grounding_max_chars)
    if _GROUNDING_CACHE["key"] == key:
        return _GROUNDING_CACHE["val"]
    chunks, kb_loaded = [], False
    try:
        chunks.append("PENGETAHUAN DASAR (sumber utama):\n" + kb_path.read_text(encoding="utf-8"))
        kb_loaded = True
    except OSError as e:
        log.error("Knowledge base tidak terbaca (%s): %s", kb_path, e)
    if settings.include_app_grounding:
        chunks += _app_chunks()
    text = "\n".join(chunks)
    if len(text) > settings.grounding_max_chars:
        log.error("Grounding %d char melebihi batas %d dan DIPOTONG. Naikkan GROUNDING_MAX_CHARS.",
                  len(text), settings.grounding_max_chars)
        text = text[: settings.grounding_max_chars]
    val = (text, {"kb_loaded": kb_loaded, "chars": len(text), "kb_path": str(kb_path)})
    _GROUNDING_CACHE.update(key=key, val=val)
    return val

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
