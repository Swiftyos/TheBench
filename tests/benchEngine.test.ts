// The browser build of the physics engine gives the same answers as the native one, which is held to textbook results in /engine/tests.
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { Engine, Tape, Tunnel, World, type Vec } from "../src/bench/sim/engine";
import proof from "../src/bench/sim/proof.json";
let e: Engine;
export const engine = () => Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url)));
beforeAll(async () => { e = await engine(); });
const ball = (kg: number, r: number) => { const i = 0.4 * kg * r * r; return [i, i, i]; };

it("drops a ball, and it stops where it should", () => {
  const t = new Tape(); t.env(); const b = t.body({ kind: "free", at: [0, 0, 1], kg: 1, spin: ball(1, 0.05) }); t.probe({ body: b, at: [0, 0, 0], r: 0.05 }); const w = new World(e, t);
  w.step(0.001, 400); expect(w.place(b)[2]).toBeCloseTo(1 - 0.5 * 9.80665 * 0.16, 2); w.step(0.001, 2000); expect(w.place(b)[2]).toBeCloseTo(0.05, 3); expect(w.probe(0)).toBeCloseTo(9.80665, 1); w.free();
});
it("bends a shelf the way the book says", () => {
  const E = 9e9, b = 0.2, h = 0.018, L = 0.8, a = e.frame({ nodes: [{ at: [0, 0, 0], held: 0b001111 }, { at: [L, 0, 0], held: 0b001110 }], members: [{ a: 0, b: 1, kind: "bar", size: [b, h], e: E, g: E / 16, rho: 0, pieces: 8 }], cases: [{ loads: [] }], modes: 0 }); expect(a.nodes).toHaveLength(9);
  const mid = a.members[3].b, f = e.frame({ nodes: a.nodes.map((at, i) => ({ at, held: i === 0 ? 0b001111 : i === 1 ? 0b001110 : 0 })), members: a.members.map((m) => ({ a: m.a, b: m.b, kind: "bar", size: [b, h], e: E, g: 1e12, rho: 0, pieces: 1 })), cases: [{ loads: [{ node: mid, force: [0, 0, -100] }] }] });
  expect(-f.cases[0].move[mid * 6 + 2]).toBeCloseTo((100 * L ** 3) / (48 * E * ((b * h ** 3) / 12)), 6);
});
it("bends a solid block", () => {
  const n: Vec = [20, 4, 4], h = 0.005, on = new Uint8Array(320).fill(1), L = 0.1, w = 0.02, r = e.block({ n, h, lo: [0, 0, 0], count: 320, on }, { held: [{ lo: [-1, -1, -1], hi: [1e-6, 1, 1] }], push: [{ lo: [L - 1e-6, -1, -1], hi: [1, 1, 1], force: [0, 0, -50] }], e: 2e9, nu: 0.35 }), I = w ** 4 / 12;
  expect(r.move / ((50 * L ** 3) / (3 * 2e9 * I))).toBeGreaterThan(0.98); expect(r.move / ((50 * L ** 3) / (3 * 2e9 * I))).toBeLessThan(1.1);
});
it("weighs and cuts up shapes, and knows a propeller", () => {
  const positions = [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10], triangles = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3], b = e.bulk({ positions, triangles }); expect(b.volume).toBeCloseTo(1000 / 6, 6); expect(b.middle[0]).toBeCloseTo(2.5, 6);
  const c = e.cubes({ positions, triangles }, 0.5); expect((c.count * 0.125) / (1000 / 6)).toBeGreaterThan(0.95);
  const p = e.prop({ d: 0.254, pitch: 0.119, blades: 2, wide: true }, 5960 / 60); expect(p.ct).toBeGreaterThan(0.105); expect(p.ct).toBeLessThan(0.14);
});
it("blows air past a cube", () => {
  const n: Vec = [48, 28, 28], on = new Uint8Array(48 * 28 * 28); for (let z = 11; z < 17; z++) for (let y = 11; y < 17; y++) for (let x = 14; x < 20; x++) on[x + 48 * (y + 28 * z)] = 1;
  const t = new Tunnel(e, { n, h: 1, lo: [0, 0, 0], count: 216, on }), at = performance.now(); t.run(500, 36); const r = t.run(500, 36); expect(r.drag).toBeGreaterThan(0.7); expect(r.drag).toBeLessThan(1.4); t.free(); expect((performance.now() - at) / 1000).toBeLessThan(6);
});
it("says why when it's given nonsense", () => { const t = new Tape(); t.body({ parent: 3, kind: "hinge", kg: 1, spin: [1, 1, 1] }); expect(() => new World(e, t)).toThrow(/parent/); });
it("keeps the proof table within its own limits", () => { expect(proof.length).toBeGreaterThan(70); for (const p of proof) expect(Math.abs(p.off), p.case).toBeLessThanOrEqual(p.allow); });
