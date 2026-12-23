// The sums behind garden timber, posts, joints and wind, held to published or hand-worked answers.
import { beforeAll, describe, expect, it } from "vitest";
import { aim, bite, blows, carries, embed, framed, gust, lengths, nearest, sailed, shears, slender, SOILS, stands, sunk, takes, type Laid, type Sec } from "../src/bench/things/recipes/outdoor-parts";
import { cross, dot, euler, turned, type Engine, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";
let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
const near = (a: Vec, b: Vec) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 3));

describe("laying timber from point to point", () => {
  it.each([[[0, 0, 0], [100, 0, 0], [0, 1, 0]], [[0, 0, 0], [0, 100, 0], [0, 0, 1]], [[0, 0, 0], [0, 0, 100], [1, 0, 0]], [[0, 0, 100], [0, 0, 0], [0, 1, 0]], [[5, 6, 7], [80, -40, 90], [0, 0, 1]], [[0, 0, 0], [30, 0, 400], [0, 1, 0]], [[0, 0, 0], [0, -70, 300], [1, 0, 0]]] as [Vec, Vec, Vec][])("%j to %j, wide side towards %j", (a, b, wide) => {
    const q = aim(a, b, wide), M = euler(q.turn); near(turned(M, [1, 0, 0]), q.X); near(turned(M, [0, 1, 0]), q.Y); near(turned(M, [0, 0, 1]), q.Z); near(cross(q.X, q.Y), q.Z); expect(dot(q.Y, wide)).toBeGreaterThan(0); expect(q.long).toBeCloseTo(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 6);
  });
  it("a bite out of a slanting stick ends up square to the room and where it was asked for", () => { const a: Vec = [0, 0, 0], b: Vec = [300, 0, 400], q = aim(a, b, [0, 1, 0]), at: Vec = [150, 10, 200], cut = bite(a, b, [0, 1, 0], [20, 30, 40], at), M = euler(q.turn), N = euler(cut.turn ?? [0, 0, 0]), p = turned(M, cut.at ?? [0, 0, 0]); near([p[0] + q.at[0], p[1] + q.at[1], p[2] + q.at[2]], at); for (const v of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]) near(turned(M, turned(N, v)), v); });
  it("buys as little as it can, then as few lengths as it can, the way the cutting plan does", () => { const [q] = lengths([1190, 1190, 1190, 1190].map((long) => ({ sec: "38 × 89", long }))); expect([q.long, q.n]).toEqual([4800, 1]); expect(q.left).toBeCloseTo(4800 - 4 * 1193, 6); const [r] = lengths([1500, 1500, 850, 850].map((long) => ({ sec: "38 × 89", long }))); /* 4.7 m and three cuts: two of 2.4 m, one long and one short from each */ expect([r.long * r.n, r.left]).toEqual([4800, 4800 - 4712]); });
});
describe("sums for wood", () => {
  it("grade stresses for wet C16, for good and for a moment", () => { expect(takes("always").bend).toBeCloseTo(5.3 * 0.8, 6); expect(takes("moment", false).bend).toBeCloseTo(5.3 * 1.75, 6); expect(takes("minutes").along).toBeCloseTo(6.8 * 0.6 * 1.5, 6); });
  it("a beam worked by hand: 100 kg in the middle of a 1.2 m 2×4 on edge", () => { const f = carries({ id: "b", name: "b", what: "it", sec: [38, 89], long: 1200, mid: 100, load: "100 kg", stays: "minutes" }), M = (100 * 9.81 * 1200) / 4, Z = (38 * 89 * 89) / 6; expect(f.sums!.find((x) => x[0] === "Bending stress")![1]).toBe(`${(M / Z).toFixed(1)} of ${(5.3 * 0.8 * 1.5).toFixed(1)} MPa`); });
  it("the engine's frame solver agrees with that beam", () => { const f = framed(e, { id: "f", name: "f", at: { a: [0, 0, 0], m: [600, 0, 0], b: [1200, 0, 0] }, held: { a: 15, b: 6 }, poles: [{ a: "a", b: "m", sec: [38, 89], wide: [0, 0, 1] }, { a: "m", b: "b", sec: [38, 89], wide: [0, 0, 1] }], cases: [{ says: "100 kg", on: [["m", [0, 0, -981]]] }] }), own = (0.038 * 0.089 * 500 * 9.81 * 1.2 ** 2) / 8, s = (981 * 1.2) / 4 + own, Z = (0.038 * 0.089 ** 2) / 6; expect(f.value).toBeCloseTo(s / Z / 1e6, 1); });
  it("slender posts keep the share the standard's own formula gives, and never more than Euler allows", () => { let was = 1; for (const l of [10, 40, 80, 120, 180, 250]) { const k = slender(l, 4640, 4.08), euler = (Math.PI ** 2 * 4640) / (l * l * 4.08); expect(k).toBeLessThan(was); expect(k).toBeLessThan(euler); was = k; } expect(slender(100, 700, 1)).toBeCloseTo(0.341, 2); });
});
describe("a frame made from the timber as it was laid", () => {
  const lay = (type: string, sec: Sec, a: Vec, b: Vec, wide: Vec): Laid => { const { X, Y, Z } = aim(a, b, wide); return { type, name: type, sec, a, b, X, Y, Z, mat: "softwood" }; };
  it("finds where two pieces come nearest", () => { expect(nearest({ a: [0, 0, 0], b: [100, 0, 0] }, { a: [30, -50, 20], b: [30, 50, 20] })).toEqual({ s: 30, t: 50, gap: 20 }); const q = nearest({ a: [0, 0, 0], b: [100, 0, 0] }, { a: [120, 0, 0], b: [120, 0, 90] }); expect([q.s, q.t, q.gap]).toEqual([100, 0, 20]); });
  it("a goalpost with hinged feet and a load in the middle: the corners take 3PL / 8(2k + 3)", () => {
    const L = 1200, h = 1000, P = 2000, I1 = 89 ** 4 / 12, I2 = (38 * 89 ** 3) / 12, k = (I2 * h) / (I1 * L), corner = (3 * P * L) / (8 * (2 * k + 3)), mid = (P * L) / 4 - corner, push = corner / h, own = 0.038 * 0.089 * 500 * 9.81 * L / 1000;
    const f = stands(e, [lay("post", [89, 89], [0, 0, 0], [0, 0, h], [1, 0, 0]), lay("post", [89, 89], [L, 0, 0], [L, 0, h], [1, 0, 0]), lay("beam", [38, 89], [0, 0, h], [L, 0, h], [0, 0, 1])], { cases: [{ says: "2 kN", on: [[/beam/, [L / 2, 0, h], [0, 0, -P]]] }], foot: () => 47 });
    const want = mid / ((38 * 89 ** 2) / 6) + push / (38 * 89); expect(f.value / want).toBeGreaterThan(0.995); expect(f.value / want).toBeLessThan(1 + (own / P) + 0.01);
  });
});
describe("joints, posts and wind", () => {
  it("an M10 bolt through two 47 mm pieces, worked by hand", () => { const fh = 0.082 * 0.9 * 310, F = fh * 47 * 10, c = (F / 2) * (Math.sqrt(8) - 2); /* the pieces are the same, so the mode where the bolt tilts rules */ expect(shears(10, 47, 47, { bolt: true })).toBeCloseTo((c * 0.7) / 1.3 / 1.5, 0); });
  it("the building code's post formula, worked by hand: half of 2.9073, times one and the root of 8.498", () => { expect(embed(2.9073, 5)).toBeCloseTo(1.45365 * (1 + Math.sqrt(8.4984)), 3); });
  it("clay pushes back as hard as it does in a published worked example: 1800 lb at 5 ft on a 2.5 ft footing held at the top goes 5.35 ft down", () => { /* ENERCALC's pole footing verification example, 2025, by the code's line for a post held at the ground: d² = 4.25 P h / (S d b) */ const ft = 0.3048, d = Math.cbrt((4.25 * 1800 * 0.0044482216 * 5 * ft) / (SOILS.clay * 2.5 * ft)); expect(d / ft).toBeCloseTo(5.35, 2); });
  it("a pole that may move at the ground goes as deep as one in soil twice as strong", () => { const d = sunk(500, 1000, 300, "clay", true) / 1000, A = (2.34 * 0.5) / (((2 * 15.7 * d) / 3) * 0.3); expect(embed(A, 1)).toBeCloseTo(d, 4); expect(sunk(500, 1000, 300, "clay", true)).toBeCloseTo(sunk(500, 1000, 300, "gravel"), 1); });
  it("a deeper post takes more, and the depth it asks for is the one it was worked out at", () => { const d = sunk(500, 1000, 300) / 1000, A = (2.34 * 0.5) / (((15.7 * d) / 3) * 0.3); expect(embed(A, 1)).toBeCloseTo(d, 4); expect(sunk(1000, 1000, 300)).toBeGreaterThan(sunk(500, 1000, 300)); });
  it("a flat sail's lift is the textbook's: 2π a radian over 1 + 2 ÷ its shape", () => { /* shape 6: 2 m by a third of a metre */ const w = sailed(2000, 4 / 6, 10, 8), a = (10 * Math.PI) / 180; expect(w.cl / a).toBeCloseTo(4.712, 2); expect(w.lift).toBeCloseTo(4.712 * a * 0.5 * 1.225 * 64 * (4 / 6), 1); expect(w.cd).toBeGreaterThan(1.28 * Math.sin(a)); });
  it("wind at 25 m/s pushes with 383 Pa, and a 20 kg square metre goes over where the sum says", () => { expect(gust(25)).toBeCloseTo(383, 0); const f = blows({ area: 1, high: 1000, kg: 20, reach: 300, least: 40 }); expect(0.5 * 1.226 * 1.2 * (f.value / 3.6) ** 2 * 1 * 1).toBeCloseTo(20 * 9.81 * 0.3, 0); });
});
