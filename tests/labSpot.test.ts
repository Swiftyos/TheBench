import { describe, expect, it } from "vitest";
import { STUFF, type Mat } from "../src/bench/machine/stuff";
import { spotFrom, spotOf } from "../src/bench/lab/spot";
describe("how big a peak has to be before a material feels it", () => {
  it("never averages over more than 2 mm, or less than nothing", () => { for (const m of Object.keys(STUFF) as Mat[]) { const s = spotOf(m); expect(s, m).toBeGreaterThanOrEqual(0); expect(s, m).toBeLessThanOrEqual(0.002); } });
  it("counts nearly the whole peak in brittle things, and gives tough metal its 2 mm", () => { expect(spotOf("acrylic") * 1000).toBeCloseTo(0.09, 6); expect(spotOf("glass") * 1000).toBeCloseTo(0.26, 6); expect(spotOf("steel") * 1000).toBeCloseTo(2, 6); });
  // Taylor's own sum, by hand: L = (K / strength)² / π, with K in MPa√m, in metres.
  it("agrees with the sum by hand", () => { const L = (k: number, s: number) => ((k / s) ** 2 / Math.PI) * 1000; expect(L(0.71, 35)).toBeCloseTo(0.13, 2); expect(L(25, 320)).toBeCloseTo(1.9, 1); expect(L(0.5, 45)).toBeCloseTo(0.039, 3); expect(L(28, 570)).toBeCloseTo(0.77, 2); });
  it("counts the peak itself where nobody has measured one", () => { for (const m of ["clay", "tpu"] as Mat[]) { expect(spotFrom(m)).toBeUndefined(); expect(spotOf(m)).toBe(0); } });
});
