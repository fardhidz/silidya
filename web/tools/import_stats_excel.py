"""Impor workbook Statistik Jakarta Timur ke data/series.db dan public/data/series.json.

Pemakaian:
  python tools/import_stats_excel.py "C:\\path\\Statistik_Jakarta_Timur.xlsx"
"""
import json
import sqlite3
import sys
from datetime import date
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "series.db"
OUT = ROOT / "public" / "data" / "series.json"
DEFAULT_XLSX = Path(r"C:\Users\Lenovo\Downloads\Statistik_Jakarta_Timur_2010-2025_dilengkapi_v2.xlsx")

STATUS = {
    "resmi/pemerintah": "resmi",
    "sekunder": "sekunder",
    "lampiran, belum dicek": "lampiran",
}
ALLOWED = {"resmi", "sekunder"}

SCHEMA = """
CREATE TABLE IF NOT EXISTS indicators (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  category TEXT NOT NULL,
  region TEXT NOT NULL,
  definition TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS observations (
  indicator_code TEXT NOT NULL REFERENCES indicators(code),
  year INTEGER NOT NULL,
  value REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'lampiran' CHECK (status IN ('resmi','sekunder','lampiran','dummy')),
  source TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (indicator_code, year)
);
"""

# code, nama, satuan, kategori, wilayah, definisi, keywords, sumber data
META = [
    ("penduduk", "Jumlah Penduduk", "jiwa", "Kependudukan", "Kota Jakarta Timur",
     "Banyaknya penduduk hasil sensus/proyeksi BPS (cara de facto); beberapa tahun awal adalah seri pra-SP2020.",
     "penduduk jiwa orang populasi sensus proyeksi", "panel"),
    ("miskin_pct", "Persentase Penduduk Miskin (P0)", "%", "Kemiskinan", "Kota Jakarta Timur",
     "Persentase penduduk dengan pengeluaran per kapita per bulan di bawah Garis Kemiskinan (P0).",
     "kemiskinan miskin persen garis kemiskinan p0", "panel"),
    ("miskin_jiwa", "Jumlah Penduduk Miskin", "ribu jiwa", "Kemiskinan", "Kota Jakarta Timur",
     "Cacah penduduk miskin dalam ribu jiwa menurut tabel BPS; kalikan 1.000 untuk mendapatkan jiwa.",
     "kemiskinan miskin jiwa jumlah cacah", "panel"),
    ("garis_kemiskinan", "Garis Kemiskinan", "Rp/kapita/bulan", "Kemiskinan", "Kota Jakarta Timur",
     "Ambang pengeluaran per kapita per bulan untuk status miskin; bukan jumlah penduduk miskin.",
     "kemiskinan garis kemiskinan gk rp kapita", "panel"),
    ("tpt", "Tingkat Pengangguran Terbuka", "%", "Ketenagakerjaan", "Kota Jakarta Timur",
     "Persentase pengangguran terhadap angkatan kerja berdasarkan Sakernas/BPS.",
     "pengangguran tpt kerja angkatan kerja ketenagakerjaan sakernas", "panel"),
    ("tpak", "Tingkat Partisipasi Angkatan Kerja", "%", "Ketenagakerjaan", "Kota Jakarta Timur",
     "Persentase angkatan kerja terhadap penduduk usia kerja berdasarkan Sakernas/BPS.",
     "tpak partisipasi angkatan kerja ketenagakerjaan sakernas", "panel"),
    ("ipm_lama", "IPM Seri Lama (UHH SP2010)", "poin", "Pembangunan Manusia", "Kota Jakarta Timur",
     "Indeks Pembangunan Manusia dengan umur harapan hidup basis Sensus Penduduk 2010; tidak disambung langsung dengan seri baru.",
     "ipm indeks pembangunan manusia uh h sp2010 lama", "panel"),
    ("ipm", "Indeks Pembangunan Manusia (UHH LF SP2020)", "poin", "Pembangunan Manusia", "Kota Jakarta Timur",
     "IPM metode baru dengan umur harapan hidup dan lama sekolah basis SP2020.",
     "ipm indeks pembangunan manusia uh h lf sp2020 baru", "panel"),
    ("pertumbuhan_ekonomi", "Pertumbuhan Ekonomi", "%", "Ekonomi", "Kota Jakarta Timur",
     "Laju pertumbuhan PDRB atas dasar harga konstan; beberapa titik berasal dari sumber sekunder/lampiran.",
     "pertumbuhan ekonomi pdrb adhk laju", "panel"),
    ("pdrb", "PDRB per Kapita ADHB", "juta Rp", "Ekonomi", "Kota Jakarta Timur",
     "PDRB atas dasar harga berlaku per kapita; harga berjalan sehingga dipengaruhi inflasi.",
     "pdrb ekonomi produk domestik regional bruto per kapita adhb", "panel"),
    ("pdrb_per_kapita_adhk", "PDRB per Kapita ADHK 2010", "juta Rp", "Ekonomi", "Kota Jakarta Timur",
     "PDRB atas dasar harga konstan 2010 per kapita; titik data masih jarang.",
     "pdrb per kapita adhk 2010 harga konstan", "panel"),
    ("pdrb_adk", "PDRB ADHK Jakarta Timur", "triliun Rp", "Ekonomi", "Kota Jakarta Timur",
     "Total PDRB atas dasar harga konstan Jakarta Timur; tahun dasar tidak disebut pada sumber.",
     "pdrb adhk total produk domestik regional bruto triliun", "lain"),
    ("ump_dki", "UMP DKI Jakarta", "Rp/bulan", "Upah & Harga", "Provinsi DKI Jakarta",
     "Upah minimum provinsi DKI Jakarta sebagai konteks UMK Jakarta Timur; bukan data khusus Kota Jakarta Timur.",
     "ump upah minimum dki jakarta umk", "ump"),
]

VAR_MAP = {
    "Penduduk": "penduduk",
    "Penduduk miskin (P0)": "miskin_pct",
    "Jumlah penduduk miskin": "miskin_jiwa",
    "Garis kemiskinan": "garis_kemiskinan",
    "TPT": "tpt",
    "TPAK": "tpak",
    "IPM seri lama (UHH SP2010)": "ipm_lama",
    "IPM (UHH LF SP2020)": "ipm",
    "Pertumbuhan ekonomi": "pertumbuhan_ekonomi",
    "PDRB per kapita ADHB": "pdrb",
    "PDRB per kapita ADHK 2010": "pdrb_per_kapita_adhk",
}


def rows(ws):
    data = list(ws.iter_rows(values_only=True))
    return data[0], data[1:]


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def load_sources(wb):
    hdr, rs = rows(wb["Sumber"])
    out = {}
    for r in rs:
        if r and r[0]:
            out[str(r[0])] = (str(r[1] or ""), str(r[2] or ""))
    return out


def src_for(sources, sid, catatan=""):
    if not sid:
        return "Workbook Statistik Jakarta Timur", ""
    sid = str(sid)
    if sid in sources:
        name, url = sources[sid]
        return name or f"Sumber {sid}", url or ""
    return f"Sumber {sid} (lihat sheet Sumber)", ""


def status_of(raw, default="lampiran"):
    s = str(raw or "").strip().lower()
    return STATUS.get(s, default)


def as_year(v):
    try:
        return int(float(str(v).strip()))
    except Exception:
        return None


def build(xlsx: Path):
    wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=True)
    sources = load_sources(wb)
    obs = {m[0]: [] for m in META}

    hdr, rs = rows(wb["Data Panjang"])
    for r in rs:
        if not r or len(r) < 7:
            continue
        var, unit, year, value, status, sid, note = r[:7]
        code = VAR_MAP.get(str(var or ""))
        if not code or not num(year) or not num(value):
            continue
        name, url = src_for(sources, sid)
        obs[code].append({
            "year": int(year),
            "value": float(value),
            "status": status_of(status),
            "source": name,
            "source_url": url,
            "note": str(note or ""),
        })

    hdr, rs = rows(wb["UMP dan Inflasi"])
    for r in rs:
        if not r or len(r) < 2:
            continue
        year, ump = r[0], r[1]
        if not num(year) or not num(ump) or int(year) > 2026:
            continue
        obs["ump_dki"].append({
            "year": int(year),
            "value": float(ump),
            "status": "lampiran",
            "source": "Lampiran pengguna — UMP DKI Jakarta",
            "source_url": "",
            "note": "Level provinsi DKI Jakarta, bukan khusus Jakarta Timur.",
        })

    hdr, rs = rows(wb["Indikator Lain"])
    for r in rs:
        if not r or len(r) < 5:
            continue
        name, periode, value, unit, sid = r[:5]
        year = as_year(periode)
        if "PDRB ADHK Jakarta Timur" not in str(name or "") or not num(value) or year is None:
            continue
        src_name, url = src_for(sources, sid)
        obs["pdrb_adk"].append({
            "year": year,
            "value": float(value),
            "status": "lampiran",
            "source": src_name,
            "source_url": url,
            "note": "Tahun dasar ADHK tidak disebut pada sumber.",
        })

    for code in obs:
        obs[code] = [p for p in obs[code] if p["status"] in ALLOWED]
        obs[code].sort(key=lambda p: p["year"])

    old = {}
    if OUT.exists():
        try:
            old = {i["code"]: i for i in json.loads(OUT.read_text(encoding="utf-8")).get("indicators", [])}
        except Exception:
            old = {}

    managed = {m[0] for m in META}
    indicators = []
    for code, name, unit, category, region, definition, keywords, _src in META:
        series = [{k: p[k] for k in ("year", "value", "status", "source", "source_url")} for p in obs.get(code, [])]
        if not series:
            continue
        indicators.append({
            "code": code, "name": name, "unit": unit, "category": category, "region": region,
            "definition": definition, "keywords": keywords, "series": series,
        })
    for code, ind in old.items():
        if code not in managed:
            series = [p for p in ind.get("series", []) if p.get("status") in ALLOWED]
            if series:
                indicators.append({**ind, "series": series})

    return {"generated": date.today().isoformat(), "indicators": indicators}


def write_db(data):
    DB.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB)
    con.executescript("DROP TABLE IF EXISTS observations; DROP TABLE IF EXISTS indicators;" + SCHEMA)
    con.executemany(
        "INSERT INTO indicators VALUES (?,?,?,?,?,?,?)",
        [(i["code"], i["name"], i["unit"], i["category"], i["region"], i["definition"], i["keywords"]) for i in data["indicators"]],
    )
    con.executemany(
        "INSERT INTO observations VALUES (?,?,?,?,?,?)",
        [(i["code"], p["year"], p["value"], p["status"], p["source"], p["source_url"])
         for i in data["indicators"] for p in i["series"]],
    )
    con.commit()
    con.close()


def main():
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    data = build(xlsx)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    write_db(data)
    n = sum(len(i["series"]) for i in data["indicators"])
    print(f"Indikator: {len(data['indicators'])}, observasi: {n}")
    print(f"DB: {DB}\nJSON: {OUT}")


if __name__ == "__main__":
    main()
