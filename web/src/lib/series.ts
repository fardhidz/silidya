import type { SeriesIndicator, SeriesPoint } from "./types";

export function filterIndicators(list: SeriesIndicator[], q: string): SeriesIndicator[] {
  const tokens = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return list;
  return list.filter((i) => {
    const hay = `${i.name} ${i.keywords} ${i.category} ${i.region}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

/** Format ringkas untuk sumbu chart: 3,09 jt / 697,5 rb / 84,8. */
export function fmtAxis(v: number): string {
  const id = (n: number, d: number) => n.toLocaleString("id-ID", { maximumFractionDigits: d });
  if (Math.abs(v) >= 1e6) return `${id(v / 1e6, 2)} jt`;
  if (Math.abs(v) >= 1e3) return `${id(v / 1e3, 1)} rb`;
  return id(v, 2);
}

export const seriesDecimals = (unit: string): number => (unit === "jiwa" ? 0 : 2);

/** Perubahan vs tahun sebelumnya: satuan % dibaca sebagai poin, lainnya persen relatif. */
export function deltaLabel(cur: SeriesPoint, prev: SeriesPoint | undefined, unit: string): string {
  if (!prev || prev.value === 0) return "";
  const diff = cur.value - prev.value;
  const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "–";
  const mag = unit === "%" ? `${fmtAxis(Math.abs(diff))} poin` : `${fmtAxis((Math.abs(diff) / prev.value) * 100)}%`;
  return `${arrow} ${mag} vs ${prev.year}`;
}