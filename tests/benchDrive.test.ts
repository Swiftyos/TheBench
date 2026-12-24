// Belts, cords, stepper motors and the force on every joint, from the page's side. The exact answers are held in engine/tests/drive.rs.
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { Engine, Tape, World, type Vec } from "../src/bench/sim/engine";
let e: Engine; beforeAll(async () => { e = await Engine.load(readFileSync(process.env.ENGINE ?? "src/bench/sim/engine.wasm")); });
const spin = (v: number) => [v, v, v], G = 9.80665;

test("a stepper pulls a carriage along by its belt, and without the belt it goes nowhere", () => {
  const go = (belt: boolean) => { const t = new Tape(); t.env({ ground: false }); const w = t.body({ kind: "hinge", axis: [0, 1, 0], kg: 0.1, spin: spin(8e-6) }), c = t.body({ kind: "slide", axis: [1, 0, 0], kg: 0.4, spin: spin(1e-4), friction: 1 }), m = t.motor({ body: w, mode: "steps", kp: 50, kd: 2e-3, max: 0.4 }), r = 0.04 / (2 * Math.PI); if (belt) t.drive({ of: [[c, 1], [w, -r]], k: 4e4, c: 20, max: 80, tooth: 0.002 }); const s = new World(e, t); for (let i = 0; i < 500; i++) { s.motor(m, (0.1 * Math.min(1, i / 400)) / r); s.step(1e-3); } const x = s.place(c)[0], b = belt ? s.drive(0) : null; s.free(); return { x, b }; };
  const on = go(true); expect(Math.abs(on.x - 0.1)).toBeLessThan(1.5e-4); expect(on.b!.slips).toBe(0); expect(Math.abs(go(false).x)).toBeLessThan(1e-9);
});
test("a sling lets go of its ball by itself, off a pin on the arm", () => {
  // An arm spun by a motor, a ball on two cords: one tied on, the other a loop over a pin.
  const t = new Tape(); t.env({ ground: false }); const a = t.body({ kind: "hinge", axis: [0, 1, 0], at: [0, 0, 1], kg: 0.3, com: [-0.1, 0, 0], spin: spin(5e-3) }), b = t.body({ kind: "free", at: [-0.3, 0, 0.75], kg: 0.05, spin: spin(1e-5) }), tip: Vec = [-0.3, 0, 0], m = t.motor({ body: a, mode: "push", max: 20 }), tied = t.cord({ at: [[a, tip], [b, [0, 0, 0]]], len: 0.25 }), loop = t.cord({ at: [[a, tip], [b, [0, 0, 0]]], len: 0.25, pin: { way: [-1, 0, 0], mu: 0.2 } });
  const s = new World(e, t); s.motor(m, 6); let left = 0; for (let i = 0; i < 2000 && !left; i++) { s.step(5e-4); if (!s.cord(loop).on) left = s.t; } expect(left).toBeGreaterThan(0.05); expect(s.cord(tied).on).toBe(true);
  // The way it pulled as it went: along the pin, all but the angle that rubbing holds.
  const d = s.place(b).map((v, k) => v - (s.place(a)[k] + [s.turn(a)[0] * tip[0], 0, s.turn(a)[6] * tip[0]][k])), n = Math.hypot(...d), way = [-s.turn(a)[0], 0, -s.turn(a)[6]], along = d.reduce((q, v, k) => q + (v / n) * way[k], 0); expect(along).toBeGreaterThan(Math.sin(Math.atan(0.2)) - 0.02); expect(along).toBeLessThan(Math.sin(Math.atan(0.2)) + 0.08); s.free();
});
test("it notes down what every joint carries, and it all adds up", () => {
  const t = new Tape(); t.env({ ground: false }); const f = t.body({ kind: "fixed", kg: 2, spin: spin(1e-2) }), a = t.body({ parent: f, kind: "hinge", axis: [0, 1, 0], at: [0, 0, 0.5], kg: 1, com: [0.2, 0, 0], spin: spin(1e-3), damping: 0.5 }), s = new World(e, t); s.feel(); s.step(1e-3, 8000);
  const { on, rush } = s.felt(), up = on.find((o) => o.body === a && o.kind === "joint")!, down = on.find((o) => o.body === f && o.kind === "child")!, root = on.find((o) => o.body === f && o.kind === "joint")!; expect(up.force[2]).toBeCloseTo(G, 3); expect(down.force[2]).toBeCloseTo(-G, 3); expect(root.force[2]).toBeCloseTo(3 * G, 3); expect(up.at[2]).toBeCloseTo(0.5, 6); expect(Math.hypot(...rush[a].a)).toBeLessThan(1e-3); s.free();
});
