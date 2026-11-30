export type Method = "quantile" | "equal";

export const PALETTES: string[][] = [
  ["#eef7f4", "#9fd3c7", "#3b9dac", "#2a5d9f", "#14234f"],
  ["#fff3d6", "#fdbb6a", "#ef6c39", "#b3262f", "#4b0f3a"],
  ["#f3f9d9", "#b7de8a", "#4fae6a", "#1c7a5a", "#0b3b44"],
  ["#fcfdbf", "#fd9567", "#d3436e", "#721f81", "#150b3a"],
];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function ramp(p: number, n: number): string[] {
  const s = PALETTES[((p % PALETTES.length) + PALETTES.length) % PALETTES.length];
  return Array.from({ length: n }, (_, k) => {
    const x = n === 1 ? 0.5 * (s.length - 1) : (k / (n - 1)) * (s.length - 1);
    const i = Math.min(s.length - 2, Math.floor(x)), u = x - i;
    const a = hex(s[i]), b = hex(s[i + 1]);
    return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * u)).join(",")})`;
  });
}

/**
 * Batas kelas dihitung dari nilai per SLS UNIK (bukan per poligon).
 * Batas yang sama dengan nilai minimum dibuang agar tidak ada kelas pertama yang kosong
 * (mis. indikator biner 0/1 dengan kuantil).
 */
export function breaks(values: number[], method: Method, n: number): number[] {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return [];
  const out = new Set<number>();
  for (let i = 1; i < n; i++) {
    out.add(method === "quantile" ? v[Math.floor((i / n) * v.length)] : v[0] + ((v[v.length - 1] - v[0]) * i) / n);
  }
  const b = [...out].filter((x) => x > v[0]).sort((a, z) => a - z);
  // Data sangat miring (mis. 0/1 dengan 98% nol): semua batas kuantil jatuh di minimum dan terbuang.
  // Pakai nilai terkecil di atas minimum sebagai satu-satunya batas agar kelas minoritas tetap tampil.
  if (!b.length && v[v.length - 1] > v[0]) b.push(v.find((x) => x > v[0])!);
  return b;
}
