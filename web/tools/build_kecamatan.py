#!/usr/bin/env python3
"""Bangun public/data/kecamatan.json — agregasi atribut peta per kecamatan.
Pakai: python tools/build_kecamatan.py public/map public/data
- luas_km2: jumlah atribut `luas` resmi sub-SLS (cocokkan dengan highlights.json).
- kekompakan: kuisien isoperimeter poligon kecamatan (layer dissolve kecamatan.geojson).
- non_rt_pct: persen sub-SLS bernama bukan pola RT (heuristik nama, belum divalidasi).
BPS tidak merilis tabel per sub-SLS; granularitas tabel aplikasi adalah kecamatan.
"""
import json, math, sys
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])

def load(rel):
    return json.loads((src / rel).read_text(encoding="utf-8"))

idx = load("sls_index.json")
man = load("manifest.json")

def values(code):
    raw = load(f"values/{code}.json")
    return raw.get("values", raw)

luas, nonrt = values("luas_km2"), values("non_rt")
kec_gj = load("kecamatan.geojson")

def _pts(ring, lat0):
    kx = 111.320 * math.cos(math.radians(lat0)); ky = 110.574
    return [(lon * kx, lat * ky) for lon, lat in ring]

def _shoelace(pts):
    s = 0.0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]): s += x1 * y2 - y1 * x2
    return s / 2

def _perim(pts):
    return sum(math.hypot(x2 - x1, y2 - y1) for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))

def compactness(geom):
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    A = P = 0.0
    for poly in polys:
        for ri, ring in enumerate(poly):
            lat0 = sum(p[1] for p in ring) / len(ring)
            pts = _pts(ring, lat0)
            A += abs(_shoelace(pts))
            if ri == 0: P += _perim(pts)  # hanya cincin luar; lubang mengurangi luas, bukan keliling
    return round(4 * math.pi * A / P ** 2, 3) if P > 0 else None

groups = {}
for uid, (nama, kl, kc, sls) in idx.items():
    g = groups.setdefault(kc, {"kel": set(), "sls": set(), "n": 0, "luas": 0.0, "nonrt": 0})
    g["kel"].add(kl); g["sls"].add(sls); g["n"] += 1
    g["luas"] += luas.get(uid) or 0.0
    g["nonrt"] += 1 if nonrt.get(uid) else 0

rows = []
for f in kec_gj["features"]:
    nama = f["properties"]["nama"]
    g = groups[nama]
    rows.append({
        "nama": nama,
        "n_kelurahan": len(g["kel"]),
        "n_sls": len(g["sls"]),
        "n_subsls": g["n"],
        "luas_km2": round(g["luas"], 2),
        "kekompakan": compactness(f["geometry"]),
        "non_rt_pct": round(100 * g["nonrt"] / g["n"], 1),
    })
rows.sort(key=lambda r: r["nama"])

payload = {
    "periode": man["indicators"][0]["period"],
    "sumber": "Luas: atribut resmi batas SLS 2026; kekompakan: turunan geometri kecamatan; bukan RT: heuristik nama SLS.",
    "kecamatan": rows,
}
(out / "kecamatan.json").write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
for r in rows:
    print(r["nama"], r["luas_km2"], r["n_kelurahan"], r["n_sls"], r["n_subsls"], r["kekompakan"], r["non_rt_pct"])