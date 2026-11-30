"""Database indikator tahunan (SQLite) + ekspor JSON untuk frontend PWA.

Pemakaian:
  python3 tools/build_series.py            # buat skema, seed, ekspor public/data/series.json
  python3 tools/build_series.py record penduduk 2026 3100000 --status resmi --source "BPS" --url "https://..."
Status observasi: 'resmi' (BPS/pemerintah), 'sekunder', 'lampiran' (perlu verifikasi), atau 'dummy' (contoh mockup).
Rekaman `record` permanen di data/series.db dan tidak ditimpa seed; hapus file DB untuk mulai ulang.
"""
import argparse
import json
import sqlite3
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "series.db"
OUT = ROOT / "public" / "data" / "series.json"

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

IG_JAKTIM = "https://www.instagram.com/p/DL875kDzHg_/"
TBL_MISKIN = "https://jakarta.bps.go.id/id/statistics-table/3/UkVkWGJVZFNWakl6VWxKVFQwWjVWeTlSZDNabVFUMDkjMw==/jumlah-dan-persentase-penduduk-miskin-menurut-kabupaten-kota-di-provinsi-dki-jakarta%E2%80%932024.html?year=2024"
BRS_IHK = "https://jakarta.bps.go.id/id/pressrelease/2025/09/01/1229/perkembangan-indeks-harga-konsumen-provinsi-dki-jakarta-agustus-2025.html"
BRS_IPM = "https://jaktimkota.bps.go.id/id/pressrelease/2024/12/02/804/indeks-pembangunan-manusia--ipm--desember-2024.html"
IG_IPM = "https://www.instagram.com/p/DObJScRE0y0/"
BJ_TPT = "https://m.beritajakarta.id/read/156626/bps-catat-tingkat-pengangguran-jakarta-turun-pada-agustus-2026"
SD_MISKIN = "https://satudata.jakarta.go.id/statistik-sektoral/detail?kategori=artikel&page_url=artikel-jumlah-penduduk-miskin-di-jakarta-turun-65-ribu-orang-pada-maret-2026"
KFR_PDRB = "https://djpb.kemenkeu.go.id/portal/images/file_artikel/file_pdf/kfr/2020/12-KFR_2020_DKI_Jakarta.pdf"

INDICATORS = [
    ("penduduk", "Jumlah Penduduk", "jiwa", "Kependudukan", "Kota Jakarta Timur",
     "Banyaknya penduduk hasil sensus/proyeksi BPS (cara de facto).",
     "penduduk jiwa orang populasi"),
    ("miskin_pct", "Persentase Penduduk Miskin", "%", "Kemiskinan", "Provinsi DKI Jakarta",
     "Persentase penduduk dengan pengeluaran per kapita per bulan di bawah Garis Kemiskinan (rilis Maret).",
     "kemiskinan miskin persen garis kemiskinan"),
    ("miskin_jiwa", "Jumlah Penduduk Miskin", "jiwa", "Kemiskinan", "Kota Jakarta Timur",
     "Cacah penduduk miskin kota administrasi pada tabel BPS DKI Jakarta.",
     "kemiskinan miskin jiwa jumlah"),
    ("tpt", "Tingkat Pengangguran Terbuka", "%", "Ketenagakerjaan", "Provinsi DKI Jakarta",
     "Persentase pengangguran terhadap angkatan kerja (SAKERNAS, rilis Agustus).",
     "pengangguran tpt kerja angkatan kerja ketenagakerjaan"),
    ("ipm", "Indeks Pembangunan Manusia", "poin", "Pembangunan Manusia", "Kota Jakarta Timur",
     "Ukuran capaian pembangunan manusia berbasis umur panjang, pengetahuan, dan standar hidup layak.",
     "ipm indeks pembangunan manusia pendidikan kesehatan"),
    ("pdrb", "PDRB Atas Dasar Harga Berlaku", "triliun Rp", "Ekonomi", "Provinsi DKI Jakarta",
     "Nilai tambah bruto seluruh barang dan jasa wilayah pada harga tahun berjalan.",
     "pdrb ekonomi produk domestik regional bruto pertumbuhan"),
    ("inflasi", "Inflasi y-on-y (Agustus)", "%", "Harga", "Provinsi DKI Jakarta",
     "Perubahan IHK year-on-year bulan Agustus; kota IHK DKI Jakarta adalah Jakarta.",
     "inflasi ihk harga konsumen"),
]

# (code, year, value, status, source, url) — dummy = contoh mockup, resmi = angka BPS bertaut sumber.
OBS = [
    ("penduduk", 2020, 3030000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("penduduk", 2021, 3045000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("penduduk", 2022, 3060000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("penduduk", 2023, 3072000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("penduduk", 2024, 3080000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("penduduk", 2025, 3086010, "resmi", "BPS Kota Jakarta Timur (#SahabatData)", IG_JAKTIM),
    ("miskin_pct", 2020, 4.53, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_pct", 2021, 4.69, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_pct", 2022, 4.61, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_pct", 2023, 4.44, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_pct", 2024, 4.30, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_pct", 2025, 4.28, "resmi", "BPS DKI Jakarta via beritajakarta.id", "https://m.beritajakarta.id/read/150656/angka-kemiskinan-di-jakarta-turun-025-persen"),
    ("miskin_pct", 2026, 3.96, "resmi", "BPS DKI Jakarta via satudata.jakarta.go.id", SD_MISKIN),
    ("miskin_jiwa", 2020, 720000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_jiwa", 2021, 735000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_jiwa", 2022, 725000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_jiwa", 2023, 710000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("miskin_jiwa", 2024, 697472, "resmi", "BPS DKI Jakarta — Tabel Statistik", TBL_MISKIN),
    ("miskin_jiwa", 2025, 690000, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2020, 10.01, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2021, 9.06, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2022, 7.18, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2023, 6.53, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2024, 6.30, "dummy", "Contoh (interpolasi mockup)", ""),
    ("tpt", 2025, 6.05, "resmi", "BPS DKI Jakarta via beritajakarta.id", BJ_TPT),
    ("tpt", 2026, 5.75, "resmi", "BPS DKI Jakarta via beritajakarta.id", BJ_TPT),
    ("ipm", 2020, 82.90, "dummy", "Contoh (interpolasi mockup)", ""),
    ("ipm", 2021, 83.10, "dummy", "Contoh (interpolasi mockup)", ""),
    ("ipm", 2022, 83.60, "dummy", "Contoh (interpolasi mockup)", ""),
    ("ipm", 2023, 84.26, "resmi", "BPS Kota Jakarta Timur (turunan rilis IPM 2024)", IG_IPM),
    ("ipm", 2024, 84.76, "resmi", "BPS Kota Jakarta Timur (#SahabatData)", IG_IPM),
    ("ipm", 2025, 85.20, "dummy", "Contoh (interpolasi mockup)", ""),
    ("pdrb", 2020, 2772.40, "resmi", "BPS via KFR Kemenkeu DJPb", KFR_PDRB),
    ("pdrb", 2021, 2914.00, "dummy", "Contoh (interpolasi mockup)", ""),
    ("pdrb", 2022, 3144.00, "dummy", "Contoh (interpolasi mockup)", ""),
    ("pdrb", 2023, 3347.00, "dummy", "Contoh (interpolasi mockup)", ""),
    ("pdrb", 2024, 3600.00, "dummy", "Contoh (interpolasi mockup)", ""),
    ("pdrb", 2025, 3790.00, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2020, 1.32, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2021, 1.68, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2022, 4.94, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2023, 2.98, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2024, 2.12, "dummy", "Contoh (interpolasi mockup)", ""),
    ("inflasi", 2025, 2.16, "resmi", "BPS DKI Jakarta — BRS IHK", BRS_IHK),
]


def connect() -> sqlite3.Connection:
    DB.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB)
    con.executescript(SCHEMA)
    return con


def seed(con: sqlite3.Connection) -> None:
    con.executemany("INSERT OR REPLACE INTO indicators VALUES (?,?,?,?,?,?,?)", INDICATORS)
    # OR IGNORE: rekaman manual (subcommand record) tidak ditimpa oleh seed bawaan.
    con.executemany("INSERT OR IGNORE INTO observations VALUES (?,?,?,?,?,?)", OBS)
    con.commit()


def export(con: sqlite3.Connection) -> None:
    inds = []
    for code, name, unit, category, region, definition, keywords in con.execute(
            "SELECT code,name,unit,category,region,definition,keywords FROM indicators ORDER BY rowid"):
        series = [
            {"year": y, "value": v, "status": s, "source": src, "source_url": url}
            for y, v, s, src, url in con.execute(
                "SELECT year,value,status,source,source_url FROM observations WHERE indicator_code=? ORDER BY year", (code,))
        ]
        inds.append({"code": code, "name": name, "unit": unit, "category": category, "region": region,
                     "definition": definition, "keywords": keywords, "series": series})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"generated": date.today().isoformat(), "indicators": inds}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"DB: {DB} ({sum(len(i['series']) for i in inds)} observasi) -> {OUT}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd")
    rec = sub.add_parser("record", help="rekam satu observasi lalu ekspor")
    rec.add_argument("code")
    rec.add_argument("year", type=int)
    rec.add_argument("value", type=float)
    rec.add_argument("--status", choices=["resmi", "sekunder", "lampiran", "dummy"], default="resmi")
    rec.add_argument("--source", default="")
    rec.add_argument("--url", default="")
    args = ap.parse_args()
    con = connect()
    if args.cmd == "record":
        if not con.execute("SELECT 1 FROM indicators WHERE code=?", (args.code,)).fetchone():
            raise SystemExit(f"Indikator '{args.code}' belum ada di database.")
        con.execute("INSERT OR REPLACE INTO observations VALUES (?,?,?,?,?,?)",
                    (args.code, args.year, args.value, args.status, args.source, args.url))
        con.commit()
    else:
        if not con.execute("SELECT 1 FROM indicators LIMIT 1").fetchone():
            seed(con)
    export(con)
    con.close()


if __name__ == "__main__":
    main()