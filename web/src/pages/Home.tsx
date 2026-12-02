import { useState } from "react";
import Icon, { type IconName } from "../components/Icon";
import { CONTENT_BASE, MAP_BASE, useJson } from "../lib/api";
import { fmtInt } from "../lib/format";
import type { ContentItem, FaqItem, Highlights, Manifest, TopicsFile } from "../lib/types";

const ask = (text: string) => { location.hash = `#/konsultasi?q=${encodeURIComponent(text)}`; };

const TOPIC_ICONS: Record<string, IconName> = {
  penduduk: "users",
  kemiskinan: "wallet",
  ketenagakerjaan: "briefcase",
  inflasi: "trending",
  wilayah: "mapPin",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const shortDate = (iso: string) => {
  if (!iso) return { day: "", month: "" };
  const [, m, d] = iso.split("-").map(Number);
  return { day: Number.isFinite(d) ? String(d) : iso, month: MONTHS[(m ?? 0) - 1] ?? "" };
};

export default function Home() {
  const { data: man } = useJson<Manifest>(`${MAP_BASE}/manifest.json`);
  const { data: faq } = useJson<FaqItem[]>(`${CONTENT_BASE}/faq.json`);
  const { data: news } = useJson<ContentItem[]>(`${CONTENT_BASE}/news.json`);
  const { data: hl } = useJson<Highlights>(`${CONTENT_BASE}/highlights.json`);
  const { data: tp } = useJson<TopicsFile>(`${CONTENT_BASE}/topics.json`);
  const [q, setQ] = useState("");

  const popularQuestions = [
    { label: "Jumlah Penduduk", q: "Berapa jumlah penduduk Kota Jakarta Timur terbaru?" },
    { label: "Angka Kemiskinan", q: "Berapa angka kemiskinan di Kota Jakarta Timur?" },
    { label: "Tingkat Pengangguran", q: "Berapa Tingkat Pengangguran Terbuka (TPT) di Jakarta Timur?" },
    { label: "Indeks IPM", q: "Berapa Indeks Pembangunan Manusia (IPM) Jakarta Timur?" },
    { label: "Pertumbuhan Ekonomi", q: "Berapa laju pertumbuhan ekonomi (PDRB) Jakarta Timur?" },
    { label: "Kecamatan Terpadat", q: "Kecamatan apa yang memiliki penduduk terbanyak di Jakarta Timur?" },
  ];

  const example = faq?.[0] ?? {
    q: "Berapa jumlah penduduk Kota Jakarta Timur terbaru?",
    a: "Penduduk Kota Jakarta Timur 2024 sekitar 3,2–3,3 juta jiwa (3.230.417 menurut Renstra; 3.254.977 menurut Databoks/BPS). Data 2025 belum tersedia.",
    source: "BPS / Renstra Kota Jakarta Timur 2025-2029"
  };
  const latest = (news ?? []).slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 3);
  const topics = tp?.topik ?? [];

  const heroStats = [
    { value: "185,53 km²" /* luas resmi (KB v2); luas_total poligon = 188,0 hanya untuk peta */, label: "Luas wilayah" },
    { value: man ? fmtInt(man.n_subsls) : "…", label: "Sub-SLS terpetakan" },
    { value: hl ? `${hl.n_kelurahan} / ${hl.n_kecamatan}` : "…", label: "Kelurahan / Kecamatan" },
  ];

  const quickLinks: { href: string; icon: IconName; title: string; desc: string; tone: string }[] = [
    { href: "#publikasi", icon: "book", title: "Publikasi", desc: "Tautan resmi BPS", tone: "blue" },
    { href: "#peta", icon: "map", title: "Peta Statistik", desc: man ? `${fmtInt(man.n_subsls)} sub-SLS` : "Wilayah tematik", tone: "cyan" },
    { href: "#tabel", icon: "table", title: "Tabel Data", desc: "Tren, tabel & CSV", tone: "green" },
    { href: "#topik", icon: "layers", title: "Topik Populer", desc: topics.length ? `${topics.length} topik utama` : "Topik data utama", tone: "violet" },
    { href: "#berita", icon: "news", title: "Berita & Rilis", desc: latest.length ? `${latest.length} terbaru` : "Kabar BPS", tone: "amber" },
    { href: "#konsultasi", icon: "chat", title: "Tanya AI", desc: "Asisten statistik", tone: "rose" },
  ];

  return (
    <div className="page page--home">
      <section className="homeHero" aria-labelledby="home-title">
        <div className="homeHero__bg" aria-hidden="true"><i /><i /><i /></div>
        <div className="homeHero__content">
          <div className="homeHero__top">
            <span className="homeHero__badge"><Icon name="shield" size={14} /> Data Resmi BPS</span>
          </div>

          <h1 id="home-title">Statistik Jakarta Timur <span>dalam satu tempat.</span></h1>
          <p className="homeHero__lead">
            Jelajahi data kependudukan, kemiskinan, ketenagakerjaan, inflasi, peta wilayah, dan publikasi resmi BPS Kota Jakarta Timur.
          </p>

          <form className="heroAsk" onSubmit={(e) => { e.preventDefault(); if (q.trim()) ask(q.trim()); }}>
            <Icon name="search" size={20} />
            <input type="search" enterKeyHint="go" placeholder="Tanya: Berapa jumlah penduduk Jakarta Timur?" value={q}
              onChange={(e) => setQ(e.target.value)} aria-label="Pertanyaan konsultasi" />
            <button className="btn btn--primary" type="submit"><Icon name="send" size={16} /> Tanya AI</button>
          </form>

          <div className="heroTopics" aria-label="Pertanyaan populer">
            {popularQuestions.map((s) => (
              <button key={s.label} type="button" onClick={() => ask(s.q)}>{s.label}</button>
            ))}
          </div>

          <div className="heroStats">
            {heroStats.map((s) => (
              <div className="heroStat" key={s.label}>
                <b>{s.value}</b>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {example && (
        <button type="button" className="aiPreview" onClick={() => ask(example.q)}>
          <span className="aiPreview__icon"><Icon name="chat" size={20} /></span>
          <span className="aiPreview__body">
            <span className="aiPreview__label">Contoh jawaban AI</span>
            <b>{example.q}</b>
            <span className="aiPreview__answer">{example.a.length > 120 ? `${example.a.slice(0, 120)}…` : example.a}</span>
            <small className="aiPreview__source">Sumber: {example.source}</small>
          </span>
          <span className="aiPreview__cta">Coba<Icon name="right" size={16} /></span>
        </button>
      )}

      <section className="homeSection" aria-labelledby="explore-title">
        <div className="homeSection__head">
          <div>
            <p className="homeKicker">Jelajahi data</p>
            <h2 id="explore-title" className="homeSection__title">Akses cepat</h2>
          </div>
        </div>
        <div className="quickGrid">
          {quickLinks.map((item) => (
            <a className={`quickCard quickCard--${item.tone}`} href={item.href} key={item.title}>
              <span className="quickCard__icon"><Icon name={item.icon} size={19} /></span>
              <span className="quickCard__body">
                <b>{item.title}</b>
                <small>{item.desc}</small>
              </span>
              <Icon name="right" size={16} />
            </a>
          ))}
        </div>
      </section>

      {topics.length > 0 && (
        <section className="homeSection" aria-labelledby="topics-title">
          <div className="homeSection__head">
            <div>
              <p className="homeKicker">Yang paling dicari</p>
              <h2 id="topics-title" className="homeSection__title">Topik statistik utama</h2>
            </div>
            <a className="homeMore" href="#topik">Lihat semua</a>
          </div>
          <div className="topicGrid">
            {topics.map((t) => {
              const fig = t.angka[0];
              return (
                <a className="topicCard" href={`#topik?${t.id}`} key={t.id}>
                  <span className="topicCard__top">
                    <span className="topicCard__icon"><Icon name={TOPIC_ICONS[t.id] ?? "layers"} size={18} /></span>
                    <b>{t.nama}</b>
                    <Icon name="right" size={17} />
                  </span>
                  <span className="topicCard__desc">{t.ringkas}</span>
                  {fig && (
                    <span className="topicCard__metric">
                      <b>{fig.nilai}</b>
                      <small>{fig.label} · {fig.periode}</small>
                    </span>
                  )}
                </a>
              );
            })}
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <section className="homeSection" aria-labelledby="news-title">
          <div className="homeSection__head">
            <div>
              <p className="homeKicker">Kabar terbaru</p>
              <h2 id="news-title" className="homeSection__title">Berita & rilis</h2>
            </div>
            <a className="homeMore" href="#berita">Semua berita</a>
          </div>
          <div className="newsList">
            {latest.map((n) => {
              const d = shortDate(n.date);
              return (
                <a className="newsCard" href="#berita" key={n.id}>
                  <span className="newsCard__date"><b>{d.day}</b><small>{d.month}</small></span>
                  <span className="newsCard__body">
                    <span className="newsCard__meta">
                      {n.type}
                      {n.sample && <em className="badge">contoh</em>}
                    </span>
                    <b>{n.title}</b>
                    {n.summary && <span>{n.summary}</span>}
                  </span>
                  <Icon name="right" size={18} />
                </a>
              );
            })}
          </div>
        </section>
      )}

      <div className="linkrow">
        <a className="link" href="#publikasi"><Icon name="book" size={15} /> Semua Publikasi</a>
        <a className="link" href="#berita"><Icon name="news" size={15} /> Berita Resmi</a>
        <a className="link" href="#konsultasi"><Icon name="phone" size={15} /> Layanan PST / WhatsApp</a>
      </div>

      <p className="notice">
        <Icon name="info" size={18} />
        <span>Setiap data resmi memiliki sumber, periode, dan definisi baku menurut standar Satu Data Indonesia (SDI).</span>
      </p>
    </div>
  );
}
