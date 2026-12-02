import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../components/Icon";
import Markdown from "../components/Markdown";
import { CONTENT_BASE, MAP_BASE, API_BASE, useJson } from "../lib/api";
import { answer, type Answer } from "../lib/faq";
import type { Contact, FaqItem, Manifest, Topic } from "../lib/types";

export default function Konsultasi() {
  const faq = useJson<FaqItem[]>(`${CONTENT_BASE}/faq.json`);
  const contact = useJson<Contact>(`${CONTENT_BASE}/contact.json`);
  const man = useJson<Manifest>(`${MAP_BASE}/manifest.json`);
  const topics = useJson<{ topik: Topic[] }>(`${CONTENT_BASE}/topics.json`);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Answer | null>(null);
  const [ai, setAi] = useState<{ state: "idle" | "loading" | "ok" | "fallback"; text: string; truncated?: boolean }>({ state: "idle", text: "" });
  const seq = useRef(0);

  const docs = useMemo<FaqItem[]>(() => [
    ...(faq.data ?? []),
    ...(man.data?.indicators ?? []).map((i) => ({
      q: i.name,
      a: i.definition + (i.unit ? ` Satuan: ${i.unit}.` : ""),
      source: i.source || "Metadata indikator",
    })),
  ], [faq.data, man.data]);

  const ask = (text: string) => {
    setQ(text);
    const local = answer(text, docs, topics.data?.topik ?? []);
    setRes(local);
    if (!text.trim()) { setAi({ state: "idle", text: "" }); return; }
    const my = ++seq.current;
    setAi({ state: "loading", text: "" });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    fetch(`${API_BASE}/api/v1/konsultasi/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: text }),
      signal: ctrl.signal,
    })
      .then((r) => {
        clearTimeout(timer);
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((j) => { if (my === seq.current) setAi({ state: "ok", text: j.answer ?? "", truncated: !!j.meta?.truncated }); })
      .catch((err) => {
        clearTimeout(timer);
        console.warn("Koneksi AI gagal:", err);
        if (my === seq.current) setAi({ state: "fallback", text: "" });
      });
  };

  // Pertanyaan yang dibawa dari Beranda (#/konsultasi?q=...) dijawab begitu dokumen siap.
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !docs.length || topics.loading) return;
    const from = new URLSearchParams(location.hash.split("?")[1] ?? "").get("q");
    if (from) { sent.current = true; ask(from); }
  }, [docs, topics.loading]);

  const ct = contact.data ?? {};
  const digits = (ct.whatsapp ?? "").replace(/\D/g, "");
  const wa = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(ct.message ?? "")}` : null;

  const [copied, setCopied] = useState(false);

  const copyAnswer = () => {
    if (!ai.text) return;
    navigator.clipboard?.writeText(ai.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const figCard = res?.kind === "number" && res.figure ? (
    <article className="aiFigure">
      <div className="aiFigure__top">
        <span>{res.figure.topic.nama}</span>
        <em className="badge badge--ok">Resmi</em>
      </div>
      <p className="aiFigure__value">{res.figure.figure.nilai}<span>periode {res.figure.figure.periode}</span></p>
      {res.figure.figure.rincian && <p className="aiFigure__detail">{res.figure.figure.rincian}</p>}
      <p className="aiFigure__source">Sumber: {res.figure.figure.url
        ? <a className="link" href={res.figure.figure.url} target="_blank" rel="noopener noreferrer">{res.figure.figure.sumber} <Icon name="external" size={14} /></a>
        : res.figure.figure.sumber}</p>
      <small className="aiFigure__note">Angka resmi BPS tingkat kota/provinsi — angka per sub-SLS hanya dari dataset aplikasi (Peta).</small>
      <div className="chips">
        <a className="chip" href={`#topik?${res.figure.topic.id}`}>Buka topik {res.figure.topic.nama}</a>
        <a className="chip" href="#tabel">Tabel statistik</a>
      </div>
    </article>
  ) : null;

  const POPULAR_QUESTIONS = [
    "Berapa jumlah penduduk Jakarta Timur?",
    "Berapa angka kemiskinan terbaru?",
    "Berapa Tingkat Pengangguran Terbuka (TPT)?",
    "Berapa Indeks Pembangunan Manusia (IPM)?",
    "Kecamatan apa yang paling padat?",
    "Berapa pertumbuhan ekonomi PDRB?",
    "Bagaimana cara berkonsultasi ke BPS?",
  ];

  return (
    <div className="page page--narrow page--konsultasi">
      <section className="aiHero">
        <span className="aiHero__badge"><Icon name="chat" size={14} /> Asisten Statistik BPS</span>
        <h1 className="aiHero__title">Tanya data Jakarta Timur</h1>
        <p className="aiHero__lead">Dapatkan jawaban cepat dari data resmi, indikator, topik, dan publikasi BPS Kota Jakarta Timur.</p>
        <div className="aiHero__meta">
          <span><Icon name="shield" size={14} /> Data resmi</span>
          <span><Icon name="layers" size={14} /> Terhubung ke topik</span>
          <span><Icon name="phone" size={14} /> Bantuan petugas</span>
        </div>
      </section>

      <form className="aiAsk" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <label className="search aiAsk__field">
          <Icon name="search" size={20} />
          <input type="search" enterKeyHint="search" placeholder="Tanya apa saja tentang data Jakarta Timur..." value={q}
            onChange={(e) => { setQ(e.target.value); setRes(null); }} aria-label="Pertanyaan" />
        </label>
        <button className="btn btn--primary aiAsk__submit" type="submit" disabled={ai.state === "loading"}>
          {ai.state !== "loading" && <Icon name="send" size={16} />}
          {ai.state === "loading" ? "Menjawab…" : "Tanya"}
        </button>
      </form>

      {!res && (
        <div className="aiSuggestions">
          <span className="aiSuggestions__label">Contoh pertanyaan</span>
          <div className="chips" aria-label="Contoh pertanyaan">
            {POPULAR_QUESTIONS.map((item) => (
              <button key={item} className="chip" onClick={() => ask(item)}>{item}</button>
            ))}
          </div>
        </div>
      )}

      <div className="aiResults" aria-live="polite">
        {ai.state === "loading" && (
          <div className="aiStatus">
            <span className="spinner" aria-hidden="true" />
            <span className="aiStatus__text">
              <b>Si Lidya sedang membaca basis data</b>
              <small>Menyiapkan jawaban dari sumber resmi BPS…</small>
            </span>
          </div>
        )}
        {ai.state === "ok" && (
          <article className="aiAnswer">
            <header className="aiAnswer__head">
              <span className="aiAnswer__avatar"><Icon name="chat" size={18} /></span>
              <span className="aiAnswer__who">
                <b>Si Lidya</b>
                <small>Powered by Gemini</small>
              </span>
              <button type="button" className="aiCopy" onClick={copyAnswer}>{copied ? "Tersalin" : "Salin"}</button>
            </header>
            <div className="aiAnswer__text"><Markdown text={ai.text} /></div>
            {ai.truncated && <small className="aiAnswer__warn">Jawaban terpotong karena terlalu panjang. Coba pertanyaan yang lebih spesifik.</small>}
            <footer className="aiAnswer__foot">
              <Icon name="shield" size={14} />
              Jawaban disusun dari basis pengetahuan resmi BPS Jakarta Timur.
            </footer>
          </article>
        )}
                {ai.state === "fallback" && (
          <div className="aiNotice aiNotice--warn" role="status">
            <Icon name="alert" size={18} />
            <span>
              <b>AI tidak tersambung</b>
              <small>Server AI ({API_BASE}) tidak dapat dihubungi. Menampilkan jawaban lokal.</small>
            </span>
          </div>
        )}
        {(ai.state === "idle" || ai.state === "fallback") && (
          <div className="aiLocalList">
            {res?.kind === "ok" && (
              <article className="aiLocal">
                <header className="aiLocal__head"><Icon name="info" size={16} /> Jawaban lokal</header>
                <p>{res.best.a}</p>
                <small>Sumber: {res.best.source}</small>
              </article>
            )}
            {res?.kind === "number" && (res.figure ? figCard : (
              <article className="aiLocal">
                <p>Permintaan angka dijawab dari dataset terverifikasi. Buka <a className="link" href="#tabel">Tabel Statistik</a> atau <a className="link" href="#peta">Peta</a>. Angka resmi lintas sektor tersedia di <a className="link" href="#topik">Topik Populer</a>.</p>
              </article>
            ))}
            {res?.kind === "none" && (
              <article className="aiLocal">
                <p>Belum dapat memastikan jawabannya dari sumber yang tersedia. Cek <a className="link" href="#topik">Topik Populer</a> atau hubungi petugas.</p>
                {res.suggestions.length > 0 && <>
                  <small>Mungkin maksud Anda:</small>
                  <div className="chips">{res.suggestions.map((d) => <button key={d.q} className="chip" onClick={() => ask(d.q)}>{d.q}</button>)}</div>
                </>}
              </article>
            )}
            {res?.kind === "empty" && <article className="aiLocal"><p>Tuliskan pertanyaan terlebih dahulu.</p></article>}
          </div>
        )}
      </div>

      <section className="aiContact">
        <span className="aiContact__icon"><Icon name="phone" size={20} /></span>
        <div className="aiContact__body">
          <h2>Butuh bantuan petugas?</h2>
          <p>Tim layanan BPS Jakarta Timur siap membantu pertanyaan statistik dan administrasi.</p>
          {wa ? (
            <>
              <a className="btn btn--wa" href={wa} target="_blank" rel="noopener noreferrer"><Icon name="phone" size={18} /> Hubungi via WhatsApp</a>
              {ct.hours && <small>Jam layanan: {ct.hours}</small>}
            </>
          ) : (
            <>
              <button className="btn" disabled>Kontak petugas belum tersedia</button>
              {import.meta.env.DEV && <small>Isi nomor di public/content/contact.json</small>}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
