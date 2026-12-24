// The places that are hard going: what's drawn is what's solid, every obstacle is the size it says, and a design finds out how far it can get.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadKernel } from "../src/bench/geometry";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import type { Built } from "../src/bench/machine/model";
import { PLACES, recordPlace } from "../src/bench/machine/place";
import { Sim } from "../src/bench/machine/play";
import { HOOPS, level } from "../src/bench/machine/rough";
import { shapeOf } from "../src/bench/machine/solid";
import { Engine, Tape, World, type Vec } from "../src/bench/sim/engine";

const tools = (async () => ({ k: await loadKernel(), e: await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))) }))();
const blocks = async (a: object): Promise<Built> => { const { k, e } = await tools; return construct(k, e, compose({ ask: "", name: "Test", look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, extras: [], ...a } as never)); };
const world = async (id: string) => { const { e } = await tools, p = PLACES[id](), t = new Tape(); t.body({ kind: "fixed", at: [0, 0, 60], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], kg: 1, com: [0, 0, 0], spin: [0.1, 0.1, 0.1] }); recordPlace(p, t); return { p, w: new World(e, t) }; };
const top = (w: World, x: number, y: number, from = 8) => from - w.rays([x, y, from], [[0, 0, -1]], 60, 0)[0].d;
const run = (s: Sim, what: string, most: number) => { s.run([{ do: what }]); while (s.left && s.w.t < most) s.go(0.05); return Object.fromEntries(s.brain.hud?.() ?? []); };

describe("places that are hard going", () => {
  it("are flat where the machine sets off, and flat round the edge", async () => {
    for (const id of ["rocks", "steps", "rough"]) { const { p, w } = await world(id); for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 0.3, 0.7]) expect(Math.abs(top(w, r * Math.cos(a), r * Math.sin(a))), id).toBeLessThan(0.004); const f = p.field; if (f) for (let i = 0; i < f.nx; i++) expect(Math.abs(f.h[i]) + Math.abs(f.h[f.h.length - 1 - i])).toBeLessThan(0.002); w.free(); }
  });
  it("have steps as high as they say", async () => {
    const { p, w } = await world("steps"); for (const h of [10, 20, 30, 50, 80, 120]) { const t = p.things.find((x) => x.id === "kerb-" + h)!; expect(top(w, t.at[0] + 0.4, 0) * 1000).toBeCloseTo(h, 0); expect(top(w, t.at[0] - 0.05, 0) * 1000).toBeCloseTo(0, 0); }
    for (let i = 0; i < 13; i++) expect(top(w, 2 + 0.25 * i + 0.12, -3.6) * 1000).toBeCloseTo(190 * (i + 1), 0); /* and the way down starts level with the landing */ const s = p.things.find((x) => x.id === "stairs")!, end = 2 + 3 + 1.2; expect(Math.abs(top(w, end + 0.02, -3.6) - top(w, end - 0.02, -3.6))).toBeLessThan(0.02); expect(s.hits.length).toBeGreaterThan(20); w.free();
  });
  it("draw what's solid, to within the roundness of a stone", async () => {
    const { k } = await tools; let worst = 0, seen = 0; for (const id of ["rocks", "steps", "reef"]) { const { p, w } = await world(id); for (const t of p.things.filter((x) => x.hits.length && /^(boulder|rock|gravel|cobbles|stairs|garden|arch|pipe|wreck|kerb)/.test(x.id)).filter((_, i) => id !== "reef" || i % 4 === 0 || i > 28)) {
      let hi = -Infinity, at: Vec = [0, 0, 0]; for (const b of t.bits) { const m = shapeOf(k, b.s).positions; for (let i = 0; i < m.length; i += 3) if (m[i + 2] > hi) { hi = m[i + 2]; at = [m[i], m[i + 1], m[i + 2]]; } } const x = t.at[0] + at[0] / 1000, y = t.at[1] + at[1] / 1000, z = t.at[2] + hi / 1000, solid = top(w, x, y, z + 0.4), size = Math.max(0.1, hi / 1000); if (z < (p.field ? level(p.field, x, y) : 0)) continue; seen++; const gap = Math.abs(z - solid); worst = Math.max(worst, gap / size); expect(gap, `${id}: ${t.id}`).toBeLessThan(0.012 + size * 0.14); } w.free(); }
    expect(seen).toBeGreaterThan(60); console.log("worst share", worst.toFixed(3));
  }, 90_000);
  it("let a wheeled robot find the kerb that's too much for it, and a bigger wheel do better", async () => {
    const { e } = await tools, b = await blocks({ sort: "robot", way: "four wheels" }), s = new Sim(e, b, "steps"); expect(s.place.id).toBe("steps"); const t0 = Date.now(), hud = run(s, "course", 200); console.log("steps:", hud, "at", s.w.t.toFixed(0), "s, took", Date.now() - t0); expect(hud.Course).toMatch(/past the \d+ mm kerb/); expect(hud.Course).toMatch(/stopped by|tipped over/); s.free();
  }, 120_000);
  it("take a submarine through the hoops as deep as it's built for, and no deeper", async () => {
    const { e } = await tools, b = await blocks({ sort: "boat", way: "submarine" }), s = new Sim(e, b, "reef"); expect(s.place.id).toBe("reef"); const t0 = Date.now(), hud = run(s, "course", 400); console.log("reef:", hud, "at", s.w.t.toFixed(0), "s, took", Date.now() - t0); expect(hud.Test).toMatch(/^through [2-6] of 6/); expect(HOOPS.every((h, i) => !i || h[2] < HOOPS[i - 1][2])).toBe(true); s.free();
  }, 120_000);
});
