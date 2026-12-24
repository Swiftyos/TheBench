// Placing loose things in the smallest box, and the case made round them: in a shed with hand tools, with a printer, and with a laser as well.
// Sizes of the boards and the battery come from their makers' drawings and photos. Heights of parts on the boards are the least certain.
import { expect, test } from "vitest";
import { bent, cover, pressing, worked } from "../src/bench/core/ways/cover";
import { gaps, inside as within1, treeOf, type Placed as Stands } from "../src/bench/sim/touch";
import { eulerOf } from "../src/bench/machine/limbs";
import { isNo, type Ask, type Case, type Gear, type Hold, type Made, type PortKinds, type Workshop } from "../src/bench/core/types";
import { box, cut, disc, join, put, rect, rod, shapeOf, type Solid, type V2 } from "../src/bench/machine/solid";
import { START } from "../src/bench/materials/tools";
import { add, cross, mul, sub, times, turned, type Engine, type Mat, type Vec } from "../src/bench/sim/engine";
import { place, type Loose, type Loosely, type Placed, type Room } from "../src/bench/sim/place";
import { tools } from "./machineKit";

/** How long this has worked so far, ms. By the clock on the wall, a crowded computer would fail what is quick enough. */
const busy = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const HOUR = 12, HAND: Workshop = { tools: START.filter((t) => t !== "printer"), hour: HOUR }, PRINT: Workshop = { tools: [...START], hour: HOUR }, LASER: Workshop = { tools: [...START, "diodelaser"], hour: HOUR };
const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Solid => box(x1 - x0, y1 - y0, z1 - z0, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), INF = Infinity;

/** Something to put in a case: its real shape, its screw holes, what has to be reached from outside, and room for its plugs. */
type Toy = { id: string; name: string; turn: "any" | "flat"; s: Solid; lo: Vec; hi: Vec; holes?: PortKinds["holes"] & { at: Vec }; windows?: ({ id: string; at: Vec; out: Vec; up: Vec } & PortKinds["window"])[]; /** It rests on this face. */ rests?: { at: Vec; out: Vec; up: Vec; line: V2[] }; room?: Room[] };
const board = (x: number, y: number, spots: V2[], d: number): Solid => cut(slab(0, x, 0, y, 0, 1.6), ...spots.map(([a, b]) => rod(d / 2, 4, "z", [a, b, 0.8], 16)));
const A: V2[] = [[3.99, 3.75], [53.99, 3.75], [3.99, 38.75], [53.99, 38.75]], B: V2[] = [[3.2, 3.25], [56.9, 3.25], [3.2, 39.35], [56.9, 39.35]];
/** Room for a post under each screw hole and for the driver above it. */
const screwed = (l: V2[]): Room[] => l.flatMap(([x, y]): Room[] => [{ lo: [x - 3.8, y - 3.8, -INF], hi: [x + 3.8, y + 3.8, 0], share: true }, { lo: [x - 3.8, y - 3.8, 1.6], hi: [x + 3.8, y + 3.8, INF], share: true }]);
const SCREEN: Toy = { id: "screen", name: "Screen board", turn: "flat", lo: [0, -0.9, -2], hi: [58, 44.07, 18],
  s: join(board(58, 42.5, A, 3), slab(1, 21, 12.4, 30.2, 1.6, 18), slab(0, 3, 16.75, 25.75, 13, 17), slab(22.43, 47.17, 12.8, 29.7, 1.6, 4.5), slab(23.5, 46, 0.3, 10.3, 1.6, 9.6), slab(23.5, 46, 32.2, 42.2, 1.6, 9.6), slab(51, 58, 7, 15, 1.6, 7.6), slab(10.4, 19.5, 40, 44.07, 2, 6), slab(8, 12, -0.9, 3, 2, 5), slab(6, 50, 8, 34, -2, 0)),
  holes: { spots: A, d: 3, deep: 1.6, face: rect(5.5, 5.5), at: [0, 0, 0] },
  windows: [{ id: "lit", at: [34.8, 22.77, 4.5], out: [0, 0, 1], up: [0, 1, 0], line: rect(25, 14), for: "seen", back: 18.5 }, { id: "usb", at: [0, 21.25, 15], out: [-1, 0, 0], up: [0, 0, 1], line: rect(11, 8), for: "plugged", back: 10 }, { id: "switch", at: [14.99, 44.07, 4], out: [0, 1, 0], up: [0, 0, 1], line: rect(9.1, 4), for: "pressed", back: 5 }],
  room: [{ lo: [23, -14, 1.1], hi: [35, 0.3, 10.1] }, { lo: [58, 5, 0.6], hi: [69, 17, 8.6] }, ...screwed(A)] };
const SOUND: Toy = { id: "sound", name: "Sound module", turn: "flat", lo: [0, 0, -2], hi: [60.1, 42.6, 8], s: join(board(60.1, 42.6, B, 3.2), slab(0.5, 6, 16, 24, 1.6, 8), slab(14, 50, 8, 34, 1.6, 4), slab(54, 60.1, 15, 25, 1.6, 8), slab(8, 52, 8, 34, -2, 0)),
  holes: { spots: B, d: 3.2, deep: 1.6, face: rect(6.2, 6.2), at: [0, 0, 0] }, windows: [{ id: "ear", at: [3.2, 20, 8], out: [0, 0, 1], up: [0, 1, 0], line: disc(5, 24), for: "heard", back: 4.5 }], room: [{ lo: [60.1, 14, 0.5], hi: [71, 26, 8.5] }, ...screwed(B)] };
/** Nothing may stand over it by 3 mm, so it can swell, and no screw may be nearer than 3 mm beside it. */
const BATTERY: Toy = { id: "battery", name: "Battery", turn: "any", lo: [0, 0, 0], hi: [36, 29, 4.75], s: slab(0, 36, 0, 29, 0, 4.75), rests: { at: [18, 14.5, 0], out: [0, 0, -1], up: [0, 1, 0], line: rect(36, 29) }, room: [{ lo: [36, 10.5, 0], hi: [44, 18.5, 4.75] }, { lo: [0, 0, 4.75], hi: [36, 29, 7.75] }, { lo: [-3, -3, 0], hi: [39, 32, 4.75] }] };
/** One small board with a button and a lamp. */
const E4: V2[] = [[4, 4], [46, 4], [4, 34], [46, 34]], BELL: Toy = { id: "bell", name: "Bell board", turn: "flat", lo: [0, 0, -2], hi: [50, 38, 16], s: join(board(50, 38, E4, 3.2), rod(3.5, 14.5, "z", [25, 26, 8.75], 24), slab(18, 32, 19, 33, 1.6, 9), slab(10, 16, 8, 14, 1.6, 9), slab(42, 50, 15, 23, 1.6, 8), slab(8, 42, 8, 30, -2, 0)),
  holes: { spots: E4, d: 3.2, deep: 1.6, face: rect(6.4, 6.4), at: [0, 0, 0] }, windows: [{ id: "push", at: [25, 26, 16], out: [0, 0, 1], up: [0, 1, 0], line: disc(3.5, 24), for: "pressed", back: 6 }, { id: "lamp", at: [13, 11, 9], out: [0, 0, 1], up: [0, 1, 0], line: rect(5, 5), for: "seen", back: 25 }], room: [{ lo: [50, 13, 0.5], hi: [61, 25, 8.5] }, ...screwed(E4)] };
type Set1 = { toys: Toy[]; near: Loosely["near"] }; const METER: Set1 = { toys: [SCREEN, SOUND, BATTERY], near: [{ a: "screen", b: "sound", weight: 1, from: [29, 0, 5.6], to: [60.1, 20, 4.5], most: 150 }, { a: "screen", b: "battery", weight: 1, from: [58, 10.94, 4.6], to: [36, 14.5, 2.4], most: 90 }] }, SMALL: Set1 = { toys: [BELL, BATTERY], near: [{ a: "bell", b: "battery", weight: 1, from: [50, 19, 4.6], to: [36, 14.5, 2.4], most: 90 }] };
/** What each kind of case needs left free: how thick its walls are, the air round things, how far a board's legs keep it off the wall, how thick the squares are that hold the battery, and whether only the top can open. */
type How = { wall: number; gap: number; legs: number; stick: number; up: boolean }; const PRINTED: How = { wall: 2.4, gap: 0.6, legs: 2, stick: 0, up: false }, CUT: How = { wall: 3, gap: 0.5, legs: 5, stick: 3, up: false }, SAWN: How = { wall: 4, gap: 0.5, legs: 5, stick: 3, up: true };
/** The whole of an opening, kept clear all the way out. */
const sight = (w: { at: Vec; out: Vec; up: Vec; line: V2[] }): Room => { const x = cross(w.up, w.out), l = w.line.map(([p, q]) => add(w.at, add(mul(x, p), mul(w.up, q)))), end = (k: number, s: 1 | -1) => (w.out[k] * s > 0.5 ? s * INF : s * Math.max(...l.map((v) => v[k] * s))); return { lo: [end(0, -1), end(1, -1), end(2, -1)], hi: [end(0, 1), end(1, 1), end(2, 1)], share: true }; };
const loosely = ({ toys, near }: Set1, h: How, seed = 1): Loosely => ({ wall: h.wall, gap: h.gap, near, seed, things: toys.map((t): Loose => { const lo: Vec = t.rests ? t.lo : [t.lo[0], t.lo[1], -h.legs], size = sub(t.hi, lo), more: Room[] = !t.rests ? [] : [...(h.stick ? [{ lo: [0, 0, -h.stick] as Vec, hi: [36, 29, 0] as Vec }] : []), ...(h.up ? [{ lo: [0, 0, 4.75] as Vec, hi: [36, 29, INF] as Vec }] : [])];
  return { id: t.id, name: t.name.toLowerCase(), size, lo, turn: h.up ? "flat" : t.turn, room: [...(t.room ?? []), ...(t.windows ?? []).map(sight), ...more], windows: [...(t.windows ?? []).map((w) => ({ at: w.at, out: w.out, reach: w.back, half: Math.max(...w.line.map((p) => Math.min(Math.abs(p[0]), Math.abs(p[1])))), says: w.id })), ...(t.rests ? [{ at: t.rests.at, out: t.rests.out, reach: h.wall + h.stick + h.gap + 0.05, says: "back" }] : [])] }; }) });
/** The question a case answers, from where each thing ended up: just as the design's own rig asks it. */
function askFor({ toys }: Set1, p: Placed, h: How, o: Partial<Ask> = {}): Ask {
  const holds: Hold[] = [], keep: Ask["keep"] = [];
  for (const t of toys) {
    const q = p.poses[t.id], at = (v: Vec) => add(q.at, turned(q.turn as Mat, v)), dir = (v: Vec) => turned(q.turn as Mat, v), port = (id: string, kind: Hold["kind"], is: unknown, w: { at: Vec; out: Vec; up: Vec }): Hold => ({ id: `${t.id}.${id}`, kind, is, at: at(w.at), out: mul(dir(w.out), -1), up: dir(w.up), thing: t.id, port: id });
    // Seen from underneath, left and right change places.
    if (t.holes) holds.push(port("screws", "holes", { ...t.holes, spots: t.holes.spots.map(([x, y]) => [-x, y]) }, { at: t.holes.at, out: [0, 0, -1], up: [0, 1, 0] })); for (const w of t.windows ?? []) holds.push(port(w.id, "window", { line: w.line, for: w.for, back: w.back }, w)); if (t.rests) holds.push(port("back", "face", { line: t.rests.line }, t.rests)); keep.push({ s: t.s, pose: q, says: t.name });
  }
  return { id: "case", name: "Case", holds, cases: [], still: [], keep, cover: { against: ["fingers", "dust"], over: { lo: [h.wall, h.wall, h.wall], hi: p.size.map((v) => v - h.wall) as Vec } }, gram: 0, warm: 25, wet: false, ...o };
}
/** The same question, turned in space. */
const turnedBy = (R: Mat, a: Ask): Ask => { const t = (v: Vec) => turned(R, v), { lo, hi } = a.cover!.over!, [p, q] = [t(lo), t(hi)]; return { ...a, holds: a.holds.map((h) => ({ ...h, at: t(h.at), out: t(h.out), up: t(h.up) })), keep: a.keep.map((x) => ({ ...x, pose: { at: t(x.pose.at), turn: times(R, x.pose.turn as Mat) } })), cover: { ...a.cover!, over: { lo: p.map((v, k) => Math.min(v, q[k])) as Vec, hi: p.map((v, k) => Math.max(v, q[k])) as Vec } } }; };
const show = (m: Made) => `$${m.cost.total.toFixed(2)} (${m.cost.buy.toFixed(2)} bought, ${m.cost.hands.toFixed(0)} min by hand, ${m.cost.machine.toFixed(0)} by machine, ${(m.cost.kg * 1000).toFixed(0)} g). ${m.says}\n${m.proof.map((f) => `    ${f.ok ? "ok " : "NO "} ${f.name}: ${f.value.toFixed(2)} of ${f.limit} ${f.unit}. ${f.says}`).join("\n")}`;
const lay = (e: Engine, s: Set1, h: How, seed = 1): Placed => { const p = place(e, loosely(s, h, seed)); if (isNo(p)) throw new Error(p.no); return p; }, inches = (v: Vec) => v.map((x) => x.toFixed(1)).join(" × ");

/** Slow and honest: a net of points all through each thing, carried to where it stands and then into every other thing's own directions. None may be inside it, in the room it keeps, or in a wall. How many points were looked at, or what's wrong. */
function honest(q: Loosely, p: Placed): number | string {
  const net = (lo: Vec, hi: Vec): Vec[] => { const c = [0, 1, 2].map((k) => { const n = Math.ceil((hi[k] - lo[k] - 2e-4) / 2.5); return [...Array(n + 1)].map((_, i) => lo[k] + 1e-4 + ((hi[k] - lo[k] - 2e-4) * i) / n); }); return c[0].flatMap((x) => c[1].flatMap((y) => c[2].map((z): Vec => [x, y, z]))); }, inside = (lo: Vec, hi: Vec, v: Vec) => v.every((x, k) => x > lo[k] + 2e-4 && x < hi[k] - 2e-4), box1 = (t: Loose) => { const lo = t.lo ?? ([0, 0, 0] as Vec); return { lo, hi: add(lo, t.size) }; }, flip = (m: Mat, v: Vec): Vec => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; let n = 0;
  for (const t of q.things) { const { at, turn } = p.poses[t.id], b = box1(t);
    for (const v of net(b.lo, b.hi)) { const w = add(at, turned(turn as Mat, v)); n++; if (w.some((x, k) => x < q.wall + q.gap - 1e-3 || x > p.size[k] - q.wall - q.gap + 1e-3)) return `the ${t.id} is in the wall`; for (const u of q.things) { if (u === t) continue; const o = p.poses[u.id], own = flip(o.turn as Mat, sub(w, o.at)), c = box1(u); if (inside(c.lo, c.hi, own)) return `the ${t.id} is in the ${u.id}`; if (u.room.some((r) => inside(r.lo, r.hi, own))) return `the ${t.id} is in the room the ${u.id} keeps`; } }
    for (const w of t.windows) { const a = add(at, turned(turn as Mat, w.at)), o = turned(turn as Mat, w.out), k = o.findIndex((x) => Math.abs(x) > 0.5), far = o[k] > 0 ? p.size[k] - a[k] : a[k]; if (far > w.reach + 1e-3) return `the ${t.id}'s ${w.says} is ${far.toFixed(2)} mm behind the outside, of ${w.reach}`; } }
  return n;
}
/** What of a finished case is drawn into what else of it, or into what's in it, by more than half a cubic millimetre. */
function clashes(k: Gear["k"], m: Made, a: Ask): string[] {
  const all = [...m.pieces.map((x) => ({ id: x.id, s: put(join(...x.bits.map((y) => y.s)), x.pose.at, eulerOf(x.pose.turn as Mat)) })), ...a.keep.map((x) => ({ id: x.says, s: put(x.s, x.pose.at, eulerOf(x.pose.turn as Mat)) }))].map((x) => { const f = shapeOf(k, x.s), lo = [INF, INF, INF], hi = [-INF, -INF, -INF]; for (let i = 0; i < f.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], f.positions[i]); hi[i % 3] = Math.max(hi[i % 3], f.positions[i]); } return { ...x, lo, hi, v: treeOf(f).volume }; }), bad: string[] = [];
  all.forEach((x, i) => all.slice(0, i).forEach((y) => { if (x.lo.some((v, q) => v >= y.hi[q] - 0.01 || y.lo[q] >= x.hi[q] - 0.01)) return; const o = x.v + y.v - treeOf(shapeOf(k, join(x.s, y.s))).volume; if (o > 0.5) bad.push(`${y.id} in ${x.id}: ${o.toFixed(1)} mm³`); })); return bad;
}
/** Sticky squares only hold what they touch on both sides. How far they are from the battery and from the nearest made piece, mm. */
function squares(k: Gear["k"], m: Made, a: Ask): [number, number] | null {
  const own = m.pieces.find((x) => x.id.endsWith("-hook")); if (!own) return null; const put1 = (s: Solid, at: Vec, turn: readonly number[]): Stands => ({ trees: [treeOf(shapeOf(k, s))], R: turn as Mat, t: at }), whole = (x: Made["pieces"][number]) => put1(join(...x.bits.map((y) => y.s)), x.pose.at, x.pose.turn), battery = a.keep.find((x) => x.says === "Battery")!, rest = m.pieces.filter((x) => x.how !== "buy").map(whole), far = gaps([whole(own), put1(battery.s, battery.pose.at, battery.pose.turn), ...rest], [1, ...rest.map((_, i) => i + 2)].map((i): [number, number, number] => [0, i, 20])); return [far[0], Math.min(...far.slice(1))];
}
/** Asked, answered, timed and looked over. */
function made(g: Gear, name: string, a: Ask, shop: Workshop): Made[] {
  const t0 = busy(), q = cover.guess(a, shop), t1 = busy(); if (isNo(q)) throw new Error(`${name}: ${JSON.stringify(q)}`); const r = cover.bid(a, shop, g), t2 = busy(); if (isNo(r)) throw new Error(`${name}: ${JSON.stringify(r)}`); console.log(`  ${name}: guess $${q.total.toFixed(2)} in ${(t1 - t0).toFixed(0)} ms, bid in ${(t2 - t1).toFixed(0)} ms`); for (const m of r) console.log("  " + show(m));
  expect(t2 - t1).toBeLessThan(10000); expect(q.total).toBeLessThan(1.15 * r[0].cost.total); expect(q.total).toBeGreaterThan(0.4 * r[0].cost.total);
  for (const m of r) { expect(m.proof.filter((f) => !f.ok)).toEqual([]); expect(m.proof.length).toBeGreaterThan(6); const quick = m.proof.find((f) => f.id.startsWith("cover-quick"))!; expect(quick.value).toBe(0); expect(m.proof.find((f) => f.id === "cover-thumb")!.value).toBeLessThanOrEqual(1); expect(m.grips.length).toBe(a.holds.length); const near = squares(g.k, m, a); if (near) { expect(near[0]).toBeLessThan(0.05); expect(near[1]).toBeLessThan(0.65); } }
  return r;
}

test("the meter's things find their places, and find the same ones again", async () => {
  const { e } = await tools(); for (const [name, h] of [["printed", PRINTED], ["from a laser", CUT], ["sawn", SAWN]] as const) { const t0 = busy(), p = lay(e, METER, h), ms = busy() - t0, q = loosely(METER, h), n = honest(q, p); console.log(`  ${name}: ${inches(p.size)} mm outside, wires ${p.wire.toFixed(0)} mm, ${ms.toFixed(0)} ms, ${n} points looked at`); expect(n, `${n}`).toBeGreaterThan(1000); expect(lay(e, METER, h)).toEqual(p); expect(ms).toBeLessThan(1000); }
});
test("twenty random sets of 3 to 9, against a slow look at every point", async () => {
  const { e } = await tools(); let x = 88172645, all = 0, worst = 0; const u = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 2 ** 32; }, of = (lo: number, hi: number) => Math.round((lo + (hi - lo) * u()) * 10) / 10;
  for (let i = 0; i < 20; i++) {
    const n = 3 + (i % 7), things = [...Array(n)].map((_, k): Loose => { const size: Vec = [of(8, 60), of(8, 45), of(4, 25)], side = Math.floor(u() * 3), out = [0, 0, 0] as Vec; out[side] = u() < 0.5 ? 1 : -1; const at = size.map((v, q) => (q === side ? (out[q] > 0 ? v : 0) : v / 2)) as Vec, /* A plug on the side its window looks out of would keep the window from the outside. */ room: Room[] = u() < 0.4 && !(k < 2 && out[0] > 0) ? [{ lo: [size[0], 0, 0], hi: [size[0] + of(3, 12), Math.min(8, size[1]), Math.min(6, size[2])] }] : []; return { id: `t${k}`, size, windows: k < 2 ? [{ at, out, reach: 12, half: 2 }] : [], room, turn: u() < 0.3 ? "flat" : "any" }; });
    const q: Loosely = { things, near: [{ a: "t0", b: "t1", weight: 1 }, { a: "t1", b: "t2", weight: 0.5 }], wall: of(1.6, 4), gap: of(0, 1.5), seed: i + 1 }, t0 = busy(), p = place(e, q), ms = busy() - t0; worst = Math.max(worst, ms); if (isNo(p)) throw new Error(`set ${i}: ${p.no}`); const seen = honest(q, p); expect(seen, `set ${i}`).toBeGreaterThan(100); all += seen as number; if (i % 5 === 0) expect(place(e, q)).toEqual(p);
  }
  console.log(`  20 of 20 right, ${all} points looked at, the slowest ${worst.toFixed(0)} ms`);
}, 60000);
test("a plain no when they can't be placed", async () => {
  const { e } = await tools(), one: Loose = { id: "box", size: [40, 30, 20], windows: [{ at: [20, 15, 5], out: [0, 0, 1], reach: 10, says: "lamp" }], room: [], turn: "any" }, no = (q: Loosely): string => { const p = place(e, q); if (!isNo(p)) throw new Error("it was placed"); console.log(`  ${p.no}`); return p.no; };
  expect(no({ things: [one], near: [], wall: 2, gap: 1 })).toContain("18 mm"); expect(no({ things: [{ ...one, windows: [] }], near: [], wall: 2, gap: 1, most: [45, 45, 45] })).toContain("46 mm"); expect(no({ things: [], near: [], wall: 2, gap: 1 })).toContain("nothing to place");
});
test("a thumb on a plate, by hand", () => {
  // 100 × 60 mm under 30 N in its middle, F·b²/D times a number from the book (Timoshenko and Woinowsky-Krieger). With its edges free to turn (table 23) that's 0.01570 at 1.6 to 1 and 0.01620 at 1.8 to 1, so 0.01587 here. Held all round (table 37) it's 0.00712 and 0.00720, so 0.00715.
  const petg = { e: 1.81, nu: 0.38 }, ply = { e: 4.6, nu: 0.3 }, D = (s: typeof ply, t: number) => (s.e * 1000 * t ** 3) / (12 * (1 - s.nu ** 2)), at = (s: typeof ply, t: number, held: number) => bent(30, 100, 60, t, s as Parameters<typeof bent>[4], held);
  console.log(`  2 mm PETG ${at(petg, 2, 0).toFixed(3)} mm with its edges free to turn, ${at(petg, 2, 1).toFixed(3)} held, 3 mm ply ${at(ply, 3, 0).toFixed(3)} and ${at(ply, 3, 1).toFixed(3)}`);
  for (const [s, t] of [[petg, 2], [ply, 3]] as const) { expect(at(s, t, 0) / ((0.01587 * 30 * 60 ** 2) / D(s, t))).toBeCloseTo(1, 2); expect(at(s, t, 1) / ((0.00715 * 30 * 60 ** 2) / D(s, t))).toBeCloseTo(1, 2); }
});
test("a thumb on a loose lid, in cubes, against the book", async () => {
  // A 2.2 mm lid that lies on its rim, in cubes picked for 2.2 mm and in cubes picked for 2. With the second a fifth of a cube is left over, and counted as it comes that made the lid a quarter too stiff. If the engine ever lays its cubes another way, this is where it shows.
  const g = await tools(), of = { e: 2.68, nu: 0.36, rho: 1240, ok: 16, across: 1 }, [X, Y, T] = [100, 66, 2.2], a = X / 2 - 0.6, b = Y / 2 - 0.6, out: { lo: Vec; hi: Vec } = { lo: [-X / 2, -Y / 2, -T / 2], hi: [X / 2, Y / 2, T / 2] }, book = worked(30, 2 * a, 2 * b, T, of);
  for (const t of [T, 2]) {
    const [f] = pressing(g, { s: box(X, Y, T), of, t, flats: [[2, -T / 2, T / 2]], out, press: [{ k: 2, s: 1, at: [0, 0] }], rim: { lo: [-a, -b], hi: [a, b], z: -T / 2, wide: 1.2, screws: [] } }, out, []), bend = f.mm / bent(30, 2 * a, 2 * b, T, of), hard = f.mpa / Math.max(book.mid, book.edge);
    console.log(`  cubes for ${t} mm: ${f.mm.toFixed(3)} mm, ${bend.toFixed(3)} of the book's, and ${f.mpa.toFixed(1)} MPa, ${hard.toFixed(3)} of the book's`); expect(Math.abs(bend - 1)).toBeLessThan(0.04); expect(Math.abs(hard - 1)).toBeLessThan(0.07);
  }
});
test("the meter in a case, in every workshop", async () => {
  const g = await tools(), prices: number[] = []; for (const [name, shop, h] of [["hand tools", HAND, SAWN], ["with a printer", PRINT, PRINTED], ["with a laser too", LASER, PRINTED]] as const) { const a = askFor(METER, lay(g.e, METER, h), h), r = made(g, name, a, shop); prices.push(r[0].cost.total); for (const m of r) expect(clashes(g.k, m, a)).toEqual([]); if (shop === PRINT) expect(cover.bid(a, shop, g)).toEqual(r); } expect(prices[2]).toBeLessThanOrEqual(prices[1]); expect(prices[1]).toBeLessThan(prices[0]);
}, 60000);
test("a small board in panels from a laser, in a sawn box and in one that's sold", async () => {
  const g = await tools(), no = (l: Workshop, ...x: string[]): Workshop => ({ ...l, tools: l.tools.filter((t) => !x.includes(t)) }), p = lay(g.e, SMALL, { ...SAWN, up: false }), q = lay(g.e, SMALL, CUT);
  const all = [made(g, "laser", askFor(SMALL, q, CUT), no(LASER, "printer"))[0], made(g, "sawn", askFor(SMALL, p, SAWN), HAND)[0], made(g, "sold", askFor(SMALL, p, SAWN), no(HAND, "handsaw")).find((m) => m.pieces.some((x) => x.id === "base" && x.how === "fit"))!]; expect(all.map((m) => m?.pieces.length ?? 0).every((n) => n > 6)).toBe(true);
  // Bolts stick out under all three. The rubber feet are higher than that, and don't stand on a nut.
  for (const m of all) { const low = (x: Made["pieces"]) => Math.min(...x.flatMap((y) => { const f = shapeOf(g.k, put(join(...y.bits.map((b) => b.s)), y.pose.at, eulerOf(y.pose.turn as Mat))); return [...f.positions].filter((_, i) => i % 3 === 2); })), feet = m.pieces.filter((x) => /^foot/.test(x.id)); expect(feet.length).toBe(4); expect(low(feet)).toBeLessThan(low(m.pieces.filter((x) => !/^foot/.test(x.id))) - 0.4); }
  expect(clashes(g.k, all[0], askFor(SMALL, q, CUT))).toEqual([]); expect(clashes(g.k, all[1], askFor(SMALL, p, SAWN))).toEqual([]);
}, 60000);
test("turned round it's the same case, and on its back it has room for its feet", async () => {
  const g = await tools(), shop: Workshop = { ...LASER, tools: LASER.tools.filter((t) => t !== "printer") }; let a = askFor(METER, lay(g.e, METER, CUT), CUT), first = 0; const ask1 = (name: string): Made => { const r = cover.bid(a, shop, g); if (isNo(r)) throw new Error(`${name}: ${r.no}`); console.log(`  ${name}: $${r[0].cost.total.toFixed(2)}. ${r[0].says}`); expect(r[0].proof.filter((f) => !f.ok)).toEqual([]); expect(clashes(g.k, r[0], a), name).toEqual([]); return r[0]; };
  // Each quarter turn takes the lid's nuts from one pair of walls to the other. A nut with its corners the wrong way round is drawn into the wood, and only in one of the pairs.
  for (const name of ["as it was", "a quarter round", "half round", "three quarters round"]) { const m = ask1(name); first ||= m.cost.total; expect(m.cost.total).toBeCloseTo(first, 2); a = turnedBy([0, -1, 0, 1, 0, 0, 0, 0, 1], a); }
  // Its top and bottom stick out past its walls. On its back it lies on those two edges, so its feet go between them.
  a = turnedBy([1, 0, 0, 0, 0, -1, 0, 1, 0], a); ask1("on its back");
}, 60000);
test("what's in it stays put when it's pushed", async () => {
  const g = await tools(), p = lay(g.e, SMALL, PRINTED), a = askFor(SMALL, p, PRINTED), n = (id: string) => a.holds.findIndex((h) => h.id === id), push = (hold: number, f: Vec, from: Case["from"]): Case => ({ says: "Somebody pushes it", from, times: 1000, on: [{ hold, f, m: [0, 0, 0] }], own: { g: [0, 0, -9.81], spin: [0, 0, 0], spinup: [0, 0, 0], about: [0, 0, 0] } });
  // A hand gets nowhere near what's closed in, so its 100 N is a finger's 30 there. A push while it's doing its job counts in full.
  const life = made(g, "leaned on", { ...a, cases: [push(n("bell.screws"), [100, 0, 0], "life"), push(n("battery.back"), [0, 100, 0], "life")] }, PRINT), held = life[0].proof.find((f) => f.id === "cover-held")!; expect(held.value).toBeGreaterThan(1); expect(held.value).toBeLessThan(100);
  const hard = cover.guess({ ...a, cases: [push(n("bell.screws"), [100, 0, 0], "run")] }, PRINT); expect(isNo(hard) && hard.no).toContain("100 N"); if (isNo(hard)) console.log(`  ${hard.no}`);
  // The same case against other pushes, without making it again, also when somebody copied the answer. If something moved, it isn't the same case.
  const light = { ...a, cases: [push(n("bell.screws"), [0, 10, 0], "run")] }, t0 = busy(), same = cover.bid(light, PRINT, g, { ...life[0], proof: [] }), ms = busy() - t0; if (isNo(same)) throw new Error(same.no); console.log(`  the one there was, asked again: ${ms.toFixed(1)} ms`); expect(same.length).toBe(1); expect(same[0].pieces).toBe(life[0].pieces); expect(same[0].proof.every((f) => f.ok)).toBe(true); expect(ms).toBeLessThan(200);
  const again = cover.prove!(life[0], { ...a, cases: [push(n("bell.screws"), [0, 10, 0], "run")] }, PRINT, g); expect(again.every((f) => f.ok)).toBe(true); expect(cover.prove!(life[0], { ...a, keep: a.keep.slice(1) }, PRINT, g).some((f) => !f.ok)).toBe(true);
}, 60000);
test("a plain no when a case can't be made", async () => {
  const { e } = await tools(), p = lay(e, METER, SAWN), a = askFor(METER, p, SAWN), no = (x: Ask, shop: Workshop): string => { const r = cover.guess(x, shop); if (!isNo(r)) throw new Error("it was guessed"); console.log(`  ${r.no}`); return r.no; };
  expect(no({ ...a, cover: { ...a.cover!, against: ["rain"] } }, PRINT)).toContain("rain"); expect(no(a, { tools: ["pencil" as never], hour: 12 })).toContain("screws"); expect(no({ ...a, holds: a.holds.map((h) => (h.kind === "window" ? { ...h, is: { ...(h.is as PortKinds["window"]), back: 1 } } : h)) }, HAND)).toMatch(/behind the outside|too small/);
  const top: Ask["keep"][number] = { s: box(400, 400, 20), pose: { at: [40, 60, p.size[2] + 8], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, says: "the shelf over it" }; expect(no({ ...a, keep: [...a.keep, top] }, HAND)).toContain("shelf");
});
// ---- things that went wrong once ----
const FLAT: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1], BACK: Mat = [-1, 0, 0, 0, -1, 0, 0, 0, 1], LEFT: Mat = [0, -1, 0, 1, 0, 0, 0, 0, 1], UP: Vec = [0, 0, 1], without = (l: Workshop, ...x: string[]): Workshop => ({ ...l, tools: l.tools.filter((t) => !x.includes(t)) }), LASED = without(LASER, "printer"), BOUGHT = without(HAND, "handsaw");
const four = (x: number, y: number, m: number): V2[] => [[m, m], [x - m, m], [m, y - m], [x - m, y - m]], looks = (id: string, at: Vec, out: Vec, line: V2[], f: PortKinds["window"]["for"], back: number) => ({ id, at, out, up: (Math.abs(out[2]) > 0.5 ? [0, 1, 0] : [0, 0, 1]) as Vec, line, for: f, back });
/** A board this big, with solder on its back and blocks on it: from x to x, from y to y, and how high. */
const pcb = (id: string, name: string, x: number, y: number, spots: V2[], d: number, on: number[][], windows: Toy["windows"] = [], under: Solid[] = []): Toy => { const most = (k: number, least: number) => Math.max(least, ...on.map((b) => b[k])), e = Math.min(6.2, d + 3); return { id, name, turn: "flat", lo: [Math.min(0, ...on.map((b) => b[0])), 0, under.length ? -5 : -2], hi: [most(1, x), most(3, y), most(4, 1.6)], s: join(board(x, y, spots, d), ...on.map(([a, b, c, f, z]) => slab(a, b, c, f, 1.6, z)), slab(x / 4, 0.75 * x, 0.3 * y, 0.7 * y, -2, 0), ...under), holes: { spots, d, deep: 1.6, face: rect(e, e), at: [0, 0, 0] }, windows, room: screwed(spots) }; };
/** Something flat that only lies there, and may swell. */
const cell = (id: string, name: string, x: number, y: number, z: number): Toy => ({ id, name, turn: "any", lo: [0, 0, 0], hi: [x, y, z], s: slab(0, x, 0, y, 0, z), rests: { at: [x / 2, y / 2, 0], out: [0, 0, -1], up: [0, 1, 0], line: rect(x, y) }, room: [] });
const CARD = pcb("card", "Card board", 50, 34, four(50, 34, 4), 3.2, [[14, 34, 10, 22, 6]]);
/** Put there by hand: how big it all is inside, and where each thing's own corner is from the inside's. */
const putAt = (toys: Toy[], h: How, inside: Vec, at: Record<string, Vec>, turn: Record<string, Mat> = {}, o: Partial<Ask> = {}): Ask => askFor({ toys, near: [] }, { size: inside.map((v) => v + 2 * h.wall) as Vec, poses: Object.fromEntries(toys.map((t) => [t.id, { at: add(at[t.id], [h.wall, h.wall, h.wall]), turn: turn[t.id] ?? FLAT }])), wire: 0 } as unknown as Placed, h, o);
const pushes = (from: Case["from"], hold: number, f: Vec, m: Vec): Case => ({ says: "Somebody pushes it", from, times: 1000, on: [{ hold, f, m }], own: { g: [0, 0, -9.81], spin: [0, 0, 0], spinup: [0, 0, 0], about: [0, 0, 0] } });
/** The answer that's made like this. In every answer each check holds, nothing is drawn into anything else but the screws of a box that's sold, which cut into its own posts, and what comes off isn't what gets glued. `bites`: other screws whose thread is drawn into what it holds in. */
function whole(g: Gear, what: string, a: Ask, shop: Workshop, like: RegExp, bites = /shut-screw/): Made { const r = cover.bid(a, shop, g); if (isNo(r)) throw new Error(`${what}: ${r.no}`); for (const m of r) { expect(m.proof.filter((f) => !f.ok), what).toEqual([]); expect(clashes(g.k, m, a).filter((x) => !bites.test(x)), what).toEqual([]); expect(m.says, what).not.toMatch(/The (.+?) and .* are glued, and the \1 comes off/); } const m = r.find((x) => like.test(x.says)); if (!m) throw new Error(`${what}: only ${r[0].says}`); console.log(`  ${what}: $${m.cost.total.toFixed(2)}. ${m.says}`); return m; }
/** How long each solid stretch of a made piece is along a straight line, mm. */
function strips(k: Gear["k"], m: Made, id: string, from: Vec, way: Vec, long: number): number[] { const p = m.pieces.find((x) => x.id === id)!, t = treeOf(shapeOf(k, put(join(...p.bits.map((y) => y.s)), p.pose.at, eulerOf(p.pose.turn as Mat)))), l: number[] = []; let n = 0; for (let i = 0; i <= long / 0.05; i++) if (within1(t, ...add(from, mul(way, 0.05 * i)))) n++; else if (n) { l.push(0.05 * n); n = 0; } if (n) l.push(0.05 * n); return l; }
/** Two boards next to each other, with this much from a screw of one to a screw of the other. */
const beside = (near: number) => { const m = (near - 0.5) / 2, one = (id: string, name: string) => pcb(id, name, 50, 34, four(50, 34, m), 3.2, [[14, 34, 10, 22, 6]]); return putAt([one("a", "First board"), one("b", "Second board")], CUT, [101.5, 36, 18], { a: [0.5, 1, 5.5], b: [51, 1, 5.5] }); };
/** The narrowest strip in any flat panel, off its own drawing: between two openings, or between an opening and the edge with all its tabs and slots. */
const narrowest = (m: Made): number => { const away = ([x, y]: V2, [a, b]: V2, [c, d]: V2) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - t * u, y - b - t * v); }, near = (p: V2[], q: V2[]) => Math.min(...p.flatMap((v) => q.map((w, i) => away(v, w, q[(i + 1) % q.length])))); return Math.min(...m.pieces.flatMap((p) => { const d = p.blank as { line?: V2[]; holes?: V2[][]; drill?: { at: V2; d: number }[] } | undefined, l = d?.line ? [d.line, ...(d.holes ?? []), ...(d.drill ?? []).map((q) => disc(q.d / 2, 32, ...q.at))] : []; return l.flatMap((x, i) => l.slice(0, i).map((y) => Math.min(near(x, y), near(y, x)))); })); };
const SOLD1 = /that's sold/, PRINTS = /^Two shells/, PANELS = /from a laser/, SAWS = /sawn/;

test("things that fit are placed, whatever the seed", async () => {
  // Side by side they always fit. One over the other they're a millimetre short of it, and that's where it used to get stuck and say no.
  const { e } = await tools(), low: Toy = { ...BELL, hi: [50, 38, 9], windows: BELL.windows!.map((w) => ({ ...w, at: [w.at[0], w.at[1], 9] as Vec, back: w.id === "push" ? 13 : 25 })) };
  for (const [what, set, h] of [["printed", SMALL, PRINTED], ["with a lower button", { ...SMALL, toys: [low, BATTERY] }, CUT]] as [string, Set1, How][]) expect([...Array(24)].flatMap((_, i) => { const p = place(e, loosely(set, h, i + 1)); return isNo(p) ? [`seed ${i + 1}: ${p.no}`] : []; }), what).toEqual([]);
}, 60000);
test("no part of a case is drawn into another", async () => {
  const g = await tools();
  // Two batteries with one name, and the squares that hold them were stuck in the same place.
  whole(g, "two batteries that are the same", putAt([cell("a", "Battery", 40, 20, 6), cell("b", "Battery", 40, 20, 6)], SAWN, [50, 56, 14], { a: [5, 5, 3.05], b: [5, 31, 3.05] }), HAND, SAWS);
  // Its holes take an M4, and every spacer was one for an M3.
  whole(g, "screw holes of 4.3 mm", putAt([pcb("card", "Card board", 60, 44, four(60, 44, 6), 4.3, [[18, 40, 12, 30, 6]])], CUT, [62, 46, 22], { card: [1, 1, 5] }), LASED, PANELS);
  // The screws of the two are 8.5 mm apart, and a wide washer is 9 across, so these get plain ones.
  whole(g, "two boards side by side", beside(8.5), LASED, PANELS);
  // One pair of squares lay where a box that's sold has a pillar.
  const relay = pcb("relay", "Relay board", 48.5, 60, [[3.5, 3.5], [3.5, 56.5]], 3.2, [[25.5, 37.5, 17.5, 26.5, 8.6], [0, 7, 15, 22, 4.6]], [looks("usb", [0, 18.5, 3.1], [-1, 0, 0], rect(8, 4), "plugged", 8)]); whole(g, "a battery beside a pillar", putAt([relay, cell("battery", "Battery", 32, 23.5, 5.5)], SAWN, [49.5, 90, 14.6], { relay: [49, 89.5, 5.5], battery: [3, 3, 0.5] }, { relay: BACK }), BOUGHT, SOLD1);
}, 60000);
test("what can be made isn't refused", async () => {
  const g = await tools();
  // Low and small boxes of thin boards: too little glue in the corners, and no room under them for feet. Both only had to be a little bigger.
  whole(g, "a low box", putAt([CARD], SAWN, [52, 36, 13], { card: [1, 1, 5.2] }), HAND, SAWS); whole(g, "a tiny one", putAt([pcb("dot", "Tiny board", 18, 14, [[2, 2], [16, 12]], 2.2, [[5, 13, 4, 10, 4]], [looks("led", [9, 7, 4], UP, disc(1.5, 16), "seen", 20)])], SAWN, [24, 20, 11], { dot: [3, 3, 5] }), HAND, SAWS);
  // A socket fills its own opening, so it's what's left round it that a finger gets into.
  whole(g, "a network socket", putAt([pcb("net", "Network board", 50, 34, four(50, 34, 4), 3.2, [[-1, 15, 9, 25, 15.1]], [looks("net", [-1, 17, 8.4], [-1, 0, 0], rect(16, 13.5), "plugged", 8)])], PRINTED, [52.4, 36, 19], { net: [1.6, 1, 2.2] }), PRINT, PRINTS);
  // Two screws in a line hold against a tip across them as well, by the width of their posts.
  const line = putAt([pcb("bar", "Bar board", 50, 12, [[4, 6], [46, 6]], 3.2, [[14, 34, 3, 9, 6]])], PRINTED, [52, 14, 13], { bar: [1, 1, 2.2] }, {}, { cases: [pushes("run", 0, [0, 0, -5], [0.02, 0, 0])] }); whole(g, "two screws in a line", line, PRINT, PRINTS);
  // Its posts have to go down past what hangs under the board before they get wider.
  whole(g, "a block under a board, close to a screw", putAt([pcb("card", "Card board", 50, 34, four(50, 34, 4), 3.2, [[14, 34, 10, 22, 6]], [], [slab(7.1, 14, 1, 9, -5, 0)])], PRINTED, [52, 36, 20], { card: [1, 1, 8] }), PRINT, PRINTS);
  // A battery stuck to a wall, and the nut for the lid was put in the same wall, right behind its squares. A little further along there's room for both.
  whole(g, "a battery on a wall, and a nut in the same wall", askFor(SMALL, lay(g.e, SMALL, CUT), CUT), LASED, PANELS);
  // The posts in the corners stood over the board's own screws.
  const radio = pcb("radio", "Radio board", 62, 51, four(62, 51, 4), 2.2, [[43, 49.5, 1.5, 16, 11.1], [0, 7, 12, 20.5, 6.6]], [looks("usb", [0, 16.25, 4.1], [-1, 0, 0], rect(9.5, 6), "plugged", 5)]); whole(g, "a board that fills the case, and a battery over it", putAt([radio, cell("battery", "Battery", 34.5, 27, 8.5)], PRINTED, [63.2, 52.2, 25.8], { radio: [0.6, 0.6, 2.6], battery: [38.4, 42.5, 25.2] }, { battery: [0, -1, 0, -1, 0, 0, 0, 0, -1] }), PRINT, PRINTS);
  // A push of 28 N in the middle of a board. It used to be taken as if it came at the corner the board is measured from, which made 38 N of it.
  whole(g, "a push in the middle", putAt([pcb("big", "Big board", 90, 60, four(90, 60, 4), 3.2, [[20, 60, 20, 40, 6]])], PRINTED, [92, 62, PRINTED.legs + 11], { big: [1, 1, PRINTED.legs + 0.2] }, {}, { cases: [pushes("life", 0, [0, 0, -28], [-0.84, 1.26, 0])] }), PRINT, PRINTS);
  // Every wall used to be taken for 1.6 mm thick, whatever it was. In 3 mm, four M3 bolts on spacers do stand 20 N.
  const pushed = putAt([pcb("card", "Card board", 60, 44, four(60, 44, 4), 3.2, [[18, 40, 12, 30, 6]])], CUT, [62, 46, 16], { card: [1, 1, 5] }, {}, { cases: [pushes("life", 0, [20, 0, 0], [0, 0, -0.44])] }); whole(g, "a board that gets pushed", pushed, LASED, PANELS);
}, 60000);
test("no strip is left that a tool can't make, or that breaks off", async () => {
  const g = await tools(), hub = pcb("hub", "Hub board", 52, 42, four(52, 42, 4), 3.2, [[0, 8, 11, 20, 5], [0, 8, 21.5, 30.5, 5]], [looks("one", [0, 15.5, 3.4], [-1, 0, 0], rect(9, 4), "plugged", 8), looks("two", [0, 26, 3.4], [-1, 0, 0], rect(9, 4), "plugged", 8)]);
  // Two sockets 1.5 mm apart left 0.7 mm of plastic between their openings, and half a millimetre of plywood.
  for (const [n, shop, h, id, like, least] of [["a print", PRINT, PRINTED, "base", PRINTS, 0.8], ["panels", LASED, CUT, "side0a", PANELS, 1.5]] as const) { const m = whole(g, `two sockets in ${n}`, putAt([hub], h, [54, 44, h.legs + 12], { hub: [0.6, 1, h.legs + 0.2] }), shop, like); expect(strips(g.k, m, id, [h.wall / 2, h.wall - 1, h.wall + h.legs + 3.6], [0, 1, 0], 46).slice(1, -1).filter((v) => v < least), n).toEqual([]); }
  // The slots that let the warm air through nearly ran into the ones its tabs and nuts go in: a hundredth of a millimetre was left. On its own drawing no strip may be narrower than the ply it's cut from can stand.
  const driver = pcb("driver", "Motor driver", 60, 45, four(60, 45, 3.5), 3.2, [[15, 45, 12, 33, 12]], [looks("jack", [60, 22, 5], [1, 0, 0], rect(9, 8), "plugged", 8)]), warm = putAt([driver], CUT, [62, 47, CUT.legs + 16], { driver: [1, 1, CUT.legs + 0.2] }, {}, { warm: 60 }); expect(narrowest(whole(g, "air slots in panels", { ...warm, cover: { ...warm.cover!, against: ["fingers"] } }, LASED, PANELS))).toBeGreaterThan(1.5);
  // The post for an M4 screw had a millimetre of plastic round the hole. A screw that cuts its own way in splits that, so a post is twice as wide as its screw.
  const m4 = whole(g, "a board on M4 screws in a print", putAt([pcb("card", "Card board", 60, 44, four(60, 44, 6), 4.3, [[18, 40, 12, 30, 6]])], PRINTED, [62, 46, PRINTED.legs + 12], { card: [1, 1, PRINTED.legs + 0.2] }), PRINT, PRINTS, /shut-screw|^base in h0-screw/), round = strips(g.k, m4, "base", [PRINTED.wall + 1, PRINTED.wall + 7, PRINTED.wall + PRINTED.legs - 0.8], [1, 0, 0], 12); expect(round.length).toBe(2); expect(Math.min(...round)).toBeGreaterThan(1.9);
  // A drill makes a round hole, so something long and thin gets a big one. Only the thin opening itself was kept off the edge, and the hole for it came within a millimetre.
  const slot = putAt([pcb("card", "Card board", 40, 26, four(40, 26, 4), 3.2, [[12, 28, 9, 17, 6]], [looks("ear", [20, 2.75, 7.6], UP, rect(19.5, 4.5), "heard", 14)])], SAWN, [62, 60, SAWN.legs + 12], { card: [1, 1, SAWN.legs + 0.2] }); expect(narrowest(whole(g, "a long thin opening, drilled", slot, HAND, SAWS))).toBeGreaterThan(2);
  // Where the two shells meet, a band a quarter of a millimetre high was left over a socket.
  const sensor = pcb("sensor", "Sensor board", 25, 20, [[3, 3], [22, 17]], 3.2, [[8, 16, 6, 14, 5]]), a = putAt([driver, sensor], PRINTED, [82.2, 46.2, 15.2], { driver: [60.6, 45.6, 2.6], sensor: [81.4, 7.9, 4.6] }, { driver: BACK, sensor: LEFT }, { warm: 45 }), m = whole(g, "a socket under the seam", { ...a, cover: { ...a.cover!, against: ["fingers"] } }, PRINT, PRINTS); expect([0.6, 1.2].flatMap((x) => strips(g.k, m, "base", [x, 25.9, -6], [0, 0, 1], 40)).filter((v) => v < 0.8)).toEqual([]);
}, 60000);
test("nothing is left loose, and nothing is said to be held that isn't", async () => {
  const g = await tools(), lamp: Toy = { id: "lamp", name: "Loose lamp", turn: "any", lo: [0, 0, 0], hi: [10, 10, 12], s: slab(0, 10, 0, 10, 0, 12), windows: [looks("lit", [5, 5, 12], UP, disc(4, 24), "seen", 25)] };
  const no = cover.guess(putAt([CARD, lamp], PRINTED, [66, 36, 16], { card: [1, 1, 2.2], lamp: [54, 12, 3.5] }), PRINT); expect(isNo(no) ? no.no : "made").toContain("Nothing holds the loose lamp");
  // The fingers that keep a thin thing down stood beside it, so it could have lifted straight out from between them. One has to stand over it, in either half.
  const m = whole(g, "a probe 3 mm thick", putAt([CARD, cell("probe", "Probe", 30, 3, 3)], PRINTED, [52, 46, 16], { card: [1, 1, 2.2], probe: [9, 39, 0.05] }), PRINT, PRINTS), over = m.pieces.filter((x) => /^(base|lid)$/.test(x.id)).flatMap((p) => { const t = treeOf(shapeOf(g.k, put(join(...p.bits.map((y) => y.s)), p.pose.at, eulerOf(p.pose.turn as Mat)))); return [...Array(59)].filter((_, i) => within1(t, 11.9 + i / 2, 42.9, 6.85)); }); expect(over.length).toBeGreaterThan(5);
});
test("another bed is another question", async () => {
  const g = await tools(), a = putAt([CARD], PRINTED, [52, 36, 16], { card: [1, 1, 2.2] }), m = whole(g, "on a bed of 200 mm", a, PRINT, PRINTS), r = cover.bid(a, { ...PRINT, mine: { printer: { bed_x: 45, bed_y: 45, bed_z: 45 } } }, g, m); expect(isNo(r) || !r.some((x) => PRINTS.test(x.says))).toBe(true);
}, 60000);
test("a thumb is tried where an edge hangs free", async () => {
  // A lid 2 mm thick, with a gap of 20 mm in the wall it lies on, pushed over the middle of the gap. By hand that's a strip on two supports, and the thumb spreads over 10 to 20 mm of its width. The two ends of a gap used to be left out of the sum, and the lid was never pushed there at all.
  const g = await tools(), of = { e: 2636, nu: 0.35, rho: 1240, ok: 15.2, across: 1 }, [X, Y] = [56, 72], out = { lo: [-X / 2, -Y / 2, -1] as Vec, hi: [X / 2, Y / 2, 1] as Vec }, m = 30 * (20 / 4 - 10 / 8);
  const lid = (gone: { lo: V2; hi: V2 }[]) => pressing(g, { s: box(X, Y, 2), of, t: 2, flats: [[2, -1, 1]], out, press: [{ k: 2, s: 1, at: [0, Y / 2 - 5] }], rim: { lo: [1 - X / 2, 1 - Y / 2], hi: [X / 2 - 1, Y / 2 - 1], z: -1, wide: 1.6, screws: [], gone } }, out, [])[0].mpa, over = lid([{ lo: [-10, Y / 2 - 3], hi: [10, Y / 2 + 1] }]), solid = lid([]);
  console.log(`  over a gap of 20 mm: ${over.toFixed(1)} MPa, by hand ${((6 * m) / 80).toFixed(1)} to ${((6 * m) / 40).toFixed(1)}; with no gap ${solid.toFixed(1)}`); expect(over).toBeGreaterThan((6 * m) / 80); expect(over).toBeLessThan((6 * m) / 40); expect(over).toBeGreaterThan(1.2 * solid);
  // In a whole case it's tried over two sockets right under the lid, and along the free top edge of a long sawn side: more than the one place in the middle.
  const places = (m: Made, side: RegExp) => m.proof.find((f) => f.id === "cover-thumb")!.sums!.filter(([w]) => side.test(w)).length, twin = pcb("twin", "Twin board", 60, 44, four(60, 44, 4), 3.2, [[0, 8, 12.5, 21.5, 8], [0, 8, 23, 32, 8]], [looks("one", [0, 17, 5.4], [-1, 0, 0], rect(9.5, 4), "plugged", 8), looks("two", [0, 27.5, 5.4], [-1, 0, 0], rect(9.5, 4), "plugged", 8)]);
  expect(places(whole(g, "two sockets right under the lid", putAt([twin], PRINTED, [62, 46, 10.8], { twin: [0.6, 1, 2.2] }), PRINT, PRINTS), /^Top/)).toBeGreaterThan(1); expect(places(whole(g, "a long sawn box", putAt([CARD], SAWN, [100, 40, 22], { card: [1, 1, 5] }), HAND, SAWS), /^(Front|Back)/)).toBeGreaterThan(1);
}, 60000);
test("the reason it gives is the true one, and its advice helps", async () => {
  const g = await tools(), why = (a: Ask, shop: Workshop) => { const r = cover.bid(a, shop, g); return isNo(r) ? `${r.no} ${r.would?.[0]?.says ?? ""}` : "made"; }, long = pcb("bar", "Long board", 170, 20, four(170, 20, 4), 3.2, [[20, 60, 5, 15, 6]]);
  // Not a side it never tried, and how much is missing from the nearest box there is: the longest is 153.09 mm inside.
  expect(why(putAt([long], SAWN, [172, 22, 16], { bar: [1, 1, 5.2] }), BOUGHT)).toContain("18.9 mm too small");
  // A bought box has the wall it has. No other place for the screen brings it nearer to the outside than that.
  const lit = pcb("card", "Card board", 50, 34, four(50, 34, 4), 3.2, [[14, 34, 10, 22, 6]], [looks("view", [24, 16, 7.6], UP, rect(16, 9), "seen", 1)]), deep = why(putAt([lit], SAWN, [52, 36, 12.9], { card: [1, 1, 5.2] }), BOUGHT); expect(deep).toContain("walls of 3 mm"); expect(deep).toContain("sit 2 mm deeper");
  // In words, and not in the numbers its pieces have. Then what it asks for has to be enough.
  const nuts = why(beside(7.5), LASED); expect(nuts).toContain("the nuts of the second board are in the way"); expect(nuts).not.toMatch(/-(nut|screw|hook|bolt|space)/); const washers = why(beside(6.5), LASED); expect(washers).toContain("their washers would lie on each other"); expect(why(beside(Number(washers.match(/at least ([\d.]+) mm apart/)![1])), LASED)).toBe("made");
  // Solder close to a screw hole, and no spacer can stand there. It used to say that the board was drawn into the case.
  const joints = why(putAt([pcb("card", "Card board", 30, 64, [[5, 30], [25, 30], [5, 60], [25, 60]], 3.2, [[10, 20, 30, 50, 8]])], CUT, [32, 66, CUT.legs + 12], { card: [1, 1, CUT.legs + 0.2] }), LASED); expect(joints).toContain("Something under the card board is too near a screw hole"); expect(joints).toContain("Keep 3.5 mm round its screw holes clear underneath");
  // Both near and far: no bigger box helps against that.
  const lone = (id: string) => cell(id, id, 30, 20, 8), both = place(g.e, { things: loosely({ toys: [lone("cell"), lone("horn")], near: [] }, CUT, 1).things, near: [{ a: "cell", b: "horn", weight: 1, most: 5 }, { a: "horn", b: "cell", weight: 0, least: 30 }], wall: 3, gap: 0.5 }); expect(isNo(both) ? both.no : "placed").toContain("at least 30 mm apart, and at most 5 mm");
}, 60000);
