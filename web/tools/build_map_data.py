#!/usr/bin/env python3
"""Bangun data statis peta Si Lidya dari geojson resmi batas SLS.
Pakai: python tools/build_map_data.py data/3172_sls_2026.geojson public/map
- Unit tampilan = SUB-SLS (idsubsls, unik per feature) — satu SLS bisa punya beberapa poligon terpisah.
- Geometry dipakai apa adanya (tanpa penggabungan per idsls); luas memakai atribut `luas` resmi.
- Layer kelurahan & kecamatan hasil dissolve (union) poligon SLS per wilayah — butuh shapely.
- Variabel eksternal: baca data/indicators.csv + data/values/<file> (CSV kolom idsubsls,value).
"""
import csv, hashlib, json, math, re, sys
from pathlib import Path

try:
    from shapely import make_valid, set_precision
    from shapely.geometry import mapping, shape
    from shapely.ops import unary_union
except ImportError:
    sys.exit("GALAT: layer kelurahan/kecamatan butuh shapely — jalankan `python -m pip install shapely`.")

src, out = Path(sys.argv[1]), Path(sys.argv[2])
(out / "values").mkdir(parents=True, exist_ok=True)
gj = json.loads(src.read_text(encoding="utf-8"))
feats = gj["features"]

def _pts(ring, lat0):
    kx = 111.320 * math.cos(math.radians(lat0)); ky = 110.574
    return [(lon * kx, lat * ky) for lon, lat in ring]

def _shoelace(pts):
    s = 0.0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]): s += x1 * y2 - x2 * y1
    return s / 2

def _perim(pts):
    return sum(math.hypot(x2 - x1, y2 - y1) for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]))

def area_perim(geom):
    A, P = 0.0, 0.0
    for poly in geom["coordinates"]:
        for ri, ring in enumerate(poly):
            lat0 = sum(p[1] for p in ring) / len(ring)
            pts = _pts(ring, lat0)
            A += _shoelace(pts)
            if ri == 0: P += _perim(pts)  # hanya cincin luar; lubang mengurangi luas, bukan keliling
    return abs(A), P

periode = next((f["properties"]["periode"] for f in feats if f["properties"].get("periode")), "")
geo_vals, uid_area = {}, {}
sls_feats = []
for f in feats:
    p = f["properties"]; uid = p["idsubsls"]
    if not uid: sys.exit(f"GALAT: idsubsls kosong pada fid {p.get('fid')}")
    uid_area[uid] = p["luas"]
    sls_feats.append({"type": "Feature", "geometry": f["geometry"], "properties": {
        "uid": uid, "idsls": p["idsls"], "nama": p["nmsls"], "iddesa": p["iddesa"],
        "kelurahan": p["nmdesa"], "kecamatan": p["nmkec"]}})
    a_geom, per = area_perim(f["geometry"])
    geo_vals.setdefault("luas_km2", {})[uid] = round(p["luas"], 5)
    geo_vals.setdefault("kekompakan", {})[uid] = round(4 * math.pi * a_geom / per**2, 3) if per > 0 else None
    geo_vals.setdefault("non_rt", {})[uid] = 0 if re.match(r"^RT\s*\d+", p["nmsls"]) else 1

def dump(name, obj): (out / name).write_text(json.dumps(obj, separators=(",", ":")), encoding="utf-8")

def quantize(geom):
    """Kuantisasi koordinat ke 6 desimal (~11 cm) — presisi sumber 12 desimal hanya membengkarkan berkas."""
    return {"type": geom["type"], "coordinates": [[[[round(x, 6), round(y, 6)] for x, y in ring] for ring in poly] for poly in geom["coordinates"]]}

for f in sls_feats:
    f["geometry"] = quantize(f["geometry"])
dump("sls.geojson", {"type": "FeatureCollection", "features": sls_feats})
dump("sls_index.json", {f["properties"]["uid"]: [f["properties"]["nama"], f["properties"]["kelurahan"],
     f["properties"]["kecamatan"], f["properties"]["idsls"]] for f in sls_feats})

def dissolve(key_prop, name_prop):
    """Union poligon SLS per wilayah; grid 1e-6 (~11 cm) menyamakan simpul yang berbagi tepi agar garis internal hilang."""
    groups = {}
    for f in feats:
        p = f["properties"]
        groups.setdefault((p[key_prop], p[name_prop]), []).append(f["geometry"])
    out_list = []
    for (code, name), geoms in groups.items():
        merged = make_valid(unary_union([set_precision(shape(g), grid_size=1e-6) for g in geoms]))
        props = {"nama": name}
        if key_prop == "iddesa": props["iddesa"] = code
        out_list.append({"type": "Feature", "properties": props, "geometry": mapping(merged)})
    return sorted(out_list, key=lambda x: x["properties"]["nama"])

dump("kelurahan.geojson", {"type": "FeatureCollection", "features": dissolve("iddesa", "nmdesa")})
dump("kecamatan.geojson", {"type": "FeatureCollection", "features": dissolve("nmkec", "nmkec")})

BUILTIN = [
 dict(code="luas_km2", name="Luas wilayah", unit="km²", type="continuous", decimals="3", source=f"{src.name} (atribut luas resmi)", period=periode, definition="Luas poligon sub-SLS.", palette="1", min_cell="", normalize="none", file=""),
 dict(code="kekompakan", name="Kekompakan bentuk", unit="0–1", type="continuous", decimals="2", source=f"Turunan geometri {src.name}", period=periode, definition="Quisien isoperimeter poligon sub-SLS, 4π·luas/keliling² (1 = lingkaran).", palette="2", min_cell="", normalize="none", file=""),
 dict(code="non_rt", name="Bukan RT/RW permukiman", unit="0/1", type="continuous", decimals="0", source="Turunan nama SLS (heuristik)", period=periode, definition="1 bila nama SLS tidak berpola 'RT nnn'. Heuristik, belum divalidasi.", palette="3", min_cell="", normalize="none", file=""),
]
reg = BUILTIN[:]
data_dir = src.parent
if (data_dir / "indicators.csv").exists():
    reg += list(csv.DictReader(open(data_dir / "indicators.csv", encoding="utf-8-sig")))
manifest, report = [], []
for r in reg:
    c = r["code"].strip()
    if r["file"]:
        vals, bad, unk = {}, 0, 0
        for row in csv.DictReader(open(data_dir / "values" / r["file"], encoding="utf-8-sig")):
            k = row["idsubsls"].strip() if "idsubsls" in row else row.get("idsls", "").strip()
            if k not in uid_area: unk += 1; continue
            try: vals[k] = float(str(row["value"]).replace(",", "."))
            except ValueError: bad += 1
        sup = set()
        if r["type"] == "count" and not r["min_cell"].strip():
            # fail-safe: jangan menerbitkan cacah mentah tanpa ambang sel kecil yang ditetapkan data steward
            sys.exit(f"GALAT: indikator cacah '{c}' wajib punya min_cell di indicators.csv (ditetapkan data steward BPS).")
        if r["type"] == "count":  # suppression pada angka mentah, SEBELUM normalisasi
            mc = float(r["min_cell"]); sup = {k for k, v in vals.items() if v < mc}
            vals = {k: (None if k in sup else v) for k, v in vals.items()}
        if r["normalize"] == "per_km2":
            vals = {k: (None if v is None or not uid_area[k] else v / uid_area[k]) for k, v in vals.items()}
        report.append(f"{c}: {len(vals)} nilai, {unk} uid tak dikenal, {bad} non-numerik, {len(sup)} disuppress")
    else:
        vals = geo_vals[c]
    payload = {"code": c, "values": vals}
    ver = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:10]
    dump(f"values/{c}.json", {**payload, "version": ver})
    manifest.append({k: v for k, v in r.items() if k not in ("file", "min_cell")} | {"version": ver, "n": sum(v is not None for v in vals.values())})
n_sls = len({f["properties"]["idsls"] for f in feats})
dump("manifest.json", {"n_sls": n_sls, "n_subsls": len(feats), "indicators": manifest})
print(f"Sub-SLS (peta): {len(feats)} | SLS unik: {n_sls} | sum luas: {sum(uid_area.values()):.2f} km2")
print(*report, sep="\n") if report else None
