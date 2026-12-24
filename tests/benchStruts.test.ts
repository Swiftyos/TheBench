// Which struts a flat part should have. The hard sums are held to published answers in engine/tests/struts.rs. Here: that the page asks the right thing and gets it back in mm.
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { Engine } from "../src/bench/sim/engine";
import { FIRM, struts, type Flat } from "../src/bench/sim/struts";
beforeAll(async () => { await Engine.load(readFileSync(process.env.ENGINE ?? "src/bench/sim/engine.wasm")); });
const ply = { e: 9e9, g: 0.6e9, rho: 600, ok: 12e6 };
const bracket: Flat = { places: [{ at: [0, 0], held: FIRM }, { at: [0, 150], held: FIRM }, { at: [200, 150] }], loads: [[{ at: 2, force: [0, -150, 0] }]], thick: 12, lo: 12, hi: 80, stuff: ply, price: { kg: 1, each: 0.002, joint: 0.002 }, room: { edge: [[0, 0], [200, 0], [200, 150], [0, 150]] }, web: 40 };

// Two strips as narrow as it's allowed, straight from the wall to the tip, 200 and 250 mm long: 0.45 m x 12 mm x 12 mm x 600 kg/m³ = 38.88 g, and 4 for the two of them, is 0.04288. By hand the longer one is squashed by 250 N, 1.7 MPa, and buckles at 9.8 times that.
// Until 2026-12-23 the answer had a joint near the tip and three strips. It was 2 g lighter and just strong enough, but dearer by the prices in the question: 0.04487.
test("a shelf bracket comes out as a few struts, the cheapest there are", () => {
  const t = performance.now(), s = struts(bracket); console.log(`bracket ${Math.round(performance.now() - t)} ms, ${s.tries} tries, ${(s.kg * 1000).toFixed(0)} g`);
  expect(s.at.slice(0, 3)).toEqual([[0, 0], [0, 150], [200, 150]].map((p) => p.map((v) => expect.closeTo(v, 6)))); expect(s.used.strength).toBeLessThanOrEqual(1.003); expect(s.cost).toBeLessThanOrEqual(0.04288 + 1e-6); expect(s.struts.every((x) => x.w >= 12 - 1e-6 && x.w <= 80)).toBe(true); expect(s.kg).toBeLessThan(0.05);
});
test("pushed ten times as hard, it's just strong enough and no more", () => { const s = struts({ ...bracket, loads: [[{ at: 2, force: [0, -1500, 0] }]] }); console.log(`ten times as hard: ${(s.kg * 1000).toFixed(0)} g, ${s.struts.map((x) => x.w.toFixed(1)).join(", ")} mm`); expect(s.used.strength).toBeLessThanOrEqual(1.003); expect(s.used.strength).toBeGreaterThan(0.95); expect(s.kg).toBeLessThan(0.45 * 0.012 * 0.08 * 600); });
test("nothing sticks out over the edge when it mustn't, and a part that's free carries its own swing", () => {
  const s = struts({ ...bracket, room: { ...bracket.room, over: 0 }, places: [{ at: [6, 6], held: FIRM }, { at: [6, 144], held: FIRM }, { at: [194, 144] }] }); for (const x of s.struts) for (const p of [s.at[x.a], s.at[x.b]]) for (const [v, most] of [[p[0], 200], [p[1], 150]]) { expect(v).toBeGreaterThan(6 - 0.2); expect(v).toBeLessThan(most - 6 + 0.2); }
  // A strip spinning about its middle pulls itself apart hardest there: density x spin² x length² / 8.
  const l = 400, spin = 60, w = struts({ ...bracket, thick: 3, lo: 20, hi: 20.001, places: [{ at: [0, 0], held: ["x", "y", "z", "rx"] }, { at: [l, 0], held: ["y", "z"] }], loads: [[]], own: [{ spin: [0, 0, spin], free: true }], room: {}, web: 0, steady: 1 }); expect(w.used.strength * 12e6).toBeCloseTo((600 * spin ** 2 * (l / 1000) ** 2) / 8, -2);
});
test("one strip's width is the sum on paper", () => { const s = struts({ ...bracket, places: [{ at: [0, 0], held: FIRM }, { at: [200, 0] }], loads: [[{ at: 1, force: [0, -60, 0] }]], thick: 6, lo: 4, hi: 120, room: {}, web: 0 }), w = s.struts[0].w, pull = (6 * 60 * 200) / (6 * w * w), shear = (1.5 * 60) / (w * 6); expect(Math.hypot(pull, Math.sqrt(3) * shear)).toBeCloseTo(12, 1); });
test("two pushes that would cancel out are both carried", () => { const one = struts(bracket), two = struts({ ...bracket, loads: [[{ at: 2, force: [0, -150, 0] }], [{ at: 2, force: [0, 150, 0] }]] }); expect(two.kg).toBeGreaterThan(one.kg * 0.99); });
test("a stand spreads its feet, out of sizes a shop sells", () => {
  const push = (x: number) => [{ at: 0, force: [x, -80, 0] as [number, number, number] }], t = performance.now(), sold = [18, 28, 44, 69, 94], s = struts({ places: [{ at: [0, 400] }], loads: [push(20), push(-20)], thick: 18, lo: 18, hi: 94, sold, stuff: ply, price: { kg: 1, each: 0.02, joint: 0.01, sort: 0.02 }, room: { edge: [[-400, 0], [400, 0], [400, 400], [-400, 400]] }, ground: { y: 0, from: -400, to: 400, grip: 0.3 }, web: 100 });
  console.log(`stand ${Math.round(performance.now() - t)} ms, ${s.tries} tries`); const x = s.at.filter((p) => Math.abs(p[1]) < 1e-6).map((p) => p[0]); expect(Math.min(...x)).toBeLessThanOrEqual(-99.9); expect(Math.max(...x)).toBeGreaterThanOrEqual(99.9); for (const q of s.struts) expect(sold.some((w) => Math.abs(w - q.w) < 1e-6)).toBe(true);
});
test("it says why when it can't be done", () => { expect(() => struts({ ...bracket, loads: [[{ at: 2, force: [0, -9e5, 0] }]] })).toThrow(/strong/); expect(() => struts({ ...bracket, loads: [] })).toThrow(/Nothing pushes/); });
