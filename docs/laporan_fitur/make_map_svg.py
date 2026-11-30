# Render peta choropleth SVG dari dataset aplikasi (identik dengan klasifikasi app).
import json, math, pathlib

root = pathlib.Path(__file__).resolve().parent.parent.parent / "web" / "public" / "map"
out = pathlib.Path(__file__).resolve().parent / "shots"
sls = json.loads((root / "sls.geojson").read_text(encoding="utf-8"))
vals = json.loads((root / "values" / "luas_km2.json").read_text(encoding="utf-8"))["values"]

PALETTES = [
    ["#eef7f4", "#9fd3c7", "#3b9dac", "#2a5d9f", "#14234f"],
]
def hex2rgb(h): return [int(h[i:i+2], 16) for i in (1, 3, 5)]
def ramp(pal, n):
    s = PALETTES[pal]
    cols = []
    for k in range(n):
        x = 0.5 * (len(s) - 1) if n == 1 else (k / (n - 1)) * (len(s) - 1)
        i = min(len(s) - 2, int(x)); u = x - i
        a, b = hex2rgb(s[i]), hex2rgb(s[i + 1])
        cols.append("#%02x%02x%02x" % tuple(round(a[j] + (b[j] - a[j]) * u) for j in range(3)))
    return cols

v = sorted(x for x in (vals.get(f["properties"]["uid"]) for f in sls["features"]) if isinstance(x, (int, float)))
n = 6
bs = sorted({v[math.floor(i / n * len(v))] for i in range(1, n)} - {v[0]})
cols = ramp(0, len(bs) + 1)
NA = "#c3ccd9"

def color(x):
    if not isinstance(x, (int, float)): return NA
    for i, b in enumerate(bs):
        if x < b: return cols[i]
    return cols[-1]

W, H, PAD = 1160, 800, 20
lons = []; lats = []
def walk_coords(g):
    c = g["coordinates"]
    stack = [c]
    while stack:
        a = stack.pop()
        if a and isinstance(a[0], list): stack.extend(a)
        elif a: lons.append(a[0]); lats.append(a[1])
for f in sls["features"]: walk_coords(f["geometry"])
lon0, lon1, lat0, lat1 = min(lons), max(lons), min(lats), max(lats)
k = math.cos(math.radians((lat0 + lat1) / 2))
sc = min((W - 2 * PAD) / ((lon1 - lon0) * k), (H - 2 * PAD) / (lat1 - lat0))
ox, oy = (W - (lon1 - lon0) * k * sc) / 2, (H - (lat1 - lat0) * sc) / 2
def proj(x, y): return (ox + (x - lon0) * k * sc, oy + (lat1 - y) * sc)

def rings(g):
    gs = g["coordinates"]
    if g["type"] == "Polygon": gs = [gs]
    for poly in gs:
        for ring in poly:
            yield ring

parts = []
for f in sls["features"]:
    uid = f["properties"]["uid"]
    d = []
    for ring in rings(f["geometry"]):
        pts = [proj(x, y) for x, y in ring]
        d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    parts.append(f'<path fill="{color(vals.get(uid))}" d="{" ".join(d)}"/>')

kec = json.loads((root / "kecamatan.geojson").read_text(encoding="utf-8"))
lines = []
for f in kec["features"]:
    d = []
    for ring in rings(f["geometry"]):
        pts = [proj(x, y) for x, y in ring]
        d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    lines.append(f'<path fill="none" stroke="#12203b" stroke-width="1.6" d="{" ".join(d)}"/>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
       f'<rect width="{W}" height="{H}" fill="#dfe7f1"/>'
       f'<g fill-rule="evenodd">{"".join(parts)}</g>'
       f'<g>{"".join(lines)}</g></svg>')
(out / "peta_choropleth.svg").write_text(svg, encoding="utf-8")

fmt = lambda x: f"{x:.3f}".replace(".", ",")
legend = [f"&lt; {fmt(bs[0])}"] + [f"{fmt(bs[i-1])} – {fmt(bs[i])}" for i in range(1, len(bs))] + [f"≥ {fmt(bs[-1])}"]
(out / "choropleth_meta.json").write_text(json.dumps({"legend": legend, "colors": cols}, ensure_ascii=False), encoding="utf-8")
print("OK", len(parts), "poligon;", len(bs), "batas")
