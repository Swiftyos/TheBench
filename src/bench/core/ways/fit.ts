// Something bought that holds things together as it is, or with a few holes drilled in it: a corner brace, a mending plate, a motor bracket, a piece of angle or flat bar sawn to length.
// Each one is laid against the places in every way that fits, and a sum on paper says how hard it would work. That's enough for a guess. For a bid the cheapest that should do is drawn, holes and all, and tested with a finer model. If that says no, it's the next one's turn.
import { finding, type Finding } from "../../lab/finding";
import { eulerOf } from "../../machine/limbs";
import { both, box, disc, join, plate, put, rect, shapeOf, solidOf, type Solid, type V2 } from "../../machine/solid";
import { MAINS, type MaterialId } from "../../materials/main";
import { TOOLS, type ToolId } from "../../materials/tools";
import { add, cross, dot, len, mul, sub, unit, type Mat, type Vec } from "../../sim/engine";
import { feel, type FeelHold } from "../../sim/feel";
import { BRACES } from "../joins";
import { carry, faceAt, gripOf, makers, pads, worst, type Held, type Maker } from "../pads";
import { TURNERS, adding, bears, called, cost, cuts, sorry, stock } from "../shop";
import { METRIC, SIZES, turner } from "../shop/fixings";
import { isNo, type Ask, type Case, type Cost, type Gear, type Made, type No, type Piece, type Pose, type Stock, type Way, type Workshop, type Would } from "../types";

// ---- what there is ----
/** Out along the leg from its corner, or from the middle of a flat one, then across it from its middle, and how wide. */
type Spot = readonly [u: number, v: number, d: number];
type Leg = { line: V2[]; holes: readonly Spot[]; /** An opening that's no use to a screw. */ open?: readonly Spot[] };
/** One straight stretch of a leg, for the sums: which way it runs, its middle and its width across that, and from where to where. */
type Arm = { leg: 0 | 1; along: 0 | 1; mid: number; wide: number; from: number; to: number };
/** One or two flat legs. A bent one's second leg stands at the first one's nought, and both are measured from the outside of the corner. */
export type Fitting = { id: string; name: string; stuff: MaterialId; t: number; bent: boolean; legs: Leg[]; arms: Arm[]; kg: number; price: number; size: string; search: string; from: string; /** How far out its own holes may be, mm. */ place: number; /** Sawn off a longer piece: how long, and what it's sawn from. */ saw?: { long: number; of: Stock } };
const CATALOGUE = "https://www.strongtie.dk/sites/default/files/field_download_file/2024/01/09/102915/c-uk-connectors.pdf", leg = (long: number, wide: number, holes: readonly Spot[] = []): Leg => ({ line: rect(long, wide, 0, long / 2, 0), holes });
const arms = (t: number, wide: number, ...long: number[]) => long.map((to, k): Arm => ({ leg: k as 0 | 1, along: 0, mid: 0, wide, from: t, to })), size = (...l: number[]) => `${l.slice(0, -1).join(" × ")} mm, ${l.at(-1)} mm thick`;
/** Ready-made ones. Sizes are the makers' own: Simpson Strong-Tie's catalogue, pages 163 and 164, a mending plate that Häfele sells, and Pololu's drawing of its bracket. Pololu's price is its own and the 40 mm brace's is Toolstation's; the others are what such things usually cost.
 * How thick one is goes into what to search for, because shops sell thinner ones just as long: two 100 mm braces were 2 and 2.3 mm (https://bendreybros.co.uk/100mm-corner-brace and https://www.bolts.co.uk/100mm-corner-braces-bzp-pack-of-4-p-I-SIC330036/), where this one is 3, and bend at about two thirds of the push.
 * The braces' holes were measured off the maker's pictures, good to 2 mm, and the flat corners' to 1 or 2. Pololu doesn't say which aluminium its bracket is, so it's taken as a soft one that bends without cracking. */
export const READY: readonly Fitting[] = [
  ...BRACES.map(({ long: a, wide: w, t, d, holes, price }): Fitting => ({ id: `corner-brace-${a}`, name: `Corner brace, ${a} × ${a} × ${w} mm`, stuff: "steel", t, bent: true, legs: [0, 1].map(() => leg(a, w, holes.map((u) => [u, 0, d] as const))), arms: arms(t, w, a, a), kg: w * t * (2 * a - t) * 7.85e-6, price, size: `${a} × ${a} × ${w} mm, at least ${t} mm thick`, search: `corner brace ${a} x ${a} x ${t} mm zinc plated`, from: CATALOGUE, place: 2 })),
  { id: "wide-brace-40", name: "Wide corner brace, 40 × 40 × 40 mm", stuff: "steel", t: 2, bent: true, legs: [0, 1].map(() => leg(40, 40, [[31, -11.5, 5], [31, 11.5, 5], [21, 0, 5]])), arms: arms(2, 40, 40, 40), kg: 0.049, price: 0.7, size: size(40, 40, 40, 2), search: "40 x 40 x 40 x 2 mm reinforced angle bracket", from: CATALOGUE, place: 2 },
  { id: "motor-bracket-42", name: "Bracket for a 42 mm square motor", stuff: "al5083", t: 3, bent: true, legs: [leg(35, 41.3, [[9.5, -14.3, 4.3], [9.5, 14.3, 4.3], [19, -14.3, 4.3], [19, 14.3, 4.3], [26.9, -15.9, 4.3], [26.9, 15.9, 4.3], [14.25, -6.35, 4.3], [14.25, 6.35, 4.3], [9.5, 0, 4.3]]), { ...leg(51, 41.3, [[13.9, -15.5, 3.2], [13.9, 15.5, 3.2], [44.9, -15.5, 3.2], [44.9, 15.5, 3.2]]), open: [[29.4, 0, 23]] }], arms: arms(3, 41.3, 35, 51), kg: 0.015, price: 6.95, size: size(35, 41.3, 51, 3), search: "NEMA 17 stepper motor mounting bracket", from: "https://www.pololu.com/product/2266", place: 0.2 },
  { id: "mending-plate-80", name: "Mending plate, 80 × 15 mm", stuff: "steel", t: 2, bent: false, legs: [{ line: rect(80, 15), holes: [[-33, 0, 4.5], [-8, 0, 4.5], [8, 0, 4.5], [33, 0, 4.5]] }], arms: [{ leg: 0, along: 0, mid: 0, wide: 15, from: -40, to: 40 }], kg: 0.0188, price: 0.4, size: size(80, 15, 2), search: "80 x 15 x 2 mm flat mending plate 4 hole steel", from: "https://www.hafele.co.uk/en/product/260.20.020", place: 0.5 },
  ...([[60, 1.5, 25.4, 51.3, 0.02, 0.5, 1], [100, 2, 42, 91, 0.046, 0.8, 2]] as const).map(([a, t, p, q, kg, price, place]): Fitting => ({ id: `flat-corner-${a}`, name: `Flat corner plate, ${a} × ${a} mm`, stuff: "steel", t, bent: false, legs: [{ line: [[0, 0], [a, 0], [a, 16], [16, 16], [16, a], [0, a]], holes: [[p, 8, 4.5], [q, 8, 4.5], [8, p, 4.5], [8, q, 4.5]] }], arms: [0, 1].map((along) => ({ leg: 0, along: along as 0 | 1, mid: 8, wide: 16, from: 16, to: a })), kg, price, size: size(a, a, 16, t), search: `flat L shaped corner plate ${a} x ${a} x ${t} mm`, from: CATALOGUE, place })),
];
/** A length sawn off a bar. A flat one is as wide as it's sold. An angle's legs are as sold, and what's sawn is how wide it is. The whole bar has to be bought. */
function sawn(s: Stock, long: number): Fitting {
  const bent = s.form === "angle", what = `${called(s.stuff)} ${bent ? `angle, ${s.w} × ${s.w} × ${s.t}` : `flat bar, ${s.w} × ${s.t}`} mm`;
  return { id: `${s.id}-${long}`, name: `${long} mm of ${what}`, stuff: s.stuff, t: s.t, bent, legs: bent ? [leg(s.w, long), leg(s.w, long)] : [{ line: rect(long, s.w), holes: [] }], arms: bent ? arms(s.t, long, s.w, s.w) : [{ leg: 0, along: 0, mid: 0, wide: s.w, from: -long / 2, to: long / 2 }], kg: MAINS[s.stuff].rho[0] * 1e-9 * long * (bent ? 2 * s.w - s.t : s.w) * s.t, price: s.price, size: `${what}, sold ${s.long / 1000} m long`, search: `${what} ${s.long / 1000} m`, from: s.from, place: 0, saw: { long, of: s } };
}

// ---- laying one against the places ----
/** A leg where it would go: the outside of its corner, out along it, across it, and through it from its outer face. */
type Frame = { at: Vec; u: Vec; v: Vec; n: Vec };
type Hole = { leg: 0 | 1; at: V2; d: number };
type Load = { p: Held; hold: number; leg: 0 | 1; /** Its middle on the leg. */ mid: V2; /** Its holes aren't there yet. */ drill: boolean };
type Paper = { /** How much of what it may bear the hardest cut uses, and how far it bends next to what it may. */ share: number; sag: number; when: string };
type Laid = { f: Fitting; frames: Frame[]; loads: Load[]; /** Every hole it ends up with, and the ones still to drill. */ holes: Hole[]; drill: (Hole & { hold: number })[]; kits: Piece[][]; cost: Cost; paper?: Paper };
const no = (says: string, ...would: Would[]): No => ({ no: says, ...(would.length ? { would } : {}) }), r1 = (v: number) => Math.round(v * 10) / 10, low = (s: string) => (/^[A-Z]([a-z]|\s)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), SLIP = 0.1;
/** What a case is called, inside a sentence. */
const when = (s: string) => low(s || "It's pushed hardest").replace(/\.$/, ""), list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const named = (a: Ask, n: number) => { const h = a.holds[n]; return h.thing ? `the ${h.thing.replace(/^.*\./, "").replace(/[-_]/g, " ")}` : "the place for a hand"; };
/** Only has to be left open. Nothing there wants stuff. */
const bare = (a: Ask, n: number) => a.holds[n].kind === "window" || a.holds[n].kind === "plug";
const onLeg = (f: Frame, p: Vec): V2 => { const d = sub(p, f.at); return [dot(d, f.u), dot(d, f.v)]; }, offLeg = (f: Frame, q: V2, deep: number): Vec => add(f.at, add(add(mul(f.u, q[0]), mul(f.v, q[1])), mul(f.n, deep)));
/** Where a spot on a pad is, in the design. */
const spotOf = (p: Held, t: number, q: V2): Vec => add(faceAt(p, t), add(mul(cross(p.up, p.out), q[0]), mul(p.up, q[1])));
/** How far a place is inside a line. Less than nought is outside. */
function inside(l: readonly V2[], [x, y]: V2): number {
  let near = Infinity, odd = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, ay] = l[j], [bx, by] = l[i], dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); near = Math.min(near, Math.hypot(x - ax - k * dx, y - ay - k * dy)); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd; } return odd ? near : -near;
}
/** Each round a hole that has to be on the leg, or the corners of a patch that hasn't got a hole. */
const rings = (p: Held): { at: V2; r: number }[] => { if (p.rings.length) return p.rings; const x = p.line.map((q) => q[0]), y = p.line.map((q) => q[1]); return [Math.min(...x), Math.max(...x)].flatMap((u) => [Math.min(...y), Math.max(...y)].map((v) => ({ at: [u, v] as V2, r: 0 }))); };
const middle = (p: Held): V2 => { const l = rings(p); return [l.reduce((s, q) => s + q.at[0], 0) / l.length, l.reduce((s, q) => s + q.at[1], 0) / l.length]; };
/** The same pad, slid along the way it looks, with its screws. A pin or a shaft may be held anywhere along it. */
const slid = (p: Held, t: number, d: number): Held => { if (Math.abs(d) < 1e-6) return p; const by = mul(p.out, d), move = <T extends { pose: Pose }>(l: T[]) => l.map((x) => ({ ...x, pose: { ...x.pose, at: add(x.pose.at, by) } })); return { ...p, centred: undefined, at: add(faceAt(p, t), by), mid: add(p.mid, by), ...(p.bar ? { bar: { ...p.bar, deep: p.bar.deep - d } } : {}), parts: (k) => { const q = p.parts(k); return isNo(q) ? q : move(q); }, room: (k) => move(p.room(k)) }; };
/** What one flat leg takes in: the way through it, where its near side may be so that every face lies on it, and which places those are. */
type Slab = { n: Vec; lo: number; hi: number };
/** The flat pieces it takes to touch every face. Where each may be is what's left once everything has had its say. */
function slabs(ps: readonly { p: Held; play: number }[], t: number): { l: Slab[]; of: number[] } {
  const l: Slab[] = [], of = ps.map(({ p, play }) => { const near = l.filter((s) => Math.abs(dot(s.n, p.out)) > 0.99999), n = near[0]?.n ?? p.out, at = dot(faceAt(p, t), n) - (dot(n, p.out) > 0 ? t : 0), lo = at - play - SLIP, hi = at + play + SLIP, s = near.find((s) => lo <= s.hi && hi >= s.lo); if (!s) return l.push({ n, lo, hi }) - 1; s.lo = Math.max(s.lo, lo); s.hi = Math.min(s.hi, hi); return l.indexOf(s); }); return { l, of };
}
const near = (s: Slab) => (s.lo + s.hi) / 2, onto = (p: Vec, n: Vec, at: number): Vec => add(p, mul(n, at - dot(p, n)));
/** Every way round it could go, each to be slid from where it stands. A bent one only slides along its corner. A flat one slides both ways, and lies along the places' own directions or from one to another. */
function rounds([A, B]: Slab[], from: Vec, ps: readonly Held[], t: number, elbow: boolean): ((s: V2) => Frame[])[] {
  const face = (s: Slab, k: number) => (k > 0 ? near(s) : near(s) + t);
  if (B) return [1, -1].flatMap((i) => [1, -1].map((j) => { const n = mul(A.n, i), u = mul(B.n, j), v = cross(n, u), o = onto(onto(from, A.n, face(A, i)), B.n, face(B, j)); return ([k]: V2): Frame[] => { const at = add(o, mul(v, k)); return [{ at, u, v, n }, { at, u: n, v, n: u }]; }; }));
  const mids = ps.map((p) => spotOf(p, t, middle(p))), far = mids.flatMap((p) => mids.map((q) => sub(q, p))).sort((p, q) => len(q) - len(p))[0], all = [far, ...ps.flatMap((p) => [p.up, cross(p.up, p.out)])].map((d) => sub(d, mul(A.n, dot(d, A.n)))).filter((d) => len(d) > 1).concat(ps.flatMap((p) => [p.up, cross(p.up, p.out)])).map(unit).flatMap((d) => (elbow ? [d, mul(d, -1)] : [d]));
  return all.filter((d, i) => all.findIndex((e) => dot(d, e) > 0.99999 || (!elbow && dot(d, e) < -0.99999)) === i).flatMap((u) => (elbow ? [1, -1] : [1]).map((i) => { const n = mul(A.n, i), v = cross(n, u), o = onto(from, A.n, face(A, i)); return ([k, m]: V2): Frame[] => [{ at: add(o, add(mul(u, k), mul(v, m))), u, v, n }]; }));
}
/** Metal that has to be left between two holes: 1.2 times as much as the bigger one is wide. Eurocode 3, table 3.3, has holes 2.2 widths apart, middle to middle. */
const crowded = (a: V2, d: number, b: V2, e: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < (d + e) / 2 + 1.2 * Math.max(d, e) - 0.05;

// ---- the sum on paper ----
const armsOf = (l: Pick<Laid, "f" | "loads">) => l.loads.map((x) => l.f.arms.findIndex((a) => a.leg === x.leg && Math.abs(x.mid[1 - a.along] - a.mid) <= a.wide / 2 + 0.1 && x.mid[a.along] >= a.from - 0.1 && x.mid[a.along] <= a.to + 0.1));
/** A cut through an arm, `s` along it: its middle, its own directions, and everything pushed on the pads beyond it. Half of what a pad gets comes in before its middle. */
function cutAt(l: Laid, on: Case["on"], k: number, s: number, of: readonly number[]) {
  const a = l.f.arms[k], F = l.frames[a.leg], c = offLeg(F, a.along ? [a.mid, s] : [s, a.mid], l.f.t / 2); let f: Vec = [0, 0, 0], m: Vec = [0, 0, 0]; l.loads.forEach((x, i) => { const far = x.mid[a.along] - s, part = of[i] !== k || far < -0.01 ? 0 : far < 0.01 ? 0.5 : 1; if (part) for (const q of on) if (q.hold === x.hold) { f = add(f, mul(q.f, part)); m = add(m, mul(add(q.m, mul(cross(sub(x.p.from, c), q.f), 1e-3)), part)); } }); return { f, m, c, s: a.along ? F.v : F.u, w: a.along ? F.u : F.v, n: F.n };
}
/** The hardest any cut works, MPa: at each corner, through each hole, and between two places. Pulled, bent both ways and twisted, all on what the holes leave. */
function works(l: Laid, cases: readonly Case[]): { mpa: number; says: string } {
  let most = { mpa: 0, says: "" }; const of = armsOf(l), t = l.f.t;
  l.f.arms.forEach((a, k) => { const mine = l.holes.filter((h) => h.leg === a.leg && Math.abs(h.at[1 - a.along] - a.mid) <= a.wide / 2), at = l.loads.filter((_, i) => of[i] === k).map((x) => x.mid[a.along]).sort((p, q) => p - q);
    for (const s of new Set([...(l.f.arms.length > 1 ? [a.from] : []), ...mine.map((h) => h.at[a.along]), ...at.slice(1).map((v, i) => (v + at[i]) / 2)])) { const wide = a.wide - mine.reduce((n, h) => n + 2 * Math.sqrt(Math.max(0, (h.d / 2) ** 2 - (h.at[a.along] - s) ** 2)), 0); if (wide <= 0.5) { most = { mpa: Infinity, says: most.says }; continue; }
      for (const c of cases) { const q = cutAt(l, c.on, k, s, of), pull = Math.abs(dot(q.f, q.s)) / (wide * t) + (6000 * Math.abs(dot(q.m, q.w))) / (wide * t * t) + (6000 * Math.abs(dot(q.m, q.n))) / (t * wide * wide), turn = (3000 * Math.abs(dot(q.m, q.s))) / (wide * t * t), mpa = Math.sqrt(pull * pull + 3 * turn * turn); if (mpa > most.mpa) most = { mpa, says: c.says }; } } });
  return most;
}
/** mm that one place moves next to another: how much each short stretch between them bends and twists, added up. */
function sags(l: Laid, on: Case["on"], a: number, b: number): number {
  const ia = l.loads.findIndex((x) => x.hold === a), ib = l.loads.findIndex((x) => x.hold === b); if (ia < 0 || ib < 0) return 0; const of = armsOf(l), E = bears(l.f.stuff).e * 1000, G = E / 2.6, t = l.f.t, to = l.loads[ib].p.from, N = 8; let out: Vec = [0, 0, 0];
  const walk = (k: number, p: number, q: number, sign: number) => { const wide = l.f.arms[k].wide, ds = Math.abs(q - p) / N; for (let i = 0; i < N; i++) { const c = cutAt(l, on, k, p + ((q - p) * (i + 0.5)) / N, of), M = mul(c.m, sign * 1000), turn = add(add(mul(c.w, (dot(M, c.w) * 12) / (E * wide * t ** 3)), mul(c.n, (dot(M, c.n) * 12) / (E * t * wide ** 3))), mul(c.s, (dot(M, c.s) * 3) / (G * wide * t ** 3))); out = add(out, mul(cross(turn, sub(to, c.c)), ds)); } };
  const at = (i: number) => l.loads[i].mid[l.f.arms[of[i]].along]; if (of[ia] === of[ib]) { if (of[ia] >= 0) walk(of[ia], at(ia), at(ib), at(ib) >= at(ia) ? 1 : -1); } else { if (of[ia] >= 0) walk(of[ia], at(ia), l.f.arms[of[ia]].from, -1); if (of[ib] >= 0) walk(of[ib], l.f.arms[of[ib]].from, at(ib), 1); } return len(out);
}
const paper = (l: Laid, a: Ask): Paper => (l.paper ??= (() => { const w = works(l, a.cases); return { share: w.mpa / bears(l.f.stuff, { warm: a.warm, wet: a.wet }).ok, sag: Math.max(0, ...a.still.flatMap((z) => a.cases.map((c) => sags(l, c.on, z.a, z.b) / z.mm))), when: when(w.says) }; })());

// ---- trying them all ----
/** What holds each place in stuff like this: with holes that are there already, and with new ones. */
function holding(a: Ask, shop: Workshop, stuff: MaterialId, t: number, have: readonly number[]): Load["p"][][][] {
  // A bought hole is where it should be, so a screw may fit it closely. Anything else needs the room it asked for.
  const there = (spare: number): Maker => ({ tool: "drill", most: 1e9, place: 0.1, lean: 0, any: false, tight: () => no("Its holes are there already."), hole: (d) => { const x = [...have].sort((p, q) => p - q).find((q) => q >= d - spare - 0.01 && q <= d + 1); return x ? { d: x, real: x, minutes: 0 } : no(`It has no ${r1(d)} mm hole.`); } });
  const got = (n: number, by?: Maker) => { const l = carry(a, n, stuff, shop, "fit", { thick: t, ...(by ? { by } : {}) }); return isNo(l) ? [] : l.filter((p) => !p.cross); }, drill = !isNo(makers(shop, stuff, "fit", t));
  return a.holds.map((_, n) => (bare(a, n) ? [[], []] : [have.length ? [...got(n, there(0.2)).filter((p) => p.bolt && p.holes.every((h) => h.d >= p.bolt! + 0.15)), ...got(n, there(0)).filter((p) => !p.bolt && p.holes.length)] : [], drill ? got(n) : got(n).filter((p) => !p.holes.length)]));
}
/** Whether it puts everything where it has to be, as exactly as it has to. */
function exact(a: Ask, l: Laid): No | null {
  const off = (x: Load) => (x.p.holes.length && !x.drill ? Math.max(x.p.off, l.f.place) : x.p.off); for (const x of l.loads) { const h = a.holds[x.hold], [mm, deg] = h.true ?? [], q = h.line && l.loads.find((y) => y.hold === h.line!.with);
    if (mm !== undefined && !x.p.shifts && off(x) > mm + 0.01) return no(`${l.f.name}: ${named(a, x.hold)} has to sit within ${mm} mm, and its holes may be ${r1(off(x))} mm out.`); if (deg !== undefined && deg < 1 && l.f.bent) return no(`${named(a, x.hold)} has to be straight to ${deg}°, and nobody says how square a bought bracket is.`);
    if (q && Math.hypot(off(x), off(q)) > h.line!.mm + 0.01) return no(`${named(a, x.hold)} has to be in line with ${named(a, q.hold)} to ${h.line!.mm} mm, and their holes may be ${r1(Math.hypot(off(x), off(q)))} mm apart from that.`); } return null;
}
type Try = { laid: Laid[]; why: { near: number; no: () => No }[] };
/** Every fitting, every way round, everywhere it may be slid to, as long as all the places are on it and there's room. */
function lay(a: Ask, shop: Workshop): Try {
  const laid = new Map<string, Laid>(), why: Try["why"] = [], miss = (near: number, says: string, ...would: Would[]) => { why.push({ near, no: () => no(says, ...would) }); }, want = a.holds.flatMap((_, i) => (bare(a, i) ? [] : [i])), had = new Map<string, ReturnType<typeof holding>>();
  const kinds: { ready?: Fitting; bar?: Stock }[] = [...READY.map((ready) => ({ ready })), ...stock(shop, { form: ["strip", "angle"] }).filter((s) => MAINS[s.stuff].in === "metal").map((bar) => ({ bar }))];
  for (const { ready, bar } of kinds) {
    const stuff = (ready ?? bar!).stuff, t = (ready ?? bar!).t, bent = ready ? ready.bent : bar!.form === "angle", have = [...new Set(ready?.legs.flatMap((l) => l.holes.map((h) => h[2])) ?? [])], key = `${stuff}/${t}/${have}`, ways = had.get(key) ?? holding(a, shop, stuff, t, have); had.set(key, ways);
    const each = want.map((n) => ways[n].flatMap((l, k) => l.slice(0, 2).map((p) => ({ p, drill: k === 1 && p.holes.length > 0, play: p.centred ? Math.max(0, ((a.holds[n].is as { long?: number }).long ?? 0) - t) / 2 : 0 })))), stuck = want.find((_, i) => !each[i].length);
    if (stuck !== undefined) { why.push({ near: 1 + t / 100, no: () => { const l = isNo(makers(shop, stuff, "fit", t)) ? no(`There's no drill among the tools you've ticked, and no bracket comes with the holes that ${named(a, stuck)} needs.`) : carry(a, stuck, stuff, shop, "fit", { thick: t }); return isNo(l) ? l : no(`A bracket can't hold ${named(a, stuck)}: that needs a hole from the side.`); } }); continue; }
    let combos: (typeof each)[number][] = [[]]; for (const l of each) combos = combos.flatMap((c) => l.map((x) => [...c, x])).slice(0, 64);
    for (const c of combos) {
      const { l: sl, of: on0 } = slabs(c, t), slant = sl.length > 1 ? Math.abs(dot(sl[0].n, sl[1].n)) : 0; if (sl.length > 2) { miss(0, "What it holds faces three ways or more, and a bracket has two legs at most."); continue; } if (slant > 0.9999) { miss(0.5, `The faces it has to join are ${r1(Math.abs(near(sl[0]) - near(sl[1])))} mm out of level with each other, so nothing flat lies on both.`); continue; } if (slant > 1e-3) { miss(0, "The faces it has to join meet at a slant, and brackets are square."); continue; } if (bent !== sl.length > 1) continue;
      // Each pad goes where the leg is.
      const ps = c.map((x, i) => { const s = sl[on0[i]], own = dot(faceAt(x.p, t), s.n), same = dot(x.p.out, s.n) > 0; return { ...x, p: slid(x.p, t, same ? near(s) + t - own : own - near(s)) }; });
      // Where the two legs aren't alike, either may be the first.
      const swap = !!ready && bent && ready.arms[0].to !== ready.arms[1].to; for (const flip of swap ? [false, true] : [false]) for (const go of rounds(flip ? [sl[1], sl[0]] : sl, a.holds[want[0]].at, ps.map((x) => x.p), t, !!ready && !bent && ready.arms.length > 1)) {
        const of = flip ? on0.map((k) => 1 - k) : on0, zero = go([0, 0]), on = ps.map((x, i) => { const F = zero[of[i]], T = (q: V2) => onLeg(F, spotOf(x.p, t, q)); return { ...x, leg: of[i] as 0 | 1, mid: T(middle(x.p)), rings: rings(x.p).map((r) => ({ at: T(r.at), r: r.r })), holes: x.p.holes.map((h) => ({ at: T(h.at), d: h.d })) }; }), all = on.flatMap((x) => x.rings.map((r) => ({ ...r, leg: x.leg }))), ends = (k: 0 | 1) => [Math.min(...all.map((r) => r.at[k] - r.r)), Math.max(...all.map((r) => r.at[k] + r.r))];
        const X = ends(0), Y = ends(1), across = bent ? Y : X, f = ready ?? sawn(bar!, Math.max(15, 5 * Math.ceil((across[1] - across[0]) / 5 - 1e-6)));
        // Things it can't be slid out of: a leg that's too short, a hole in the corner, a bar that's too narrow.
        if (!ready) { const most = bar!.w, needs = bent ? X[1] : Y[1] - Y[0]; if (needs > most + SLIP) { miss(2 + most / 1000, bent ? `The furthest hole needs a leg ${r1(needs)} mm long, and ${f.name} has ${most}.` : `It has to be ${r1(needs)} mm wide, and ${f.name} is ${most}.`, { do: "port", says: `Holes ${r1(needs - most)} mm closer together would do.` }); continue; } }
        const deep = bent ? Math.min(Infinity, ...on.flatMap((x) => (x.drill ? x.holes.map((h) => h.at[0] - h.d / 2 - t) : []))) : Infinity; if (deep < 1) { miss(1.5, "One of its holes is too near the corner of a bracket.", { do: "port", says: `${r1(1 - deep)} mm further from the corner would do.` }); continue; }
        // To the middle, to each end, to where a hole that's there meets one that's wanted, or to where both sides come out alike.
        const line = f.legs.flatMap((g) => g.line), span = (k: 0 | 1) => [Math.min(...line.map((p) => p[k])), Math.max(...line.map((p) => p[k]))], S = span(0), R = span(1), mid = (p: number[], q: number[]) => (p[0] + p[1] - q[0] - q[1]) / 2, stops: V2[] = [];
        if (bent) stops.push([mid(Y, R), 0], [Y[0] - R[0], 0], [Y[1] - R[1], 0]); else if (f.arms.length < 2) stops.push([mid(X, S), mid(Y, R)], [X[0] - S[0], mid(Y, R)], [X[1] - S[1], mid(Y, R)]); else for (const p of on) for (const q of on) stops.push([q.mid[0] - f.arms[1].mid, p.mid[1] - f.arms[0].mid]);
        for (const x of on) if (!x.drill) for (const h of x.holes) for (const e of f.legs[x.leg].holes) stops.push(bent ? [h.at[1] - e[1], 0] : [h.at[0] - e[0], h.at[1] - e[1]]);
        if (a.mirror) stops.push(...level(a, zero[0], bent));
        const seen = new Set<string>(); for (const s of stops) { const k = `${s[0].toFixed(2)},${s[1].toFixed(2)}`; if (seen.has(k)) continue; seen.add(k); const frames = go(s); if (a.mirror && !even(a, frames[0], f)) continue; const by = (p: V2): V2 => (bent ? [p[0], p[1] - s[0]] : [p[0] - s[0], p[1] - s[1]]), l = placed(a, shop, f, frames, on.map((x, i) => ({ ...x, hold: want[i], mid: by(x.mid), rings: x.rings.map((r) => ({ ...r, at: by(r.at) })), holes: x.holes.map((h) => ({ ...h, at: by(h.at) })) })));
          if (!l) { miss(ready ? 1.2 : 3, `${f.name}: the places it has to hold don't fit on it.`); continue; } if (isNo(l)) { why.push({ near: 4, no: () => l }); continue; }
          // Two ways round that come to the same thing are one.
          const same = [f.id, ...l.loads.map((x) => x.p.says + x.drill), ...[...f.legs.flatMap((g, i) => g.line.map((p) => offLeg(frames[i], p, t / 2))), ...l.holes.map((h) => offLeg(frames[h.leg], h.at, t / 2))].map((p) => p.map((v) => Math.round(v * 5) / 5 + 0).join()).sort()].join("|"); if (!laid.has(same)) laid.set(same, l); }
      }
    }
  }
  return { laid: [...laid.values()].sort((p, q) => p.cost.total - q.cost.total || paper(p, a).share - paper(q, a).share), why };
}
/** Whether everything lands on it: a hole that's there under each one that's wanted, or metal enough round a new one. Nothing if it doesn't. */
function placed(a: Ask, shop: Workshop, f: Fitting, frames: Frame[], on: (Load & { rings: { at: V2; r: number }[]; holes: { at: V2; d: number }[] })[]): Laid | No | null {
  const holes = f.legs.flatMap((L, k) => [...L.holes, ...(L.open ?? [])].map(([u, v, d]): Hole => ({ leg: k as 0 | 1, at: [u, v], d }))), taken = new Set<string>(), drill: Laid["drill"] = [];
  for (const x of on) {
    const L = f.legs[x.leg]; if (x.holes.length && !x.drill) { if (x.holes.length > 1 && f.place > 0.5) return null; for (const h of x.holes) { const e = L.holes.find((e) => Math.abs(e[2] - h.d) < 0.05 && Math.hypot(e[0] - h.at[0], e[1] - h.at[1]) <= Math.max(0.15, (e[2] - (x.p.bolt ?? e[2])) / 2 + 0.05)), k = `${x.leg}${e}`; if (!e || taken.has(k)) return null; taken.add(k); } continue; }
    for (const r of x.rings) if (inside(L.line, r.at) < r.r - SLIP) return null; for (const h of x.holes) { if (holes.some((e) => e.leg === x.leg && crowded(e.at, e.d, h.at, h.d)) || drill.some((e) => e.leg === x.leg && e.hold !== x.hold && crowded(e.at, e.d, h.at, h.d))) return null; drill.push({ leg: x.leg, at: h.at, d: h.d, hold: x.hold }); } }
  if (a.within) { const w = a.within; if (f.legs.some((L, k) => L.line.some((p) => [0, f.t].some((n) => offLeg(frames[k], p, n).some((v, i) => v < w.lo[i] - 0.05 || v > w.hi[i] + 0.05))))) return no(`${f.name} doesn't fit in the room there is.`, { do: "room", says: "A little more room round it would do." }); }
  const kits: Piece[][] = []; for (const x of on) { const q = x.p.parts(f.t); if (isNo(q)) return q; kits.push(q); } let hands = 1 + on.reduce((n, x) => n + x.p.minutes, 0); if (f.saw) { const saw = cuts(shop, f.stuff, f.t, "across"); if (isNo(saw)) return saw; hands += saw[0].ready + (f.bent ? 2 * f.legs[0].line[1][0] : f.arms[0].wide) / Math.max(1, saw[0].speed) + 2; }
  const l: Laid = { f, frames, loads: on.map(({ p, hold, leg, mid, drill }) => ({ p, hold, leg, mid, drill })), holes: [...holes, ...drill], drill, kits, cost: cost({ buy: f.price + kits.flat().reduce((n, p) => n + p.price, 0), hands, machine: 0, kg: f.kg + kits.flat().reduce((n, p) => n + p.kg, 0) }, shop, a.gram) }; return exact(a, l) ?? l;
}
/** How far to slide it so that it's the same on both sides of the plane it has to be, and whether it is. */
const level = (a: Ask, F: Frame, bent: boolean): V2[] => { const o = unit(a.mirror!.out), d = dot(sub(a.mirror!.at, F.at), o), u = dot(o, F.u), v = dot(o, F.v); return Math.abs(v) > 0.999 ? [bent ? [d * v, 0] : [0, d * v]] : Math.abs(u) > 0.999 && !bent ? [[d * u, 0]] : []; };
const even = (a: Ask, F: Frame, f: Fitting): boolean => { const o = unit(a.mirror!.out); return Math.abs(dot(sub(a.mirror!.at, F.at), o)) < 0.1 && (Math.abs(dot(o, F.v)) > 0.999 || (!f.bent && Math.abs(dot(o, F.u)) > 0.999)) && (f.bent || f.arms.length < 2); };

// ---- drawing it and testing it ----
/** The fitting with all its holes, in its first leg's own directions: that one lies on the ground and runs along x, the other stands up at the back. */
export function drawn(f: Fitting, more: readonly Hole[] = []): Solid {
  // Turned to stand up, the second leg would come out as if seen in a mirror, so it's drawn that way first.
  const one = (k: 0 | 1): Solid => { const L = f.legs[k], w = k ? -1 : 1; return plate(L.line.map(([u, v]): V2 => [u, w * v]), f.t, [...L.holes, ...(L.open ?? []), ...more.filter((h) => h.leg === k).map((h) => [...h.at, h.d] as const)].map(([u, v, d]) => disc(d / 2, 24, u, w * v))); };
  return f.bent ? join(one(0), put(one(1), [0, 0, 0], eulerOf([0, 0, 1, 0, -1, 0, 1, 0, 0]))) : one(0);
}
const spun = (s: Solid, p: Pose) => put(s, p.at, eulerOf(p.turn)), poseOf = ({ at, u, v, n }: Frame): Pose => ({ at, turn: [u[0], v[0], n[0], u[1], v[1], n[1], u[2], v[2], n[2]] as Mat });
type Box = { lo: Vec; hi: Vec }; const boxes = new WeakMap<Solid, Box>(), boxOf = (g: Gear, s: Solid): Box => { const had = boxes.get(s); if (had) return had; const p = shapeOf(g.k, s).positions, lo: Vec = [Infinity, Infinity, Infinity], hi: Vec = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } const b = { lo, hi }; boxes.set(s, b); return b; };
const meet = (a: Box, b: Box) => a.lo.every((v, k) => v < b.hi[k] - 0.02 && a.hi[k] > b.lo[k] + 0.02);
/** mm³ that are in all of these. Two flat faces against each other share a skin as thin as the sums are out, and that's nothing. */
function shared(g: Gear, ...l: Solid[]): number { const b = l.map((s) => boxOf(g, s)); if (b.some((p, i) => b.some((q, j) => j > i && !meet(p, q)))) return 0; try { const m = solidOf(g.k, both(...l)), v = m.volume() as number, thick = (2 * v) / Math.max(1e-9, m.surfaceArea() as number); m.delete(); return thick < 0.1 ? 0 : v; } catch (e) { if (/came out empty/.test(String(e))) return 0; throw e; } }
/** What there is round it, and which places each belongs to. A thing is known by what's right at its own place, or beside its screw holes. */
type Round = { s: Solid; says: string; of: Set<number> }[];
function roundIt(a: Ask, g: Gear): Round {
  const l = a.keep.map((k) => ({ s: spun(k.s, k.pose), name: k.says, says: /^(a|an|the|room|air) /i.test(k.says) ? low(k.says) : `the ${low(k.says)}` })), whose = a.holds.map((h) => { const is = h.is as { spots?: V2[]; d?: number }, x = cross(h.up, h.out), at = [h.at, ...(is.spots ?? []).map(([p, q]) => add(h.at, add(mul(x, -p), mul(h.up, q + (is.d ?? 0) / 2 + 1))))]; return new Set(l.filter((k) => at.some((p) => shared(g, k.s, box(1, 1, 1, p)) > 0.05)).map((k) => k.name)); });
  return l.map((k) => ({ s: k.s, says: k.says, of: new Set(whose.flatMap((w, n) => (w.has(k.name) ? [n] : []))) }));
}
/** What's in its way, or in the way of its screws, if anything is. */
function blocked(a: Ask, shop: Workshop, g: Gear, l: Laid, s: Solid, keep: Round): No | null {
  const { f } = l, pose = poseOf(l.frames[0]), me = spun(s, pose), wide = f.legs[0].line, w = [Math.min(...wide.map((p) => p[1])), Math.max(...wide.map((p) => p[1]))], name = `The ${low(f.name)}${/,/.test(f.name) ? "," : ""}`;
  // A bent one isn't sharp inside its corner, so a sharp edge can't go right in.
  const round = f.bent ? join(me, spun(put(plate([[f.t, f.t], [2 * f.t, f.t], [f.t, 2 * f.t]], w[1] - w[0]), [0, w[1], 0], eulerOf([1, 0, 0, 0, 0, -1, 0, 1, 0])), pose)) : me;
  for (const k of keep) if (shared(g, round, k.s) > 1) return no(`${name} would run into ${k.says}.`, { do: "room", says: "A little more room there would do." });
  for (const [n, h] of a.holds.entries()) if (bare(a, n)) { const q = pads(h, f.stuff, shop, "fit", n); if (!isNo(q)) for (const e of q[0].empty) if (shared(g, me, spun(e.s, e.pose)) > 1) return no(`${name} would cover ${e.says}.`); }
  for (const [i, x] of l.loads.entries()) { const where = a.holds[x.hold].id, F = l.frames[x.leg], kit = l.kits[i].flatMap((p) => p.bits.map((b) => spun(b.s, p.pose)));
    for (const e of x.p.room(f.t)) if (shared(g, me, spun(e.s, e.pose)) > 1) return no(`${name} has its other leg where there has to be ${e.says}.`, { do: "port", says: "Holes further from the corner would do.", hold: where }); if (!kit.length) continue;
    // Its screws go into what it holds, so there only the side they come from is looked at.
    const back = add(offLeg(F, x.mid, f.t / 2), mul(x.p.out, -f.t / 2 - 100)), behind = put(box(200, 200, 199.8), back, eulerOf(poseOf({ ...F, at: back, ...(dot(cross(F.u, F.v), F.n) > 0 ? {} : { v: mul(F.v, -1) }) }).turn)), all = kit.length > 1 ? join(...kit) : kit[0];
    for (const k of keep) if (shared(g, all, k.s, ...(k.of.has(x.hold) ? [behind] : [])) > 3) return no(`${name} fits, but ${k.says} is in the way of the screws that hold ${named(a, x.hold)}.`, { do: "room", says: "A little more room there would do.", hold: where });
    for (const [j, y] of l.kits.entries()) if (j > i && y.length && shared(g, all, join(...y.flatMap((p) => p.bits.map((b) => spun(b.s, p.pose))))) > 3) return no(`${name} fits, but the screws for ${named(a, x.hold)} and for ${named(a, l.loads[j].hold)} run into each other.`, { do: "port", says: "Further apart would do.", hold: where }); }
  return null;
}
type Proof = { ok: boolean; proof: Finding[]; set: Made["set"] };
/** Everything about it, worked out from scratch on the finished shape. */
function prove(a: Ask, g: Gear, l: Laid, s: Solid): Proof | No {
  const { f } = l, o = { warm: a.warm, wet: a.wet }, b = bears(f.stuff, o), m = shapeOf(g.k, spun(s, poseOf(l.frames[0]))), at = new Map(l.loads.map((x, i) => [x.hold, i])), holds = l.loads.map(({ p }): FeelHold => ({ at: faceAt(p, f.t), out: p.out, up: p.up, line: p.line, deep: p.holes.length ? f.t : Math.min(1, f.t), about: p.from })), cases = a.cases.map((c) => ({ ...c, on: c.on.filter((q) => at.has(q.hold)).map((q) => ({ ...q, hold: at.get(q.hold)! })) })), pc = (v: number) => `${r1(v * 100)}%`;
  const test = (holds: FeelHold[]) => feel(g.e, { solid: { at: m.positions, tri: m.triangles }, cell: f.t / 3, stuff: { e: b.e, nu: b.nu, rho: b.rho, ok: b.ok, long: bears(f.stuff, { ...o, long: true }).ok }, holds });
  let t: ReturnType<typeof feel>; try { t = test(holds); } catch (e) { return no(`${f.name} couldn't be tested: ${low(e instanceof Error ? e.message : String(e))}`); }
  try {
    const w = cases.length ? t.worst(cases)[0] : null, share = w?.share ?? 0, ok = w && share > 0 ? w.mpa / share : b.ok, on = when(w?.case.says ?? ""), how = `The finished piece with its holes, cut into ${t.cubes} cubes of ${r1(t.cell)} mm, with every push on it at once.`, proof: Finding[] = [], set: Made["set"] = [];
    if (w) { proof.push(finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, piece: `${a.id}-bracket`, value: r1(w.mpa), limit: r1(ok), unit: "MPa", better: "less", says: `When ${on}, the hardest-worked spot gets ${pc(share)} of what ${called(f.stuff)} may bear.`, how })); set.push({ by: "strength", share, says: `how hard it works when ${on}` }); }
    for (const z of a.still) { const A = at.get(z.a)!, B = at.get(z.b)!, far = cases.map((c) => ({ mm: t.far(c, A, B, a.holds[z.b].at).mm, says: when(c.says) })).sort((p, q) => q.mm - p.mm)[0]; if (!far) continue; proof.push(finding({ id: `${a.id}-sag-${z.a}-${z.b}`, name: `${a.name}, how far it bends`, piece: `${a.id}-bracket`, value: Math.round(far.mm * 1e3) / 1e3, limit: z.mm, unit: "mm", better: "less", says: `When ${far.says}, ${named(a, z.b)} moves ${Math.round(far.mm * 100) / 100} mm next to ${named(a, z.a)}. ${z.mm} mm is allowed.`, how })); set.push({ by: "sag", share: far.mm / z.mm, says: `how far it bends when ${far.says}` }); }
    // Long and thin and pushed end to end, it could bow out sideways first. Only looked at where Euler's sum for the longest stretch, standing on one end, comes within ten times.
    const of = armsOf(l), long = Math.max(...f.arms.map((r) => r.to - r.from)), wide = Math.min(...f.arms.map((r) => r.wide)), euler = (Math.PI ** 2 * b.e * 1000 * wide * f.t ** 3) / 12 / (2 * long) ** 2, squash = cases.map((c) => ({ c, push: Math.max(0, ...l.loads.map((x, i) => { const r = f.arms[of[i]], F = r && l.frames[r.leg]; return F ? Math.abs(c.on.filter((q) => q.hold === i).reduce((n, q) => n + dot(q.f, r.along ? F.v : F.u), 0)) : 0; })) })).sort((p, q) => q.push - p.push)[0];
    // It's kept still at the middle of its thickness for this. Kept still at its face, the bar couldn't turn there and would seem more than twice as strong.
    if (squash && squash.push > euler / 10) { const q = test(holds.map((h) => ({ ...h, at: add(h.at, mul(h.out, -f.t / 2)), deep: f.t / 2 }))), k = Math.min(100, q.bow(squash.c)), says = when(squash.c.says); q.free(); proof.push(finding({ id: `${a.id}-bow`, name: `${a.name}, bowing out`, piece: `${a.id}-bracket`, value: r1(k), limit: 3, unit: "times", better: "more", says: `When ${says}, the push could be ${r1(k)} times bigger before it bows out sideways.`, how: "The same cubes, squashed until they give way sideways. Three times is kept in hand." })); set.push({ by: "buckling", share: 3 / Math.max(k, 1e-9), says: `bowing out sideways when ${says}` }); }
    for (const x of l.loads) { const q = worst(x.p, a.cases, a.holds[x.hold]); if (!q.share) continue; proof.push(finding({ id: `${a.id}-grip-${a.holds[x.hold].id}`, name: `${a.name}, what holds ${named(a, x.hold)}`, piece: `${a.id}-bracket`, value: Math.round(q.share * 1e3) / 1e3, limit: 1, unit: "of what it may carry", better: "less", says: `When ${when(q.says)}, it carries ${pc(q.share)} of what it may.`, how: x.p.says })); set.push({ by: "screws", share: q.share, says: `what holds ${named(a, x.hold)}` }); }
    return { ok: proof.every((p) => p.ok), proof, set: set.sort((p, q) => q.share - p.share) };
  } finally { t.free(); }
}

// ---- writing it down ----
const tool = (t: ToolId) => low(TOOLS[t].name);
/** What to do, for somebody who has never drilled metal. It only names tools that they've ticked. */
function stepsFor(a: Ask, shop: Workshop, l: Laid, id: string): Made["steps"] {
  const { f, drill } = l, has = (t: ToolId) => shop.tools.includes(t), steps: Made["steps"] = [], file = has("files") ? "File" : "Rub", rub = has("files") ? "" : has("sandblock") ? " with coarse sandpaper" : " on a rough stone", still = has("clamps") ? "Clamp it down on scrap wood" : "Screw it down on scrap wood through one of its holes", stuff = called(f.stuff);
  if (f.saw) { const c = cuts(shop, f.stuff, f.t, "across"); if (!isNo(c)) steps.push({ title: "Saw it to length", text: `Mark ${f.saw.long} mm on the ${stuff} ${f.bent ? "angle" : "bar"}. ${has("clamps") ? "Clamp it to the table" : "Hold it down hard on the edge of the table"} and cut there with the ${tool(c[0].tool)}. ${file} the cut edges smooth${rub}, because they're sharp.`, pieces: [id] }); }
  if (drill.length) {
    const lo = (k: number, i: 0 | 1) => Math.min(...f.legs[k].line.map((p) => p[i])), bits = [...new Set(drill.map((h) => h.d))].sort((p, q) => p - q), wide = (h: Hole) => (bits.length > 1 ? `, ${r1(h.d)} mm wide` : ""), of = (k: 0 | 1) => drill.filter((h) => h.leg === k), who = (k: 0 | 1) => list([...new Set(of(k).map((h) => named(a, h.hold)))]), at = (h: Hole) => [r1(h.at[0] - (f.bent ? 0 : lo(h.leg, 0))), r1(h.at[1] - lo(h.leg, 1))];
    const where = f.bent ? `Stand it on the table so that one leg lies flat and the other is up at the back. ${([0, 1] as const).filter((k) => of(k).length).map((k) => `On the ${k ? "leg that stands up, for" : "flat leg, for"} ${who(k)}: ${of(k).map((h) => `${at(h)[0]} mm ${k ? "up from the table" : "from the back"} and ${at(h)[1]} mm from the left${wide(h)}`).join(", then ")}.`).join(" ")}` : `Measure from its left end and its bottom edge: ${drill.map((h) => `${at(h)[0]} mm along and ${at(h)[1]} mm up${wide(h)}`).join(", then ")}.`;
    steps.push({ title: drill.length > 1 ? `Drill ${drill.length} holes` : "Drill a hole", text: `${where} ${has("hammer") ? "Dent each place with a nail and a hammer" : "Scratch a cross at each place with a nail"} so the bit starts there. ${still}, never hold it in your hand, and wear glasses. ${bits.some((d) => d > 4) ? "Drill 3 mm holes first, then " : "Drill "}${list(bits.map((d) => `${r1(d)} mm`))}, slowly. ${file} off the sharp edges${rub}.`, pieces: [id] });
  }
  if (f.place > 0.5 && l.loads.some((x) => x.p.holes.length && !x.drill)) steps.push({ title: "Try it first", text: `Shops sell slightly different ones, and its holes may be ${f.place} mm out. Hold it in place before you do anything else.`, pieces: [id] });
  l.loads.forEach((x, i) => { steps.push({ title: `Fix it to ${named(a, x.hold)}`, text: x.p.says, pieces: [id, ...l.kits[i].map((q) => q.id)] }); }); return steps;
}
function finish(a: Ask, shop: Workshop, l: Laid, s: Solid, p: Proof): Made {
  const { f } = l, id = `${a.id}-bracket`, own: Piece = { id, name: f.name, bits: [{ s, c: f.stuff === "steel" ? "#b4bac2" : "#d2d6da", shine: "metal" }], pose: poseOf(l.frames[0]), kg: f.kg, price: f.price, how: "fit", stuff: f.stuff, look: "steel", size: f.size, search: f.search, from: f.from };
  return { way: "fit", says: `${f.name}${l.drill.length ? `, with ${l.drill.length === 1 ? "a hole" : `${l.drill.length} holes`} drilled in it` : f.saw ? "" : ", as it's sold"}.`, pieces: [own, ...l.kits.flat()], joins: [], grips: l.loads.map((x, i) => gripOf(x.p, l.kits[i], id)), cost: l.cost, proof: p.proof, steps: stepsFor(a, shop, l, id), set: p.set };
}

// ---- the way itself ----
const turns = (shop: Workshop): No | true => { const any = (w: Workshop) => SIZES.some((s) => METRIC[s].d >= 3 && turner(w, s)); return any(shop) || sorry("A bracket takes screws, and none of the tools you've ticked turns one.", () => adding(shop, any)); };
/** What no bracket does, whatever it holds. */
function never(a: Ask, shop: Workshop): No | null {
  const t = turns(shop); if (isNo(t)) return t;
  if (a.cover) return no("A bracket doesn't close anything in."); if (a.hum) return no(`It mustn't ring below ${a.hum} Hz, and nobody has worked that out for a bracket yet.`); if (a.holds.some((h) => h.kind === "foot")) return no("It has to stand on feet of its own, and a bracket hasn't any.", { do: "split", says: "A stand could hold the bracket." });
  if (a.holds.filter((_, n) => !bare(a, n)).length < 2) return no("There's only one thing to hold here, so a bracket has nothing to join."); const lost = a.holds.findIndex((_, n) => bare(a, n) && (a.still.some((z) => z.a === n || z.b === n) || a.cases.some((c) => c.on.some((q) => q.hold === n && len(q.f) + len(q.m) * 1000 > 0.01)))); return lost < 0 ? null : no(`Something leans on the opening for ${named(a, lost)}, and a bracket has nothing there.`);
}
/** Nothing is proved by testing it with nothing. */
const untold = (a: Ask): No | null => (a.cases.length ? null : no("Nobody has worked out yet what pushes on it, so there's nothing to test it with."));
/** The best reason why none of them would do: the one that came nearest. */
const nearest = (w: Try["why"]): No => [...w].sort((p, q) => q.near - p.near)[0]?.no() ?? no("No bracket that shops sell fits here.");
/** The same no, with the tools that would change it. Each gets tried, but only when somebody reads that. */
const told = (a: Ask, shop: Workshop, x: No): No => sorry(x.no, () => { const c = adding(shop, (s) => !isNo(turns(s)) && lay(a, s).laid.some((l) => should(l, a)), [...TURNERS, "drillpress", "hacksaw"], []), would = [...(x.would ?? []).filter((w) => !w.tool && w.do !== "send"), ...(c.would ?? [])]; return { ...c, ...(would.length ? { would } : {}) }; });
/** Every one that fits is too weak or bends too far. */
function weak(a: Ask, l: Laid[]): No {
  const x = [...l].sort((p, q) => Math.max(paper(p, a).share, paper(p, a).sag) - Math.max(paper(q, a).share, paper(q, a).sag))[0], { share, sag, when: on } = paper(x, a), closer: Would = { do: "port", says: "Bringing what it holds closer together would help most." };
  return share >= sag ? no(`The best one that fits, ${low(x.f.name)}, would work ${r1(share)} times as hard as ${called(x.f.stuff)} may when ${on}.`, closer, { do: "job", says: `${r1(share)} times less push would do.` }) : no(`The best one that fits, ${low(x.f.name)}, would bend ${r1(sag)} times as far as it may.`, closer, { do: "job", says: `Letting it move ${r1(sag)} times as far would do.` });
}
/** What the sum on paper may come to for one to be worth testing, and how many get tested. The sum takes every corner as held stiffly along one line, which isn't quite so, so the finer model has the last word. */
const ROUGH = 1.25, TRIES = 5, should = (l: Laid, a: Ask) => paper(l, a).share <= ROUGH && paper(l, a).sag <= ROUGH;

export const fit: Way = {
  id: "fit", name: "A bought bracket",
  can: turns,
  guess(a, shop) { const n = never(a, shop); if (n) return n; const { laid, why } = lay(a, shop), x = laid.find((l) => should(l, a)); return x ? { total: x.cost.total, kg: x.cost.kg } : told(a, shop, laid.length ? weak(a, laid) : nearest(why)); },
  bid(a, shop, g) {
    const n = never(a, shop) ?? untold(a); if (n) return n; const { laid, why } = lay(a, shop), good = laid.filter((l) => should(l, a)); if (!good.length) return told(a, shop, laid.length ? weak(a, laid) : nearest(why));
    const keep = roundIt(a, g); let last: No | null = null, tests = 0, share = Infinity, sag = Infinity; for (const l of good) { if (tests >= TRIES) break; const q = paper(l, a); if (q.share >= share || q.sag >= sag) continue; const s = drawn(l.f, l.drill), b = blocked(a, shop, g, l, s, keep); if (b) { last ??= b; continue; } tests++; const p = prove(a, g, l, s); if (isNo(p)) { last = p; continue; } if (p.ok) return [finish(a, shop, l, s, p)];
      // One that's weaker on paper than this needn't be tried.
      const bad = p.proof.filter((y) => !y.ok).sort((x, y) => x.margin - y.margin)[0]; if (/-sag-/.test(bad.id)) sag = q.sag * 0.95; else if (/-(strength|bow)$/.test(bad.id)) share = q.share * 0.95; last = no(`${l.f.name} was tried, and it isn't enough. ${bad.says}`, { do: "job", says: `${r1(1 / Math.max(0.01, bad.margin))} times less would do.` }); }
    return last ?? no("No bracket that shops sell fits here.");
  },
  // The same one is looked for again, and tested again from scratch.
  prove(m, a, shop, g) {
    const lost = (says: string): Finding[] => [finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, piece: `${a.id}-bracket`, value: 1, limit: 0, unit: "times what it may", better: "less", says, how: "Looked for among every bracket that would do now." })], n = never(a, shop) ?? untold(a); if (n) return lost(n.no); const was = m.pieces[0], l = lay(a, shop).laid.find((x) => { const p = poseOf(x.frames[0]); return x.f.name === was.name && len(sub(p.at, was.pose.at)) < 0.05 && p.turn.every((v, i) => Math.abs(v - was.pose.turn[i]) < 1e-3) && x.kits.flat().map((q) => q.name).join() === m.pieces.slice(1).map((q) => q.name).join() && JSON.stringify(drawn(x.f, x.drill)) === JSON.stringify(was.bits[0].s); });
    if (!l) return lost("What holds it can't carry what pushes on it now."); const s = drawn(l.f, l.drill), b = blocked(a, shop, g, l, s, roundIt(a, g)); if (b) return lost(b.no); const p = prove(a, g, l, s); return isNo(p) ? lost(p.no) : p.proof;
  },
};
