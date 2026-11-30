export const fmtNum = (v: number | null | undefined, decimals: string | number | undefined = 2): string =>
  v == null || !Number.isFinite(v) ? "–" : v.toLocaleString("id-ID", { maximumFractionDigits: Number(decimals) || 0 });

export const fmtInt = (v: number): string => v.toLocaleString("id-ID");

export function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/** Cegah formula-injection saat CSV dibuka di spreadsheet (sel teks yang diawali = + - @). */
export const safeCsvText = (s: string): string => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export const csvCell = (x: unknown): string => `"${String(x).replace(/"/g, '""')}"`;
