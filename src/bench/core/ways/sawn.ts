// What every part sawn from sticks shares, be it one stick or ten: what's sold, what holds each place, the finished pieces with their holes, the proof in words, and a finished part read back so that other pushes can be tried on it.
// A stick has its own directions: x along it, y across its wide face, z out of that face, and nought in its middle. Nothing here chooses a size: stick.ts does that for one of them, sticks.ts for several, and the engine proves both.
import { finding, type Finding } from "../../lab/finding";
import { growth } from "../../lab/life";
import { MAINS, type MaterialId } from "../../materials/main";
import { box, cone, cut, rod, shapeOf, type Solid } from "../../machine/solid";
import { add, cross, dot, len, mul, sub, times, turned, type Mat, type Vec } from "../../sim/engine";
import { proveSticks, type SoldStick, type StickAsk, type StickBuy, type StickFix, type StickJoint, type StickOut, type StickPad, type SticksProof, type StickStuff } from "../../sim/sticks";
import { TOOLS, type ToolId } from "../../materials/tools";
import { fixes, type Fixed } from "../joins";
import { carry, faceAt, gripOf, worst, type Held } from "../pads";
import { bears, called, cost, cuts, family, sized, stock } from "../shop";
import { facing } from "../shop/fixings";
import { isNo, type Ask, type Cut, type Gear, type Join, type Made, type No, type Piece, type PortKinds, type Pose, type Stock, type Workshop } from "../types";
import { around, bare, big, Crowd, list, low, named, no, r1, r2, says, stood, sum, thingOf } from "./flat";
import { BOWS, type Stuffed, type Worked } from "./straight";

/** Knots, slanting grain and screw holes take the rest. The shop's figure for pine is a graded strength with its margins in already, but strips from a shop aren't graded. */
export const KNOTS = 0.6;
/** Wood slides along its grain long before it breaks across it: a sixth of what it stands bent, less than the timber code gives any grade of softwood (EN 338). A metal gives at one over root three. */
const SLIDES = 1 / 6, wooden = (s: MaterialId) => MAINS[s].in === "timber";
/** Hours in fifty years: how long the timber codes load wood for when they say how much further it ends up sagging. */
const FOR_GOOD = 438_300;
/** How stiff wood is across its grain next to along it. Then what the weakest grade of it stands, MPa: pulled across its grain next to sliding along it, and pulled along its grain next to bent. C14 and D18 in EN 338, and D30 for the last one. */
export const WOODS: Partial<Record<ReturnType<typeof family>&string, { soft: number; slid: number; pulled: number }>> = { softwood: { soft: 1 / 30, slid: 0.4 / 3, pulled: 7.2 / 14 }, hardwood: { soft: 1 / 15, slid: 0.6 / 3.4, pulled: 18 / 30 } };
/** What it may be worked at, all in. Shear stiffness of wood is a sixteenth of the other, as EN 338 has it. */
export function stuffOf(a: Ask, stuff: MaterialId): StickStuff { const o = { warm: a.warm, wet: a.wet }, b = bears(stuff, o), x = bears(stuff, { ...o, across: true }), wood = wooden(stuff); return { e: b.e, g: wood ? b.e / 16 : b.e / (2 * (1 + b.nu)), soft: x.e, rho: b.rho, ok: b.ok, long: bears(stuff, { ...o, long: true }).ok, shear: wood ? SLIDES : 1 / Math.sqrt(3), pulled: wood ? (WOODS[family(stuff) ?? "any"]?.pulled ?? WOODS.softwood!.pulled) : 1, knots: wood ? KNOTS : 1, creeps: growth(stuff as Parameters<typeof growth>[0], FOR_GOOD, 0, a.warm, a.wet ? "outside" : "indoors") }; }
/** The same for the sums on paper. */
export const stuffed = (a: Ask, stuff: MaterialId): Stuffed => { const s = stuffOf(a, stuff); return { e: s.e, g: s.g, rho: s.rho, ok: s.ok * s.knots, long: s.long * s.knots, shear: s.shear, pulled: s.pulled, creeps: s.creeps }; };
/** Why not, and how far it got: the reason that got furthest is the one worth reading. */
export type Why = { rank: number; no: No }; export const further = (a: Why | null, b: Why): Why => (a && a.rank >= b.rank ? a : b);
/** Why something straight that reaches everything still won't do, in words. */
export function weak(a: Ask, what: string, r: Worked): Why {
  const when = (i: number) => says(a.cases[i]?.says ?? ""), sag = a.still.map((z, i) => r.far[i] / z.mm), s = Math.max(0, ...sag), i = sag.indexOf(s), rank = 5 + 1 / Math.max(1, r.share, r.bows, s);
  if (r.share >= s && r.share >= r.bows) return { rank, no: no(`${what} would work at ${r1(r.share)} times what it may bear when ${when(r.at)}, and nothing stronger on sale fits.`, { do: "job", says: `${r1(r.share)} times less push would do.` }) };
  return { rank, no: s >= r.bows ? no(`${what} would bend ${r2(r.far[i])} mm when ${when(r.farAt[i])}, and ${a.still[i].mm} mm is allowed.`, { do: "job", says: `Letting it move ${r1(s)} times as far would do.` }) : no(`${what} would bow out sideways when ${when(r.bowsAt)}: it has to stand ${BOWS} times that push.`, { do: "room", says: "Room for a thicker one would do." }) };
}
/** Something a shop sells, and the saw that cuts it. */
export type Sold = SoldStick & { of: Stock; saw: Cut };
/** Minutes for one cut through something this wide. */
export const sawing = (c: Cut, w: number) => c.ready + w / c.speed;
export function soldIn(shop: Workshop, stuff: MaterialId): Sold[] { return stock(shop, { form: ["strip", "board"], stuff }).flatMap((of) => { const c = cuts(shop, stuff, of.t); if (isNo(c)) return []; const saw = [...c].sort((x, y) => sawing(x, of.w) - sawing(y, of.w))[0]; return [{ w: of.w, t: of.t, long: of.long, price: of.price, cut: (sawing(saw, of.w) * shop.hour) / 60, of, saw }]; }); }
/** A screw or a bolt between two of them. */
export type Lap = StickFix & { f: Fixed };
const laps = new WeakMap<Workshop, Map<string, Lap[]>>(), rings = new Map<string, [z: number, r: number][]>();
/** One part of a fixing as rings: how wide it is from its middle at each height, as it stands in a joint, mm. */
const ringsOf = (g: Gear, f: Fixed, i: number): [z: number, r: number][] => { const p = f.parts[i], q = f.stand[i]; let l = rings.get(p.id); if (!l) { const at = shapeOf(g.k, { k: "join", of: p.bits.map((b) => b.s) }).positions, by = new Map<number, number>(); for (let n = 0; n < at.length; n += 3) { const z = Math.round(at[n + 2] * 1000) / 1000; by.set(z, Math.max(by.get(z) ?? 0, Math.hypot(at[n], at[n + 1]))); } rings.set(p.id, (l = [...by])); } return l.map(([z, r]) => [q.at[2] + turned(q.turn, [0, 0, z])[2], r]); };
/** How far out of the wood there has to be room for a hand with a screwdriver, a hex key or a spanner, and for what stops a nut from turning along, mm. As pads.ts has it for a held place. */
const DRIVER = 90, TURNS: Partial<Record<ToolId, number>> = { hexkeys: 30, spanners: 15 }, STOPS = 20;
/** What stands out of a joint of two this thick on either side. A wood screw's head is sunk, so there it's only the screwdriver that needs room. Each has to be got in as well. A bolt is pushed in from right outside, so there has to be as much room in front as it goes in deep. A wood screw slides through the first of the two, and the rest of it still stands out when the screwdriver gets behind it. */
const standsOut = (g: Gear, f: Fixed, first: number, second: number): Pick<StickFix, "head" | "nut" | "reach"> => { let deep = 0; const head: [number, number] = [0, 0], nut: [number, number] = [0, 0], turns = TURNS[f.tool as ToolId] ?? DRIVER, more = (o: [number, number], out: number, r: number) => { if (out > 0.05) { o[0] = Math.max(o[0], r); o[1] = Math.max(o[1], out); } }; f.parts.forEach((_, i) => { for (const [z, r] of ringsOf(g, f, i)) { more(head, -z, r); more(nut, z - first - second, r); deep = Math.max(deep, z); } }); return { head, nut, reach: nut[1] > 0 ? [Math.max(turns, deep), STOPS] : [turns + Math.max(0, deep - first), 0] }; };
/** What holds two of them flat on each other, by how thick each is: whatever isn't beaten by another in every way, the cheapest first. Glue is left out, since it can't be undone and nobody can see whether it took. */
export function lapsFor(a: Ask, shop: Workshop, stuff: MaterialId, g: Gear): (first: number, second: number) => Lap[] {
  const had = laps.get(shop) ?? new Map<string, Lap[]>(); laps.set(shop, had); return (t1, t2) => {
    const k = `${stuff}/${a.wet}/${a.warm}/${t1}/${t2}`; let l = had.get(k); if (l) return l; const all = t1 > 70 ? { no: "" } : fixes({ stuff, t: t1 }, { stuff, t: t2 }, "lap", shop, { apart: true, wet: a.wet, warm: a.warm });
    const each = isNo(all) ? [] : all.filter((f) => f.undo !== "never" && f.shear > 0 && f.pull > 0).map((f): Lap => ({ shear: f.shear, pull: f.pull, stiff: f.stiff, room: f.room, cost: sum(f.parts.map((p) => p.price)) + (f.minutes * shop.hour) / 60, lasts: Math.min(1, f.always.shear / f.shear, f.always.pull / f.pull), ...standsOut(g, f, t1, t2), f })), beats = (x: Lap, y: Lap) => x.cost <= y.cost && x.shear >= y.shear && x.pull >= y.pull && x.room.every((v, i) => v <= y.room[i]);
    l = each.filter((x, i) => x.lasts > 0 && !each.some((y, j) => i !== j && beats(y, x) && (!beats(x, y) || j < i))).sort((x, y) => x.cost - y.cost); had.set(k, l); return l; };
}

// ---- what holds each place ----
/** A hole in a sawn end only cares about what's just behind it, so the rest of the stick's length says nothing, mm. */
export const BEHIND = 200;
/** Which pad holds a place, in stuff this thick there, and on which stick. */
export type Seat = { hold: number; p: Held; t: number; on: number };
/** Holds that ask for no stuff: an opening, a foot, a place for a hand. */
export const idle = (h: Ask["holds"][number]) => bare(h) || h.kind === "foot" || h.kind === "hand";
const known = new WeakMap<Ask["cases"], Map<string, Held[] | No>>();
/** Every pad that carries what this place gets, in stuff this thick. `end`: in its sawn end. One that wants a hole drilled in from the side as well is left out. */
export function heldIn(a: Ask, shop: Workshop, stuff: MaterialId, n: number, thick: number, end = false): Held[] | No {
  const had = known.get(a.cases) ?? new Map<string, Held[] | No>(), h = a.holds[n], k = JSON.stringify([stuff, n, thick, end, h.at, h.out, h.up, h.kind, h.is, a.wet, a.warm, shop.tools, shop.mine ?? 0]); known.set(a.cases, had); let l = had.get(k); if (l) return l;
  const all = carry(a, n, stuff, shop, "stick", { thick, ...(end ? { end } : {}) }); l = isNo(all) ? all : all.filter((p) => !p.cross?.length); if (!isNo(l) && !l.length) l = no(`Holding ${named(a, n)} would take a hole drilled in from the side of its stick as well.`, { do: "port", says: "A plain hole or a flat face would do.", hold: h.id }); had.set(k, l); return l;
}
/** A place on a pad's face, mm in the design. */
const onPad = (p: Held, from: Vec, [x, y]: readonly [number, number]): Vec => add(from, add(mul(cross(p.up, p.out), x), mul(p.up, y)));
/** How far a stick has to go on past a hole's middle: half of all it takes may carry half, and in proportion between. */
export const pastIn = (a: Ask, p: Held): number => { const s = worst(p, a.cases, a.holds[p.hold]).share; return p.end[1] + (p.end[0] - p.end[1]) * Math.min(1, Math.max(0, 2 * s - 1)); };
export const kitCost = (p: Held, t: number, shop: Workshop): { price: number; minutes: number; kg: number; all: number } | null => { const k = p.parts(t); if (isNo(k)) return null; const price = sum(k.map((x) => x.price * (x.count ?? 1))); return { price, minutes: p.minutes, kg: sum(k.map((x) => x.kg * (x.count ?? 1))), all: price + (p.minutes * shop.hour) / 60 }; };
/** The same pad for the engine, in every thickness it works in. Room for heads and nuts becomes boxes, measured from the face of the stick or from its back. */
export function padFor(a: Ask, g: Gear, l: readonly { p: Held; t: number; all: number }[]): StickPad {
  const { p } = l[0], from = p.centred ? p.from : p.at, x = cross(p.up, p.out), by = new Map(l.map((q) => [q.t, q.all])), rooms: { lo: Vec; hi: Vec; back: boolean }[] = [];
  for (const q of l) q.p.room(q.t).forEach((r, i) => { const at = shapeOf(g.k, stood(r.s, r.pose)).positions, face = faceAt(q.p, q.t), lo: Vec = [Infinity, Infinity, Infinity], hi: Vec = [-Infinity, -Infinity, -Infinity]; for (let n = 0; n < at.length; n += 3) { const d = sub([at[n], at[n + 1], at[n + 2]], face), v = [dot(d, x), dot(d, p.up), dot(d, p.out)]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } } const back = (lo[2] + hi[2]) / 2 < -q.t / 2; if (back) { lo[2] += q.t; hi[2] += q.t; } const had = rooms[i]; rooms[i] = had && had.back === back ? { lo: had.lo.map((v, k) => Math.min(v, lo[k])) as Vec, hi: had.hi.map((v, k) => Math.max(v, hi[k])) as Vec, back } : (had ?? { lo, hi, back }); });
  return { at: from, out: p.out, line: p.line.map((q) => sub(onPad(p, from, q), from)), deep: [Math.min(...l.map((q) => q.t)), Math.max(...l.map((q) => q.t))], sits: p.centred ? "middle" : "face", holes: p.holes.map((h, i) => ({ at: sub(onPad(p, from, h.at), from), d: h.d, deep: p.centred ? Infinity : Math.max(...l.map((q) => { const x = q.p.holes[i]?.deep; return x !== undefined && x < q.t - 0.3 ? x : Infinity; })) })), past: Math.max(...l.map((q) => pastIn(a, q.p))),
    room: rooms.map(({ lo, hi, back }) => { const m = mul(add(lo, hi), 0.5); return { at: add(add(mul(x, m[0]), mul(p.up, m[1])), mul(p.out, m[2])), turn: [x, p.up, p.out] as [Vec, Vec, Vec], half: mul(sub(hi, lo), 0.5), back }; }), cost: (t) => by.get(t) ?? Infinity };
}

// ---- the finished part ----
/** Sticks that hold everything, as the engine has them. `on`: which stick each hold is on, or nearest to. */
export type Sawn = { stuff: MaterialId; sold: readonly Sold[]; sticks: StickOut[]; joints: StickJoint<Lap>[]; seats: Seat[]; on: number[]; feet: Vec[]; bought: StickBuy[] };
export const matOf = ([u, v, w]: StickOut["turn"]): Mat => [u[0], v[0], w[0], u[1], v[1], w[1], u[2], v[2], w[2]];
/** A place in the design, as a stick has it. */
export const inside = (s: StickOut, p: Vec): Vec => { const d = sub(p, s.at); return [dot(d, s.turn[0]), dot(d, s.turn[1]), dot(d, s.turn[2])]; };
/** How near the wood has to come to a place where somebody pushes, mm. Whoever asked only guessed where there'd be something to take hold of. */
export const NEAR = 50;
/** A place for a hand that no wood comes near, or -1. */
export const lostHand = (a: Ask, s: Sawn): number => a.holds.findIndex((h, n) => { if (h.kind !== "hand") return false; const q = s.sticks[s.on[n]], k = s.sold[q.sold], half = [q.long / 2, k.w / 2, k.t / 2]; return len(inside(q, h.at).map((v, i) => Math.max(0, Math.abs(v) - half[i])) as Vec) > NEAR; });
const thickIn = (s: Sawn, i: number, way: Vec) => { const q = s.sticks[i], k = s.sold[q.sold]; return Math.abs(dot(q.turn[1], way)) > 0.99 ? k.w : Math.abs(dot(q.turn[2], way)) > 0.99 ? k.t : q.long; };
/** How far a joint's screw goes into the second stick, mm. */
const bites = (g: Gear, f: Fixed, t: number): number => Math.max(0, ...f.parts.flatMap((_, i) => ringsOf(g, f, i).map(([z]) => z))) - t;
/** One hole in a stick, in the stick's own directions: where the drill goes in, which way (`axis`, and up it or down it), how wide, and how deep if it doesn't come out again. */
export type Bored = { at: Vec; axis: 0 | 1 | 2; up: 1 | -1; d: number; deep?: number; sink?: { d: number; deg: number }; for: string };
export function boredIn(a: Ask, g: Gear, s: Sawn, i: number): Bored[] {
  const q = s.sticks[i], k = s.sold[q.sold], size = [q.long, k.w, k.t], out: Bored[] = [], put = (at: Vec, way: Vec, d: number, why: string, deep?: number, sink?: Bored["sink"]) => { const w = [dot(way, q.turn[0]), dot(way, q.turn[1]), dot(way, q.turn[2])], axis = w.reduce((m, v, n) => (Math.abs(v) > Math.abs(w[m]) ? n : m), 0) as 0 | 1 | 2; out.push({ at: inside(q, at), axis, up: w[axis] > 0 ? 1 : -1, d, for: why, ...(deep !== undefined && deep < size[axis] - 0.3 ? { deep } : {}), ...(sink ? { sink } : {}) }); };
  for (const x of s.seats) if (x.on === i) for (const h of x.p.holes) put(onPad(x.p, faceAt(x.p, x.t), h.at), mul(x.p.out, -1), h.d, named(a, x.hold), h.deep, h.sink);
  for (const j of s.joints) if (j.a === i || j.b === i) { const { f } = j.fix, first = j.a === i, d = f.drill[first ? 0 : 1]; if (d <= 0) continue; const t = thickIn(s, j.a, j.into); for (const p of j.at) put(first ? sub(p, mul(j.into, t)) : p, j.into, d, "a screw", first || f.join === "bolt" ? undefined : bites(g, f, t), first ? f.sink : undefined); }
  return out;
}
const AXIS = ["x", "y", "z"] as const, along = (k: number, v: number): Vec => [0, 1, 2].map((i) => (i === k ? v : 0)) as Vec;
/** The stick itself with its holes cut out, in its own directions. */
export function solidIn(s: Sawn, i: number, holes: readonly Bored[]): Solid {
  const q = s.sticks[i], k = s.sold[q.sold], size = [q.long, k.w, k.t], round = (d: number) => (d > 12 ? 48 : 32);
  return cut(box(q.long, k.w, k.t), ...holes.flatMap((h) => { const deep = h.deep ?? size[h.axis] + 1, one = rod(h.d / 2, deep + 1, AXIS[h.axis], add(h.at, along(h.axis, (h.up * (deep - 1)) / 2)), round(h.d)); if (!h.sink) return [one]; const l = (h.sink.d - h.d) / 2 / Math.tan((h.sink.deg * Math.PI) / 360), at = add(h.at, along(h.axis, (h.up * l) / 2)); return [one, h.up > 0 ? cone(h.sink.d / 2, h.d / 2, l, AXIS[h.axis], at, round(h.sink.d)) : cone(h.d / 2, h.sink.d / 2, l, AXIS[h.axis], at, round(h.sink.d))]; }));
}
/** A solid's skin, or null when all of it was cut away. */
export const skinOf = (g: Gear, s: Solid): ReturnType<typeof shapeOf> | null => { try { return shapeOf(g.k, s); } catch (e) { if (e instanceof Error && /came out empty/.test(e.message)) return null; throw e; } };
/** What's in the way: all that the question says, less whatever goes in or sits on a held pin, since that moves along when the stuff gets thicker. */
export function inWay(a: Ask, g: Gear, most: number): Ask["keep"] {
  const own = a.holds.flatMap((h) => { if (h.kind !== "pin" && h.kind !== "shaft" && h.kind !== "seat") return []; const is = h.is as PortKinds["pin"], o = mul(h.out, 1 / len(h.out)), pin = h.kind === "pin", wide = (pin ? Math.max(is.nuts ?? 0, is.d) : is.d) + 1.2, l = pin ? Math.max(is.most ?? 0, is.long, most) : 2 * is.long; return [{ s: rod(wide / 2, l, "z"), pose: { at: h.at, turn: facing(o) }, at: h.at, r: l / 2 + wide }]; }), there = (l: Ask["keep"]) => l.filter((k) => skinOf(g, stood(k.s, k.pose))), all = there(around(a, g, most));
  if (!own.length) return all; return there(all.map((k) => { const at = shapeOf(g.k, stood(k.s, k.pose)).positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let n = 0; n < at.length; n++) { lo[n % 3] = Math.min(lo[n % 3], at[n]); hi[n % 3] = Math.max(hi[n % 3], at[n]); } const l = own.filter((x) => x.at.every((v, i) => v + x.r > lo[i] && v - x.r < hi[i])); return l.length ? { says: k.says, s: cut(stood(k.s, k.pose), ...l.map((x) => stood(x.s, x.pose))), pose: { at: [0, 0, 0] as Vec, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] as Mat } } : k; }));
}
/** The screws, bolts, washers and nuts of one joint, where they end up: a list for each place on it. */
const partsOf = (s: Sawn, j: Sawn["joints"][number]): Piece[][] => { const { f } = j.fix, t = thickIn(s, j.a, j.into), R = facing(j.into); return j.at.map((p) => f.parts.map((x, i): Piece => ({ ...x, pose: { at: add(sub(p, mul(j.into, t)), turned(R, f.stand[i].at)), turn: times(R, f.stand[i].turn) } }))); };
const HERE: Pose = { at: [0, 0, 0], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
/** The middle of the back of a stick this thick, right behind what it holds. */
const backOf = (p: Held, t: number): Vec => sub(faceAt(p, t), mul(p.out, t));
/** The heads, washers and nuts that hold something on, as far as they stand out behind the stick: a wood screw doesn't at all. In front of it is the thing itself, and there they go into it. */
const behind = (g: Gear, p: Held, t: number): ReturnType<typeof thingOf>[] => { const l = p.parts(t); if (isNo(l) || !l.length) return []; const front = stood(box(999, 999, 999, [0, 0, 499.5]), { at: backOf(p, t), turn: facing(p.out) }); return l.map((x) => { const q = thingOf(x); return { ...q, s: cut(stood(q.s, q.pose), front), pose: HERE }; }).filter((x) => skinOf(g, x.s)); };
const FLOOR = "The floor", EDGE = "the edge of the room there is for it";
/** The room it may take, as six slabs round it that nothing may be in, this many mm further out. */
export const edgesOf = (a: Ask, out = 0): Ask["keep"] => { const w = a.within; return w ? [0, 1, 2].flatMap((k) => ([-1, 1] as const).map((s) => { const size = w.hi.map((v, i) => v - w.lo[i] + 1000) as Vec, at = mul(add(w.lo, w.hi), 0.5); size[k] = 400; at[k] = s < 0 ? w.lo[k] - 200 - out : w.hi[k] + 200 + out; return { s: box(...size, at), pose: HERE, says: EDGE }; })) : []; };
/** The floor, for something that stands on it: nothing may stick out underneath, or it rocks. It starts a hair lower, since the sticks lie on it. */
export const floorIn = (a: Ask): Ask["keep"] => { const f = a.holds.find((h) => h.kind === "foot"); return f ? [{ says: FLOOR, s: box(9999, 9999, 100, [0, 0, -50.05]), pose: { ...HERE, at: [0, 0, f.at[2]] } }] : []; };
/** What the screws that hold something on would run into behind a stick this thick, or null. It's asked the same again and again, so it remembers. */
export type Stops = (p: Held, t: number) => string | null;
export function stopping<T>(g: Gear, keep: Ask["keep"], go: (stops: Stops) => T): T {
  const c = new Crowd(g), had = new Map<Held, Map<number, string | null>>(), ends = keep.map((k) => { const m = skinOf(g, stood(k.s, k.pose)), lo: Vec = [Infinity, Infinity, Infinity], hi: Vec = [-Infinity, -Infinity, -Infinity]; m?.positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return { k, lo, hi }; });
  try { return go((p, t) => { const l = had.get(p) ?? new Map<number, string | null>(), was = l.get(t); if (was !== undefined) return was; had.set(p, l);
    // Most of the time there's nothing behind it at all, and then there's nothing to build.
    const back = backOf(p, t), far = 40 + Math.max(0, ...p.line.map((q) => Math.hypot(...q))), near = ends.filter(({ lo, hi }) => back.every((v, i) => v - far < hi[i] && v + far > lo[i]) && sum(p.out.map((o, i) => Math.min(o * lo[i], o * hi[i]))) < dot(back, p.out) - 0.02).map((x) => x.k), hit = near.length ? behind(g, p, t).map((x) => c.hit(x, near)).find(Boolean) : undefined; l.set(t, hit?.says ?? null); return hit?.says ?? null; }); } finally { c.free(); }
}
/** Why a hold can't be held on a stick when every way of doing it has its screws in something else. */
export const stopped = (a: Ask, n: number, by: string): No => (by === FLOOR ? no(`The screws that hold ${named(a, n)} would touch the floor.`, { do: "port", says: "A little higher off the floor would do.", hold: a.holds[n].id }) : no(`The screws that hold ${named(a, n)} would ${by === EDGE ? "stick out of the room there is" : `run into ${low(by)}`} behind it.`, { do: "room", says: "A little more room behind it would do.", hold: a.holds[n].id }));
/** What a finished stick runs into, holes and all, or a head, a washer or a nut that stands out of it, whether that's for a joint or for something it holds. */
export function hits(g: Gear, s: Sawn, holes: readonly Bored[][], keep: Ask["keep"]): string | null {
  const c = new Crowd(g); try {
    for (const [i, q] of s.sticks.entries()) { const x = c.hit({ s: stood(solidIn(s, i, holes[i]), { at: q.at, turn: matOf(q.turn) }), pose: HERE }, keep); if (x) return x.says; }
    const out = [...s.joints.flatMap((j, n) => ((j.fix.head?.[1] ?? 0) + (j.fix.nut?.[1] ?? 0) > 0 ? partsOf(s, j).flat().map((p) => ({ ...thingOf(p), of: `joint ${n}` })) : [])), ...s.seats.flatMap((q) => behind(g, q.p, q.t).map((p) => ({ ...p, of: `hold ${q.hold}` })))];
    for (const [i, x] of out.entries()) { const y = c.hit(x, keep) ?? c.hit(x, out.slice(0, i).filter((z) => z.of !== x.of)); if (y) return y.says; } return null;
  } finally { c.free(); }
}

// ---- the proof ----
/** Is it held in a sawn end? */
const endOn = (s: Sawn, q: Seat) => Math.abs(dot(q.p.out, s.sticks[q.on].turn[0])) > 0.99;
/** The question as the engine takes it, for the pads that were picked. */
export function askOf(a: Ask, g: Gear, s: Sawn): StickAsk<Lap> {
  /* No room given is plenty on every side, wherever the thing is. */ const seat = new Map(s.seats.map((q) => [q.hold, q])), wide = 1e5, mid = a.holds[0].at, pairs = new Map<string, Lap[]>(); for (const j of s.joints) { const k = `${thickIn(s, j.a, j.into)}/${thickIn(s, j.b, j.into)}`; pairs.set(k, [...new Set([...(pairs.get(k) ?? []), j.fix])]); }
  return { stuff: stuffOf(a, s.stuff), sold: s.sold, fix: (x, y) => pairs.get(`${x}/${y}`) ?? [], holds: a.holds.map((h, n) => { const q = seat.get(n); return q ? { at: h.at, pads: [{ ...padFor(a, g, [{ p: q.p, t: q.t, all: 0 }]), ...(endOn(s, q) ? { deep: [0, wide] as [number, number] } : {}) }] } : h.kind === "foot" ? footOf(h) : { at: h.at, hand: true as const }; }), moments: momentsOf(a), still: a.still, keep: [], lo: a.within?.lo ?? (mid.map((v) => v - wide) as Vec), hi: a.within?.hi ?? (mid.map((v) => v + wide) as Vec), gram: a.gram, kerf: Math.max(0, ...s.sold.map((x) => x.saw.kerf)) };
}
export const footOf = (h: Ask["holds"][number]) => { const is = h.is as PortKinds["foot"], r = h.roam ?? {}, at = (k: 0 | 1, v?: [number, number]): [number, number] => [h.at[k] + (v?.[0] ?? 0), h.at[k] + (v?.[1] ?? 0)]; return { at: h.at, foot: { x: at(0, r.x), y: at(1, r.y), mu: is.mu, r: is.r } }; };
export const momentsOf = (a: Ask): StickAsk["moments"] => a.cases.map((c) => ({ on: c.on, spin: c.own.spin, ...(c.long ? { long: true } : {}), ...(c.from === "always" ? { always: true } : {}), ...(c.from === "life" ? { hand: true } : {}) }));
export const proved = (a: Ask, g: Gear, s: Sawn): SticksProof => proveSticks(g.e, askOf(a, g, s), { sticks: s.sticks, joints: s.joints, on: s.on.map((stick) => ({ stick, pad: 0 })), feet: s.feet, bought: s.bought });
/** Four figures, so that nothing gets rounded past its limit. */ export const fine = (v: number) => Number(v.toPrecision(4));
const SET = { strength: "strength", sag: "sag", bows: "buckling", screws: "screws", tips: "a hand's push", slides: "a hand's push", folds: "screws" } as const;
/** What the engine found, as things anybody can read, and what set its size. */
export function told(a: Ask, s: Pick<Sawn, "stuff" | "seats">, p: SticksProof, what = "Every stick cut in four or more, every screw a spring by itself, faces that push but never pull, and less stuff beside each hole. Every push on it, one moment at a time."): { proof: Finding[]; set: Made["set"] } {
  const st = stuffOf(a, s.stuff), when = (i: number) => says(a.cases[i]?.says ?? ""), proof: Finding[] = [], set: Made["set"] = [], use = (by: SticksProof["uses"][number]["by"]) => p.uses.find((u) => u.by === by), put = (id: string, name: string, f: Pick<Finding, "value" | "limit" | "unit" | "better" | "says">) => proof.push(finding({ id: `${a.id}-${id}`, name: `${a.name}, ${name}`, ...f, how: what }));
  const one = use("strength"); if (one) { const c = a.cases[one.moment], ok = st.knots * (c?.long ? st.long : st.ok); put("strength", "strength", { value: fine(one.share * ok), limit: fine(ok), unit: "MPa", better: "less", says: `When ${when(one.moment)}, the hardest-worked spot gets ${r1(one.share * 100)}% of what ${called(s.stuff)} may bear${st.knots < 1 ? ", knots and all" : ""}.` }); set.push({ by: SET.strength, share: one.share, says: `how hard it works when ${when(one.moment)}` }); }
  a.still.forEach((z, i) => { const u = use("sag"), at = u && u.what === i ? ` when ${when(u.moment)}${st.creeps > 1 && a.cases[u.moment]?.long ? ", once it has sagged for years" : ""}` : ""; put(`sag-${z.a}-${z.b}`, "how far it bends", { value: Math.round(p.moved[i] * 1000) / 1000, limit: z.mm, unit: "mm", better: "less", says: `${big(named(a, z.a))} moves ${r2(p.moved[i])} mm at most next to ${named(a, z.b)}${at}. ${z.mm} mm is allowed.` }); set.push({ by: SET.sag, share: p.moved[i] / z.mm, says: "how far it bends" }); });
  const bow = use("bows"); if (bow && bow.share > 0) { const k = BOWS / Math.max(bow.share, 1e-9); put("bow", "bowing out", { value: r1(Math.min(k, 100)), limit: BOWS, unit: "times", better: "more", says: `When ${when(bow.moment)}, the push could be ${k > 100 ? "over 100" : r1(k)} times bigger before it bows out sideways.` }); set.push({ by: SET.bows, share: bow.share, says: `how easily it bows out when ${when(bow.moment)}` }); }
  const screw = use("screws"); if (screw) { put("screws", "its screws", { value: Math.round(screw.share * 1000) / 1000, limit: 1, unit: "of what it may carry", better: "less", says: `When ${when(screw.moment)}, the hardest-worked screw carries ${r1(screw.share * 100)}% of what it may.` }); set.push({ by: SET.screws, share: screw.share, says: `its screws, when ${when(screw.moment)}` }); }
  const tip = use("tips"); if (tip) { put("tips", "standing up", { value: Math.round(tip.share * 1000) / 1000, limit: 1, unit: "of what it stands", better: "less", says: tip.what ? `When ${when(tip.moment)}, it's pulled up with ${r1(tip.share * 100)}% of what lifts it off the floor, with a quarter kept in hand.` : `When ${when(tip.moment)}, it gets ${r1(tip.share * 100)}% of the push it stays upright under, with a quarter kept in hand.` }); set.push({ by: SET.tips, share: tip.share, says: `staying upright when ${when(tip.moment)}` }); }
  const slide = use("slides"); if (slide && slide.share > 0) put("slides", "staying put", { value: Math.round(slide.share * 1000) / 1000, limit: 1, unit: "of what its feet grip", better: "less", says: `When ${when(slide.moment)}, it uses ${r1(slide.share * 100)}% of its grip on the floor.` });
  for (const q of s.seats) { const w = worst(q.p, a.cases, a.holds[q.hold]); if (w.share <= 0) continue; proof.push(finding({ id: `${a.id}-grip-${a.holds[q.hold].id}`, name: `${a.name}, how it holds ${named(a, q.hold)}`, value: Math.round(w.share * 1000) / 1000, limit: 1, unit: "of what it may carry", better: "less", says: `When ${says(w.says)}, its fixing carries ${r1(w.share * 100)}% of what it may.`, how: q.p.says })); set.push({ by: "screws", share: w.share, says: `what holds ${named(a, q.hold)}` }); }
  p.faults.forEach((f, i) => put(`fault-${i + 1}`, "how it goes together", { value: 1, limit: 0, unit: "wrong", better: "less", says: f })); return { proof, set: set.sort((x, y) => y.share - x.share) };
}

// ---- writing it up ----
const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]; export const count = (n: number) => COUNT[n] ?? String(n);
const tool = (c: Cut) => low(TOOLS[c.tool].name);
/** What to call each stick: a foot stands under it, it lies level, or it leans. */
function namesOf(a: Ask, s: Sawn): string[] {
  if (s.sticks.length === 1) return [a.name]; const feet = new Set(a.holds.flatMap((h, n) => (h.kind === "foot" ? [s.on[n]] : []))), kind = s.sticks.map((q, i) => { const z = Math.abs(q.turn[0][2]); return z > 0.95 ? (feet.has(i) ? "leg" : "post") : z < 0.05 ? (feet.has(i) ? "foot rail" : "rail") : feet.has(i) ? "leaning leg" : "brace"; }); return kind.map((k, i) => `${a.name}, ${k}${kind.filter((x) => x === k).length > 1 ? ` ${kind.slice(0, i + 1).filter((x) => x === k).length}` : ""}`);
}
const mm = (v: number) => `${r1(v)} mm`, FACING = ["on top", "facing away from you", "facing you", "underneath"], thru = (h: Bored) => h.deep === undefined && !h.sink;
/** Where to drill, for somebody at a bench: along from the end marked L, which stays on their left, and in from the edge nearest them. If it has to be turned over, a T marks the side that's up to begin with. */
export function drilling(q: StickOut, k: Sold, holes: readonly Bored[]): string {
  if (!holes.length) return ""; const only = (axis: 1 | 2, up: 1 | -1) => { const l = holes.filter((h) => h.axis === axis && !thru(h)); return l.length > 0 && l.every((h) => h.up === up); };
  // What goes right through can be drilled from either side, so it's done along with whatever can't.
  const sideOf = (h: Bored) => (h.axis === 2 ? ((thru(h) ? only(2, 1) : h.up > 0) ? 3 : 0) : (thru(h) ? only(1, -1) : h.up < 0) ? 2 : 1), sides = FACING.map((_, f) => holes.filter((h) => h.axis !== 0 && sideOf(h) === f)), ends = [-1, 1].map((e) => holes.filter((h) => h.axis === 0 && h.at[0] * e > 0)), turned = sides.filter((l) => l.length).length + ends.filter((l) => l.length).length > 1 || ends.some((l) => l.length), wide = k.w > k.t + 0.05;
  // Rolled a quarter away, the edge that was nearest is on top, and what was underneath is nearest.
  const at = (h: Bored, f: number): string => `${mm(h.at[0] + q.long / 2)} along and ${mm(f === 0 ? h.at[1] + k.w / 2 : f === 3 ? k.w / 2 - h.at[1] : f === 1 ? h.at[2] + k.t / 2 : k.t / 2 - h.at[2])} in`, end = (h: Bored) => `${mm(h.at[1] + k.w / 2)} in and ${mm(h.at[2] + k.t / 2)} up from the table`;
  const each = (l: readonly Bored[], where: (h: Bored) => string) => { const by = new Map<string, Bored[]>(); for (const h of [...l].sort((x, y) => x.at[0] - y.at[0] || x.at[1] - y.at[1] || x.at[2] - y.at[2])) { const n = JSON.stringify([r1(h.d), h.deep && r1(h.deep), h.sink && r1(h.sink.d)]); by.set(n, [...(by.get(n) ?? []), h]); } return [...by.values()].map((g) => { const [h] = g, many = g.length > 1; return `${many ? `${mm(h.d)} holes` : sized(h.d)}${h.deep === undefined ? " right through" : ` ${mm(h.deep)} deep`}${h.sink ? `, ${many ? "their mouths" : "its mouth"} widened to ${mm(h.sink.d)}` : ""}, at ${g.map(where).join("; ")}`; }).join(". Then "); };
  return [`Write an L on one end${turned ? ` and a T on one ${wide ? "wide " : ""}side` : ""}. Keep the L on your left${turned ? "" : `, with ${wide ? `a ${sides[1].length + sides[2].length ? "narrow" : "wide"}` : "any"} side up`}. Measure along from that end, and in from the edge nearest you.`,
    ...sides.flatMap((l, f) => (l.length ? [`${turned ? `With the T ${FACING[f]}: ` : ""}${turned ? each(l, (h) => at(h, f)) : big(each(l, (h) => at(h, f)))}.`] : [])), ...ends.flatMap((l, i) => (l.length ? [`Into the ${i ? "other end" : "end with the L"}, with the T on top: ${each(l, end)}.`] : []))].join(" ");
}
/** The whole of it as pieces, joints, steps and tools. */
export function writeUp(a: Ask, shop: Workshop, g: Gear, s: Sawn, proof: { proof: Finding[]; set: Made["set"] }, more: { says?: string } = {}): Made | No {
  const names = namesOf(a, s), ids = s.sticks.map((_, i) => `${a.id}-stick${s.sticks.length > 1 ? `-${i + 1}` : ""}`), holes = s.sticks.map((_, i) => boredIn(a, g, s, i)), rho = bears(s.stuff).rho, what = (k: Sold) => `${r1(k.w)} × ${r1(k.t)} mm ${called(s.stuff)}`, kits = s.seats.map((q) => q.p.parts(q.t)), odd = kits.find(isNo); if (odd) return odd;
  // Each piece bears its share of the whole lengths that get bought.
  const paid = s.sold.map((k, n) => { const l = s.bought.filter((b) => b.sold === n); return (l.length * k.price) / Math.max(1, sum(s.sticks.filter((q) => q.sold === n).map((q) => q.long))); });
  const pieces = s.sticks.map((q, i): Piece => { const k = s.sold[q.sold], mm3 = q.long * k.w * k.t - sum(holes[i].map((h) => (Math.PI / 4) * h.d * h.d * (h.deep ?? [q.long, k.w, k.t][h.axis]))); return { id: ids[i], name: names[i], bits: [{ s: solidIn(s, i, holes[i]), c: MAINS[s.stuff].color ?? "#e3c594" }], pose: { at: q.at, turn: matOf(q.turn) }, kg: mm3 * rho * 1e-9, price: r2(paid[q.sold] * q.long), how: "stick", stuff: s.stuff, look: wooden(s.stuff) ? "pine" : "steel", size: `${what(k)}, ${r1(q.long)} mm long`, search: `${called(s.stuff)} ${r1(k.w)} x ${r1(k.t)} mm ${k.long} mm`, from: k.of.from,
    blank: { way: "stick", w: k.w, t: k.t, long: q.long, ends: [0, 0], holes: holes[i].flatMap((h) => (h.axis === 0 ? [] : [{ at: r2(h.at[0] + q.long / 2), across: r2(h.axis === 2 ? h.at[1] + k.w / 2 : h.at[2] + k.t / 2), d: r2(h.d), ...(h.deep === undefined ? {} : { deep: r2(h.deep) }), face: h.axis === 2 ? ("wide" as const) : ("thin" as const) }])) } }; });
  const sits = s.joints.map((j, n) => partsOf(s, j).flatMap((l, k) => l.map((x, i): Piece => ({ ...x, id: `${a.id}-joint-${n + 1}-${k + 1}-${i + 1}-${x.id}` }))));
  const joins = s.joints.map((j, n): Join => { const { f } = j.fix, t = thickIn(s, j.a, j.into); return { id: `${a.id}-joint-${n + 1}`, how: f.join, holds: [ids[j.a], ids[j.b]], parts: sits[n].map((x) => x.id), at: j.at.map((p) => ({ at: sub(p, mul(j.into, t)), out: mul(j.into, -1) })), undo: f.undo, ...(f.tool ? { tool: f.tool } : {}), may: { pull: Math.round(f.pull), shear: Math.round(f.shear) }, says: f.says }; });
  const seat = new Map(s.seats.map((q, i) => [q.hold, i])); let foot = 0; const grips = a.holds.map((h, n): Omit<Join, "id"> => { const i = seat.get(n); return i !== undefined ? gripOf(s.seats[i].p, kits[i] as Piece[], ids[s.seats[i].on]) : { how: "rests", holds: [ids[s.on[n]]], parts: [], at: [{ at: h.kind === "foot" ? (s.feet[foot++] ?? h.at) : h.at, out: h.out }], undo: "hand" }; });
  const cutsOf = s.bought.map((b) => b.cuts.filter((x) => x < s.sold[b.sold].long - 0.05).length), hands = sum(s.bought.map((b, i) => cutsOf[i] * sawing(s.sold[b.sold].saw, s.sold[b.sold].w))) + sum(s.seats.map((q) => q.p.minutes)) + sum(s.joints.map((j) => j.at.length * j.fix.f.minutes)), fittings = [...(kits as Piece[][]).flat(), ...sits.flat()], buy = sum(s.bought.map((b) => s.sold[b.sold].price)) + sum(fittings.map((x) => x.price * (x.count ?? 1))), all = cost({ buy, hands, machine: 0, kg: sum(pieces.map((p) => p.kg)) + sum(fittings.map((x) => x.kg * (x.count ?? 1))) }, shop, a.gram);
  // Sawing first, then the holes, then putting it together.
  const has = (t: ToolId) => shop.tools.includes(t), steps: Made["steps"] = [], kinds = [...new Set(s.bought.map((b) => b.sold))], saw = [...new Set(kinds.map((n) => tool(s.sold[n].saw)))]; steps.push({ title: s.sticks.length > 1 ? `Saw the sticks for the ${low(a.name)}` : `Saw the ${low(a.name)}`, pieces: ids, text: `${kinds.map((n) => { const l = s.bought.filter((b) => b.sold === n), k = s.sold[n], each = [...new Set(l.flatMap((b) => b.cuts.map(r1)))].sort((x, y) => y - x); return `From ${count(l.length)} length${l.length > 1 ? "s" : ""} of ${what(k)}, ${l.length > 1 ? "each " : ""}${k.long} mm long, saw ${list(each.map((v) => { const c = l.flatMap((b) => b.cuts).filter((x) => r1(x) === v).length; return s.sticks.length > 1 ? `${count(c)} of ${v} mm` : `a piece of ${v} mm`; }))}.`; }).join(" ")} Draw ${s.sticks.length > 1 ? "each" : "the"} line all the way round: a sheet of paper wrapped round the wood, with its edge meeting itself, keeps it square. ${has("clamps") ? "Clamp the wood down" : "Hold the wood down hard"}, and cut just outside the line with the ${list(saw)}. Sand the ends smooth.${s.sticks.length > 1 ? " Write on each what it is." : ""}` });
  /* "The post", but "post 2". */ const short = (i: number, the = false) => { const n = low(names[i].slice(a.name.length + 2) || names[i]); return the && !/\d$/.test(n) ? `the ${n}` : n; }, how = s.sticks.map((q, i) => drilling(q, s.sold[q.sold], holes[i])), wide = (i: number) => Math.max(0, ...holes[i].map((h) => h.d)); how.forEach((text, i) => { if (!text || how.indexOf(text) < i) return; const same = how.flatMap((x, k) => (x === text ? [k] : [])); steps.push({ title: `Drill ${same.length > 1 ? list(same.map((k) => short(k))) : short(i, true)}`, pieces: same.map((k) => ids[k]), text: `${text} Press a nail into each place first, so the bit doesn't wander. ${has("clamps") ? "Clamp it onto scrap wood" : "Hold it down hard on scrap wood"}, and wear glasses.${wide(i) > 5 ? " Drill 3 mm first for any hole wider than 5." : ""}` }); });
  joins.forEach((j, n) => { const [p, q] = j.holds.map((id) => short(ids.indexOf(id), true)), { f } = s.joints[n].fix, met = f.join === "bolt" ? "If a bolt won't go through, run the drill through both holes at once." : f.drill[1] > 0 ? "If a hole doesn't quite meet the one under it, drill the lower one again through the upper one." : ""; steps.push({ title: `${f.join === "bolt" ? "Bolt" : "Screw"} ${p} to ${q}`, pieces: [...j.holds, ...j.parts], text: `Lay them flat on each other with their holes in line. ${big(count(j.at.length))} times: ${low(j.says ?? "")}${met ? ` ${met}` : ""}` }); }); const fix = new Map<string, Made["steps"][number]>(); s.seats.forEach((q, i) => { if (!a.holds[q.hold].thing && !(kits[i] as Piece[]).length) return; const title = `Fix it to ${named(a, q.hold)}`, k = `${title} ${q.p.says}`, had = fix.get(k), on = [ids[q.on], ...(kits[i] as Piece[]).map((x) => x.id)]; fix.set(k, had ? { ...had, text: `${q.p.says} It's the same at every place on it.`, pieces: [...new Set([...had.pieces, ...on])] } : { title, text: q.p.says, pieces: on }); }); steps.push(...fix.values());
  const bits = [...new Set(holes.flat().flatMap((h) => [h.d, ...(h.sink ? [h.sink.d] : []), ...(h.d > 5 ? [3] : [])]).map(r1))].sort((x, y) => x - y), drill = shop.tools.find((t) => t === "drill" || t === "drillpress"), tools: Made["tools"] = [...new Set(kinds.map((n) => s.sold[n].saw.tool))].map((t) => ({ tool: t })); if (bits.length && drill) tools.push({ tool: drill, sizes: bits });
  const only = s.sticks[0], one = s.sold[only.sold], same = kinds.map((n) => what(s.sold[n])); return { way: "stick", says: more.says ?? (s.sticks.length === 1 ? `One stick of ${what(one)}, ${r1(only.long)} mm long.` : `${big(count(s.sticks.length))} sticks of ${list(same)}, lying flat on each other and screwed together.`), pieces: [...pieces, ...fittings], joins, grips, cost: all, proof: proof.proof, steps, set: proof.set, tools, ...(s.feet.length ? { feet: s.feet } : {}) };
}

// ---- read back ----
/** How far a place may have moved and still be the same place, mm. A hole is drilled no truer than that. */ const SAME = 0.25;
/** The sticks a finished part is made of, with what holds each place now. In words, why not. */
export function readBack(m: Made, a: Ask, shop: Workshop, g: Gear): Sawn | string {
  const ANEW = "It has to be held another way now, so it has to be made again.", own = m.pieces.filter((p) => p.how === "stick" && p.blank?.way === "stick"), stuff = own[0]?.stuff; if (!stuff || own.some((p) => p.stuff !== stuff)) return "There are no sticks here to try."; if (m.grips.length !== a.holds.length) return ANEW;
  const shelf = soldIn(shop, stuff), sold: Sold[] = [], sticks: StickOut[] = []; for (const p of own) { const b = p.blank as Extract<Piece["blank"], { way: "stick" }>, k = shelf.find((x) => Math.abs(x.w - b.w) < 0.01 && Math.abs(x.t - b.t) < 0.01 && x.long >= b.long - 0.05); if (!k) return "What it's made of can't be bought or sawn any more."; if (!sold.includes(k)) sold.push(k); const t = p.pose.turn; sticks.push({ at: p.pose.at, turn: [[t[0], t[3], t[6]], [t[1], t[4], t[7]], [t[2], t[5], t[8]]], long: b.long, sold: sold.indexOf(k) }); }
  const find = (ids: readonly string[]) => own.findIndex((p) => ids.includes(p.id)), s: Sawn = { stuff, sold, sticks, joints: [], seats: [], on: [], feet: m.feet ?? [], bought: sticks.map((q) => ({ sold: q.sold, cuts: [q.long] })) }, fix = lapsFor(a, shop, stuff, g);
  for (const j of m.joins) { const [x, y] = [find([j.holds[0]]), find([j.holds[1]])]; if (x < 0 || y < 0) continue; const into = mul(j.at[0].out, -1), t = thickIn(s, x, into), f = fix(t, thickIn(s, y, into)).filter((q) => q.f.says === j.says && Math.round(q.f.shear) === j.may?.shear)[0]; if (!f) return "Its screws won't do any more."; s.joints.push({ a: x, b: y, into, at: j.at.map((p) => add(p.at, mul(into, t))), fix: f }); }
  for (const [n, h] of a.holds.entries()) {
    const i = find(m.grips[n].holds); if (i < 0) return `Nothing holds ${named(a, n)}.`; s.on.push(i); if (idle(h)) continue; const q = sticks[i], end = Math.abs(dot(h.out, q.turn[0])) > 0.99, t = end ? Math.min(BEHIND, q.long) : thickIn(s, i, h.out), l = heldIn(a, shop, stuff, n, t, end); if (isNo(l)) return l.no;
    // The same pad as before, and the holes it wants have to be there already.
    const b = own[i].blank as Extract<Piece["blank"], { way: "stick" }>, p = l.find((x) => x.grip.says === m.grips[n].says && x.holes.every((o) => { if (end) return true; const c = inside(q, onPad(x, faceAt(x, t), o.at)), wide = Math.abs(dot(x.out, q.turn[2])) > 0.99; return b.holes.some((v) => (v.face === "wide") === wide && Math.abs(v.at - q.long / 2 - c[0]) < SAME && Math.abs(v.across - (wide ? b.w : b.t) / 2 - c[wide ? 1 : 2]) < SAME && Math.abs(v.d - o.d) < 0.15); })); if (!p) return ANEW; s.seats.push({ hold: n, p, t, on: i });
  }
  return s;
}
