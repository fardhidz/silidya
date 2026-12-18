import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import Icon, { type IconName } from "../components/Icon";
import type { ContentItem, Highlights, SeriesFile, Topic } from "../lib/types";
import tmiiPhoto from "../../assets/carousel/tmii.webp";
import velodromePhoto from "../../assets/carousel/velodrome.webp";
import jatinegaraPhoto from "../../assets/carousel/jatinegara.webp";
import satelliteImage from "../../assets/carousel/satelit-jakarta-timur.webp";
import thematicMap from "../../assets/carousel/peta-tematik-sls.webp";
import cityHallPhoto from "../../assets/carousel/kantor-wali-kota.webp";

type Props = { series?: SeriesFile; highlights?: Highlights; topics: Topic[]; news: ContentItem[]; onAsk: (text: string) => void };
const topicIcons: IconName[] = ["users", "wallet", "briefcase", "trending", "mapPin"];
const slides = [
  { image: velodromePhoto, alt: "Foto Jakarta International Velodrome di Rawamangun", title: "Jakarta International Velodrome", location: "Rawamangun, Jakarta Timur" },
  { image: tmiiPhoto, alt: "Foto danau kepulauan Taman Mini Indonesia Indah dari kereta gantung", title: "Taman Mini Indonesia Indah", location: "Cipayung, Jakarta Timur" },
  { image: jatinegaraPhoto, alt: "Foto rel dan peron Stasiun Jatinegara dengan panorama perkotaan", title: "Stasiun Jatinegara", location: "Jatinegara, Jakarta Timur" },
  { image: satelliteImage, alt: "Citra satelit Sentinel-2 kawasan Jakarta Timur dan sekitarnya", title: "Citra Satelit Jakarta Timur", location: "Jakarta Timur" },
  { image: thematicMap, alt: "Peta tematik batas SLS Jakarta Timur berdasarkan data geospasial aplikasi", title: "Peta Tematik SLS", location: "Jakarta Timur" },
  { image: cityHallPhoto, alt: "Foto panorama Kantor Wali Kota Jakarta Timur dan kawasan sekitarnya", title: "Kantor Wali Kota Jakarta Timur", location: "Cakung, Jakarta Timur" },
];

function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (hovered || focused || paused || reducedMotion) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 2000);
    return () => window.clearInterval(timer);
  }, [hovered, focused, paused, reducedMotion]);
  useEffect(() => {
    if (!controlsOpen) return;
    const timer = window.setTimeout(() => setControlsOpen(false), 4000);
    return () => window.clearTimeout(timer);
  }, [controlsOpen]);

  return <div className={`civicHero__art${controlsOpen ? " is-controls-open" : ""}`} aria-label="Ilustrasi Si Lidya" onMouseEnter={() => { if (matchMedia("(hover: hover)").matches) setHovered(true); }} onMouseLeave={() => setHovered(false)} onFocusCapture={() => { if (matchMedia("(min-width: 1024px)").matches) setFocused(true); }} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="civicCarousel__slides">{slides.map((slide, index) => <img key={slide.image} className={index === active ? "is-active" : ""} src={slide.image} alt={index === active ? slide.alt : ""} aria-hidden={index !== active} loading={index === 0 ? "eager" : "lazy"} />)}</div>
    <div className="civicCarousel__captions" aria-live="polite">{slides.map((slide, index) => <div key={slide.image} className={`civicCarousel__caption${index === active ? " is-active" : ""}`} aria-hidden={index !== active}><strong>{slide.title}</strong><span>{slide.location}</span></div>)}</div>
    <button className="civicCarousel__reveal" type="button" aria-label={controlsOpen ? "Sembunyikan kontrol carousel" : "Tampilkan kontrol carousel"} aria-expanded={controlsOpen} onClick={() => setControlsOpen((open) => !open)} />
    <div className="civicCarousel__controls" aria-label="Kontrol ilustrasi">
      <button className="civicCarousel__step" type="button" aria-label="Gambar sebelumnya" onClick={() => setActive((current) => (current - 1 + slides.length) % slides.length)}><Icon name="left" size={19} /></button>
      <span className="civicCarousel__count">{active + 1} / {slides.length}</span>
      <button className="civicCarousel__step" type="button" aria-label="Gambar berikutnya" onClick={() => setActive((current) => (current + 1) % slides.length)}><Icon name="right" size={19} /></button>
      <div className="civicCarousel__dots" role="group" aria-label="Pilih ilustrasi">{slides.map((slide, index) => <button key={slide.image} type="button" className={index === active ? "is-active" : ""} aria-label={`Tampilkan ilustrasi ${index + 1}: ${slide.alt}`} aria-pressed={index === active} onClick={() => setActive(index)} />)}</div>
      <button className="civicCarousel__pause" type="button" aria-label={paused ? "Lanjutkan carousel" : "Jeda carousel"} title={paused ? "Lanjutkan carousel" : "Jeda carousel"} onClick={() => setPaused((value) => !value)}><Icon name={paused ? "play" : "pause"} size={16} /></button>
    </div>
  </div>;
}

function dateParts(date: string) {
  const [year, month, day] = date.split("-");
  const monthNumber = Number(month);
  const label = monthNumber >= 1 && monthNumber <= 12 ? new Date(2020, monthNumber - 1, 1).toLocaleDateString("id-ID", { month: "short" }) : "";
  return { day: day || "—", month: label, year: year || "" };
}

function displayPeriod(period?: string) {
  if (!period) return "Data wilayah";
  const match = /^(\d{4})_(\d+)$/.exec(period);
  return match ? `${match[1]} · periode ${Number(match[2])}` : period;
}

export default function DesktopHome({ series, highlights, topics, news, onAsk }: Props) {
  const [query, setQuery] = useState("");
  const find = (code: string) => {
    const indicator = series?.indicators.find((item) => item.code === code);
    const point = indicator?.series.at(-1);
    if (!indicator || !point) return { value: "—", meta: "Data belum tersedia" };
    const value = new Intl.NumberFormat("id-ID", { maximumFractionDigits: code === "penduduk" ? 0 : 2 }).format(point.value);
    return { value: `${value}${indicator.unit === "%" ? "%" : ""}`, meta: `${point.year} · ${point.status}` };
  };
  const stats = [
    { label: "Jumlah Penduduk", icon: "users" as IconName, category: "penduduk", ...find("penduduk") },
    { label: "Tingkat Pengangguran Terbuka (TPT)", desktopLabel: "Pengangguran (TPT)", icon: "briefcase" as IconName, category: "ketenagakerjaan", ...find("tpt") },
    { label: "Penduduk Miskin (P0)", icon: "wallet" as IconName, category: "kemiskinan", ...find("miskin_pct") },
    { label: "Luas Wilayah", icon: "mapPin" as IconName, category: "wilayah", value: "185,53 km²", meta: "Data wilayah resmi" },
    { label: "Kecamatan", icon: "map" as IconName, category: "wilayah", value: highlights ? String(highlights.n_kecamatan) : "—", meta: highlights?.periode ?? "Data wilayah", desktopMeta: displayPeriod(highlights?.periode) },
    { label: "Kelurahan", icon: "building" as IconName, category: "wilayah", value: highlights ? String(highlights.n_kelurahan) : "—", meta: highlights?.periode ?? "Data wilayah", desktopMeta: displayPeriod(highlights?.periode) },
  ];
  const popular = [{ label: "Penduduk", category: "penduduk" }, { label: "Kemiskinan", category: "kemiskinan" }, { label: "Pengangguran", category: "ketenagakerjaan" }, { label: "Inflasi", category: "inflasi" }];
  const topicDescriptions: Record<string, string> = { penduduk: "Demografi dan kependudukan", kemiskinan: "Kesejahteraan masyarakat", ketenagakerjaan: "Angkatan kerja dan TPT", inflasi: "Perkembangan harga", wilayah: "Geografi dan kerangka wilayah" };
  const submit = (value: string) => { if (value.trim()) onAsk(value.trim()); };
  return <div className="civicHome">
    <div className="civicOverview">
    <section className="civicHero" aria-labelledby="civic-title">
      <div className="civicHero__copy">
        <p className="civicEyebrow"><span /> PORTAL STATISTIK RESMI BPS</p>
        <h1 id="civic-title">Statistik Jakarta Timur</h1>
        <p className="civicHero__lead">Akses data, indikator, publikasi, dan informasi wilayah secara cepat, terpadu, dan terpercaya.</p>
        <div className="civicHero__actions"><form className="civicSearch" onSubmit={(event) => { event.preventDefault(); submit(query); }}>
          <Icon name="search" size={20} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari data, tabel, publikasi, atau indikator..." aria-label="Cari data, tabel, publikasi, atau indikator dengan Si Lidya" />
          <button type="submit" aria-label="Cari dengan Tanya AI"><Icon name="search" size={20} /></button>
        </form><button className="civicAsk" type="button" onClick={() => submit(query || "Bantu saya mencari data statistik Jakarta Timur")}><Icon name="messageCircleQuestion" size={19} /> Tanya AI</button></div>
        <div className="civicPopular"><span>Pencarian populer:</span>{popular.map(({ label, category }) => <button type="button" data-category={category} key={label} onClick={() => submit(`Jelaskan data ${label.toLowerCase()} Jakarta Timur terbaru`)}>{label}</button>)}</div>
      </div>
      <HeroCarousel />
    </section>
    </div>

    <section className="civicStats" aria-labelledby="civic-stats-title">
      <div className="civicStats__head"><h2 id="civic-stats-title"><BarChart3 size={24} strokeWidth={2} />Indikator Statistik Utama</h2><a href="#tabel">Lihat semua data <Icon name="right" size={17} /></a></div>
      <div className="civicStats__grid">{stats.map((stat) => <div className="civicStat" data-category={stat.category} key={stat.label}><Icon name={stat.icon} size={30} /><strong>{stat.value}</strong><span><span className="civicStat__desktopText">{"desktopLabel" in stat ? stat.desktopLabel : stat.label}</span><span className="civicStat__mobileText">{stat.label}</span></span><small><span className="civicStat__desktopText">{"desktopMeta" in stat ? stat.desktopMeta : stat.meta}</span><span className="civicStat__mobileText">{stat.meta}</span></small></div>)}</div>
    </section>

    <div className="civicEditorial">
      <section aria-labelledby="civic-topics-title"><div className="civicSectionHead"><h2 id="civic-topics-title"><Icon name="layers" size={25} />Jelajahi Statistik</h2><a href="#topik">Lihat semua topik <Icon name="right" size={16} /></a></div><div className="civicTopicGrid">{topics.slice(0, 5).map((topic, index) => <a href={`#topik?${topic.id}`} className="civicTopic" data-category={topic.id} key={topic.id}><Icon name={topicIcons[index]} size={32} /><b>{topic.nama}</b><span>{topicDescriptions[topic.id] || topic.ringkas}</span></a>)}</div></section>
      <section aria-labelledby="civic-news-title"><div className="civicSectionHead"><h2 id="civic-news-title"><Icon name="news" size={25} />Berita &amp; Rilis Terbaru</h2><a href="#berita">Lihat semua berita <Icon name="right" size={16} /></a></div><div className="civicNews">{news.slice(0, 3).map((item) => { const date = dateParts(item.date); return <a key={item.id} href={item.url || "#berita"} target={item.url ? "_blank" : undefined} rel={item.url ? "noopener noreferrer" : undefined}><time dateTime={item.date} className="civicNews__date"><strong>{date.day}</strong><span>{date.month}</span><small>{date.year}</small></time><span className="civicNews__text"><small>{item.type}</small><b>{item.title}</b></span><Icon name={item.url ? "external" : "right"} size={19} /></a>; })}</div></section>
    </div>
  </div>;
}
