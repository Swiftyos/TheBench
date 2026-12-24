// What the printer's own way hands back, held to what anybody can check: what it weighs, that it's one piece with no gaps in it, that nothing hangs over nothing, that it holds when somebody else cuts it up, that every screw goes in, and that the same question always gets the same answer.
import { readFileSync } from "node:fs";
import type { Manifold } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { bears } from "../src/bench/core/shop";
import { print } from "../src/bench/core/ways/print";
import { isNo, type Ask, type Case, type Gear, type Hold, type Made, type No, type Pose, type Workshop } from "../src/bench/core/types";
import { eulerOf } from "../src/bench/machine/limbs";
import { put, rod, solidOf, type Solid, type V2 } from "../src/bench/machine/solid";
import { START } from "../src/bench/materials/tools";
import { add, cross, Field, mul, sub, turned, type Vec } from "../src/bench/sim/engine";
import { feel } from "../src/bench/sim/feel";
import { tools } from "./machineKit";

let g: Gear; beforeAll(async () => { g = await tools(); });
const SHOP: Workshop = { tools: [...START], hour: 15 }, HAND: Workshop = { ...SHOP, tools: START.filter((t) => t !== "printer") }, O: Vec = [0, 0, 0], LONG = 120_000;

// ---- questions to ask it ----
/** A push at a place. The other hold takes it. */
const push = (l: Hold[], on: number, to: number, f: Vec, says: string, o: { at?: Vec; long?: true } = {}): Case => { const p = o.at ?? l[on].at; return { says, on: [{ hold: on, f, m: mul(cross(sub(p, l[on].at), f), 1e-3) }, { hold: to, f: mul(f, -1), m: mul(cross(sub(p, l[to].at), f), -1e-3) }], own: { g: O, spin: O, spinup: O, about: O }, times: 1, from: "run", ...(o.long ? { long: true } : {}) }; };
const ask = (id: string, name: string, holds: Hold[], cases: Case[], more: Partial<Ask> = {}): Ask => ({ id, name, holds, cases, still: [], keep: [], gram: 0, warm: 23, wet: false, ...more });
const four = (a: number, b: number): V2[] => [[-a, -b], [a, -b], [a, b], [-a, b]];
const holes = (id: string, at: Vec, out: Vec, up: Vec, spots: V2[], d: number, face: V2[], more: { thread?: string; deep?: number } = {}): Hold => ({ id, kind: "holes", thing: id, port: "face", at, out, up, is: { spots, d, deep: 12, face, ...more } });
const pin = (id: string, at: Vec): Hold => ({ id, kind: "pin", thing: id, port: "mid", at, out: [0, 1, 0], up: [0, 0, 1], is: { d: 6, long: 12 }, free: ["turns"] });
/** A 42 mm motor on a board 40 mm below its shaft. Its belt pulls 40 N for ever, on a pulley 15 mm out, and that may move 0.1 mm. */
const PULLEY: Vec = [0, 0, 15], COLLAR: Solid = rod(11.3, 10, "z", [0, 0, -1], 48);
const mount = (): Ask => { const l = [holes("motor", O, [0, 0, 1], [0, 1, 0], four(15.5, 15.5), 3, four(21, 21), { thread: "M3", deep: 4.5 }), holes("board", [0, -40, -23], [0, -1, 0], [0, 0, 1], four(27, 11), 3.5, four(60, 40))]; return ask("mount", "Motor mount", l, [push(l, 0, 1, [40, 0, 0], "the belt pulls one way", { at: PULLEY, long: true }), push(l, 0, 1, [-40, 0, 0], "the belt pulls the other way", { at: PULLEY, long: true }), push(l, 0, 1, [0, -25, 0], "it's leaned on", { at: PULLEY })], { still: [{ a: 1, b: 0, mm: 0.1, at: PULLEY } as Ask["still"][number]], keep: [{ s: COLLAR, pose: { at: O, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, says: "the motor's collar" }] }); };
/** Two pins side by side, pulled apart and pushed together. */
const link = (long: number, f: number): Ask => { const l = [pin("near", O), pin("far", [long, 0, 0])]; return ask("link", "Link", l, [push(l, 1, 0, [f, 0, 0], "it's pulled"), push(l, 1, 0, [-f, 0, 0], "it's pushed")]); };
/** Something resting on a shelf that sticks out of a wall. */
const shelf = (f = 10): Ask => { const l = [holes("wall", O, [-1, 0, 0], [0, 0, 1], [[0, -30], [0, 30]], 4, four(100, 100)), { id: "plank", kind: "face", thing: "plank", port: "under", at: [35, 0, 40], out: [0, 0, 1], up: [1, 0, 0], loose: true, is: { line: four(10, 10), mu: 0.4 } } as Hold]; return ask("shelf", "Shelf bracket", l, [push(l, 1, 0, [0, 0, -f], "it's loaded", { long: true }), push(l, 1, 0, [0, f / 3, -f], "it's knocked sideways")], { still: [{ a: 0, b: 1, mm: 1 }] }); };
/** Three feet on the floor, with a plate on top that somebody nudges. The floor gives back what's left over. */
const FEET: Vec[] = [[50, 0, 0], [-25, 43.3, 0], [-25, -43.3, 0]], stand = (f = 20): Ask => { const l = [holes("plate", [0, 0, 45], [0, 0, 1], [1, 0, 0], four(15, 15), 4, four(30, 30)), ...FEET.map((at, i): Hold => ({ id: `foot.${i}`, kind: "foot", thing: "", port: "", at, out: [0, 0, -1], up: [1, 0, 0], is: { r: 5, mu: 0.4 } }))], down = (f: Vec, says: string): Case => ({ says, on: [{ hold: 0, f, m: O }], own: { g: [0, 0, -9.81], spin: O, spinup: O, about: O }, times: 1, from: "run" }); return ask("stand", "Stand", l, [down([0, 0, -f], "something stands on it"), down([f / 8, 0, -f], "it's nudged"), down([0, f / 8, -f], "it's nudged sideways")]); };
/** A lid on one side and a base on the other, `gap` apart, each with two bolts right through. */
const spacer = (gap: number): Ask => { const l = [holes("lid", O, [0, 0, 1], [0, 1, 0], [[-14, 0], [14, 0]], 3, four(20, 8), { deep: 4 }), holes("base", [0, 0, -gap], [0, 0, -1], [0, 1, 0], [[0, -5], [0, 5]], 3, four(8, 12), { deep: 4 })]; return ask("spacer", "Spacer", l, [push(l, 0, 1, [0, 10, 0], "it's pushed sideways"), push(l, 0, 1, [0, 0, 20], "it's lifted")]); };

/** Two pins 400 mm apart, with a plate a third of the way along that's leaned on and lifted. The far pin may move 3 mm next to the near one. */
const beam = (f: number): Ask => { const l = [pin("near", O), pin("far", [400, 0, 0]), holes("plate", [120, 6, 0], [0, 1, 0], [0, 0, 1], four(12, 6), 4, four(18, 12), { deep: 5 })], lean = (z: number, says: string): Case => { const [p, q]: Vec[] = [[0, 0, -0.7 * z], [0, 0, -0.3 * z]], tip = add(cross(mul(l[2].at, 1e-3), [0, 0, z]), cross(mul(l[1].at, 1e-3), q)); return { says, on: [{ hold: 2, f: [0, 0, z], m: O }, { hold: 0, f: p, m: mul(tip, -1) }, { hold: 1, f: q, m: O }], own: { g: O, spin: O, spinup: O, about: O }, times: 1, from: "run" }; }; return ask("beam", "Beam", l, [lean(-f, "it's leaned on"), lean(0.75 * f, "it's lifted")], { still: [{ a: 0, b: 1, mm: 3 }] }); };
/** Two holes in a floor or a wall, `x` either side of the middle. */
const pair = (id: string, x: number, out: Vec, up: Vec): Hold => holes(id, O, out, up, [[-x, 0], [x, 0]], 4, four(x + 8, 12));
/** A bearing, or a bar right through, 25 or 30 mm above a board. It starts at its place and runs into the part. */
const round = (kind: "seat" | "shaft", z: number, out: Vec, is: { d: number; long: number; kept?: true }): Hold => ({ id: "round", kind, thing: "round", port: "mid", at: [0, 0, z], out, up: [0, 0, 1], is } as Hold);
const ROUND: Record<string, () => Ask> = {
  "a bearing": () => { const l = [round("seat", 30, [1, 0, 0], { d: 22, long: 7 }), pair("board", 20, [0, 0, -1], [1, 0, 0])]; return ask("bearing", "Bearing holder", l, [push(l, 0, 1, [0, 0, -60], "the shaft is loaded"), push(l, 0, 1, [0, 40, 0], "the belt pulls it"), push(l, 0, 1, [15, 0, 0], "it's pushed along")], { still: [{ a: 1, b: 0, mm: 0.3 }] }); },
  "a bearing that must stay in": () => { const l = [round("seat", 30, [0, 1, 0], { d: 19, long: 6, kept: true }), pair("board", 18, [0, 0, -1], [1, 0, 0])]; return ask("kept", "Kept bearing", l, [push(l, 0, 1, [0, 25, 0], "it's pushed out"), push(l, 0, 1, [0, -25, 0], "it's pushed in"), push(l, 0, 1, [30, 0, 0], "it's pulled across")]); },
  "a bar": () => { const l = [round("shaft", 25, [0, 1, 0], { d: 8, long: 20 }), pair("board", 15, [0, 0, -1], [1, 0, 0])], twist = (m: number): Case => ({ ...push(l, 0, 1, O, "it's twisted"), on: [{ hold: 0, f: O, m: [0, m, 0] }, { hold: 1, f: O, m: [0, -m, 0] }] }); return ask("clamp", "Bar clamp", l, [twist(0.4), twist(-0.4), push(l, 0, 1, [20, 0, 0], "it's pulled")]); },
};
/** Two pins 70 mm apart that lie crosswise. */
const crossed = (): Ask => { const l = [pin("near", O), { ...pin("far", [70, 0, 0]), out: [0, 0, 1], up: [1, 0, 0] } as Hold].map((h): Hold => ({ ...h, is: { d: 6, long: 10 } } as Hold)); return ask("cross", "Cross link", l, [push(l, 1, 0, [150, 0, 0], "it's pulled"), push(l, 1, 0, [-150, 0, 0], "it's squashed")]); };
/** A bar that lies in a groove, 35 mm out from a wall. */
const cradle = (): Ask => { const l = [pair("wall", 12, [-1, 0, 0], [0, 0, 1]), { id: "bar", kind: "pin", thing: "bar", port: "mid", at: [35, 0, 20], out: [0, 1, 0], up: [0, 0, 1], is: { d: 10, long: 30 }, loose: true } as Hold]; return ask("cradle", "Bar cradle", l, [push(l, 1, 0, [0, 0, -20], "the bar lies on it"), push(l, 1, 0, [4, 0, -20], "it's nudged")]); };
/** A wheel on an 8 mm bolt that stands out of a bracket, 45 mm from the wall the bracket is screwed to. */
const bracket = (): Ask => { const l = [holes("wall", O, [-1, 0, 0], [0, 0, 1], four(15, 15), 4, four(22, 22)), { id: "wheel", kind: "bore", thing: "wheel", port: "mid", at: [45, 12, 0], out: [0, 1, 0], up: [0, 0, 1], is: { d: 8, long: 16, grip: "turns" }, free: ["turns"] } as Hold]; return ask("bracket", "Wheel bracket", l, [push(l, 1, 0, [0, 0, -50], "the wheel carries its load"), push(l, 1, 0, [30, 0, 0], "it's pulled")], { still: [{ a: 0, b: 1, mm: 1 }] }); };
/** A weight on top of a post, 150 mm up, and nothing else to hold it. */
const post = (f: number): Ask => { const l = [holes("floor", O, [0, 0, -1], [1, 0, 0], [[-12, 0], [12, 0]], 4, four(20, 8)), holes("weight", [0, 0, 150], [0, 0, 1], [1, 0, 0], [[-12, 0], [12, 0]], 4, four(20, 8))]; return ask("post", "Post", l, [push(l, 1, 0, [0, 0, -f], "the weight stands on it")]); };

// ---- what to look at in an answer ----
const made = (a: Ask, had?: Made): Made => { const m = print.bid(a, SHOP, g, had); if (isNo(m)) throw new Error(m.no); return m[0]; };
const solid = (s: Solid, p: Pose): Manifold => solidOf(g.k, put(s, p.at, eulerOf(p.turn))) as Manifold, body = (m: Made): Manifold => solid(m.pieces[0].bits[0].s, m.pieces[0].pose);
/** Every edge has one triangle on each side of it, going opposite ways. That's a skin with no gaps, no flaps and no inside out bits. */
const closed = (t: ArrayLike<number>): boolean => { const n = new Map<string, number>(); for (let i = 0; i < t.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = `${t[i + a]}>${t[i + b]}`; n.set(k, (n.get(k) ?? 0) + 1); } return [...n].every(([k, c]) => c === 1 && n.get(k.split(">").reverse().join(">")) === 1); };
/** Somebody could print this one and put it together: every print is one closed lump that weighs what it says, every check passed, nothing that goes on it is in its way, and the screws are counted in its price and weight. */
function sound(m: Made, a: Ask): Manifold[] {
  const prints = m.pieces.filter((p) => p.how === "print"), kit = m.pieces.filter((p) => p.how !== "print"), sum = (l: readonly number[]) => l.reduce((x, v) => x + v, 0); expect(m.way).toBe("print"); expect(prints.length).toBeGreaterThan(0);
  const out = prints.map((p) => { const s = p.bits[0].s as Extract<Solid, { k: "mesh" }>, b = solid(s, p.pose), full = b.volume() * bears(p.stuff!, { warm: a.warm }).rho * 1e-9, { fill } = p.blank as { fill: number }; expect(closed(s.t), `no gaps in ${p.id}`).toBe(true); expect(b.decompose().length, `lumps in ${p.id}`).toBe(1); if (fill === 1) expect(p.kg / full).toBeCloseTo(1, 2); else { expect(p.kg).toBeLessThan(full); expect(p.kg).toBeGreaterThan(fill * full); }
    for (const q of kit) for (const x of q.bits) expect(b.intersect(solid(x.s, q.pose)).volume(), `${q.name} in ${p.id}, mm³`).toBeLessThan(0.5); for (const k of a.keep) expect(b.intersect(solid(k.s, k.pose)).volume(), `${k.says}, mm³`).toBeLessThan(0.5); return b; });
  expect(m.proof.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); for (const p of prints) for (const id of ["strength", "bow", "hangs"]) expect(m.proof.some((f) => f.id === p.id.replace(/print$/, id)), `${p.id}: ${id}`).toBe(true);
  expect(m.cost.kg).toBeCloseTo(sum(m.pieces.map((p) => p.kg * (p.count ?? 1))), 6); expect(m.cost.buy).toBeCloseTo(sum(m.pieces.map((p) => p.price * (p.count ?? 1))), 1);
  expect(m.grips.length).toBe(a.holds.length); prints.forEach((_, i) => { expect(m.steps[i].title).toMatch(/^Print /); expect(m.steps[i].text).toMatch(/needs no supports/); }); for (const t of [m.says, ...m.steps.map((x) => x.text), ...m.proof.map((f) => f.says)]) expect(t).not.toMatch(/undefined|NaN|Infinity|\u2014/); return out;
}
/** The same part tried by somebody else: cubes of their own size, in the design's own directions, and each thing pressing where its screws are. */
const other = (m: Made, a: Ask, cell: number, holds: { line: V2[]; deep: number; firm?: true }[]) => { const { pose, stuff } = m.pieces[0], b = body(m), q = b.getMesh(), now = bears(stuff!, { warm: a.warm }), days = bears(stuff!, { warm: a.warm, long: true }); return feel(g.e, { solid: { at: q.vertProperties, tri: q.triVerts }, cell, stuff: { e: now.e, nu: now.nu, rho: now.rho, ok: now.ok, long: days.ok, across: 0.5, up: turned(pose.turn, [0, 0, 1]) }, holds: holds.map((h, i) => ({ at: a.holds[i].at, out: a.holds[i].out, up: a.holds[i].up, ...h })) }); };
/** The biggest bit that's thinner than this, mm³: what a ball that wide can't get into, further out than the corner of a box. */
const thin = (b: Manifold, wide: number): number => { const q = b.getMesh(), { Manifold: M, Mesh } = g.k.m, all = Field.of(g.e, { positions: q.vertProperties, triangles: q.triVerts }, 0.3, 3), near = all.like(all.grow(-wide / 2).mesh(1)), s = near.grow(0.9 * wide).mesh(1); all.free(); near.free(); return Math.max(0, ...b.subtract(new M(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))).decompose().map((x) => x.volume())); };

describe("a part grown for its pushes", () => {
  it("holds a motor with 13 g or less, and nothing on it moves more than it may", () => {
    const a = mount(), cpu = process.cpuUsage(), m = made(a), c = process.cpuUsage(cpu), [b] = sound(m, a), kg = m.pieces[0].kg; console.log(`mount: ${(kg * 1e3).toFixed(2)} g, $${m.cost.total.toFixed(2)}, ${m.set.slice(0, 3).map((s) => `${s.by} ${s.share.toFixed(3)}`).join(", ")}, ${b.numTri()} triangles, ${Math.round((c.user + c.system) / 1e3)} ms of processor`);
    expect(m.says).toMatch(/grown/); expect(kg).toBeLessThanOrEqual(0.013); expect(m.proof.find((f) => f.id === "mount-sag-1-0")!.value).toBeLessThanOrEqual(0.1);
    // Its own look used cubes of about 0.9 mm. These are bigger and smaller, and the motor and the board press on a plain rectangle round their washers. Both are flat and stiff, so they keep the part flat where it's screwed to them.
    for (const cell of [1.1, 0.75]) { const t = other(m, a, cell, [{ line: four(21, 21), deep: 4, firm: true }, { line: four(32.5, 16.5), deep: 4, firm: true }]), w = t.worst(a.cases)[0], far = Math.max(...a.cases.map((x) => t.far(x, 1, 0, PULLEY).mm)); console.log(`  on ${t.cubes} cubes of ${t.cell.toFixed(2)} mm: works at ${w.share.toFixed(3)} of what it may, the pulley moves ${far.toFixed(4)} mm`); expect(w.share).toBeLessThan(1.1); expect(far).toBeLessThan(0.11); t.free(); }
  }, LONG);
  it("gives the same answer to the same question, and both sides alike when that's asked for", () => {
    const a = (): Ask => ({ ...shelf(), mirror: { at: O, out: [0, 1, 0] } }), [p, q] = [made(a()), made(a())]; expect(p.says).toMatch(/grown/); const [b] = sound(p, a()); expect(JSON.stringify(q)).toBe(JSON.stringify(p));
    const [l, r] = [1, -1].map((y) => b.trimByPlane([0, y, 0], 0)), m = r.mirror([0, 1, 0]), odd = (l.subtract(m).volume() + m.subtract(l).volume()) / b.volume(); console.log(`shelf, both sides alike: ${(p.pieces[0].kg * 1e3).toFixed(1)} g, ${(odd * 100).toFixed(2)}% of it on one side only`); expect(odd).toBeLessThan(0.01);
  }, LONG);
  it("stands on its feet, where they were asked for, and never goes through the floor", () => { const a = stand(), m = made(a), [b] = sound(m, a); console.log(`stand: ${(m.pieces[0].kg * 1e3).toFixed(1)} g, ${m.says}`); expect(b.boundingBox().min[2]).toBeGreaterThan(-0.01); expect(m.feet).toEqual(FEET); for (const [x, y] of FEET) expect(b.intersect(rodAt([x, y, 0.5], 5, 1)).volume(), "mm³ of stuff at a foot").toBeGreaterThan(0.9 * Math.PI * 25); }, LONG);
});
/** An upright rod, for asking what's inside it. */
const rodAt = (at: Vec, r: number, long: number): Manifold => solidOf(g.k, rod(r, long, "z", at, 48)) as Manifold;

describe("a plain block", () => {
  it("does for a small link, and both ends of its pins stay clear", () => {
    const a = link(60, 200), m = made(a), [b] = sound(m, a); console.log(`link: ${(m.pieces[0].kg * 1e3).toFixed(1)} g, $${m.cost.total.toFixed(2)}`); expect(m.says).toMatch(/plain block/); expect(m.cost.total).toBeLessThan(2.5);
    for (const x of [0, 60]) for (const s of [1, -1]) expect(b.intersect(solidOf(g.k, rod(6, 20, "y", [x, s * 16.1, 0], 48)) as Manifold).volume(), "mm³ where a washer goes").toBeLessThan(0.5);
  }, LONG);
  it("finds room for every nut when two places sit back to back", () => { for (const gap of [9, 12, 16]) { const a = spacer(gap), m = made(a), all = m.pieces.slice(1).flatMap((p) => p.bits.map((q) => ({ id: p.id, s: solid(q.s, p.pose) }))); sound(m, a); for (const [i, p] of all.entries()) for (const q of all.slice(i + 1)) if (p.id !== q.id) expect(p.s.intersect(q.s).volume(), `${p.id} in ${q.id}, mm³`).toBeLessThan(0.5); } }, LONG);
});

describe("next to a part drawn by hand", () => {
  it("weighs about the same, and holds", () => {
    // Drawn by hand for the same places: a wall 4 mm thick, an upright 5 mm thick that narrows to the bolt, and a rib on both sides of it. That's 18.4 g printed solid, and it works at 0.86 of what it may.
    const a = bracket(), m = made(a), [b] = sound(m, a), q = b.getMesh(), { pose, stuff, blank, kg } = m.pieces[0], { walls, fill } = blank as { walls: number; fill: number }, now = bears(stuff!, { warm: a.warm }), round = Array.from({ length: 32 }, (_, i): V2 => [13 * Math.cos((i * Math.PI) / 16), 13 * Math.sin((i * Math.PI) / 16)]);
    // The nuts pull the wall's plate flat, and the wheel's bolt has a wide washer on both sides of the upright.
    const t = feel(g.e, { solid: { at: q.vertProperties, tri: q.triVerts }, cell: 0.5, stuff: { e: now.e, nu: now.nu, rho: now.rho, ok: now.ok, across: 0.5, up: turned(pose.turn, [0, 0, 1]) }, ...(fill < 1 ? { fill: { wall: walls * 0.45, share: fill } } : {}), holds: [{ at: a.holds[0].at, out: a.holds[0].out, up: a.holds[0].up, line: four(20, 20), deep: 4, firm: true }, { at: [45, 2.7, 0], out: [0, 1, 0], up: [0, 0, 1], line: round, deep: 4, about: a.holds[1].at }] }), [w] = t.worst(a.cases); t.free();
    console.log(`wheel bracket: ${(kg * 1e3).toFixed(1)} g, $${m.cost.total.toFixed(2)}. ${m.says} It says ${m.set.find((x) => x.by === "strength")!.share.toFixed(3)}, and 0.5 mm cubes say ${w.share.toFixed(3)}`); expect(w.share).toBeLessThan(1); expect(kg).toBeLessThan(1.25 * 18.4e-3);
  }, LONG);
});

describe("going together", () => {
  for (const [name, a] of Object.entries(ROUND)) it(`leaves a way in for ${name}, all of it, and for every nut and washer`, () => {
    const q = a(), m = made(q), [b] = sound(m, q), h = q.holds[0], { d, long } = h.is as { d: number; long: number }, rodIn = (from: number, to: number) => b.intersect(solidOf(g.k, rod(d / 2 - 0.2, to - from, h.out[0] ? "x" : "y", add(h.at, mul(h.out, (from + to) / 2)), 48)) as Manifold).volume(), front = rodIn(-long, 40), back = rodIn(-long - 40, 0);
    console.log(`${q.id}: ${(m.pieces[0].kg * 1e3).toFixed(1)} g, $${m.cost.total.toFixed(2)}; ${front.toFixed(1)} mm³ in the way from the front, ${back.toFixed(1)} from behind`); // What a bar is part of, a motor say, stands in front. A bearing may come in from either side.
    expect(h.kind === "shaft" ? front : Math.min(front, back), "mm³ in its way").toBeLessThan(2); expect(thin(b, 0.7), "mm³ in the biggest bit that's thinner than a line and a half").toBeLessThan(5);
  }, LONG);
  it("makes a sound link for two pins that lie crosswise, though the room for a washer is a roof over nothing", () => { const a = crossed(), m = made(a); sound(m, a); console.log(`cross: ${(m.pieces[0].kg * 1e3).toFixed(1)} g, $${m.cost.total.toFixed(2)}`); expect(m.pieces[0].kg).toBeLessThan(0.02); }, LONG);
});

describe("what it says about itself", () => {
  it("is no more than cubes a third of the size find", () => {
    const a = cradle(), m = made(a), [b] = sound(m, a), q = b.getMesh(), { pose, stuff, blank } = m.pieces[0], { walls, fill } = blank as { walls: number; fill: number }, now = bears(stuff!, { warm: a.warm }), says = m.set.find((x) => x.by === "strength")!.share;
    // The bar lies along the bottom of its groove, and the wall presses on a plain rectangle round both screws.
    const t = feel(g.e, { solid: { at: q.vertProperties, tri: q.triVerts }, cell: 0.4, stuff: { e: now.e, nu: now.nu, rho: now.rho, ok: now.ok, across: 0.5, up: turned(pose.turn, [0, 0, 1]) }, ...(fill < 1 ? { fill: { wall: walls * 0.45, share: fill } } : {}), holds: [{ at: a.holds[0].at, out: a.holds[0].out, up: a.holds[0].up, line: four(8, 18), deep: 4, firm: true }, { at: [35, 0, 14.8], out: [0, 0, 1], up: [0, 1, 0], line: four(12, 2.5), deep: 2, about: a.holds[1].at }] }), [w] = t.worst(a.cases);
    console.log(`cradle: ${m.says} It says ${says.toFixed(3)}, and ${t.cubes} cubes of ${t.cell.toFixed(2)} mm say ${w.share.toFixed(3)}`); expect(w.share).toBeLessThan(1); expect(w.share / says).toBeLessThan(1.15); t.free();
  }, LONG);
  it("knows that nothing but the post holds what's on top of it", () => {
    const f = 120, a = post(f), m = made(a), [b] = sound(m, a), says = m.proof.find((x) => x.id === "post-bow")!.value as number, { e } = bears(m.pieces[0].stuff!, { warm: a.warm }); let most = 0;
    // Its stiffest section, all the way up and solid, held at the foot only. Nothing it could be made of bows out later than that.
    for (let z = 5; z < 150; z += 5) { const l = b.trimByPlane([0, 0, 1], z).trimByPlane([0, 0, -1], -z - 0.1).getMesh(), at = l.vertProperties, half = [0, 1].map((k) => { let v = 0; for (let i = k; i < at.length; i += 3) v = Math.max(v, Math.abs(at[i])); return 2 * v; }).sort((p, q) => p - q); most = Math.max(most, (half[1] * half[0] ** 3) / 12); }
    const euler = (Math.PI ** 2 * e * 1e3 * most) / (4 * 150 ** 2) / f; console.log(`post: ${(m.pieces[0].kg * 1e3).toFixed(1)} g, ${says} times the weight before it bows, and ${euler.toFixed(1)} if it were as thick as at its thickest all the way up`); expect(says).toBeLessThan(1.05 * euler);
  }, LONG);
});

describe("a part that's too long for the bed", () => {
  it("is printed in two halves that are bolted together, and bends like one piece", () => {
    const a = beam(20), m = made(a), [p, q] = sound(m, a), halves = m.pieces.slice().filter((x) => x.how === "print"), [j] = m.joins; expect(halves.length).toBe(2); expect(p.intersect(q).volume(), "one half in the other, mm³").toBeLessThan(0.5); expect(m.steps[2].title).toBe("Screw the two halves together");
    for (const h of halves) { const at = (h.bits[0].s as Extract<Solid, { k: "mesh" }>).p, wide = (k: number) => { const l = at.filter((_, i) => i % 3 === k); return Math.max(...l) - Math.min(...l); }; expect(Math.max(wide(0), wide(1)), "longer than from corner to corner").toBeLessThan(246 * Math.SQRT2 - Math.min(wide(0), wide(1))); }
    const about = print.guess(a, SHOP); if (isNo(about)) throw new Error(about.no); console.log(`beam: about $${about.total.toFixed(2)}`); expect(about.total / m.cost.total, "the guess counts two prints").toBeGreaterThan(0.6); expect(about.total / m.cost.total).toBeLessThan(1.4);
    // Every bolt goes through both.
    expect(j.holds).toEqual(halves.map((h) => h.id)); const bolts = m.pieces.filter((x) => j.parts.includes(x.id) && /-bolt-/.test(x.id)); expect(bolts.length).toBe(4); for (const b of bolts) for (const h of [p, q]) expect(h.intersect(solid(rod(4, 60), b.pose)).volume(), `${b.id} goes through`).toBeGreaterThan(20);
    // Glued into one, with the same walls and filling, it ought to bend as far as the two halves say together. Nothing here knows what goes through the joint.
    const one = g.k.m.Manifold.union([p.translate(mul(j.at[0].out, 0.02)), q]), s = one.getMesh(), now = bears(halves[0].stuff!, { warm: 23 }), blank = halves[0].blank as { walls: number; fill: number }; expect(one.decompose().length).toBe(1);
    const t = feel(g.e, { solid: { at: s.vertProperties, tri: s.triVerts }, cell: 2, stuff: { e: now.e, nu: now.nu, rho: now.rho, ok: now.ok }, ...(blank.fill < 1 ? { fill: { wall: blank.walls * 0.45, share: blank.fill } } : {}), holds: [...[0, 1].map((i) => ({ at: add(a.holds[i].at, [0, 2, 0]), out: a.holds[i].out, up: a.holds[i].up, about: a.holds[i].at, line: four(9.9, 9.9), deep: 4 })), { at: a.holds[2].at, out: a.holds[2].out, up: a.holds[2].up, line: four(17, 11), deep: 4 }] });
    const far = Math.max(...a.cases.map((c) => t.far(c, 0, 1).mm)), says = m.proof.filter((f) => /-sag-/.test(f.id)).reduce((x, f) => x + (f.value as number), 0); console.log(`beam: ${m.says} $${m.cost.total.toFixed(2)}, ${halves.map((h) => `${(h.kg * 1e3).toFixed(0)} g`).join(" and ")}; bends ${says.toFixed(3)} mm by halves and ${far.toFixed(3)} glued into one`); expect(far / says).toBeGreaterThan(0.85); expect(far / says).toBeLessThan(1.1); t.free();
    expect(print.prove!(m, a, SHOP, g).every((f) => f.ok), "the pushes it was made for").toBe(true); expect(print.prove!(m, beam(200), SHOP, g).every((f) => f.ok), "ten times the push").toBe(false); expect(made(a, m).pieces).toBe(m.pieces);
  }, LONG);
});

describe("a part that's there already", () => {
  it("is kept while it holds, fails when it doesn't, and is made again then", () => {
    const a = shelf(), m = made(a), tried = (b: Ask) => print.prove!(m, b, SHOP, g); expect(tried(a).every((f) => f.ok), "the pushes it was made for").toBe(true); const same = made(a, m); expect(same.pieces).toBe(m.pieces);
    const more = shelf(60), f = tried(more); expect(f.find((x) => x.id === "shelf-strength")!.ok, "six times the push").toBe(false); const again = made(more, m); sound(again, more); console.log(`shelf: ${(m.pieces[0].kg * 1e3).toFixed(1)} g for 10 N, ${(again.pieces[0].kg * 1e3).toFixed(1)} g for 60 N`); expect(again.pieces[0].kg).toBeGreaterThan(m.pieces[0].kg);
    // The shelf has gone up by 8 mm since, so nothing's there to hold it.
    const moved = shelf(); moved.holds[1].at = add(moved.holds[1].at, [0, 0, 8]); const why = tried(moved); expect(why.some((x) => !x.ok)).toBe(true); expect(why[0].says).toMatch(/made again/);
  }, LONG);
});

describe("when it can't be done", () => {
  const no = (a: Ask, shop = SHOP): No => { const m = print.bid(a, shop, g); if (!isNo(m)) throw new Error(`It made ${m[0].says}`); expect(m.no).toMatch(/^[A-Z].*\.$/); expect(m.no).not.toMatch(/undefined|NaN/); return m; };
  it("says so in plain words", () => {
    expect(print.can(SHOP)).toBe(true); expect(isNo(print.can(HAND) as No)).toBe(true); no(link(60, 200), HAND); expect(isNo(print.guess(link(60, 200), HAND))).toBe(true);
    expect(no({ ...link(60, 200), warm: 95 }).no).toMatch(/95 °C/); expect(no({ ...link(60, 200), cases: [] }).no).toMatch(/pushes on it/); expect(no({ ...link(60, 200), holds: [pin("near", O)], cases: [] }).no).toMatch(/only one thing/);
    const long = no(link(900, 80)); expect(long.no).toMatch(/920 mm long/); expect(long.no).toMatch(/Two halves wouldn't fit either/); expect(long.would?.[0].do).toBe("split"); const soon = print.guess(link(900, 80), SHOP); if (!isNo(soon)) throw new Error("the guess doesn't know that it's too big"); expect(soon.no).toMatch(/too big for the printer's bed, even in two halves/);
  });
  it("guesses near enough, in milliseconds", () => { for (const a of [mount(), shelf(), stand(), link(60, 200), link(420, 80)]) { const t = performance.now(); let q = print.guess(a, SHOP); for (let i = 0; i < 4; i++) q = print.guess(a, SHOP); const ms = (performance.now() - t) / 5; if (isNo(q)) throw new Error(q.no); console.log(`${a.id}: about $${q.total.toFixed(2)}, in ${ms.toFixed(1)} ms`); expect(q.total).toBeGreaterThan(1); expect(ms).toBeLessThan(100); } });
  it("answers the two kept questions with a sound part or a plain no", () => { for (const a of JSON.parse(readFileSync(new URL("./coreAsks.json", import.meta.url), "utf8")) as Ask[]) { const m = print.bid(a, SHOP, g); if (isNo(m)) { console.log(`${a.id}: ${m.no}`); no(a); } else sound(m[0], a); } }, LONG);
});
