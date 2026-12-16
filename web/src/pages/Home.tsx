import { CONTENT_BASE, useJson } from "../lib/api";
import type { ContentItem, Highlights, TopicsFile } from "../lib/types";
import type { SeriesFile } from "../lib/types";
import DesktopHome from "./DesktopHome";

const ask = (text: string) => { location.hash = `#/konsultasi?q=${encodeURIComponent(text)}`; };

export default function Home() {
  const { data: news } = useJson<ContentItem[]>(`${CONTENT_BASE}/news.json`);
  const { data: highlights } = useJson<Highlights>(`${CONTENT_BASE}/highlights.json`);
  const { data: topics } = useJson<TopicsFile>(`${CONTENT_BASE}/topics.json`);
  const { data: series } = useJson<SeriesFile>(`${import.meta.env.BASE_URL}data/series.json`);
  const latest = (news ?? []).filter((item) => !item.sample).slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 3);

  return <DesktopHome series={series} highlights={highlights} topics={topics?.topik ?? []} news={latest} onAsk={ask} />;
}
