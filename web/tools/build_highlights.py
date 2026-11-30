"""Ringkas angka & gambar untuk beranda:
  public/content/highlights.json  — luas total, luas per kecamatan, jumlah kel/kec, periode, versi data
  public/map/thumb.svg            — pratinjau vektor asli kecamatan (isi) + kelurahan (garis)
Semua angka dihitung dari berkas peta yang sudah dibuild — tidak ada angka karangan.
Jalankan: python3 tools/build_highlights.py  (atau: npm run highlights)
"""
import json
import math
from pathlib import Path

try:
    from shapely.geometry import shape
    from shapely.ops import unary_union
except ImportError:
    raise SystemExit("Perlu shapely: pip install shapely")

root = Path(__file__).resolve().parents[1]
mp, ct = root / "public" / "map", root / "public" / "content"

man = json.loads((mp / "manifest.json").read_text(encoding="utf-8"))
idx = json.loads((mp / "sls_index.json").read_text(encoding="utf-8"))
vals = json.loads((mp / "values" / "luas_km2.json").read_text(encoding="utf-8"))

luas_kec: dict[str, float] = {}
for uid, row in idx.items():
    v = vals["values"].get(uid)
    if isinstance(v, (int, float)):
        luas_kec[row[2]] = luas_kec.get(row[2], 0.0) + v
kecamatan = sorted(({"nama": n, "luas": round(x, 2)} for n, x in luas_kec.items()), key=lambda k: -k["luas"])

out = {
    "periode": man["indicators"][0]["period"] if man["indicators"] else "",
    "version": vals["version"],
    "luas_total": round(sum(k["luas"] for k in kecamatan), 1),
    "n_kelurahan": len({r[1] for r in idx.values()}),
    "n_kecamatan": len(kecamatan),
    "kecamatan": kecamatan,
}
ct.mkdir(parents=True, exist_ok=True)
(ct / "highlights.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def geoms(name: str, tol: int):
    gj = json.loads((mp / name).read_text(encoding="utf-8"))
    return [shape(f["geometry"]).simplify(tol, preserve_topology=True) for f in gj["features"]]


def paths(gs, proj) -> str:
    d = []
    for g in gs:
        for p in (g.geoms if g.geom_type == "MultiPolygon" else [g]):
            for ring in (p.exterior, *p.interiors):
                d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in (proj(c[0], c[1]) for c in ring.coords)) + "Z")
    return "".join(d)


kel, kec = geoms("kelurahan.geojson", 0.0003), geoms("kecamatan.geojson", 0.0002)
minx, miny, maxx, maxy = unary_union(kec).bounds
kx = 111.320 * math.cos(math.radians((miny + maxy) / 2))
ky = 110.574
W = 300.0
s = W / ((maxx - minx) * kx)
H = (maxy - miny) * ky * s
proj = lambda x, y: ((x - minx) * kx * s, (maxy - y) * ky * s)

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" role="img">'
    f'<path d="{paths(kec, proj)}" fill="rgba(79,70,229,.10)" stroke="#4f46e5" stroke-width="1.1" stroke-linejoin="round"/>'
    f'<path d="{paths(kel, proj)}" fill="none" stroke="#8ea0c9" stroke-width=".5" stroke-linejoin="round"/>'
    f"</svg>"
)
(mp / "thumb.svg").write_text(svg, encoding="utf-8")

print(f"highlights.json: luas_total={out['luas_total']} km2, kelurahan={out['n_kelurahan']}, "
      f"kecamatan={out['n_kecamatan']}, periode={out['periode']}, version={out['version']}")
print(f"thumb.svg: {len(svg) // 1024} KB ({W:.0f}x{H:.0f})")
