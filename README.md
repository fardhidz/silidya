# Si Lidya 2.0 — monorepo v0.3
- `web/` React + TypeScript (strict) + Vite, PWA, siap dibungkus APK dengan Capacitor 8. Halaman: Beranda, Konsultasi, Tabel, Peta, Berita, Publikasi.
- `backend/` FastAPI + PostgreSQL/PostGIS/pgvector (docker-compose), disclosure control, Statistics Query API.
- `docs/AUDIT.md` — hasil telaah kode, perbaikan, dan sisa pekerjaan.

## Menjalankan (web)
```bash
cd web && npm install
npm run dev          # http://localhost:5173
npm test             # unit test (klasifikasi peta, mesin FAQ)
npm run build        # typecheck + build PWA
```

## Membangun APK (Android)
Prasyarat: Node ≥ 22, JDK 21, Android Studio (SDK 36).
```bash
cd web
npm install
npm run cap:add                              # sekali saja → membuat folder android/
npx @capacitor/assets generate --android     # ikon adaptif + splash dari web/assets/
npm run cap:sync                             # build mode "native" (tanpa service worker) + cap sync
npm run cap:open                             # Android Studio → Build > Build APK(s) / Generate Signed Bundle
# atau CLI:  cd android && ./gradlew assembleDebug   → android/app/build/outputs/apk/debug/app-debug.apk
```
Setiap mengubah kode web: jalankan `npm run cap:sync` lagi.
Catatan APK: data peta (±8,4 MB) ikut dibundel sehingga peta bekerja offline; tombol **Unduh CSV** di APK membuka lembar “Bagikan” Android (WebView tidak mendukung unduhan blob).

## Menambah variabel peta/tabel
Isi `web/data/values/<x>.csv` (idsubsls,value) + 1 baris di `web/data/indicators.csv`, lalu `npm run data` (butuh `data/3172_sls_2026.geojson` dan `pip install shapely`; di Windows pakai `python` bila `python3` tak ada). Skrip juga membangun ulang layer kelurahan & kecamatan (dissolve poligon SLS). Kolom: code,name,unit,type,decimals,source,period,definition,palette,min_cell,normalize,file. Contoh: `kepadatan,Kepadatan penduduk,jiwa/km²,count,0,SP2020,2020,"Penduduk per km²",1,5,per_km2,penduduk.csv`
**Indikator bertipe `count` wajib memiliki `min_cell`** (skrip berhenti jika kosong).
Satuan data = **sub-SLS** (`idsubsls`, 9.782 poligon); satu SLS (`idsls`, 8.143) dapat terdiri beberapa poligon terpisah.

## Variabel lingkungan (web)
`VITE_BASEMAP_TILES` (URL tiles raster, mis. `https://…/{z}/{x}/{y}.png`), `VITE_BASEMAP_ATTRIBUTION` (wajib bila basemap dipakai), `VITE_MAP_DATA_BASE` (ganti sumber data peta).

## Status jujur
Frontend memakai data statis (manifest/values JSON) dan belum tersambung ke backend. Belum ada: admin/CMS & auth, RAG LLM, migrasi Alembic, pipeline satelit, build iOS. Konten berita/publikasi/FAQ/WA adalah contoh. `min_cell`, izin layer SLS, dan basemap harus diputuskan pemilik layanan.
