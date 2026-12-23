// Flutter, twisting off and backwards ailerons, against wings whose answers are published.
import { describe, expect, it } from "vitest";
import { edgeOf, eigen, rings, rollLeft, type Half } from "../src/bench/air/holds";
import { fromRoots, type Cx } from "../src/bench/lab/control";

const near = (v: number, want: number, off: number, what: string) => expect(Math.abs(v / want - 1), `${what}: ${v.toPrecision(4)}, and it's published as ${want}`).toBeLessThan(off);
/** Goland 1945: the wing everybody's flutter sums are checked on. */
const N = 60, L = 6.096, goland: Half = { L, ea: 0.33, slope: 2 * Math.PI, lumps: [], slices: Array.from({ length: N }, (_, i) => ({ y: ((i + 0.5) * L) / N, dy: L / N, c: 1.8288, EI: 9.77e6, GJ: 0.987e6, m: 35.71, x: 0.18288, I: 8.64 })) };

describe("roots of a table", () => {
  it("finds the ones it was made from", () => { const want: Cx[] = [[-1, 0], [-0.2, 3], [-0.2, -3], [2, 0], [-40, 7], [-40, -7], [0.01, 0.5], [0.01, -0.5]], p = fromRoots(want).slice(1), n = p.length, A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === 0 ? -p[j] : i === j + 1 ? 1 : 0))), got = eigen(A); for (const w of want) expect(Math.min(...got.map((g) => Math.hypot(g[0] - w[0], g[1] - w[1]))), String(w)).toBeLessThan(1e-6); });
});
describe("the Goland wing", () => {
  it("rings where it should in still air", () => { const hz = rings(goland).map((x) => x * 2 * Math.PI); near(hz[0], 48.1, 0.03, "first note, rad/s"); near(hz[1], 95.7, 0.03, "second note, rad/s"); });
  it("flutters and twists off at the published speeds", () => { const e = edgeOf(goland, 400); near(e.flutter, 136, 0.04, "flutter, m/s"); near(e.hz * 2 * Math.PI, 70.2, 0.05, "beat, rad/s"); near(e.twistOff, 252, 0.05, "twisting off, m/s"); });
  it("twists off later with the spar further forward, and never with it ahead of the lift", () => { expect(edgeOf({ ...goland, ea: 0.28 }, 900).twistOff).toBeGreaterThan(edgeOf(goland, 900).twistOff * 1.2); expect(edgeOf({ ...goland, ea: 0.24 }, 500).twistOff).toBe(Infinity); });
  it("loses its ailerons bit by bit, and they never do more than on a stiff wing", () => { const f = { from: 0.6, to: 1, share: 0.25 }, at = [20, 80, 140, 200].map((v) => rollLeft(goland, f, v)); for (let i = 1; i < at.length; i++) expect(at[i]).toBeLessThan(at[i - 1]); expect(at[0]).toBeGreaterThan(0.97); expect(at[0]).toBeLessThan(1); });
});
