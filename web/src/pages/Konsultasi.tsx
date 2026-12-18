import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../components/Icon";
import Markdown from "../components/Markdown";
import { CONTENT_BASE, MAP_BASE, API_BASE, useJson } from "../lib/api";
import { answer, type Answer } from "../lib/faq";
import type { Contact, FaqItem, Manifest, Topic } from "../lib/types";
import whatsappIcon from "../../assets/whatsapp.svg";

type AiState = { state: "idle" | "loading" | "ok" | "fallback"; text: string; truncated?: boolean };
type Turn = { id: number; question: string; local: Answer; ai: AiState };

export default function Konsultasi() {
  const faq = useJson<FaqItem[]>(`${CONTENT_BASE}/faq.json`);
  const contact = useJson<Contact>(`${CONTENT_BASE}/contact.json`);
  const man = useJson<Manifest>(`${MAP_BASE}/manifest.json`);
  const topics = useJson<{ topik: Topic[] }>(`${CONTENT_BASE}/topics.json`);
  const [q, setQ] = useState("");
  const [ai, setAi] = useState<AiState>({ state: "idle", text: "" });
  const [turns, setTurns] = useState<Turn[]>([]);
  const seq = useRef(0);
  const chatEnd = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (turns.length) chatEnd.current?.scrollIntoView({ block: "end" }); }, [turns]);

  const docs = useMemo<FaqItem[]>(() => [
    ...(faq.data ?? []),
    ...(man.data?.indicators ?? []).map((i) => ({
      q: i.name,
      a: i.definition + (i.unit ? ` Satuan: ${i.unit}.` : ""),
      source: i.source || "Metadata indikator",
    })),
  ], [faq.data, man.data]);

  const ask = (text: string) => {
    setQ("");
    if (composer.current) composer.current.style.height = "auto";
    const local = answer(text, docs, topics.data?.topik ?? []);
    if (!text.trim()) { setAi({ state: "idle", text: "" }); return; }
    const my = ++seq.current;
    setTurns((prev) => [...prev.map((t): Turn => t.ai.state === "loading" ? { ...t, ai: { state: "fallback", text: "" } } : t), { id: my, question: text, local, ai: { state: "loading", text: "" } }]);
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
      .then((j) => { if (my === seq.current) {
        const next: AiState = { state: "ok", text: j.answer ?? "", truncated: !!j.meta?.truncated };
        setAi(next);
        setTurns((prev) => prev.map((t) => t.id === my ? { ...t, ai: next } : t));
      } })
      .catch((err) => {
        clearTimeout(timer);
        console.warn("Koneksi AI gagal:", err);
        if (my === seq.current) {
          const next: AiState = { state: "fallback", text: "" };
          setAi(next);
          setTurns((prev) => prev.map((t) => t.id === my ? { ...t, ai: next } : t));
        }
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

  const copyTurn = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const figureCard = (result: Answer | null) => result?.kind === "number" && result.figure ? (
    <article className="aiFigure">
      <div className="aiFigure__top">
        <span>{result.figure.topic.nama}</span>
        <em className="badge badge--ok">Resmi</em>
      </div>
      <p className="aiFigure__value">{result.figure.figure.nilai}<span>periode {result.figure.figure.periode}</span></p>
      {result.figure.figure.rincian && <p className="aiFigure__detail">{result.figure.figure.rincian}</p>}
      <p className="aiFigure__source">Sumber: {result.figure.figure.url
        ? <a className="link" href={result.figure.figure.url} target="_blank" rel="noopener noreferrer">{result.figure.figure.sumber} <Icon name="external" size={14} /></a>
        : result.figure.figure.sumber}</p>
      <small className="aiFigure__note">Angka resmi BPS tingkat kota/provinsi — angka per sub-SLS hanya dari dataset aplikasi (Peta).</small>
      <div className="chips">
        <a className="chip" href={`#topik?${result.figure.topic.id}`}>Buka topik {result.figure.topic.nama}</a>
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
    <div className={`page page--konsultasi aiDesktop${turns.length ? " hasConversation" : ""}`}>
      <div className="aiDesktop__history" aria-live="polite">
        {!turns.length ? <div className="aiDesktop__welcome">
          <span className="aiDesktop__welcomeIcon"><Icon name="messageCircleQuestion" size={42} /></span>
          <h1>Apa yang ingin Anda ketahui?</h1>
          <p>Tanyakan seputar data dan statistik Jakarta Timur.</p>
        </div> : turns.map((turn) => <div className="aiDesktop__turn" key={turn.id}>
          <div className="aiDesktop__user"><span>Anda</span><p>{turn.question}</p></div>
          <div className="aiDesktop__reply">
            <div className="aiDesktop__replyLabel"><span className="aiDesktop__avatar"><Icon name="messageCircleQuestion" size={15} /></span><b>Si Lidya</b></div>
            {turn.ai.state === "loading" && <div className="aiDesktop__status"><span className="spinner" aria-hidden="true" /> Menyiapkan jawaban…</div>}
            {turn.ai.state === "ok" && <>
              <div className="aiDesktop__answer"><Markdown text={turn.ai.text} /></div>
              {turn.ai.truncated && <small className="aiAnswer__warn">Jawaban terpotong karena terlalu panjang. Coba pertanyaan yang lebih spesifik.</small>}
              <button className="aiDesktop__copy" type="button" onClick={() => copyTurn(turn.ai.text)}>{copied ? "Tersalin" : "Salin jawaban"}</button>
            </>}
            {turn.ai.state === "fallback" && <>
              <p className="aiDesktop__fallback">AI tidak tersambung. Berikut jawaban dari data yang tersedia di aplikasi.</p>
              {turn.local.kind === "ok" && <><p>{turn.local.best.a}</p><small>Sumber: {turn.local.best.source}</small></>}
              {turn.local.kind === "number" && (turn.local.figure ? figureCard(turn.local) : <p>Angka yang diminta dapat diperiksa melalui <a href="#tabel">Tabel Statistik</a>, <a href="#peta">Peta</a>, atau <a href="#topik">Topik Populer</a>.</p>)}
              {turn.local.kind === "none" && <><p>Belum dapat memastikan jawabannya dari sumber yang tersedia. Cek <a href="#topik">Topik Populer</a> atau hubungi petugas.</p>{turn.local.suggestions.length > 0 && <div className="aiDesktop__alternatives">{turn.local.suggestions.map((d) => <button type="button" key={d.q} onClick={() => ask(d.q)}>{d.q}</button>)}</div>}</>}
            </>}
          </div>
        </div>)}
        <div ref={chatEnd} />
      </div>

      <form className="aiDesktop__composer" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <textarea ref={composer} value={q} rows={2} placeholder="Tulis pertanyaan Anda..." aria-label="Pertanyaan"
          onChange={(e) => { setQ(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (q.trim() && ai.state !== "loading") ask(q); } }} />
        <button type="submit" aria-label="Kirim pertanyaan" title="Kirim pertanyaan" disabled={!q.trim() || ai.state === "loading"}><Icon name="send" size={19} /></button>
      </form>

      {!turns.length && <div className="aiDesktop__suggestions" aria-label="Contoh pertanyaan">
        <span>Contoh pertanyaan</span>
        <div>{POPULAR_QUESTIONS.slice(0, 4).map((item, index) => <button type="button" key={item} onClick={() => ask(item)}>
          <Icon name={(["users", "wallet", "briefcase", "trending"] as const)[index]} size={18} /><span>{item}</span><Icon name="right" size={16} />
        </button>)}</div>
      </div>}

      <section className="aiDesktop__help">
        <span className="aiDesktop__waIcon"><img src={whatsappIcon} alt="" /></span>
        <div><h2>Butuh bantuan petugas?</h2><p>Belum menemukan jawaban? Konsultasikan langsung dengan petugas BPS.</p></div>
        {wa ? <a href={wa} target="_blank" rel="noopener noreferrer"><img src={whatsappIcon} alt="" /> Hubungi via WhatsApp</a>
          : <span className="aiDesktop__noContact">Kontak petugas belum tersedia</span>}
      </section>
    </div>
  );

}
