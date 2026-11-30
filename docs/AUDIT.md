# Audit & perbaikan — Si Lidya 2.0 (v0.2 → v0.3)

## A. Alur proses yang ditelusuri
`index.html → main.tsx → App (router hash)` → halaman:
- **Beranda** ← `manifest.json`
- **Tabel** ← `manifest.json` + `sls_index.json` + `values/<kode>.json?v=<versi>` → filter/urut/halaman → ekspor CSV + metadata
- **Peta** ← `manifest.json` + `sls.geojson` (+ kelurahan/kecamatan) → `feature-state` per SLS → ekspresi `step` warna → legenda
- **Konsultasi** ← `faq.json` + `contact.json` + metadata indikator → pencocokan token → jawaban / arahan ke Tabel/Peta / WhatsApp
- **Berita/Publikasi** ← `content/*.json`
Data dibangun `tools/build_map_data.py` (HTML sumber → GeoJSON + nilai per indikator + versi hash).

## B. Temuan fungsional & perbaikan
| # | Temuan | Perbaikan |
|---|---|---|
| 1 | `fetch` tanpa cek status/galat/loading; kegagalan = layar kosong | `lib/api.ts`: cek HTTP, pesan Indonesia (offline vs server), cache promise, tombol “Coba lagi”, `ErrorBoundary` |
| 2 | Tabel: sempat menampilkan nilai indikator LAMA berlabel indikator baru; crash bila kode indikator tak ada | `useJson` hanya mengembalikan data yang cocok dengan URL; fallback ke indikator pertama |
| 3 | Urutan menaruh baris kosong di awal saat ascending | Nilai kosong selalu di akhir; tie-break stabil per ID |
| 4 | Unduh CSV tidak berfungsi di WebView Android (blob:) | `lib/native.ts`: di APK tulis ke cache + Share sheet; web tetap unduhan biasa. Teks CSV dilindungi dari formula-injection |
| 5 | Peta: race condition saat ganti indikator cepat | token permintaan; hasil usang dibuang |
| 6 | Peta: klik di area kosong tidak menghapus pilihan; tak ada sorotan; tak ada pencarian SLS | sorotan halo, tombol tutup, pencarian SLS/kelurahan/ID + zoom, tombol “lihat seluruh wilayah” |
| 7 | Klasifikasi: kelas pertama kosong pada data biner; legenda “< –” bila data konstan | `breaks()` membuang batas ≤ minimum; legenda kasus 1 kelas; unit test |
| 8 | Peta: `key` legenda duplikat; rotasi tak sengaja di layar sentuh; WebGL tak ada → crash | key indeks; rotasi dimatikan; pesan galat + coba lagi |
| 9 | Konsultasi: stopword ikut dihitung (“apa itu …” cocok palsu); tak ada saran | stopword, bobot judul vs isi, saran “Mungkin maksud Anda”, chip contoh, form submit (tombol Go di keyboard) |
| 10 | Teks developer (“public/content/contact.json”) tampil ke pengguna | hanya tampil pada mode DEV |
| 11 | `strict:false`, `any` di mana-mana | TypeScript `strict` + tipe domain; kode dipecah (lib/components/pages/features) |
| 12 | MapLibre (±800 KB) dimuat di semua halaman | `React.lazy` hanya saat halaman Peta dibuka |

## C. Temuan tampilan/APK & perbaikan
- Navigasi atas membungkus 2–3 baris di ponsel → **tab bawah** (ponsel) / tab atas (desktop & landscape pendek).
- Tata letak peta mobile rusak (`60vh` di dalam `height:100%`) → peta penuh + **lembar bawah** (legenda ringkas, buka untuk kontrol); panel samping di layar lebar.
- Bug CSS: kelas `maplibregl-map` menimpa `position:absolute` → tinggi peta 0 (ditemukan saat uji).
- Safe-area: hanya atas → kini 4 sisi, memakai `--safe-area-inset-*` yang disuntik Capacitor 8 + cadangan `env()`.
- `100vh` → `100dvh`; input 16 px; target sentuh ≥ 44 px; tabel → kartu di ponsel; `overscroll`, tap-highlight, reduced-motion.
- Dark mode lengkap (termasuk latar peta); `theme-color` terang/gelap; layar pembuka tanpa kilat putih.
- Ikon PNG (192/512/maskable/apple-touch) + aset Capacitor (`web/assets/`: ikon adaptif, splash terang/gelap). Logo berbasis path (tak bergantung font).
- `build:native`: tanpa service worker di APK (hindari cache usang). PWA: precache, `cleanupOutdatedCaches`, batas umur cache.
- `capacitor.config.json`: `androidScheme: https`, `SystemBars`, warna latar. Dependensi Capacitor kini ada di `package.json`.

## D. Backend & data
- `published_at DESC` menaruh NULL **di atas** pada PostgreSQL → versi tak ber-tanggal bisa terpilih sebagai “terbaru”; kini `nulls_last()`.
- CORS belum mengizinkan origin APK (`https://localhost`, `capacitor://localhost`) → ditambahkan.
- `request_id` di body hanya teks placeholder → memakai ID sebenarnya.
- Tabel tak dibuat otomatis → `create_all` hanya pada `APP_ENV=development` (produksi: Alembic).
- Batas ukuran input query; Dockerfile non-root + healthcheck; Postgres hanya di 127.0.0.1; `depends_on` menunggu DB sehat; `pytest.ini` agar `pytest` jalan dari folder backend; +5 tes API.
- `build_map_data.py`: indikator `count` tanpa `min_cell` kini **gagal** (sebelumnya angka kecil diterbitkan tanpa penekanan).

## E. Yang diuji dan yang belum
Diuji: typecheck strict, 12 unit test web, 10 tes backend, build web & native, `cap add/sync android`, tangkapan layar Chromium pada 320/360/412 px, landscape, tablet, desktop (tanpa overflow horizontal, tanpa galat konsol), seleksi & pencarian peta.
**Belum diuji (butuh perangkat/SDK Android):** kompilasi APK, perilaku Share sheet, SystemBars/edge-to-edge nyata, performa render 8.143 poligon di ponsel kelas bawah.

## F. Saran lanjutan
1. Uji APK di ≥ 2 perangkat (Android 10 & 14+; RAM 3–4 GB) — bila peta berat, sederhanakan geometri (`tolerance`) atau pakai vector tiles (tippecanoe/PMTiles).
2. Putuskan `min_cell`, izin layer SLS, dan basemap (hak guna tiles).
3. Sambungkan frontend ke API (`/api/v1/...`) + migrasi Alembic + autentikasi admin/CMS.
4. Secondary suppression (komplementer) belum ada di disclosure control; atur oleh data steward.
5. Unit `luas_km2` perlu diverifikasi (nilai tertinggi tampil 3,18 km² untuk satu RT) terhadap sumber geometri.
