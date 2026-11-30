import { describe, expect, it } from "vitest";
import { breaks, ramp } from "./classify";

describe("breaks", () => {
  it("kuantil pada data 1..100 menghasilkan n-1 batas menaik", () => {
    const b = breaks(Array.from({ length: 100 }, (_, i) => i + 1), "quantile", 5);
    expect(b).toEqual([21, 41, 61, 81]);
  });
  it("interval sama", () => {
    expect(breaks([0, 10], "equal", 5)).toEqual([2, 4, 6, 8]);
  });
  it("indikator biner tidak menghasilkan kelas pertama kosong", () => {
    const v = [...Array(60).fill(0), ...Array(40).fill(1)];
    expect(breaks(v, "quantile", 6)).toEqual([1]);
  });
  it("data sangat miring (98% nol) tetap menghasilkan batas kelas minoritas", () => {
    const v = [...Array(7961).fill(0), ...Array(182).fill(1)];
    expect(breaks(v, "quantile", 6)).toEqual([1]);
  });
  it("data konstan => tanpa batas", () => {
    expect(breaks([3, 3, 3], "quantile", 5)).toEqual([]);
  });
  it("kosong / non-finite diabaikan", () => {
    expect(breaks([], "equal", 5)).toEqual([]);
    expect(breaks([NaN, Infinity], "equal", 5)).toEqual([]);
  });
});

describe("ramp", () => {
  it("mengembalikan n warna", () => {
    expect(ramp(0, 6)).toHaveLength(6);
    expect(ramp(2, 1)).toHaveLength(1);
  });
  it("palet di luar rentang tidak crash", () => {
    expect(ramp(99, 3)).toHaveLength(3);
    expect(ramp(-1, 3)).toHaveLength(3);
  });
});
