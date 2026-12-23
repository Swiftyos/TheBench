// Which struts a flat part should have. The hard sums are held to published answers in engine/tests/struts.rs. Here: that the page asks the right thing and gets it back in mm.
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { Engine } from "../src/bench/sim/engine";
import { FIRM, struts, type Flat } from "../src/bench/sim/struts";
beforeAll(async () => { await Engine.load(readFileSync(process.env.ENGINE ?? "src/bench/sim/engine.wasm")); });
const ply = { e: 9e9, g: 0.6e9, rho: 600, ok: 12e6 };
const bracket: Flat = { places: [{ at: [0, 0], held: FIRM }, { at: [0, 150], held: FIRM }, { at: [200, 150] }], loads: [[{ at: 2, force: [0, -150, 0] }]], thick: 12, lo: 12, hi: 80, stuff: ply, price: { kg: 1, each: 0.002, joint: 0.002 }, room: { edge: [[0, 0], [200, 0], [200, 150], [0, 150]] }, web: 40 };

test("a shelf bracket comes out as a few struts, just strong enough", () => {
  const t = performance.now(), s = struts(bracket); console.log(`bracket ${Math.round(performance.now() - t)} ms, ${s.tries} tries, ${(s.kg * 1000).toFixed(0)} g`);
  expect(s.at.slice(0, 3)).toEqual([[0, 0], [0, 150], [200, 150]].map((p) => p.map((v) => expect.closeTo(v, 6)))); expect(s.used.strength).toBeLessThanOrEqual(1.003); expect(s.used.strength).toBeGreaterThan(0.95); expect(s.struts.every((x) => x.w >= 12 - 1e-6 && x.w <= 80)).toBe(true); expect(s.kg).toBeLessThan(0.05);
});
test("one strip's width is the sum on paper", () => { const s = struts({ ...bracket, places: [{ at: [0, 0], held: FIRM }, { at: [200, 0] }], loads: [[{ at: 1, force: [0, -60, 0] }]], thick: 6, lo: 4, hi: 120, room: {}, web: 0 }), w = s.struts[0].w, pull = (6 * 60 * 200) / (6 * w * w), shear = (1.5 * 60) / (w * 6); expect(Math.hypot(pull, Math.sqrt(3) * shear)).toBeCloseTo(12, 1); });
test("two pushes that would cancel out are both carried", () => { const one = struts(bracket), two = struts({ ...bracket, loads: [[{ at: 2, force: [0, -150, 0] }], [{ at: 2, force: [0, 150, 0] }]] }); expect(two.kg).toBeGreaterThan(one.kg * 0.99); });
test("a stand spreads its feet, out of sizes a shop sells", () => {
  const push = (x: number) => [{ at: 0, force: [x, -80, 0] as [number, number, number] }], t = performance.now(), sold = [18, 28, 44, 69, 94], s = struts({ places: [{ at: [0, 400] }], loads: [push(20), push(-20)], thick: 18, lo: 18, hi: 94, sold, stuff: ply, price: { kg: 1, each: 0.02, joint: 0.01, sort: 0.02 }, room: { edge: [[-400, 0], [400, 0], [400, 400], [-400, 400]] }, ground: { y: 0, from: -400, to: 400, grip: 0.3 }, web: 100 });
  console.log(`stand ${Math.round(performance.now() - t)} ms, ${s.tries} tries`); const x = s.at.filter((p) => Math.abs(p[1]) < 1e-6).map((p) => p[0]); expect(Math.min(...x)).toBeLessThanOrEqual(-99.9); expect(Math.max(...x)).toBeGreaterThanOrEqual(99.9); for (const q of s.struts) expect(sold.some((w) => Math.abs(w - q.w) < 1e-6)).toBe(true);
});
test("it says why when it can't be done", () => { expect(() => struts({ ...bracket, loads: [[{ at: 2, force: [0, -9e5, 0] }]] })).toThrow(/strong/); expect(() => struts({ ...bracket, loads: [] })).toThrow(/Nothing pushes/); });
