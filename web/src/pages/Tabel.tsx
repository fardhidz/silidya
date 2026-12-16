import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon";
import CompactSelect from "../components/CompactSelect";
import TrendChart from "../components/TrendChart";
import { Empty, ErrorState, Loading } from "../components/State";
import { DATA_BASE, useJson } from "../lib/api";
import { csvCell, fmtInt, fmtNum, safeCsvText } from "../lib/format";
import { saveTextFile } from "../lib/native";
import { filterIndicators, seriesDecimals, deltaLabel } from "../lib/series";
import type { KecamatanFile, SeriesFile } from "../lib/types";

export default function Tabel() {
  const [tab, setTab] = useState<"tahunan" | "kecamatan">("tahunan");
  return (
    <div className="page page--tabel">
      <div className="tabelHeading">
      <h1 className="page-title">Tabel Statistik</h1>
      <div className="tabs" role="tablist" aria-label="Jenis tabel">
        <button role="tab" aria-selected={tab === "tahunan"} className={tab === "tahunan" ? "tab active" : "tab"} onClick={() => setTab("tahunan")}>
          Indikator tahunan
        </button>
        <button role="tab" aria-selected={tab === "kecamatan"} className={tab === "kecamatan" ? "tab active" : "tab"} onClick={() => setTab("kecamatan")}>
          Per Kecamatan
        </button>
      </div>
      </div>
      {tab === "tahunan" ? <TabelTahunan /> : <TabelKecamatan />}
    </div>
  );
}

/** Indikator utama BPS per tahun: cari kata kunci -> pilih indikator -> chart tren + tabel + CSV. */
function TabelTahunan() {
  const { data, error, loading, reload } = useJson<SeriesFile>(`${DATA_BASE}/series.json`);
  const [q, setQ] = useState("");
  const [selCode, setSelCode] = useState("");
  const [selYear, setSelYear] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const dq = useDeferredValue(q);

  const matches = useMemo(() => filterIndicators(data?.indicators ?? [], dq), [data, dq]);
  const sel = matches.find((i) => i.code === selCode) ?? matches[0];
  useEffect(() => setSelYear(null), [sel?.code]);
  const selPoint = sel ? sel.series.find((p) => p.year === selYear) ?? sel.series[sel.series.length - 1] : undefined;
  const prevPoint = sel && selPoint ? sel.series[sel.series.indexOf(selPoint) - 1] : undefined;
  const delta = selPoint ? deltaLabel(selPoint, prevPoint, sel.unit) : "";

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  async function exportCsv() {
    if (!sel) return;
    setBusy(true);
    try {
      const meta = [
        `# Indikator: ${sel.name} (${sel.unit})`,
        `# Wilayah: ${sel.region}`,
        `# Definisi: ${sel.definition}`,
        `# Status: resmi = BPS/pemerintah; sekunder = perlu verifikasi`,
        `# Diekstrak: ${new Date().toISOString()}`,
      ];
      const body = [
        "tahun,nilai,satuan,status,sumber,url",
        ...sel.series.map((p) => [p.year, p.value, sel.unit, p.status, safeCsvText(p.source), p.source_url].map(csvCell).join(",")),
      ];
      const res = await saveTextFile(`${sel.code}.csv`, "﻿" + meta.concat(body).join("\n"));
      if (res === "downloaded") setToast("Berkas CSV diunduh.");
    } catch {
      setToast("Gagal menyimpan berkas. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Loading rows={4} label="Memuat indikator…" />;
  if (!data) return <Empty>Belum ada data indikator.</Empty>;

  return (
    <>
      <div className="dyn">
        <aside className="indicatorSidebar" aria-label="Daftar indikator tahunan">
      <label className="search">
        <Icon name="search" size={20} />
        <input type="search" enterKeyHint="search" placeholder="Cari indikator: penduduk, kemiskinan, pengangguran, IPM, PDRB…"
          value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari indikator tahunan" />
      </label>

      {!matches.length ? <Empty>Tidak ada indikator yang cocok dengan kata kunci itu.</Empty> : (
        <>
          <CompactSelect
            className="indpick"
            ariaLabel="Pilih indikator tahunan"
            value={sel?.code ?? matches[0]?.code ?? ""}
            onChange={setSelCode}
            options={matches.map((i) => {
              const last = i.series[i.series.length - 1];
              return {
                value: i.code,
                label: i.name,
                detail: last ? `${last.year}: ${fmtNum(last.value, seriesDecimals(i.unit))} ${i.unit}` : "Tanpa data",
              };
            })}
          />
          <div className="indlist">
            {matches.map((i) => {
              return (
                <button key={i.code} className={sel?.code === i.code ? "ind active" : "ind"}
                  onClick={() => setSelCode(i.code)} aria-pressed={sel?.code === i.code}>
                  <span className="ind__name">{i.name}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
        </aside>

      {sel && !!matches.length && (
            <div className="dyndetail">
              <div className="dyndetail__head">
                <div><h2>{sel.name}</h2><p className="dyndetail__region">{sel.region}</p></div>
                <button className="btn btn--primary btn--csv" onClick={exportCsv} disabled={busy} aria-label={busy ? "Menyiapkan CSV" : "Unduh CSV"}>
                  <Icon name="download" size={18} /> <span className="btn__label">{busy ? "Menyiapkan…" : "Unduh CSV"}</span>
                </button>
              </div>
              <details className="def">
                <summary>Definisi & wilayah <Icon name="down" size={16} /></summary>
                <p>{sel.definition} · Wilayah: {sel.region} · Satuan: {sel.unit}</p>
              </details>
              {selPoint && (
                <div className="statcard">
                  <div className="statcard__top">
                    <span className="statcard__year">{selPoint.year}</span>
                    <span className={selPoint.status === "resmi" ? "badge badge--ok" : "badge"}>{selPoint.status}</span>
                    {delta && <span className="delta">{delta}</span>}
                  </div>
                  <div className="statcard__value">{fmtNum(selPoint.value, seriesDecimals(sel.unit))}<small> {sel.unit}</small></div>
                  {selPoint.source_url
                    ? <a className="link statcard__src" href={selPoint.source_url} target="_blank" rel="noopener noreferrer">{selPoint.source} <Icon name="external" size={14} /></a>
                    : <span className="statcard__src statcard__src--plain">{selPoint.source}</span>}
                </div>
              )}

              <TrendChart points={sel.series} unit={sel.unit} selectedYear={selPoint?.year} onSelect={setSelYear} />
              <p className="trendlegend">
                <span><i className="dot" aria-hidden="true" /> resmi / BPS</span>
                <span><i className="dot dot--dummy" aria-hidden="true" /> sekunder (perlu verifikasi)</span>
              </p>

              <div className="seriesrows">
                <div className="seriesrow seriesrow--head" aria-hidden="true"><span className="seriesrow__year">Tahun</span><span className="seriesrow__status">Status</span><span className="seriesrow__val">Nilai statistik</span></div>
                {[...sel.series].reverse().map((p) => (
                  <button key={p.year} className={`seriesrow${p.year === sel.series[sel.series.length - 1]?.year ? " latest" : ""}${p.year === selPoint?.year ? " active" : ""}`}
                    onClick={() => setSelYear(p.year)} aria-pressed={p.year === selPoint?.year}>
                    <span className="seriesrow__year">{p.year}</span>
                    <i className={p.status === "resmi" ? "dot" : "dot dot--dummy"} aria-hidden="true" />
                    <span className="seriesrow__status">{p.status}</span>
                    <span className="seriesrow__val">{fmtNum(p.value, seriesDecimals(sel.unit))}<small> {sel.unit}</small></span>
                  </button>
                ))}
              </div>

              {sel.series.some((p) => p.status !== "resmi") && (
                <p className="note">
                  <Icon name="info" size={16} />
                  <span>Titik berstatus <b>sekunder</b> masih perlu verifikasi terhadap sumber primer BPS.</span>
                </p>
              )}
            </div>
          )}
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

const pretty = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());

type KecSort = "luas_desc" | "luas_asc" | "nama" | "kompak" | "nonrt";
const KEC_SORTS: { id: KecSort; label: string; key: "nama" | "luas_km2" | "kekompakan" | "non_rt_pct"; desc: boolean }[] = [
  { id: "luas_desc", label: "Luas tertinggi", key: "luas_km2", desc: true },
  { id: "luas_asc", label: "Luas terendah", key: "luas_km2", desc: false },
  { id: "nama", label: "Nama A–Z", key: "nama", desc: false },
  { id: "kompak", label: "Kekompakan tertinggi", key: "kekompakan", desc: true },
  { id: "nonrt", label: "Bukan RT tertinggi", key: "non_rt_pct", desc: true },
];

/** Agregasi atribut peta per kecamatan — granularitas yang dirilis BPS (bukan sub-SLS). */
function TabelKecamatan() {
  const { data, error, loading, reload } = useJson<KecamatanFile>(`${DATA_BASE}/kecamatan.json`);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<KecSort>("luas_desc");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const dq = useDeferredValue(q).trim().toLowerCase();

  const rows = useMemo(() => {
    const s = KEC_SORTS.find((x) => x.id === sort) ?? KEC_SORTS[0];
    return (data?.kecamatan ?? [])
      .filter((k) => !dq || k.nama.toLowerCase().includes(dq))
      .sort((a, b) => {
        const d = s.key === "nama" ? a.nama.localeCompare(b.nama) : a[s.key] - b[s.key];
        return (s.desc ? -d : d) || a.nama.localeCompare(b.nama);
      });
  }, [data, dq, sort]);

  const tot = useMemo(() => {
    const all = data?.kecamatan ?? [];
    return {
      n: all.length,
      kel: all.reduce((s, k) => s + k.n_kelurahan, 0),
      sub: all.reduce((s, k) => s + k.n_subsls, 0),
      luas: all.reduce((s, k) => s + k.luas_km2, 0),
    };
  }, [data]);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);

  async function exportCsv() {
    if (!data) return;
    setBusy(true);
    try {
      const meta = [
        `# Tabel per kecamatan — periode ${data.periode}`,
        `# Sumber: ${data.sumber}`,
        `# Diekstrak: ${new Date().toISOString()}`,
      ];
      const body = [
        "kecamatan,kelurahan,sls,subsls,luas_km2,kekompakan,non_rt_pct",
        ...rows.map((k) => [safeCsvText(k.nama), k.n_kelurahan, k.n_sls, k.n_subsls, k.luas_km2, k.kekompakan, k.non_rt_pct].map(csvCell).join(",")),
      ];
      const res = await saveTextFile("kecamatan.csv", "﻿" + meta.concat(body).join("\n"));
      if (res === "downloaded") setToast("Berkas CSV diunduh.");
    } catch {
      setToast("Gagal menyimpan berkas. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Loading rows={4} label="Memuat tabel kecamatan…" />;
  if (!data) return <Empty>Belum ada data kecamatan.</Empty>;

  return (
    <>
      <div className="kecWorkspace">
      <div className="toolbar toolbar--kec">
        <label className="search search--kec">
          <Icon name="search" size={18} />
          <input
            type="search"
            enterKeyHint="search"
            placeholder="Cari kecamatan di Jakarta Timur…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Cari kecamatan"
          />
        </label>
        <div className="toolbar__actions">
          <CompactSelect
            className="kecSortSelect"
            ariaLabel="Urutkan baris"
            value={sort}
            onChange={(v) => setSort(v as KecSort)}
            menuMinWidth={190}
            options={KEC_SORTS.map((s) => ({ value: s.id, label: `Urut: ${s.label}` }))}
          />
          <button className="btn btn--primary btn--compact" onClick={exportCsv} disabled={busy || !rows.length}>
            <Icon name="download" size={16} /> <span>{busy ? "…" : "Unduh CSV"}</span>
          </button>
        </div>
      </div>

      <div className="kecmeta">
        <Icon name="info" size={15} />
        <span>
          <b>{fmtInt(tot.n)} Kecamatan</b> · {fmtInt(tot.kel)} Kelurahan · {fmtInt(tot.sub)} Sub-SLS · Total Luas {fmtNum(tot.luas, 2)} km²
        </span>
      </div>

      {!rows.length ? <Empty>Tidak ada kecamatan yang cocok dengan kata kunci itu.</Empty> : (
        <>
          <div className="tablewrap keactables">
            <table className="table">
              <thead>
                <tr>
                  <th>Kecamatan</th>
                  <th className="n">Kelurahan</th>
                  <th className="n">SLS</th>
                  <th className="n">Sub-SLS</th>
                  <th className="n">Luas (km²)</th>
                  <th className="n">Kekompakan (0–1)</th>
                  <th className="n">Bukan RT (%)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((k) => (
                  <tr key={k.nama}>
                    <td className="name">{pretty(k.nama)}</td>
                    <td className="n">{k.n_kelurahan}</td>
                    <td className="n">{fmtInt(k.n_sls)}</td>
                    <td className="n">{fmtInt(k.n_subsls)}</td>
                    <td className="n val">{fmtNum(k.luas_km2, 2)}</td>
                    <td className="n val">{fmtNum(k.kekompakan, 2)}</td>
                    <td className="n val">{fmtNum(k.non_rt_pct, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="keccards">
            {rows.map((k) => (
              <div className="keccard" key={k.nama}>
                <div className="keccard__head">
                  <div className="keccard__title">
                    <span className="keccard__pin">📍</span>
                    <h3>Kec. {pretty(k.nama)}</h3>
                  </div>
                  <span className="badge badge--ok">{k.n_kelurahan} Kelurahan</span>
                </div>
                <div className="keccard__grid">
                  <KecTile label="Luas Wilayah" value={fmtNum(k.luas_km2, 2)} unit="km²" />
                  <KecTile label="Jumlah SLS" value={fmtInt(k.n_sls)} />
                  <KecTile label="Sub-SLS" value={fmtInt(k.n_subsls)} />
                  <KecTile label="Kekompakan" value={fmtNum(k.kekompakan, 2)} />
                  <KecTile label="Bukan RT" value={fmtNum(k.non_rt_pct, 1)} unit="%" />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function KecTile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="keccard__tile">
      <span>{label}</span>
      <b>{value}{unit ? <small> {unit}</small> : null}</b>
    </div>
  );
}
