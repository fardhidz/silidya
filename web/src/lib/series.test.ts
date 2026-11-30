import { describe, expect, it } from "vitest";
import { deltaLabel, filterIndicators, fmtAxis } from "./series";
import type { SeriesIndicator, SeriesPoint } from "./types";

const ind = (code: string, name: string, keywords: string): SeriesIndicator => ({
  code, name, keywords, unit: "%", category: "Ekonomi", region: "Provinsi DKI Jakarta",
  definition: "", series: [],
});

const list = [
  ind("pdrb", "PDRB Atas Dasar Harga Berlaku", "pdrb ekonomi produk domestik"),
  ind("tpt", "Tingkat Pengangguran Terbuka", "pengangguran tpt kerja"),
];

describe("filterIndicators", () => {
  it("kosong mengembalikan semua", () => {
    expect(filterIndicators(list, "  ")).toHaveLength(2);
  });
  it("kata kunci menemukan indikator", () => {
    expect(filterIndicators(list, "pengangguran")[0].code).toBe("tpt");
    expect(filterIndicators(list, "PDRB")[0].code).toBe("pdrb");
  });
  it("multi kata harus semua cocok", () => {
    expect(filterIndicators(list, "pengangguran terbuka")).toHaveLength(1);
    expect(filterIndicators(list, "pengangguran pdrb")).toHaveLength(0);
  });
});

describe("fmtAxis", () => {
  it("jutaan dan ribuan", () => {
    expect(fmtAxis(3086010)).toBe("3,09 jt");
    expect(fmtAxis(697472)).toBe("697,5 rb");
    expect(fmtAxis(84.76)).toBe("84,76");
  });
});

describe("deltaLabel", () => {
  const pt = (year: number, value: number): SeriesPoint => ({ year, value, status: "resmi", source: "", source_url: "" });
  it("satuan persen dibaca sebagai poin", () => {
    expect(deltaLabel(pt(2026, 3.96), pt(2025, 4.28), "%")).toBe("▼ 0,32 poin vs 2025");
  });
  it("satuan lain sebagai persen relatif", () => {
    expect(deltaLabel(pt(2025, 3086010), pt(2024, 3080000), "jiwa")).toBe("▲ 0,2% vs 2024");
  });
  it("tanpa tahun pembanding kosong", () => {
    expect(deltaLabel(pt(2020, 5), undefined, "%")).toBe("");
    expect(deltaLabel(pt(2021, 5), pt(2020, 0), "%")).toBe("");
  });
});