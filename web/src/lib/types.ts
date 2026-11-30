export type Indicator = {
  code: string;
  name: string;
  unit: string;
  type: string;
  decimals: string;
  source: string;
  period: string;
  definition: string;
  palette: string;
  normalize?: string;
  version: string;
  n: number;
};

export type Manifest = { n_sls: number; n_subsls: number; indicators: Indicator[] };

/** idsubsls -> [nama SLS, kelurahan, kecamatan, idsls] */
export type SlsIndex = Record<string, [string, string, string, string]>;

export type ValuesFile = { code: string; version: string; values: Record<string, number | null> };

export type ContentItem = {
  id: string;
  title: string;
  date: string;
  type: string;
  summary: string;
  url?: string;
  cat?: string;
  sample?: boolean;
};

export type FaqItem = { q: string; a: string; source: string };

export type Contact = { whatsapp?: string; hours?: string; message?: string };

/** Angka ringkas beranda — hasil hitung tools/build_highlights.py dari data peta. */
export type Highlights = {
  periode: string;
  version: string;
  luas_total: number;
  n_kelurahan: number;
  n_kecamatan: number;
  kecamatan: { nama: string; luas: number }[];
};

export type TopicFigure = {
  label: string;
  nilai: string;
  rincian?: string;
  periode: string;
  sumber: string;
  url?: string;
};

/** Topik data paling dicari (public/content/topics.json) — angka resmi BPS bertaut sumber. */
export type Topic = {
  id: string;
  nama: string;
  ringkas: string;
  definisi: string;
  kunci: string[];
  angka: TopicFigure[];
  di_mana: string;
  tautan: { label: string; url: string }[];
  aplikasi: { label: string; hash: string }[];
  tanya: string[];
};

export type TopicsFile = { diperbarui: string; catatan: string; topik: Topic[] };

/** Indikator tahunan dari database SQLite (tools/build_series.py) — public/data/series.json. */
export type SeriesPoint = {
  year: number;
  value: number;
  status: "resmi" | "sekunder" | "lampiran" | "dummy";
  source: string;
  source_url: string;
};

export type SeriesIndicator = {
  code: string;
  name: string;
  unit: string;
  category: string;
  region: string;
  definition: string;
  keywords: string;
  series: SeriesPoint[];
};

export type SeriesFile = { generated: string; indicators: SeriesIndicator[] };

/** Agregasi atribut peta per kecamatan (tools/build_kecamatan.py) — public/data/kecamatan.json. */
export type KecamatanRow = {
  nama: string;
  n_kelurahan: number;
  n_sls: number;
  n_subsls: number;
  luas_km2: number;
  kekompakan: number;
  non_rt_pct: number;
};

export type KecamatanFile = { periode: string; sumber: string; kecamatan: KecamatanRow[] };
