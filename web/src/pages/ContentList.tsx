import { useDeferredValue, useMemo, useState } from "react";
import Icon from "../components/Icon";
import CompactSelect from "../components/CompactSelect";
import { Empty, ErrorState, Loading } from "../components/State";
import { CONTENT_BASE, useJson } from "../lib/api";
import { fmtDate } from "../lib/format";
import type { ContentItem } from "../lib/types";

/** Daftar katalog resmi di bagian bawah halaman publikasi. */
const CATALOG_LINKS = [
  { href: "https://jaktimkota.bps.go.id/id/publication", label: "Semua publikasi kota" },
  { href: "https://jaktimkota.bps.go.id/id/press-release", label: "Rilis statistik kota" },
  { href: "https://jakarta.bps.go.id/id/press-release", label: "Rilis statistik DKI Jakarta" },
  { href: "https://www.bps.go.id/id/statistics-table", label: "Tabel & indikator nasional (BPS)" },
];

export default function ContentList({ file, title }: { file: "news" | "publications"; title: string }) {
  const { data, error, loading, reload } = useJson<ContentItem[]>(`${CONTENT_BASE}/${file}.json`);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const dq = useDeferredValue(q).trim().toLowerCase();

  const items = useMemo(() => (data ?? []).filter((i) => {
    if (cat !== "all" && i.cat !== cat) return false;
    return !dq || `${i.title} ${i.summary} ${i.type}`.toLowerCase().includes(dq);
  }), [data, dq, cat]);

  // kategori mengikuti isi data, urut kemunculan pertama (data sudah tersusun per kelompok)
  const cats = useMemo(() => [...new Set((data ?? []).map((i) => i.cat).filter((c): c is string => !!c))], [data]);
  const isPub = file === "publications";

  return (
    <div className="page">
      <h1 className="page-title">{title}</h1>
      {isPub && (
        <p className="page-note">
          Seluruh tautan menuju publikasi resmi di website BPS Kota Administrasi Jakarta Timur / BPS Provinsi DKI Jakarta.
          Aplikasi tidak menyimpan atau mengunggah berkas dokumen.
        </p>
      )}

      <label className="search">
        <Icon name="search" size={20} />
        <input type="search" enterKeyHint="search" placeholder="Cari judul atau ringkasan…" value={q}
          onChange={(e) => setQ(e.target.value)} aria-label={`Cari ${title.toLowerCase()}`} />
      </label>

      {isPub && cats.length > 1 && (
        <div className="pubFilter">
          <CompactSelect
            ariaLabel="Saring kelompok publikasi"
            value={cat}
            onChange={setCat}
            options={[{ value: "all", label: `Semua kelompok (${(data ?? []).length})` }, ...cats.map((c) => ({ value: c, label: c }))]}
          />
        </div>
      )}

      {loading && !data ? <Loading rows={3} label="Memuat…" />
        : error ? <ErrorState error={error} onRetry={reload} />
        : !items.length ? <Empty>{dq || cat !== "all" ? "Tidak ada hasil yang cocok." : `Belum ada ${title.toLowerCase()}.`}</Empty>
        : <div className="cards">
          {items.map((i) => (
            <article className="card" key={i.id}>
              <div className="card__meta">
                <span>{i.type}</span>
                {i.date && <><span aria-hidden="true">·</span><time dateTime={i.date}>{fmtDate(i.date)}</time></>}
                {i.sample && <span className="badge">contoh</span>}
              </div>
              <h3>{i.title}</h3>
              <p>{i.summary}</p>
              <div className="card__actions">
                {i.url
                  ? <a className="btn btn--primary" href={i.url} target="_blank" rel="noopener noreferrer"><Icon name="external" size={18} /> Sumber resmi</a>
                  : <span className="muted">Tautan belum tersedia</span>}
              </div>
            </article>
          ))}
        </div>}

      {isPub && (
        <div className="pubCatalog">
          <b>Katalog & rilis resmi lainnya</b>
          <div className="chips">
            {CATALOG_LINKS.map((l) => (
              <a key={l.href} className="chip" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} <Icon name="external" size={14} /></a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
