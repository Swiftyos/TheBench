// The big drones, part by part: two plates, arms, clamps and legs, each sized from its own loads. Whatever the size, the layout and the load, the whole has to hold and nothing may be in the same place as anything else.
import { beforeAll, describe, expect, it } from "vitest";
import { DRONE } from "../src/bench/machine/families/drone";
import { clashes } from "../src/bench/lab/clash";
import { strength } from "../src/bench/lab/strength";
import { spare, tubeFor, windows } from "../src/bench/machine/sized";
import { make, tools } from "./machineKit";

let t: Awaited<ReturnType<typeof tools>>; beforeAll(async () => { t = await tools(); }, 60000);
const LIST = [{ prop: "16", rotors: "4", eye: "cam-cine", minutes: "20" }, { prop: "24", rotors: "4", kit: "sensor-mount", payload: 6000 }, { prop: "34", rotors: "4", kit: "spray-tank", payload: 20000 }, { prop: "43", rotors: "4x2", kit: "cargo-box", payload: 30000 }, { prop: "56", rotors: "4x2", kit: "on-winch", payload: 85000 }, { prop: "48", rotors: "6" }, { prop: "63", rotors: "4" }];
describe("a big drone, part by part", () => {
  it.each(LIST.map((s) => [JSON.stringify(s), s] as const))("holds, with everything in its own place: %s", (_, set) => {
    const b = make(DRONE, set as never), found = b.m.finds!(b, t.e); expect(found.map((f) => f.id)).toContain("strength-plates"); expect(found.filter((f) => !f.ok).map((f) => f.says)).toEqual([]);
    expect(strength(t.e, b).filter((f) => !f.ok).map((f) => f.says)).toEqual([]); expect(clashes(t.k, b).filter((f) => !f.ok).map((f) => f.says)).toEqual([]);
  }, 120000);
});
describe("sizing one part", () => {
  it("picks the lightest tube that holds a pole by its end, as the sum on paper does", () => {
    // 100 N on the end of 1 m of tube, held at the other: stress is F L r / I.
    const ok = 217e6, paper = (d: number, w: number) => { const o = d / 1000, i = o - (2 * w) / 1000; return ok / ((100 * 1 * (o / 2)) / ((Math.PI / 64) * (o ** 4 - i ** 4))); }, run = (d: number, w: number) => spare(t.e, { nodes: [{ at: [0, 0, 0], held: 63 }, { at: [1, 0, 0] }], members: [{ a: 0, b: 1, kind: "tube", size: [d / 1000, w / 1000], e: 64e9, g: 5e9, rho: 1, up: [0, 0, 1], pieces: 4 }], cases: [{ loads: [{ node: 1, force: [0, 0, 100] }] }] }, ok);
    expect(run(20, 1.5)).toBeCloseTo(paper(20, 1.5), 1); expect(tubeFor(run, 1.2)).toEqual(tubeFor(paper, 1.2));
  });
  it("keeps holes off the edges, off each other and off what has to stay", () => {
    const l = windows({ x: [-100, 100], half: 80, corner: 20, pitch: 40, web: 8, least: 4, keep: [{ at: [0, 0], r: 25 }] }); expect(l.length).toBeGreaterThan(4);
    for (const h of l) { expect(100 - Math.abs(h.at[0]) - h.r).toBeGreaterThanOrEqual(7.9); expect(80 - Math.abs(h.at[1]) - h.r).toBeGreaterThanOrEqual(7.9); expect(Math.hypot(...h.at) - h.r).toBeGreaterThanOrEqual(24.9); for (const g of l) if (g !== h) expect(Math.hypot(g.at[0] - h.at[0], g.at[1] - h.at[1]) - g.r - h.r).toBeGreaterThanOrEqual(7.9); }
  });
});
