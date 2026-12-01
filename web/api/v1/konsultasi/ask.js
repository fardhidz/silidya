// Vercel Serverless Function — pengganti POST /api/v1/konsultasi/ask (FastAPI).
// Kunci Gemini dibaca dari Environment Variable GEMINI_API_KEY (server-side saja).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SYSTEM_PROMPT =
  "Anda Si Lidya, asisten konsultasi statistik BPS Kota Jakarta Timur. " +
  "Jawab dalam Bahasa Indonesia, ringkas, maksimal tiga paragraf pendek. " +
  "KONTEKS DATA terdiri dari PENGETAHUAN DASAR (basis pengetahuan utama dari publikasi BPS) " +
  "dan data aplikasi; ikuti aturan menjawab yang tercantum di dalamnya. " +
  "Untuk angka, gunakan HANYA nilai yang tercantum pada KONTEKS DATA; sebutkan periode dan sumbernya. " +
  "Bila ada perbedaan angka, utamakan PENGETAHUAN DASAR. " +
  "Angka bertanda '~' atau berupa rentang adalah perkiraan — sampaikan sebagai perkiraan, bukan angka resmi. " +
  "Bila angka yang diminta tidak ada dalam konteks, katakan belum tersedia dan arahkan ke menu " +
  "Tabel Statistik, Topik Populer, website BPS Jakarta Timur, layanan PST, atau petugas layanan " +
  "— jangan mengarang angka. " +
  "Definisi dan metode boleh dijelaskan sesuai konteks atau konsep resmi statistik BPS.";

const root = process.cwd();
const readText = (...p) => readFileSync(join(root, ...p), "utf-8");
const readJson = (...p) => JSON.parse(readText(...p));

let cached = null;
function grounding() {
  if (cached) return cached;
  const chunks = [];
  try { chunks.push("PENGETAHUAN DASAR (sumber utama):\n" + readText("api", "_data", "pengetahuan_dasar.txt")); } catch {}
  try {
    const topics = readJson("public", "content", "topics.json");
    for (const t of topics.topik ?? []) {
      const figs = (t.angka ?? []).map((f) => `${f.label}: ${f.nilai} (periode ${f.periode}, sumber ${f.sumber})`).join("; ");
      chunks.push(`- ${t.nama}: ${t.ringkas} | ${figs}`);
    }
  } catch {}
  try {
    for (const f of readJson("public", "content", "faq.json")) chunks.push(`- T: ${f.q} J: ${f.a} (sumber ${f.source})`);
  } catch {}
  try {
    const series = readJson("public", "data", "series.json");
    for (const i of series.indicators ?? []) {
      const pts = i.series.map((p) => `${p.year}: ${p.value} ${i.unit} [${p.status}]`).join("; ");
      chunks.push(`- ${i.name} (${i.region}): ${pts}`);
    }
  } catch {}
  cached = chunks.join("\n").slice(0, 16000);
  return cached;
}

// Origin yang boleh memanggil fungsi ini dari browser/WebView (selain domain situs sendiri).
const ALLOWED_ORIGINS = [
  "https://silidya.vercel.app", // web produksi
  "https://localhost",          // APK Android (Capacitor, androidScheme=https)
  "http://localhost",           // jika androidScheme diubah ke http
  "capacitor://localhost",      // iOS
  "https://bps3172.github.io",  // GitHub Pages (hapus jika tidak dipakai)
];

// Pembatas laju sederhana per IP (best-effort: memori per instance serverless, bukan jaminan).
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > MAX_PER_WINDOW;
}

const fail = (res, status, code, message) =>
  res.status(status).json({ error: { code, message, details: [] } });

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (req.method === "OPTIONS") return res.status(204).end(); // preflight

  const ip = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || "unknown";
  if (req.method === "POST" && limited(ip)) {
    res.setHeader("Retry-After", "60");
    return fail(res, 429, "RATE_LIMITED", "Terlalu banyak permintaan. Coba lagi sebentar lagi.");
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(res, 405, "METHOD_NOT_ALLOWED", "Gunakan metode POST.");
  }
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (question.length < 3 || question.length > 500) {
    return fail(res, 422, "INVALID_REQUEST", "Pertanyaan harus 3–500 karakter.");
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail(res, 503, "AI_NOT_CONFIGURED", "API Gemini belum dikonfigurasi di server.");
  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: "user", parts: [{ text: `KONTEKS DATA:\n${grounding()}\n\nPERTANYAAN: ${question}` }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
  };

  let r;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    return fail(res, 502, "AI_UNREACHABLE", "Server tidak dapat menghubungi Gemini.");
  }
  if (!r.ok) return fail(res, 502, "AI_UPSTREAM", `Gemini menolak permintaan (HTTP ${r.status}).`);

  let text = "";
  try {
    const j = await r.json();
    text = (j.candidates[0].content.parts ?? []).map((p) => p.text ?? "").join("").trim();
  } catch {}
  if (!text) return fail(res, 502, "AI_EMPTY", "Gemini tidak mengembalikan jawaban.");
  return res.status(200).json({ answer: text, model });
}
