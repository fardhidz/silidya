import { useEffect } from "react";
import Icon from "../components/Icon";
import { Empty, ErrorState, Loading } from "../components/State";
import { CONTENT_BASE, useJson } from "../lib/api";
import type { TopicsFile } from "../lib/types";

const ask = (text: string) => { location.hash = `#/konsultasi?q=${encodeURIComponent(text)}`; };

export default function Topik() {
  const { data, error, loading, reload } = useJson<TopicsFile>(`${CONTENT_BASE}/topics.json`);
  const topics = data?.topik ?? [];

  useEffect(() => {
    const id = location.hash.split("?")[1];
    if (id && data) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [data]);

  return (
    <div className="page">
      <h1 className="page-title">Topik Populer</h1>
      <p className="meta">Materi yang paling sering dicari pengguna data BPS — definisi resmi, angka bersumber, dan tempat resmi penerbitnya.</p>

      {loading && !data ? <Loading rows={4} label="Memuat topik…" />
        : error ? <ErrorState error={error} onRetry={reload} />
        : !topics.length ? <Empty>Belum ada topik.</Empty>
        : <>
          {data?.catatan && <p className="notice"><Icon name="info" size={18} /><span>{data.catatan}</span></p>}
          {topics.map((t) => (
            <section className="topik" id={t.id} key={t.id}>
              <h2>{t.nama}</h2>
              <p className="topik__lead">{t.ringkas}</p>
              <p className="topik__def">{t.definisi}</p>
              <div className="figs">
                {t.angka.map((f) => (
                  <article className="fig" key={f.label}>
                    <small>{f.label}</small>
                    <b className="fig__v">{f.nilai}</b>
                    <span className="fig__p">periode {f.periode}</span>
                    {f.rincian && <p>{f.rincian}</p>}
                    <p className="fig__s">Sumber: {f.url
                      ? <a className="link" href={f.url} target="_blank" rel="noopener noreferrer">{f.sumber} <Icon name="external" size={14} /></a>
                      : f.sumber}</p>
                  </article>
                ))}
              </div>
              <p className="topik__where"><Icon name="book" size={16} /> {t.di_mana}</p>
              <div className="linkrow">
                {t.tautan.map((l) => <a className="link" key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label} <Icon name="external" size={14} /></a>)}
                {t.aplikasi.map((l) => <a className="link" key={l.hash} href={`#${l.hash}`}>{l.label} <Icon name="right" size={14} /></a>)}
              </div>
              <div className="chips" aria-label={`Pertanyaan seputar ${t.nama}`}>
                {t.tanya.map((s) => <button className="chip" key={s} onClick={() => ask(s)}>{s}</button>)}
              </div>
            </section>
          ))}
        </>}
    </div>
  );
}
