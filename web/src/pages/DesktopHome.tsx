import { useEffect, useState } from "react";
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
  { image: tmiiPhoto, alt: "Foto danau kepulauan Taman Mini Indonesia Indah dari kereta gantung" },
  { image: velodromePhoto, alt: "Foto Jakarta International Velodrome di Rawamangun" },
  { image: jatinegaraPhoto, alt: "Foto rel dan peron Stasiun Jatinegara dengan panorama perkotaan" },
  { image: satelliteImage, alt: "Citra satelit Sentinel-2 kawasan Jakarta Timur dan sekitarnya" },
  { image: thematicMap, alt: "Peta tematik batas SLS Jakarta Timur berdasarkan data geospasial aplikasi" },
  { image: cityHallPhoto, alt: "Foto panorama Kantor Wali Kota Jakarta Timur dan kawasan sekitarnya" },
];

function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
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

  return <div className="civicHero__art" aria-label="Ilustrasi Si Lidya" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="civicCarousel__slides">{slides.map((slide, index) => <img key={slide.image} className={index === active ? "is-active" : ""} src={slide.image} alt={index === active ? slide.alt : ""} aria-hidden={index !== active} />)}</div>
    <div className="civicCarousel__controls" aria-label="Kontrol ilustrasi">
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
    { label: "Jumlah Penduduk (jiwa)", icon: "users" as IconName, category: "penduduk", ...find("penduduk") },
    { label: "Tingkat Pengangguran", icon: "briefcase" as IconName, category: "ketenagakerjaan", ...find("tpt") },
    { label: "Penduduk Miskin (P0)", icon: "wallet" as IconName, category: "kemiskinan", ...find("miskin_pct") },
    { label: "Luas Wilayah", icon: "mapPin" as IconName, category: "wilayah", value: "185,53 km²", meta: "Data wilayah resmi" },
    { label: "Kecamatan / Kelurahan", icon: "map" as IconName, category: "wilayah", value: highlights ? `${highlights.n_kecamatan} / ${highlights.n_kelurahan}` : "—", meta: highlights?.periode ?? "Data wilayah" },
  ];
  const popular = [{ label: "Penduduk", category: "penduduk" }, { label: "Kemiskinan", category: "kemiskinan" }, { label: "Pengangguran", category: "ketenagakerjaan" }, { label: "Inflasi", category: "inflasi" }, { label: "Peta Wilayah", category: "wilayah" }];
  const submit = (value: string) => { if (value.trim()) onAsk(value.trim()); };
  return <div className="civicHome">
    <div className="civicOverview">
    <section className="civicHero" aria-labelledby="civic-title">
      <div className="civicHero__copy">
        <p className="civicEyebrow"><span /> PORTAL STATISTIK JAKARTA TIMUR</p>
        <h1 id="civic-title">Data Jakarta Timur<br />untuk <em>Semua</em></h1>
        <p className="civicHero__lead">Akses data, publikasi, peta, dan informasi statistik resmi BPS Kota Jakarta Timur secara cepat, mudah, dan terpercaya.</p>
        <form className="civicSearch" onSubmit={(event) => { event.preventDefault(); submit(query); }}>
          <Icon name="search" size={20} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tanyakan data atau indikator..." aria-label="Tanyakan data atau indikator ke Si Lidya" />
          <button type="submit">Tanya AI <Icon name="right" size={16} /></button>
        </form>
        <div className="civicPopular"><span>Populer:</span>{popular.map(({ label, category }) => <button type="button" data-category={category} key={label} onClick={() => label === "Peta Wilayah" ? location.hash = "#peta" : submit(`Jelaskan data ${label.toLowerCase()} Jakarta Timur terbaru`)}>{label}</button>)}</div>
      </div>
      <HeroCarousel />
    </section>

    <section className="civicStats" aria-label="Ringkasan statistik Jakarta Timur">
      {stats.map((stat) => <div className="civicStat" data-category={stat.category} key={stat.label}><Icon name={stat.icon} size={24} /><strong>{stat.value}</strong><span>{stat.label}</span><small>{stat.meta}</small></div>)}
    </section>
    </div>

    <div className="civicEditorial">
      <section aria-labelledby="civic-topics-title"><div className="civicSectionHead"><div><span className="civicKicker">TEMUKAN WAWASAN</span><h2 id="civic-topics-title">Topik statistik utama</h2></div><a href="#topik">Lihat semua topik <Icon name="right" size={16} /></a></div><div className="civicTopicGrid">{topics.slice(0, 5).map((topic, index) => <a href={`#topik?${topic.id}`} className="civicTopic" data-category={topic.id} key={topic.id}><Icon name={topicIcons[index]} size={25} /><b>{topic.nama}</b><Icon name="right" size={17} /></a>)}</div></section>
      <section aria-labelledby="civic-news-title"><div className="civicSectionHead"><div><span className="civicKicker">KABAR BPS</span><h2 id="civic-news-title">Berita & rilis terbaru</h2></div><a href="#berita">Lihat semua <Icon name="right" size={16} /></a></div><div className="civicNews">{news.slice(0, 3).map((item) => { const date = dateParts(item.date); return <a key={item.id} href={item.url || "#berita"} target={item.url ? "_blank" : undefined} rel={item.url ? "noopener noreferrer" : undefined}><time dateTime={item.date} className="civicNews__date"><strong>{date.day}</strong><span>{date.month}</span><small>{date.year}</small></time><span className="civicNews__text"><small>{item.type}</small><b>{item.title}</b></span><Icon name={item.url ? "external" : "right"} size={17} /></a>; })}</div></section>
    </div>
  </div>;
}
