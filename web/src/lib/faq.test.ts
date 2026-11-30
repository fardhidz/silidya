import { describe, expect, it } from "vitest";
import { answer } from "./faq";
import type { FaqItem, Topic } from "./types";

const docs: FaqItem[] = [
  { q: "Apa itu SLS", a: "SLS adalah satuan wilayah terkecil.", source: "FAQ" },
  { q: "Luas wilayah", a: "Luas poligon SLS. Satuan: km².", source: "Geometri" },
];

const topics: Topic[] = [{
  id: "penduduk", nama: "Penduduk", ringkas: "", definisi: "",
  kunci: ["penduduk", "jiwa"],
  angka: [{ label: "Jumlah penduduk Kota Jakarta Timur", nilai: "± 3,086 juta jiwa", periode: "2025", sumber: "BPS Kota Jakarta Timur" }],
  di_mana: "", tautan: [], aplikasi: [], tanya: [],
}];

describe("answer", () => {
  it("menjawab dari FAQ", () => {
    const r = answer("apa itu SLS?", docs);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.best.q).toBe("Apa itu SLS");
  });
  it("stopword tidak membuat kecocokan palsu", () => {
    expect(answer("apa itu yang", docs).kind).toBe("none");
  });
  it("pertanyaan angka tidak dijawab dari teks", () => {
    expect(answer("berapa luas wilayah SLS", docs).kind).toBe("number");
    expect(answer("penduduk 2020", docs).kind).toBe("number");
  });
  it("kosong", () => {
    expect(answer("  ", docs).kind).toBe("empty");
  });
  it("tidak ada kecocokan => none dengan saran bila ada", () => {
    const r = answer("cuaca besok", docs);
    expect(r.kind).toBe("none");
  });
  it("pertanyaan angka yang cocok topik resmi dijawab dengan angka bersumber", () => {
    const r = answer("berapa jumlah penduduk Jakarta Timur", docs, topics);
    expect(r.kind).toBe("number");
    if (r.kind === "number") {
      expect(r.figure?.figure.nilai).toContain("3,086");
      expect(r.figure?.topic.id).toBe("penduduk");
    }
  });
  it("pertanyaan angka tanpa topik cocok tetap diarahkan ke dataset", () => {
    const r = answer("berapa jumlah ruang kelas", docs, topics);
    expect(r.kind).toBe("number");
    if (r.kind === "number") expect(r.figure).toBeUndefined();
  });
});
