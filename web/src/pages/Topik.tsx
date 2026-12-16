import { useEffect, useState } from "react";
import EditorialPage, { useEditorialDesktop } from "../components/EditorialPage";
import Icon, { type IconName } from "../components/Icon";
import { Empty, ErrorState, Loading } from "../components/State";
import { CONTENT_BASE, useJson } from "../lib/api";
import type { Topic, TopicsFile } from "../lib/types";

const ask = (text: string) => { location.hash = `#/konsultasi?q=${encodeURIComponent(text)}`; };
const topicIcons: Record<string, IconName> = {
  penduduk: "users", kemiskinan: "wallet", ketenagakerjaan: "briefcase", inflasi: "trending", wilayah: "mapPin",
};
const hashTopic = () => decodeURIComponent(location.hash.split("?")[1]?.split("&")[0] ?? "");

function TopicContent({ topic, desktop }: { topic: Topic; desktop: boolean }) {
  return <section className="topik" id={topic.id}>
    <h2>{topic.nama}</h2>
    <p className="topik__lead">{topic.ringkas}</p>
    <h3 className="topicSectionTitle topicSectionTitle--definition">Definisi dan metodologi</h3>
    <p className="topik__def">{topic.definisi}</p>
    <div className="figs">{topic.angka.map((f) => <article className="fig" key={f.label}>
      <small>{f.label}</small><b className="fig__v">{f.nilai}</b>
      <span className="fig__p">periode {f.periode}</span>
      {f.rincian && <p>{f.rincian}</p>}
      <p className="fig__s">Sumber: {f.url ? <a className="link" href={f.url} target="_blank" rel="noopener noreferrer">{f.sumber} <Icon name="external" size={14} /></a> : f.sumber}</p>
    </article>)}</div>
    <h3 className="topicSectionTitle topicSectionTitle--references">Sumber dan referensi</h3>
    <p className="topik__where"><Icon name="book" size={16} /> {topic.di_mana}</p>
    <div className="linkrow">{topic.tautan.map((l) => <a className="link" key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label} <Icon name="external" size={14} /></a>)}
      {topic.aplikasi.map((l) => <a className="link" key={l.hash} href={`#${l.hash}`}>{l.label} <Icon name="right" size={14} /></a>)}</div>
    <h3 className="topicSectionTitle topicSectionTitle--questions">Pertanyaan terkait</h3>
    <div className="chips" aria-label={`Pertanyaan seputar ${topic.nama}`}>{topic.tanya.map((s) => <button className="chip" key={s} onClick={() => ask(s)}>{desktop && <Icon name="chat" size={15} />}{s}</button>)}</div>
  </section>;
}

export default function Topik() {
  const { data, error, loading, reload } = useJson<TopicsFile>(`${CONTENT_BASE}/topics.json`);
  const desktop = useEditorialDesktop();
  const topics = data?.topik ?? [];
  const [selected, setSelected] = useState(hashTopic);

  useEffect(() => {
    const onHash = () => setSelected(hashTopic());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    if (data) {
      document.getElementById("main")?.scrollTo(0, 0);
    }
  }, [data, desktop, selected]);
  const current = topics.find((t) => t.id === selected) ?? topics[0];
  const sourceNote = current?.id === "wilayah"
    ? "Angka wilayah dan sub-SLS pada topik ini dihitung dari dataset geometri aplikasi. Cakupan dan periode tercantum pada tiap indikator; rujukan BPS tersedia di bawah."
    : "Periksa sumber, periode, dan cakupan pada tiap indikator. Sebagian angka mengutip rilis BPS, sedangkan sumber sekunder ditandai pada keterangan indikator; data geometri aplikasi bersatuan sub-SLS.";

  return <EditorialPage kind="topics" title="Topik Populer"
    description="Definisi, angka bersumber, dan rujukan untuk topik statistik yang sering dicari.">
    <p className="meta editorialPage__mobileNote">Materi yang paling sering dicari pengguna data BPS — definisi resmi, angka bersumber, dan tempat resmi penerbitnya.</p>
    {loading && !data ? <Loading rows={4} label="Memuat topik…" />
      : error ? <ErrorState error={error} onRetry={reload} />
      : !topics.length ? <Empty>Belum ada topik.</Empty>
      : <>
        {desktop ? <div className="topicWorkspace" data-topic={current.id}>
          <nav className="topicNav" aria-label="Pilih topik statistik">{topics.map((t) => <button type="button" key={t.id} className={t.id === current.id ? "topicNav__item is-active" : "topicNav__item"}
            aria-current={t.id === current.id ? "page" : undefined}
            onClick={() => { setSelected(t.id); location.hash = `#topik?${t.id}`; }}>
            <Icon name={topicIcons[t.id] ?? "layers"} size={19} /><span>{t.nama}</span><Icon name="right" size={15} />
          </button>)}</nav>
          <div className="topicWorkspace__detail"><TopicContent key={current.id} topic={current} desktop />{data?.catatan && <p className="notice"><Icon name="info" size={18} /><span>{sourceNote}</span></p>}</div>
        </div> : <div className="topicMobile">
          {selected && current ? <>
            <button className="topicMobile__back" type="button" onClick={() => { setSelected(""); location.hash = "#topik"; }}><Icon name="left" size={18} /> Semua topik</button>
            <div className="topicMobile__detail" data-category={current.id}><TopicContent key={current.id} topic={current} desktop={false} /></div>
            {data?.catatan && <p className="notice"><Icon name="info" size={18} /><span>{sourceNote}</span></p>}
          </> : <div className="topicMobile__list">{topics.map((topic) => { const figure = topic.angka[0]; return <button type="button" className="topicMobile__item" data-category={topic.id} key={topic.id} onClick={() => { setSelected(topic.id); location.hash = `#topik?${topic.id}`; }}>
            <Icon name={topicIcons[topic.id] ?? "layers"} size={24} />
            <span><b>{topic.nama}</b>{figure && <small>{figure.label} · {figure.periode}</small>}</span>
            {figure && <strong>{figure.nilai}</strong>}<Icon name="right" size={17} />
          </button>; })}</div>}
        </div>}
      </>}
  </EditorialPage>;
}
