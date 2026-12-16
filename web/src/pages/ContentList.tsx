import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon";
import CompactSelect from "../components/CompactSelect";
import EditorialPage, { useEditorialDesktop } from "../components/EditorialPage";
import { Empty, ErrorState, Loading } from "../components/State";
import { CONTENT_BASE, useJson } from "../lib/api";
import { fmtDate } from "../lib/format";
import type { ContentItem } from "../lib/types";

const PAGE_SIZE = 10;
const CATALOG_LINKS = [
  { href: "https://jaktimkota.bps.go.id/id/publication", label: "Semua publikasi kota" },
  { href: "https://jaktimkota.bps.go.id/id/press-release", label: "Rilis statistik kota" },
  { href: "https://jakarta.bps.go.id/id/press-release", label: "Rilis statistik DKI Jakarta" },
  { href: "https://www.bps.go.id/id/statistics-table", label: "Tabel & indikator nasional (BPS)" },
];

function PublicationCard({ item }: { item: ContentItem }) {
  const [expanded, setExpanded] = useState(false);
  const longSummary = item.summary.length > 170;
  const [, category, number] = item.type.match(/^(.*?)\s*·\s*No\.\s*(.+)$/) ?? [];
  return (
    <article className="publicationItem">
      <div className="publicationItem__icon"><Icon name="book" size={24} /></div>
      <div className="publicationItem__content">
        <div className="publicationItem__meta"><span>{category ?? item.type}</span>{item.date && <time dateTime={item.date}>{fmtDate(item.date)}</time>}</div>
        <h2>{item.title}</h2>
        <p className={expanded ? "publicationItem__summary is-expanded" : "publicationItem__summary"}>{item.summary}</p>
        {longSummary && <button className="publicationItem__more" type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>{expanded ? "Ringkas" : "Baca ringkasan lengkap"}</button>}
        {number && <small className="publicationItem__number">No. publikasi {number}</small>}
        {item.url ? <a className="publicationItem__link" href={item.url} target="_blank" rel="noopener noreferrer">Lihat Publikasi <Icon name="external" size={16} /></a> : <span className="muted">Tautan belum tersedia</span>}
      </div>
    </article>
  );
}

function NewsItem({ item }: { item: ContentItem }) {
  const date = item.date ? new Date(`${item.date}T00:00:00`) : null;
  const validDate = date && !Number.isNaN(date.getTime());
  const content = <>
    <time className="newsFeed__date" dateTime={item.date}>
      <b>{validDate ? date.getDate() : "–"}</b>
      <span>{validDate ? new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric" }).format(date) : ""}</span>
    </time>
    <span className="newsFeed__copy"><small>{item.type}</small><strong>{item.title}</strong><span>{item.summary}</span></span>
    {item.url && <Icon name="external" size={19} />}
  </>;
  return item.url
    ? <a className="newsFeed__item" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`${item.title}, buka tautan sumber`}>{content}</a>
    : <div className="newsFeed__item">{content}</div>;
}

export default function ContentList({ file, title }: { file: "news" | "publications"; title: string }) {
  const { data, error, loading, reload } = useJson<ContentItem[]>(`${CONTENT_BASE}/${file}.json`);
  const desktop = useEditorialDesktop();
  const isPub = file === "publications";
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [page, setPage] = useState(1);
  const dq = useDeferredValue(q).trim().toLowerCase();
  const cats = useMemo(() => [...new Set((data ?? []).map((i) => i.cat).filter((c): c is string => !!c))], [data]);
  const items = useMemo(() => (data ?? []).filter((i) => {
    if (!isPub && i.sample) return false;
    if (cat !== "all" && i.cat !== cat) return false;
    return !dq || `${i.title} ${i.summary} ${i.type}`.toLowerCase().includes(dq);
  }), [data, desktop, isPub, dq, cat]);
  useEffect(() => { setPage(1); if (desktop) document.getElementById("main")?.scrollTo(0, 0); }, [dq, cat, desktop]);
  const pageCount = Math.ceil(items.length / PAGE_SIZE);
  const visible = desktop && isPub ? items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : items;
  const heading = !isPub ? "Berita & Rilis" : title;

  return (
    <EditorialPage kind={isPub ? "publications" : "news"} title={heading}
      description={isPub ? "Publikasi dari situs resmi BPS Kota Jakarta Timur dan BPS Provinsi DKI Jakarta. Dokumen dibuka di sumber penerbit." : undefined}>
      {isPub && <p className="page-note editorialPage__mobileNote">Seluruh tautan menuju publikasi resmi di website BPS Kota Administrasi Jakarta Timur / BPS Provinsi DKI Jakarta. Aplikasi tidak menyimpan atau mengunggah berkas dokumen.</p>}
      <div className="editorialTools">
        <label className="search"><Icon name="search" size={20} /><input type="search" enterKeyHint="search" placeholder="Cari judul atau ringkasan…" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Cari ${title.toLowerCase()}`} /></label>
        {isPub && cats.length > 1 && <div className="pubFilter"><CompactSelect ariaLabel="Saring kelompok publikasi" value={cat} onChange={setCat} options={[{ value: "all", label: `Semua kelompok (${(data ?? []).length})` }, ...cats.map((c) => ({ value: c, label: c }))]} /></div>}
      </div>
      {desktop && !loading && !error && <p className="editorialResults" role="status">{items.length} {isPub ? "publikasi" : "berita"} ditemukan</p>}

      {loading && !data ? <Loading rows={3} label="Memuat…" />
        : error ? <ErrorState error={error} onRetry={reload} />
        : !items.length ? <Empty>{dq || cat !== "all" ? "Tidak ada hasil yang cocok." : `Belum ada ${title.toLowerCase()}.`}</Empty>
        : isPub
          ? <div className="publicationGrid">{visible.map((i) => <PublicationCard item={i} key={i.id} />)}</div>
          : <div className="newsFeed">{visible.map((i) => <NewsItem item={i} key={i.id} />)}</div>
        }

      {desktop && isPub && pageCount > 1 && <nav className="editorialPagination" aria-label="Halaman publikasi">
        <button type="button" onClick={() => { setPage(Math.max(1, page - 1)); document.getElementById("main")?.scrollTo(0, 0); }} disabled={page === 1}>Sebelumnya</button>
        <span>Halaman {page} dari {pageCount}</span>
        <button type="button" onClick={() => { setPage(Math.min(pageCount, page + 1)); document.getElementById("main")?.scrollTo(0, 0); }} disabled={page === pageCount}>Berikutnya</button>
      </nav>}

      {isPub && <div className="pubCatalog"><b>Katalog & rilis resmi lainnya</b><div className="chips">{CATALOG_LINKS.map((l) => <a key={l.href} className="chip" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} <Icon name="external" size={14} /></a>)}</div></div>}
    </EditorialPage>
  );
}
