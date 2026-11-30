import type { FaqItem, Topic, TopicFigure } from "./types";

const STOP = new Set(("apa itu yang dan atau dengan untuk dari pada adalah ini dalam akan bisa dapat saya kami kita tolong " +
  "mohon jelaskan artinya arti maksud definisi pengertian apakah bagaimana").split(" "));

export const tokenize = (s: string): string[] => s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
const content = (s: string): string[] => tokenize(s).filter((t) => !STOP.has(t));

/** Pertanyaan yang meminta ANGKA tidak dijawab dari teks; arahkan ke dataset terverifikasi. */
export const asksForNumber = (q: string): boolean => /\d|berapa|jumlah|angka|persen|total|rata-rata|rerata/i.test(q);

export type FigureMatch = { topic: Topic; figure: TopicFigure };

export type Answer =
  | { kind: "empty" }
  | { kind: "number"; figure?: FigureMatch }
  | { kind: "ok"; best: FaqItem }
  | { kind: "none"; suggestions: FaqItem[] };

function score(queryTokens: string[], doc: FaqItem): number {
  // Judul pertanyaan berbobot lebih tinggi daripada isi jawaban.
  const inQ = new Set(content(doc.q)), inA = new Set(content(doc.a));
  let s = 0;
  for (const t of queryTokens) s += inQ.has(t) ? 1 : inA.has(t) ? 0.6 : 0;
  return s / queryTokens.length;
}

/** Pertanyaan angka yang cocok topik resmi (penduduk/kemiskinan/inflasi/…) dijawab dengan angka bersumber. */
function matchFigure(qTokens: string[], topics: Topic[]): FigureMatch | undefined {
  let best: { topic: Topic; hits: number } | undefined;
  for (const topic of topics) {
    const keySet = new Set(topic.kunci.flatMap((k) => tokenize(k)));
    const hits = qTokens.filter((t) => keySet.has(t)).length;
    if (hits && (!best || hits > best.hits)) best = { topic, hits };
  }
  if (!best) return undefined;
  const figures = best.topic.angka;
  let pick = figures[0];
  let bestOverlap = -1;
  for (const f of figures) {
    const label = new Set(content(f.label));
    const ov = qTokens.filter((t) => label.has(t)).length;
    if (ov > bestOverlap) { bestOverlap = ov; pick = f; }
  }
  return { topic: best.topic, figure: pick };
}

export function answer(question: string, docs: FaqItem[], topics: Topic[] = []): Answer {
  const q = content(question);
  if (!tokenize(question).length) return { kind: "empty" };
  if (asksForNumber(question)) {
    const figure = matchFigure(q, topics);
    return figure ? { kind: "number", figure } : { kind: "number" };
  }
  const ranked = q.length
    ? docs.map((d) => ({ d, s: score(q, d) })).sort((a, b) => b.s - a.s)
    : [];
  if (ranked[0] && ranked[0].s >= 0.6) return { kind: "ok", best: ranked[0].d };
  return { kind: "none", suggestions: ranked.filter((r) => r.s >= 0.3).slice(0, 3).map((r) => r.d) };
}
