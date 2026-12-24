// What the saw and the drill hand back, held to what anybody can check: sums from a book on beams, the shop's own list, a ruler, and that nothing is where something else is. The engine's own known answers are in engine/tests/sticks.rs and frame.rs.
import type { Manifold } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { stock } from "../src/bench/core/shop";
import { isNo, type Ask, type Case, type Gear, type Hold, type Made, type No, type Piece, type Pose, type Workshop } from "../src/bench/core/types";
import { best, rod, roundIn, type Round } from "../src/bench/core/ways/rod";
import { one, stick } from "../src/bench/core/ways/stick";
import { several } from "../src/bench/core/ways/sticks";
import { circle, oblong, worked, type Straight } from "../src/bench/core/ways/straight";
import { eulerOf } from "../src/bench/machine/limbs";
import { box, put, rod as round, solidOf, type Solid } from "../src/bench/machine/solid";
import { START, type ToolId } from "../src/bench/materials/tools";
import { dot, sub, times, turned, type Mat, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let g: Gear; beforeAll(async () => { g = await tools(); });
/** A saw, a drill and what else a drawer has in it: no printer. */
const HAND: Workshop = { tools: START.filter((t) => t !== "printer"), hour: 15 }, O: Vec = [0, 0, 0], SQUARE: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1], DOWN = { g: [0, 0, -9.81] as Vec, spin: O, spinup: O, about: O }, LONG = 120_000;

// ---- questions to ask it ----
const push = (says: string, on: [hold: number, f: Vec, m?: Vec][], o: Partial<Case> = {}): Case => ({ says, on: on.map(([hold, f, m]) => ({ hold, f, m: m ?? O })), own: DOWN, times: 1000, from: "run", ...o }), by = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k];
const ask = (id: string, name: string, holds: Hold[], cases: Case[], o: Partial<Ask> = {}): Ask => ({ id, name, holds, cases, still: [], keep: [], gram: 0, warm: 25, wet: false, ...o }), harder = (a: Ask, k: number): Ask => ({ ...a, cases: a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ hold: o.hold, f: by(o.f, k), m: by(o.m, k) })) })) });
const hand = (id: string, at: Vec): Hold => ({ id, kind: "hand", is: {}, at, out: [0, 0, 1], up: [1, 0, 0], thing: "", port: "" });
/** An arm 480 mm long that turns on an 8 mm pin a quarter of the way along. The pin pushes with 15 N, its short end gets 3.4 N and its long one 0.7 N, while it speeds up at 60 rad/s2. */
const arm = (gram: number, at = 120): Ask => { const go = (s: number) => push("it's thrown", [[0, [0, 0, 15 * s]], [1, [0, 0, -3.4 * s]], [2, [0, 0, -0.7 * s]]], { own: { ...DOWN, spinup: [0, 60, 0] } }); return ask("arm", "Arm", [{ id: "axle", kind: "pin", is: { d: 8, long: 60, most: 60 }, at: [at, 0, 0], out: [0, 1, 0], up: [0, 0, 1], thing: "axle", port: "mid", free: ["turns"] }, hand("short", [0, 0, 0]), hand("long", [480, 0, 0])], [go(1), go(-1)], { gram }); };
/** The 26 ways out of the middle of a cube. */
const ALL: Vec[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Vec => [x, y, z]))).filter((v) => v.some((x) => x)).map((v) => by(v, 1 / Math.hypot(...v)));
/** A stand for an axle 294 mm up and 100 mm wide, with a slot 60 mm wide down its middle where nothing may be. The axle is pushed 13 N any way, and a hand leans on the top with 50 N any way that isn't up. */
const SLOT: Vec = [500, 60, 800], stand = (): Ask => {
  const pin = (id: string, y: number): Hold => ({ id, kind: "pin", is: { d: 8, long: 18, most: 45, nuts: 16 }, at: [0, y, 294], out: [0, -Math.sign(y), 0], up: [0, 0, 1], thing: "axle", port: id }), foot = (i: number, x: number, y: number): Hold => ({ id: `foot${i}`, kind: "foot", is: { r: 3, mu: 0.4 }, at: [x * 150, y * 60, 0], out: [0, 0, -1], up: [1, 0, 0], thing: "", port: "", roam: { x: x > 0 ? [-100, 250] : [-250, 100], y: y > 0 ? [-30, 340] : [-340, 30] } });
  return ask("stand", "Stand", [pin("left", 50), pin("right", -50), foot(1, 1, 1), foot(2, 1, -1), foot(3, -1, 1), foot(4, -1, -1), hand("hand", [0, 50, 313])], [...ALL.map((v) => push("it throws", [[0, by(v, 6.5)], [1, by(v, 6.5)]])), ...ALL.filter((v) => v[2] < 0.1).map((v) => push("somebody leans on the top", [[6, by(v, 50)]], { from: "life", times: 100 })), push("it just stands there", [], { from: "always", long: true, times: 1 })], { still: [{ a: 0, b: 2, mm: 3 }, { a: 1, b: 3, mm: 3 }], keep: [{ s: box(...SLOT, [0, 0, 400]), pose: { at: O, turn: SQUARE }, says: "The arm's swing" }] });
};
/** Three pins at the corners of a triangle, with a motor in the middle of it. */
const bracket = (): Ask => { const pin = (id: string, x: number, z: number): Hold => ({ id, kind: "pin", is: { d: 6, long: 20, most: 40 }, at: [x, 0, z], out: [0, -1, 0], up: [0, 0, 1], thing: id, port: "mid" }); return ask("bracket", "Bracket", [pin("one", 0, 0), pin("two", 220, 0), pin("three", 0, 180)], [push("the far pin is pulled", [[0, [0, 0, 30]], [1, [0, 0, -30]]]), push("the top pin is pushed", [[0, [-20, 0, 0]], [2, [20, 0, 0]]]), push("somebody pushes it sideways", [[0, [0, 8, 0]], [1, [0, -4, 0]], [2, [0, -4, 0]]])], { still: [{ a: 1, b: 0, mm: 1.5 }], keep: [{ s: box(30, 30, 30), pose: { at: [110, 0, 110], turn: SQUARE }, says: "The motor" }], gram: 0.01 }); };
/** The same question, with everything in it turned about one line. */
const leant = (a: Ask, k: Vec, deg: number): Ask => { const h = (deg * Math.PI) / 180, l = Math.hypot(...k), [x, y, z] = k.map((v) => v / l), s = Math.sin(h), c = Math.cos(h), t = 1 - c, R: Mat = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], go = (v: Vec) => turned(R, v); return { ...a, holds: a.holds.map((q) => ({ ...q, at: go(q.at), out: go(q.out), up: go(q.up) })), cases: a.cases.map((q) => ({ ...q, on: q.on.map((o) => ({ hold: o.hold, f: go(o.f), m: go(o.m) })), own: { g: go(q.own.g), spin: go(q.own.spin), spinup: go(q.own.spinup), about: go(q.own.about) } })), keep: a.keep.map((q) => ({ ...q, pose: { at: go(q.pose.at), turn: times(R, q.pose.turn) } })) }; };
/** 100 N in the middle of a bar held at both ends, 140 mm apart. */
const EYE = (id: string, x: number): Hold => ({ id, kind: "eye", is: { d: 3 }, at: [x, 0, 100], out: [1, 0, 0], up: [0, 0, 1], thing: id, port: "loop" }), bar = (): Ask => ask("bar", "Bar", [EYE("left", -70), EYE("middle", 0), EYE("right", 70)], [push("somebody pulls the middle down with 100 N", [[0, [0, 0, 50]], [1, [0, 0, -100]], [2, [0, 0, 50]]])]);
/** A wheel that turns on an axle between two clamps, 80 mm apart, with somebody leaning on it. */
const wheel = (o: { free?: Hold["free"]; off?: number; keep?: Ask["keep"] } = {}): Ask => { const bore = (id: string, x: number, s: 1 | -1, is: object, more: Partial<Hold>): Hold => ({ id, kind: "bore", is, at: [x, 0, 50], out: [s, 0, 0], up: [0, 0, 1], thing: id, port: "bore", ...more }), clamp = { d: 8, long: 14, grip: "clamp" }, may = { along: 375, across: 1700, twist: 1.5 }, l = [bore("left-foot", -40, -1, clamp, { may }), bore("right-foot", 40, 1, clamp, { may }), bore("wheel", -5, 1, { d: 8, long: 10, grip: "turns" }, { free: o.free ?? ["turns"] })]; if (o.off) l[1].at = [40, o.off, 50]; return ask("axle", "Axle", l, [push("somebody leans on the wheel", [[0, [30, 0, 50]], [1, [0, 0, 50]], [2, [-30, 0, -100]]], { from: "life" })], { still: [{ a: 2, b: 0, mm: 1 }], keep: o.keep ?? [] }); };

// ---- what to look at in an answer ----
const ok = <T>(m: T | No): T => { if (isNo(m)) throw new Error(m.no); return m; }, good = (m: ReturnType<typeof one>): Made => { if (!("way" in m)) throw new Error(m.no.no); return m; }, refused = (m: unknown): No => { if (!isNo(m)) throw new Error("it was made after all"); return m; };
type Sawn = Piece & { blank: Extract<NonNullable<Piece["blank"]>, { way: "stick" }> }; const sawn = (m: Made): Sawn[] => m.pieces.filter((p): p is Sawn => p.how === "stick" && p.blank?.way === "stick"), solid = (s: Solid, p: Pose): Manifold => solidOf(g.k, put(s, p.at, eulerOf(p.turn))) as Manifold, body = (p: Piece): Manifold => solid(p.bits[0].s, p.pose), sum = (l: readonly number[]) => l.reduce((s, x) => s + x, 0);
const share = (m: Made, id: string) => m.proof.find((f) => f.id.endsWith(id))!, words = (m: Made) => [m.says, ...m.steps.flatMap((s) => [s.title, s.text]), ...m.proof.map((f) => f.says), ...m.grips.flatMap((q) => [q.says ?? ""])];
/** Whether these all come out of so many lengths, with a saw cut between two: the longest first, each where it still fits. */
const fits = (cuts: number[], long: number, n: number, kerf = 2): boolean => { const left = Array.from({ length: n }, () => long + kerf); return [...cuts].sort((a, b) => b - a).every((c) => { const i = left.findIndex((x) => x >= c + kerf - 1e-6); if (i < 0) return false; left[i] -= c + kerf; return true; }); };
/** Somebody could buy this, saw it, drill it and screw it together. */
function sound(m: Made, a: Ask): Manifold[] {
  const l = sawn(m), b = l.map(body), sold = stock(HAND, { form: ["strip", "board"] }); expect(m.way).toBe("stick"); expect(l.length).toBeGreaterThan(0); expect(m.grips.length).toBe(a.holds.length); expect(m.proof.filter((f) => !f.ok).map((f) => f.says)).toEqual([]);
  // Every piece is a size that's sold, and together they come out of the whole lengths that are paid for.
  const kinds = new Map<string, Sawn[]>(); for (const p of l) { const k = `${p.stuff} ${p.blank.w} ${p.blank.t}`; kinds.set(k, [...(kinds.get(k) ?? []), p]); } for (const [k, q] of kinds) { const [stuff, w, t] = k.split(" "), s = sold.find((x) => x.stuff === stuff && Math.abs(Math.max(x.w, x.t) - Number(w)) < 0.01 && Math.abs(Math.min(x.w, x.t) - Number(t)) < 0.01); expect(s, `${k} is sold`).toBeTruthy(); const n = sum(q.map((p) => p.price)) / s!.price; expect(Math.abs(n - Math.round(n)), `${n} lengths of ${k}`).toBeLessThan(0.01); expect(fits(q.map((p) => p.blank.long), s!.long, Math.round(n)), `${q.map((p) => p.blank.long)} mm out of ${Math.round(n)} × ${s!.long}`).toBe(true); }
  // It weighs what wood that size weighs. No two pieces share a place, and nothing that has to stay clear is in the way.
  for (const [i, p] of l.entries()) { expect(p.kg / (b[i].volume() * 1e-9 * (p.stuff === "pine" ? 460 : NaN))).toBeCloseTo(1, 1); for (let j = 0; j < i; j++) expect(b[i].intersect(b[j]).volume(), `${p.name} and ${l[j].name}, mm3`).toBeLessThan(1); for (const k of a.keep) expect(b[i].intersect(solid(k.s, k.pose)).volume(), `${p.name} in ${k.says}, mm3`).toBeLessThan(1); }
  // Two screws or more wherever two of them meet, each well inside both.
  for (const j of m.joins) { const on = j.holds.map((h) => l.find((p) => p.id === h)); if (on.some((p) => !p)) continue; expect(j.at.length, `screws from ${j.holds.join(" to ")}`).toBeGreaterThanOrEqual(2); for (const q of j.at) for (const p of on as Sawn[]) { const d = sub(q.at, p.pose.at), t = p.pose.turn, x = [0, 1, 2].map((k) => Math.abs(dot(d, [t[k], t[3 + k], t[6 + k]]))); expect(p.blank.long / 2 - x[0]).toBeGreaterThan(8); const flat = [1, 2].filter((k) => Math.abs(dot(q.out, [t[k], t[3 + k], t[6 + k]])) < 0.5); for (const k of flat) expect((k === 1 ? p.blank.w : p.blank.t) / 2 - x[k]).toBeGreaterThan(5); } }
  if (l.length > 1) { const seen = new Set([l[0].id]); for (let more = true; more; ) { more = false; for (const j of m.joins) if (j.holds.some((h) => seen.has(h)) && j.holds.some((h) => l.some((p) => p.id === h) && !seen.has(h))) { j.holds.forEach((h) => seen.add(h)); more = true; } } expect(l.every((p) => seen.has(p.id)), "all of it joins up").toBe(true); }
  expect(m.cost.buy).toBeCloseTo(sum(m.pieces.map((p) => p.price * (p.count ?? 1))), 1); expect(m.cost.kg).toBeCloseTo(sum(m.pieces.map((p) => p.kg * (p.count ?? 1))), 5); expect(m.cost.total).toBeCloseTo(m.cost.buy + (m.cost.hands * HAND.hour) / 60 + m.cost.kg * 1000 * a.gram, 1);
  // It only asks for tools that are ticked, and in plain words.
  for (const t of m.tools ?? []) expect(HAND.tools).toContain(t.tool as ToolId); for (const t of words(m)) expect(t).not.toMatch(/undefined|NaN|Infinity|\u2014|\bprinter\b|\blaser\b/); return b;
}

describe("sums on paper", () => {
  const S = { e: 200, g: 77, rho: 7850, ok: 100, long: 100, shear: 0.577 }, line = (long: number, sec: Straight["sec"], gaps: Straight["gaps"] = []): Straight => ({ u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], mid: O, long, sec, gaps }), still: Case["own"] = { g: O, spin: O, spinup: O, about: O };
  it("bend rods and sticks the way books say", () => {
    for (const d of [6, 8, 10]) { const at: Vec[] = [[-70, 0, 0], [70, 0, 0], O], r = worked(line(140, circle(d)), at, [push("x", [[0, [0, 0, 50]], [1, [0, 0, 50]], [2, [0, 0, -100]]], { own: still })], S, [{ a: 2, b: 0 }]), bend = (100 * 140) / 4 / ((Math.PI * d ** 3) / 32), slide = ((4 / 3) * 50) / ((Math.PI / 4) * d * d), I = (Math.PI * d ** 4) / 64, A = (Math.PI / 4) * d * d; expect(r.share).toBeCloseTo(Math.hypot(bend / 100, slide / 57.7), 6); expect(r.far[0]).toBeCloseTo((100 * 140 ** 3) / (48 * 200e3 * I) + (100 * 140) / (4 * 77e3 * A * 0.9), 6); }
    const W = { ...S, e: 9.7, g: 0.6, rho: 460, ok: 1, long: 1, shear: 1e9 }, L = 480, sec = oblong(18, 18);
    // Free in space and pushed at one end, a stick bends most a third of the way along: 4/27 of the push times its length.
    const third = ((4 / 27) * 10 * L) / (18 ** 3 / 6), thrown = push("x", [[0, [0, 0, 10]]], { own: still }); expect(worked(line(L, sec), [[-L / 2, 0, 0], [-L / 6, 0, 0]], [thrown], W).share).toBeCloseTo(third, 6);
    // It looks there even if nothing touches it: within 2%.
    expect(worked(line(L, sec), [[-L / 2, 0, 0]], [thrown], W).share / third).toBeGreaterThan(0.98);
    // Spun about its middle, it's pulled hardest there: an eighth of its weight times its length times how fast squared.
    expect(worked(line(L, sec), [O], [push("x", [], { own: { ...still, spin: [0, 0, 100] } })], W).share * 18 * 18).toBeCloseTo((460 * 18 * 18 * L * 1e-9 * 1e4 * 0.48) / 8, 6);
    // An 8 mm hole through the middle of 44 × 18: what's left above and below it carries everything.
    expect(worked(line(600, oblong(44, 18), [{ s: 0, d: 8, off: 0, way: 1 }]), [[-300, 0, 0], [300, 0, 0], O], [push("x", [[0, [0, 20, 0]], [1, [0, 20, 0]], [2, [0, -40, 0]]], { own: still })], { ...W, ok: 3.444 }).share).toBeCloseTo((40 * 600) / 4 / ((18 * (44 ** 3 - 8 ** 3)) / (6 * 44)) / 3.444, 6);
  });
});

describe("a rod", () => {
  const steel = (b: Round) => b.of.stuff === "steel" && b.of.form === "rod", only = (d: number) => (b: Round) => steel(b) && b.of.w === d;
  it("takes 8 mm of steel for 100 N in the middle of 140 mm, not 6 and not 10", () => {
    const m = ok(best(bar(), HAND, g, steel)), byHand = (d: number) => (100 * 140) / 4 / ((Math.PI * d ** 3) / 32); expect((m.pieces[0].blank as { d: number }).d).toBe(8); expect(share(m, "-strength").value / byHand(8)).toBeCloseTo(1, 1); expect(byHand(8)).toBeCloseTo(69.6, 1);
    // 6 mm would work at 165 MPa, and 10 mm at 36: it does, but costs more.
    expect(refused(best(bar(), HAND, g, only(6))).no).toMatch(/1\.2 times what it may bear/); const ten = ok(best(bar(), HAND, g, only(10))); expect(share(ten, "-strength").value / byHand(10)).toBeCloseTo(1, 1); expect(ten.cost.total).toBeGreaterThan(m.cost.total + 1); console.log(`rod: ${m.says} $${m.cost.total.toFixed(2)}, ${share(m, "-strength").value} MPa; 10 mm $${ten.cost.total.toFixed(2)}, ${share(ten, "-strength").value} MPa`);
  });
  it("is the cheapest of everything round that shops sell", () => {
    const m = ok(rod.bid(bar(), HAND, g))[0], each = roundIn(HAND).flatMap((b) => { const x = best(bar(), HAND, g, (q) => q.of === b.of); return isNo(x) ? [] : [x.cost.total]; }); expect(each.length).toBeGreaterThan(4); expect(m.cost.total).toBeCloseTo(Math.min(...each), 6); const q = ok(rod.guess(bar(), HAND)); expect(q.total).toBeLessThan(1.2 * m.cost.total);
    expect(rod.prove!(m, bar(), HAND, g)).toEqual(m.proof); expect(rod.prove!(m, harder(bar(), 3), HAND, g).some((f) => !f.ok)).toBe(true); for (const t of words(m)) expect(t).not.toMatch(/undefined|NaN|Infinity|\u2014/);
  });
  it("gets lock nuts either side of a wheel, and a plain one is turned down", () => {
    const m = ok(best(wheel(), HAND, g)); expect(m.says).toMatch(/M8 threaded rod/); expect(m.pieces.filter((p) => /lock nut/.test(p.name)).reduce((s, p) => s + (p.count ?? 1), 0)).toBeGreaterThanOrEqual(2); expect(m.proof.every((f) => f.ok)).toBe(true); const n = refused(best(wheel(), HAND, g, (b) => !b.size)); expect(n.no).toMatch(/sliding along the rod/); expect(n.would![0].hold).toBe("wheel");
    // Nobody says how true a rod from a shop is, so nothing slides along one in a hole of its own size.
    expect(refused(best(wheel({ free: ["slides"] }), HAND, g)).no).toMatch(/isn't smooth or true enough/);
  });
  it("says what would help: how far to move a place, or what's in the way", () => {
    const n = refused(best(wheel({ off: 1.5 }), HAND, g)), w = n.would!.find((x) => x.do === "port")!; expect(w.hold).toBe("right-foot"); expect(w.by).toEqual([0, -1.5, 0]); expect(isNo(best(wheel({ off: 1.5 + w.by![1] }), HAND, g))).toBe(false);
    expect(refused(best(wheel({ keep: [{ s: box(10, 10, 10), pose: { at: [20, 0, 50], turn: SQUARE }, says: "The battery" }] }), HAND, g)).no).toMatch(/run into the battery/);
  });
});

describe("one stick", () => {
  // From nothing but the shop's list: 8 mm holes want 12 mm of wood all round their middle, so a side at least 24 mm wide, and the pad wants 5 mm of thickness or more.
  const holds = () => stock(HAND, { form: ["strip", "board"], stuff: "pine" }).filter((s) => [[s.w, s.t], [s.t, s.w]].some(([face, deep]) => face >= 24 && deep >= 5 && deep <= 60)), grams = (s: { w: number; t: number }) => 480 * s.w * s.t * 460e-6, least = <T>(l: T[], f: (x: T) => number): T => l.reduce((p, x) => (f(x) < f(p) ? x : p)), size = (m: Made) => { const b = sawn(m)[0].blank; return [b.w, b.t]; };
  it("is the lightest square that leaves wood beside the hole when a gram costs 5 cents, and the cheapest when it costs nothing", () => {
    const square = (s: { w: number; t: number }) => s.w === s.t, l = holds().filter(square); for (const [gram, want] of [[0.05, least(l, grams)], [0, least(l, (s) => s.price)]] as const) { const m = good(one(arm(gram), HAND, g, square)); sound(m, arm(gram)); expect(size(m)).toEqual([want.w, want.t]); console.log(`arm, squares, $${gram} a gram: ${m.says} $${m.cost.total.toFixed(2)}, ${(m.cost.kg * 1e3).toFixed(0)} g`); }
    // Every smaller square is turned down for the wood it would leave.
    for (const s of stock(HAND, { form: "strip", stuff: "pine" }).filter((s) => square(s) && s.w < 24)) expect("way" in one(arm(0), HAND, g, (x) => x.w === s.w && x.t === s.t)).toBe(false);
  });
  it("finds the best of everything that's sold, whatever a gram costs", () => {
    for (const gram of [0.05, 0]) { const a = arm(gram), want = least(holds(), (s) => s.price + grams(s) * gram), cpu = process.cpuUsage(), m = good(one(a, HAND, g)), c = process.cpuUsage(cpu); sound(m, a); expect(size(m)).toEqual([Math.max(want.w, want.t), Math.min(want.w, want.t)]); expect((c.user + c.system) / 1e6).toBeLessThan(10); console.log(`arm, everything, $${gram} a gram: ${m.says} $${m.cost.total.toFixed(2)}, ${(m.cost.kg * 1e3).toFixed(0)} g, ${Math.round((c.user + c.system) / 1e3)} ms of processor`);
      // Each size by itself: none of them comes to less.
      for (const s of stock(HAND, { form: ["strip", "board"] })) { const x = one(a, HAND, g, (q) => q.of.id === s.id); if ("way" in x) expect(x.cost.total).toBeGreaterThanOrEqual(m.cost.total - 1e-9); } }
  }, LONG);
  it("is guessed at in milliseconds, near what it comes to", () => {
    // A new question each time, so nothing is remembered from the last. The first few warm it up.
    const spent: number[] = []; for (let i = 0; i < 12; i++) { const a = arm(0.05, 120 + i), cpu = process.cpuUsage(), q = ok(stick.guess(a, HAND)), c = process.cpuUsage(cpu); spent.push((c.user + c.system) / 1e3); if (i > 9) expect(q.total / good(one(a, HAND, g)).cost.total).toBeCloseTo(1, 1); } const usual = [...spent].sort((p, q) => p - q)[6]; console.log(`arm, guess: ${spent[0].toFixed(0)} ms of processor the first time, then ${usual.toFixed(1)}`); expect(usual).toBeLessThan(40);
  });
  it("has its hole where the pin goes, square through it, and far enough from the end", () => {
    const a = arm(0.05), m = good(one(a, HAND, g)), [b] = sound(m, a), p = sawn(m)[0]; expect(p.blank.long).toBe(480); expect(p.blank.holes.length).toBe(1); expect(b.intersect(solid(round(3.95, 200, "y"), { at: a.holds[0].at, turn: SQUARE })).volume()).toBeLessThan(1); expect(b.intersect(solid(round(4.6, 200, "y"), { at: a.holds[0].at, turn: SQUARE })).volume()).toBeGreaterThan(10);
    // With the pin 10 mm from the end of what it has to reach, the stick goes on until the wood past the hole won't split out: 28 mm at the least, three and a half times the hole.
    const n = arm(0.05, 10), q = sawn(good(one(n, HAND, g)))[0].blank; expect(Math.min(q.holes[0].at, q.long - q.holes[0].at)).toBeGreaterThanOrEqual(28); expect(q.long).toBeGreaterThan(480 + 15);
  });
  it("is tried again with other pushes without being made again", () => {
    const a = arm(0), m = good(one(a, HAND, g)); expect(stick.prove!(m, a, HAND, g)).toEqual(m.proof); expect(stick.prove!(m, harder(a, 200), HAND, g).some((f) => !f.ok)).toBe(true); const moved = { ...a, holds: a.holds.map((h, i) => (i ? h : { ...h, at: [126, 0, 0] as Vec })) }; expect(stick.prove!(m, moved, HAND, g).map((f) => [f.ok, f.says])).toEqual([[false, "It has to be held another way now, so it has to be made again."]]);
    expect(stick.prove!(m, { ...a, holds: a.holds.map((h) => (h.id === "long" ? { ...h, at: [480, 0, 200] as Vec } : h)) }, HAND, g).map((f) => f.ok)).toEqual([false]);
  });
  it("says how far a place has to move, and is made once it has", () => {
    const a = arm(0), off: Ask = { ...a, holds: [...a.holds, { ...a.holds[0], id: "second", thing: "second", at: [300, 9, 0], is: { d: 8, long: 18 } }] }, n = refused(stick.bid(off, HAND, g)), w = n.would?.find((x) => x.do === "port" && x.by); if (!w) throw new Error(n.no); const near = { ...off, holds: off.holds.map((h) => (h.id === w.hold ? { ...h, at: [h.at[0] + w.by![0], h.at[1] + w.by![1], h.at[2] + w.by![2]] as Vec } : h)) }; sound(good(one(near, HAND, g)), near);
  });
  it("says what's pushed too hard before it says what nobody has measured", () => { const n = refused(stick.bid(harder(arm(0), 400), HAND, g)); expect(n.no).toMatch(/times what it may/); expect(n.would!.some((w) => w.do === "job" || w.do === "thing")).toBe(true); });
});

describe("several sticks", () => {
  it("make a stand that could be bought, sawn and screwed together, in under 10 seconds, and the same one every time", () => {
    const a = stand(), t = performance.now(), q = ok(stick.guess(a, HAND)), quick = performance.now() - t; let cpu = process.cpuUsage(); const [m] = ok(stick.bid(a, HAND, g)); let c = process.cpuUsage(cpu); const spent = (c.user + c.system) / 1e6; console.log(`stand: ${m.says} $${m.cost.total.toFixed(2)}, ${(m.cost.kg * 1e3).toFixed(0)} g, ${m.joins.length} joins, ${spent.toFixed(1)} s of processor; guess $${q.total.toFixed(2)} in ${quick.toFixed(0)} ms`); const b = sound(m, a);
    expect(spent).toBeLessThan(10); expect(quick).toBeLessThan(200); expect(q.total).toBeLessThan(m.cost.total); expect(m.cost.total).toBeLessThan(30);
    // Nothing is in the slot, whatever `keep` says, nothing is under the floor, and its feet are on it.
    const slot = solid(box(...SLOT, [0, 0, 400]), { at: O, turn: SQUARE }); for (const s of b) { expect(s.intersect(slot).volume()).toBeLessThan(1); expect(s.boundingBox().min[2]).toBeGreaterThan(-0.05); } expect(m.feet!.length).toBe(4); for (const f of m.feet!) { expect(f[2]).toBeCloseTo(0, 3); expect(b.some((s) => { const x = s.boundingBox(); return x.min[2] < 0.05 && f[0] > x.min[0] - 0.05 && f[0] < x.max[0] + 0.05 && f[1] > x.min[1] - 0.05 && f[1] < x.max[1] + 0.05; }), `there's wood over ${f}`).toBe(true); }
    // By hand: 50 N along the slot, 313 mm up, would lift its back feet off the floor if its own weight didn't hold them down.
    const kg = m.cost.kg, mid = sum(sawn(m).map((p, i) => { const w = b[i].volume(); return (p.pose.at[0] * w) / sum(b.map((x) => x.volume())); })), front = Math.max(...m.feet!.map((f) => f[0])), back = Math.min(...m.feet!.map((f) => f[0])), slides = (0.4 * kg * 9.81) / 50, holdsDown = Math.min(front - mid, mid - back) * kg * 9.81; expect(holdsDown).toBeGreaterThan(1.2 * Math.min(1, slides) * 50 * 313);
    cpu = process.cpuUsage(); const again = stick.prove!(m, a, HAND, g); c = process.cpuUsage(cpu); expect(again.map((f) => [f.id, f.ok])).toEqual(m.proof.map((f) => [f.id, f.ok])); again.forEach((f, i) => expect(Math.abs(f.value / m.proof[i].value - 1), f.id).toBeLessThan(2e-3)); expect(JSON.stringify(ok(stick.bid(a, HAND, g))[0])).toBe(JSON.stringify(m));
    // Five times the push is too much for it. So is one screw at a corner instead of two: it turns like a hinge.
    expect(stick.prove!(m, harder(a, 5), HAND, g).some((f) => !f.ok)).toBe(true); const k = m.joins.findIndex((j) => j.how === "woodscrew" || j.how === "bolt"), loose = { ...m, joins: m.joins.map((j, i) => (i === k ? { ...j, at: j.at.slice(0, 1) } : j)) }; expect(stick.prove!(loose, a, HAND, g).filter((f) => !f.ok).map((f) => f.says).join(" ")).toMatch(/one screw|hinge/);
  }, LONG);
  it("hold a bracket the same way however it leans", () => {
    const a = bracket(), m = ok(several(a, HAND, g)); sound(m, a); console.log(`bracket: ${m.says} $${m.cost.total.toFixed(2)}`); for (const [k, deg] of [[[0, 1, 0], 35], [[1, 2, 3], 50]] as [Vec, number][]) { const b = leant(a, k, deg), n = ok(several(b, HAND, g)); sound(n, b); expect(n.cost.total).toBeCloseTo(m.cost.total, 6); expect(stick.prove!(n, b, HAND, g)).toEqual(n.proof); }
  }, LONG);
});

describe("what it won't do", () => {
  it("says so in words, and what would help", () => {
    const a = arm(0); expect(refused(stick.bid({ ...a, cover: { against: ["rain"], over: { lo: O, hi: [100, 100, 100] } } }, HAND, g)).would![0].do).toBe("split"); expect(refused(stick.bid({ ...a, hum: 40 }, HAND, g)).no).toMatch(/ring under 40 Hz/); expect(refused(stick.bid({ ...a, cases: [] }, HAND, g)).no).toMatch(/Nobody has worked out yet what pushes on it/);
    expect(refused(stick.guess({ ...a, hum: 40 }, HAND)).no).toMatch(/ring/); const bare = stick.can({ tools: ["drill", "screwdrivers"], hour: 15 }); expect(refused(bare).would?.some((w) => w.do === "tool")).toBe(true); expect(stick.can(HAND)).toBe(true); expect(rod.can(HAND)).toBe(true);
  });
  it("says what's in the way", () => { const a = arm(0), wall = { s: box(60, 200, 200), pose: { at: [300, 0, 0] as Vec, turn: SQUARE }, says: "The wall" }, n = one({ ...a, keep: [wall] }, HAND, g); expect("way" in n ? n.says : n.no.no).toBe("It would run into the wall."); });
});
