// What a part has to fit round and what a hand does to it, against sums done by hand.
import { describe, expect, it } from "vitest";
import { tools } from "./machineKit";
import { askFor, roomFor } from "../src/bench/core/asks";
import { listen, type Ear } from "../src/bench/core/cases";
import { handled } from "../src/bench/core/life";
import { HOME, rig, type Draft, type Rig } from "../src/bench/core/rig";
import { isNo, type Ask, type Made, type Piece, type Port, type Thing } from "../src/bench/core/types";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { box, rod, shapeOf, type Solid } from "../src/bench/machine/solid";
import { add, dot, sub, turned, type Vec } from "../src/bench/sim/engine";

const { k, e } = await tools(), g = { k, e }, G = 9.80665;
const piece = (s: Solid, kg: number, how: "buy" | "rod" = "buy"): Piece => ({ id: "x", name: "Something", bits: [{ s, c: "#888888" }], pose: HOME, kg, price: 0, how });
const thing = (id: string, s: Solid, kg: number, ports: Port[], more: Partial<Thing> = {}): Thing => ({ id, name: id, from: "bought", ports, pieces: [{ ...piece(s, kg), id }], ...more });
const pin = (id: string, at: Vec, out: Vec, up: Vec): Port => ({ id, kind: "shaft", is: { d: 8, long: 6 }, at, out, up });
const made = (id: string, s: Solid, kg: number, feet?: Vec[]): Made => ({ way: "rod", says: "", pieces: [{ ...piece(s, kg, "rod"), id }], joins: [], grips: [], cost: { buy: 0, hands: 0, machine: 0, kg, total: 0 }, proof: [], steps: [], set: [], ...(feet ? { feet } : {}) });
const start = (d: Draft) => { const r = rig(d); if (isNo(r)) throw new Error(r.no); return { r, b: assemble(k, e, r.m, { rough: true }) }; };
function hear(r: Rig, b: ReturnType<typeof start>["b"], seconds: number): Ear { const s = new Sim(e, b), ear = listen(r, b, { like: 0 }), dt = r.m.play.dt; ear.hear(s, 0); for (let i = 0; i < Math.round(seconds / dt); i++) { s.go(dt); ear.hear(s, 0); } s.free(); return ear; }
/** Is this place inside one of the rooms that have to stay free? Counts how often a line from it to far away goes through the skin. */
function inside(q: Ask["keep"][number], p: Vec): boolean { const h = shapeOf(k, q.s), v = (i: number): Vec => add(q.pose.at, turned(q.pose.turn, [h.positions[i * 3], h.positions[i * 3 + 1], h.positions[i * 3 + 2]])), way: Vec = [0.5773, 0.5131, 0.6352]; let n = 0; for (let t = 0; t < h.triangles.length; t += 3) { const a = v(h.triangles[t]), u = sub(v(h.triangles[t + 1]), a), w = sub(v(h.triangles[t + 2]), a), c = (x: Vec, y: Vec): Vec => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], P = c(way, w), det = dot(u, P); if (Math.abs(det) < 1e-12) continue; const T = sub(p, a), U = dot(T, P) / det, Q = c(T, u), V = dot(way, Q) / det; if (U >= 0 && V >= 0 && U + V <= 1 && dot(w, Q) / det > 0) n++; } return n % 2 === 1; }
const taken = (keep: Ask["keep"], p: Vec, says?: string) => keep.some((q) => (!says || q.says === says) && inside(q, p));

describe("something that swings", () => {
  // A 400 mm bar, 20 mm thick, on a pivot 500 mm up in a stand, let go from level. It swings from +x down through the bottom to -x and back.
  const L = 400, H = 500, pivot = thing("pivot", rod(4, 30, "y"), 0.02, [pin("mid", [0, 0, 0], [0, 1, 0], [0, 0, 1])]), bead = thing("bead", rod(2, 20, "y"), 0.001, [pin("in", [0, 0, 0], [0, 1, 0], [0, 0, 1])]);
  const d: Draft = { name: "t", things: [{ thing: pivot, pose: { ...HOME, at: [0, 0, H] } }, { thing: bead, pose: { ...HOME, at: [L - 10, 0, H] } }], mates: [], held: false, dt: 5e-4, members: [{ id: "base", name: "Stand", holds: [{ port: ["pivot", "mid"] }], own: [[-300, -200], [300, -200], [300, 200], [-300, 200]].map(([x, y], i) => ({ id: `f${i}`, kind: "foot" as const, at: [x, y, 0] as Vec })) }, { id: "bar", name: "Bar", holds: [{ port: ["pivot", "mid"], joint: { how: "turns" } }, { port: ["bead", "in"] }] }],
    made: { bar: made("bar", box(L, 20, 20, [L / 2, 0, H]), 0.4), base: made("base", box(600, 400, 4, [0, 0, 6]), 8, [[-300, -200, 0], [300, -200, 0], [300, 200, 0], [-300, 200, 0]]) } };
  const { r, b } = start(d), ear = hear(r, b, 1.4), room = roomFor(g, r, b, [ear], "base"), arm = roomFor(g, r, b, [ear], "bar"), at = (deg: number, far: number, y = 0): Vec => [far * Math.cos((deg * Math.PI) / 180), y, H - far * Math.sin((deg * Math.PI) / 180)];
  it("sweeps half a disc, as far out as its corner reaches and five millimetres more", () => {
    const reach = Math.hypot(L, 10); for (const deg of [5, 30, 60, 90, 120, 150, 172]) { expect(taken(room, at(deg, 60), "Bar"), `${deg}° near`).toBe(true); expect(taken(room, at(deg, reach + 2), "Bar"), `${deg}° just past its end`).toBe(true); expect(taken(room, at(deg, reach + 9), "Bar"), `${deg}° well past`).toBe(false); expect(taken(room, at(deg, 200, 14), "Bar"), `${deg}° beside it`).toBe(true); expect(taken(room, at(deg, 200, 17), "Bar"), `${deg}° further beside it`).toBe(false); }
    for (const deg of [-25, -90, 200]) expect(taken(room, at(deg, 200), "Bar"), `${deg}° where it never goes`).toBe(false); });
  it("keeps the stand off the ground, and the pivot where it's drawn", () => { expect(taken(room, [0, 0, -1], "the floor")).toBe(true); expect(taken(room, [0, 0, 1], "the floor")).toBe(false); expect(taken(room, [0, 14, H], "pivot")).toBe(true); expect(taken(room, [0, 16, H], "pivot")).toBe(false); });
  it("leaves the bar a round hollow over the floor: its end may come within five millimetres of it", () => {
    // From the bar, the floor comes up under it from every side it swings to. Level at the start, it may reach as far as it is high, less the gap.
    expect(taken(arm, [H - 5 - 6, 0, H], "the floor")).toBe(false); expect(taken(arm, [H - 5 + 4, 0, H], "the floor")).toBe(true); });
  it("and what it turns on takes up a round place in it", () => { expect(taken(arm, [3.6, 0, H], "pivot")).toBe(true); expect(taken(arm, [0, 0, H + 3.6], "pivot")).toBe(true); expect(taken(arm, [4.4, 0, H], "pivot")).toBe(false); expect(taken(arm, [0, 14.8, H], "pivot")).toBe(true); expect(taken(arm, [0, 15.4, H], "pivot")).toBe(false); });
});

describe("a hand", () => {
  // A 2.4 kg stand, 200 mm square on the floor, with a knob 300 mm up. Rubbing is 0.4.
  const knob = thing("knob", rod(8, 20, "z"), 0.05, [{ id: "under", kind: "holes", is: { spots: [[0, 0]], d: 6, deep: 6, face: [[-6, -6], [6, -6], [6, 6], [-6, 6]] }, at: [0, 0, 0], out: [0, 0, -1], up: [1, 0, 0] }]), feet: Vec[] = [[-100, -100, 0], [100, -100, 0], [100, 100, 0], [-100, 100, 0]];
  const d: Draft = { name: "t", things: [{ thing: knob, pose: { ...HOME, at: [0, 0, 300] } }], mates: [], held: false, dt: 5e-4, members: [{ id: "base", name: "Stand", holds: [{ port: ["knob", "under"] }], own: feet.map((at, i) => ({ id: `f${i}`, kind: "foot" as const, at })) }], made: { base: made("base", box(200, 200, 40, [0, 0, 26]), 2.35, feet) } }, W = 2.4 * G;
  const { r, b } = start(d), [life] = handled(g, r, b), says = life.says as (n: number) => string, all = life.ear.moments.base, most = (w: RegExp, axis: 0 | 1 | 2) => Math.max(...all.filter((m) => w.test(says(m.run))).map((m) => Math.abs(m.v[axis])));
  it("can't push a light stand with 100 N: it tips over first", () => { const tips = (W * 100) / 300; expect(tips).toBeLessThan(0.4 * W); for (const [w, axis] of [[/forwards/, 0], [/to the left/, 1]] as const) { const got = most(w, axis); expect(got).toBeGreaterThan(tips * 0.9); expect(got).toBeLessThan(tips * 4); expect(got).toBeLessThan(60); } });
  it("but can lean on it with the whole 100 N", () => { expect(most(/down/, 2)).toBeCloseTo(100 + 0.05 * G, -0.3); });
  it("lifts all of it by the knob, with a jerk", () => { const got = most(/picks/, 2); expect(got).toBeGreaterThan(2.35 * G); expect(got).toBeLessThan(2.3 * W); });
  it("writes the part's problem down with its feet, its floor and what each load is", () => { const q = askFor(g, r, b, [life], "base", { gram: 0.01, rooms: [life.ear] }); expect(q.holds.map((h) => h.kind)).toEqual(["holes", "foot", "foot", "foot", "foot"]); expect(q.holds[0].out.map((v) => v + 0)).toEqual([0, 0, 1]); expect(q.cases.length).toBeLessThanOrEqual(32); expect(q.cases.every((c) => c.from === "life" && /Somebody/.test(c.says))).toBe(true); expect(q.keep.some((x) => x.says === "the floor")).toBe(true); expect(q.cases.every((c) => c.on.every((o) => o.hold === 0))).toBe(true);
    // Each case adds up to nothing but for what the floor gives back: up, and never down.
    for (const c of q.cases) { const f = c.on.reduce((a, o) => add(a, o.f), [0, 0, 0] as Vec), left = add(f, [c.own.g[0] * 2.35, c.own.g[1] * 2.35, c.own.g[2] * 2.35]); expect(left[2], c.says).toBeLessThan(0.5); } });
});
