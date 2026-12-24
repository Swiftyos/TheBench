// A part sawn from what shops sell: strips, squares and boards, with square cuts and drilled holes. If one straight stick reaches every place, that's the part. If not, several lie flat on each other, screwed together (sticks.ts).
// For one stick everything there is gets tried on paper: which way it runs, every size sold, either way up, and which face each hole goes through. Sums from any book on beams say what holds, and the cheapest goes on to the proof: the engine's frame, then the stick itself with its holes, cut into cubes.
import type { MaterialId } from "../../materials/main";
import { box, cut, shapeOf, type Solid } from "../../machine/solid";
import { finding, type Finding } from "../../lab/finding";
import { add, cross, dot, len, mul, sub, unit, type Vec } from "../../sim/engine";
import { feel, type FeelHold } from "../../sim/feel";
import { faceAt, pads, type Held } from "../pads";
import { able, bears, called, cost, stock } from "../shop";
import { isNo, type Ask, type Case, type Gear, type Hold, type Made, type No, type Way, type Workshop } from "../types";
import { bare, big, named, no, r1, r2, says, SPIN, sum, type Plane } from "./flat";
import { BEHIND, boredIn, edgesOf, fine, floorIn, further, heldIn, hits, idle, inWay, kitCost, lostHand, NEAR, pastIn, proved, readBack, soldIn, solidIn, stopped, stopping, stuffed, stuffOf, told, weak, writeUp, type Bored, type Sawn, type Sold, type Stops, type Why } from "./sawn";
import { roughly, several } from "./sticks";
import { across, oblong, squareTo, worked, type Gap, type Straight, type Worked } from "./straight";

/** What no stick does, whatever it holds. */
export function never(a: Ask): No | null {
  if (a.cover) return no("Sticks don't close anything in.", { do: "split", says: "A case could, with this part inside it." }); if (a.hum) return no(`It mustn't ring under ${a.hum} Hz, and nobody has worked that out for sticks yet.`);
  if (!a.holds.some((h) => !idle(h))) return no("There's nothing here for a stick to hold."); if (!a.cases.length) return no("Nobody has worked out yet what pushes on it, so there's nothing to test it with.");
  const lost = a.holds.findIndex((h, n) => bare(h) && (a.still.some((z) => z.a === n || z.b === n) || a.cases.some((c) => c.on.some((q) => q.hold === n && len(q.f) + len(q.m) * 1000 > 0.01)))); return lost < 0 ? null : no(`Something leans on the opening for ${named(a, lost)}, and there's nothing there to lean on.`);
}

// ---- one stick, on paper ----
/** Which way it runs, and its two ways across. */
type Line = { u: Vec; v: Vec; w: Vec };
/** Every way one stick may run: from place to place, or out of one of them, made square to whatever has to lie against its sides. */
function linesFor(a: Ask, want: readonly number[]): Line[] {
  const outs = want.map((n) => unit(a.holds[n].out)), all = a.holds.filter((h) => !bare(h)).map((h) => h.at), far = all.flatMap((p, i) => all.slice(0, i).map((q) => sub(p, q))).filter((d) => len(d) > 2).sort((x, y) => len(y) - len(x)), ups = want.flatMap((n) => { const h = a.holds[n]; return [unit(h.up), cross(unit(h.up), unit(h.out))]; }), out: Line[] = [];
  for (const d0 of [...far, ...outs, ...ups]) {
    const d = unit(d0), side: Vec[] = []; for (const o of outs) if (Math.abs(dot(o, d)) < 0.7) { const e = squareTo(o, ...side); if (len(e) > 0.05) side.push(unit(e)); } if (side.length > 2) continue; const u0 = squareTo(d, ...side); if (len(u0) < 0.3) continue; let u = unit(u0); if (u.reduce((m, x) => (Math.abs(x) > Math.abs(m) + 1e-9 ? x : m), 0) < 0) u = mul(u, -1);
    const first = outs.find((o) => Math.abs(dot(o, u)) < 0.02), [v] = first ? [unit(squareTo(first, u))] : across(u, a.holds[want[0]].up), w = cross(u, v); if (!outs.every((o) => [u, v, w].some((k) => Math.abs(dot(o, k)) > 0.9998))) continue;
    if (!out.some((l) => Math.abs(dot(l.u, u)) > 0.9999 && [l.v, l.w].some((k) => Math.abs(dot(k, v)) > 0.9999))) out.push({ u, v, w });
  }
  return out;
}
type Span = [lo: number, hi: number];
/** What one pad asks of the stick it's on: where the stick's middle line may be along v and w, how far it has to reach along u, and which end of it has to stop just there. */
type Need = { p: Held; t: number; v: Span; w: Span; s: Span; stop?: { end: 1 | -1; at: number }; gaps: { u: number; v: number; w: number; d: number; way: 0 | 1 }[]; all: number; kg: number; /** What its screws would run into behind the stick. */ jam?: string };
/** Dollars nobody would pay: a way of holding something whose screws are in the way of something else is only picked when there's no other, so as to say so. */ const JAMMED = 1e6;
const lapOf = (a: Span, b: Span): Span => [Math.max(a[0], b[0]), Math.min(a[1], b[1])], misses = (a: Span) => a[0] - a[1];
function needsOf(a: Ask, shop: Workshop, stuff: MaterialId, L: Line, n: number, size: readonly [number, number], long: number, jams?: Stops): Need[] | No {
  const o = unit(a.holds[n].out), W = [L.v, L.w], k = Math.abs(dot(o, L.u)) > 0.9998 ? 2 : Math.abs(dot(o, L.v)) > 0.9998 ? 0 : 1, t = k === 2 ? Math.min(BEHIND, long) : size[k], l = heldIn(a, shop, stuff, n, t, k === 2); if (isNo(l)) return l;
  return l.flatMap((p): Need[] => {
    const c = kitCost(p, t, shop); if (!c) return []; const jam = jams?.(p, t) ?? undefined, all = c.all + (jam ? JAMMED : 0), from = k === 2 ? p.at : faceAt(p, t), x = cross(p.up, p.out), pt = (q: readonly [number, number]) => add(from, add(mul(x, q[0]), mul(p.up, q[1]))), pts = p.line.map(pt), span = (way: Vec): Span => { const d = pts.map((q) => dot(q, way)); return [Math.min(...d), Math.max(...d)]; }, room = (i: 0 | 1): Span => { const [lo, hi] = span(W[i]); return [hi - size[i] / 2, lo + size[i] / 2]; }, holes = p.holes.map((h) => ({ at: pt(h.at), d: h.d }));
    if (k === 2) { const e = dot(from, L.u), end = dot(p.out, L.u) > 0 ? 1 : -1; return [{ p, t, v: room(0), w: room(1), s: [e, e], stop: { end, at: e }, gaps: [], all, kg: c.kg, jam }]; }
    const fix = dot(from, W[k]) - (Math.sign(dot(p.out, W[k])) * t) / 2, set: Span = [fix, fix], past = pastIn(a, p), s = span(L.u), us = holes.map((h) => dot(h.at, L.u)); return [{ p, t, v: k === 0 ? set : room(0), w: k === 1 ? set : room(1), s: [Math.min(s[0], ...us.map((q) => q - past)), Math.max(s[1], ...us.map((q) => q + past))], gaps: holes.map((h) => ({ u: dot(h.at, L.u), v: dot(h.at, L.v), w: dot(h.at, L.w), d: h.d, way: k })), all, kg: c.kg, jam }];
  });
}
/** A stick that would reach everything, before anybody has asked whether it's strong enough. */
type Try = { L: Line; sold: Sold; stuff: MaterialId; size: [number, number]; needs: Need[]; want: readonly number[]; v: Span; w: Span; /** Where its middle line may go, the best first. */ spots: [number, number][]; from: number; long: number; total: number; kg: number };
const OFF = 0.1;
/** How near a size came to holding a place that it can't hold. Pushed too hard: it fits, so somebody can do something about it. Too thin or too thick: another size may do. And last what nobody has measured, or what no shop sells. */
const hope = (n: No) => (n.would?.some((w) => w.do === "job" || w.do === "thing") ? 0.5 : n.would?.length ? 0.25 : 0);
/** Every stick on the shelf that reaches everything, the cheapest first. If there's none, why, and how far the nearest place would have to move. */
function tries(a: Ask, shop: Workshop, stuffs: readonly MaterialId[], pick: (s: Sold) => boolean, /** Which ways of holding something have their screws in something else. A guess doesn't look. */ jams?: Stops): { l: Try[]; why: Why | null } {
  const want = a.holds.flatMap((h, n) => (idle(h) ? [] : [n])), hands = a.holds.filter((h) => h.kind === "hand"), l: Try[] = [], short: { of: No[]; more: number }[] = []; let why: Why | null = null; const lines = linesFor(a, want); if (!lines.length) return { l, why: { rank: 0, no: no("Its places face ways that no one straight stick has a side for.") } };
  for (const stuff of stuffs) for (const sold of soldIn(shop, stuff)) if (pick(sold)) for (const [nth, L] of lines.entries()) for (const size of (sold.w === sold.t ? [[sold.w, sold.t]] : [[sold.w, sold.t], [sold.t, sold.w]]) as [number, number][]) {
    const reach = a.holds.filter((h) => !bare(h)).map((h) => dot(h.at, L.u)), long0 = Math.max(20, Math.max(...reach) - Math.min(...reach)); const each: Need[][] = [], bad: No[] = []; for (const n of want) { const q = needsOf(a, shop, stuff, L, n, size, long0, jams); if (isNo(q)) bad.push(q); else each.push(q); }
    // Of all the sizes that won't do, the one that can hold the most of its places says what's wrong best. Before that comes what's only pushed too hard, and wood before metal.
    if (bad.length) { short.push({ of: bad, more: 1 + (0.12 * each.length) / want.length - (nth ? 0.001 : 0) - (stuff === stuffs[0] ? 0 : 0.12) }); continue; }
    // The cheapest set of pads that one stick can serve all at once.
    let best: { needs: Need[]; v: Span; w: Span; all: number } | null = null, off: { n: number; by: Vec; much: number } | null = null; const go = (i: number, had: Need[], v: Span, w: Span, all: number): void => { if (best && all >= best.all) return; if (i === each.length) { best = { needs: had, v, w, all }; return; } for (const q of each[i]) { const V = lapOf(v, q.v), W = lapOf(w, q.w), m = [misses(V), misses(W)]; if (m[0] > OFF || m[1] > OFF) { const by = add(mul(L.v, m[0] > OFF ? m[0] * (q.v[0] >= v[1] ? -1 : 1) : 0), mul(L.w, m[1] > OFF ? m[1] * (q.w[0] >= w[1] ? -1 : 1) : 0)); if (i && (!off || len(by) < off.much)) off = { n: want[i], by, much: len(by) }; continue; } go(i + 1, [...had, q], V, W, all + q.all); } }; go(0, [], [-Infinity, Infinity], [-Infinity, Infinity], 0);
    if (!best) { const o = off as { n: number; by: Vec; much: number } | null; if (o) { const mm = r1(Math.ceil(o.much * 10) / 10); why = further(why, { rank: (nth ? 0.5 : 2) + 1 / (1 + o.much), no: no(`${big(named(a, o.n))} is ${mm} mm out of line with the rest, so no one straight stick holds them all.`, { do: "port", says: `Moved ${mm} mm, it would lie on a ${r1(sold.w)} × ${r1(sold.t)} mm stick with the others.`, hold: a.holds[o.n].id, by: o.by.map((x) => r2(x)) as Vec }) }); } continue; }
    const { needs, v, w } = best as { needs: Need[]; v: Span; w: Span }, jam = needs.findIndex((q) => q.jam); if (jam >= 0) { why = further(why, { rank: 3.2, no: stopped(a, want[jam], needs[jam].jam!) }); continue; }
    const near = needs.some((p, i) => needs.some((q, k) => k > i && p.gaps.some((x) => q.gaps.some((y) => (x.way === y.way ? Math.hypot(x.u - y.u, x.way ? x.v - y.v : x.w - y.w) < Math.max(...[[p, x], [q, y]].map(([r, g]) => Math.max(...(r as Need).p.rings.map((z) => z.r), 0) + (g === x ? y.d : x.d) / 2)) - 0.05 : Math.abs(x.u - y.u) < (x.d + y.d) / 2 + 3))))); if (near) { why = further(why, { rank: 3.5, no: no("Two of its holes would run into each other.", { do: "port", says: "A little further apart along the stick would do." }) }); continue; }
    const stops = needs.flatMap((q) => (q.stop ? [q.stop] : [])), lo = stops.filter((q) => q.end < 0).map((q) => q.at), hi = stops.filter((q) => q.end > 0).map((q) => q.at), s0 = Math.min(...needs.map((q) => q.s[0]), ...hands.map((h) => dot(h.at, L.u))), s1 = Math.max(...needs.map((q) => q.s[1]), ...hands.map((h) => dot(h.at, L.u))), spread = (q: number[]) => (q.length ? Math.max(...q) - Math.min(...q) : 0);
    if (spread(lo) > OFF || spread(hi) > OFF || (lo.length && s0 < lo[0] - OFF) || (hi.length && s1 > hi[0] + OFF)) { why = further(why, { rank: 3, no: no("Its places along the stick don't leave room for the end that something sits on.", { do: "port", says: "A little further from the end would do." }) }); continue; }
    // Somebody measures it, so it's whole millimetres, unless something sits on both of its ends.
    const long = lo.length && hi.length ? r2(hi[0] - lo[0]) : Math.ceil(s1 - s0 - 1e-6), from = lo.length ? lo[0] : hi.length ? hi[0] - long : (s0 + s1 - long) / 2; if (long > sold.long + 1e-6) { why = further(why, { rank: 3, no: no(`It would be ${long} mm long, and the longest that shops sell is ${sold.long}.`) }); continue; } if (long < 5) continue; const { spots, lost } = spotsFor(a, { L, size, needs, want, v, w }); if (lost) { why = further(why, { rank: 3, no: no(`${big(named(a, a.holds.indexOf(lost)))} is nowhere near a straight stick that holds the rest.`, { do: "port", says: "Nearer the line of the others would do.", hold: lost.id }) }); continue; }
    const kg = long * sold.w * sold.t * bears(stuff).rho * 1e-9, total = cost({ buy: sold.price, hands: (((long < sold.long - 0.05 ? sold.cut : 0) + (best as { all: number }).all) * 60) / shop.hour, machine: 0, kg: kg + sum(needs.map((q) => q.kg)) }, shop, a.gram).total; l.push({ L, sold, stuff, size, needs, want, v, w, spots, from, long, total, kg });
  }
  // Working out what would help takes a while, so that's only asked when it's needed: nothing fits, and nothing has a better reason than these can have.
  if (!l.length && !(why && (why as Why).rank >= 1.62)) for (const q of short) { const best = q.of.reduce((p, n) => (hope(n) > hope(p) ? n : p)); why = further(why, { rank: q.more + hope(best), no: best }); }
  return { l: l.map((x, i) => ({ x, i })).sort((p, q) => p.x.total - q.x.total || p.x.kg - q.x.kg || p.i - q.i).map((q) => q.x), why };
}
/** Where its middle line goes, as far as the pads leave that open: through whatever is pushed hardest first, then as far to either side as it may go. Wherever it is, every hand has to find some of it near. If there's no such place, `lost` is the hand that's furthest off. */
function spotsFor(a: Ask, x: Pick<Try, "L" | "size" | "needs" | "want" | "v" | "w">): { spots: [number, number][]; lost?: Hold } {
  const push = x.want.map((n) => Math.max(0, ...a.cases.flatMap((c) => c.on.filter((o) => o.hold === n).map((o) => len(o.f))))), top = x.needs[push.indexOf(Math.max(...push))].p.from, hands = a.holds.filter((h) => h.kind === "hand"), W = [x.L.v, x.L.w], mid = W.map((k) => { const d = hands.map((h) => dot(h.at, k)); return d.length ? (Math.min(...d) + Math.max(...d)) / 2 : NaN; });
  const open = (s: Span, at: number, theirs: number) => { const into = (q: number) => Math.min(s[1], Math.max(s[0], q)), m = into(at); return s[1] - s[0] < 0.2 ? [(s[0] + s[1]) / 2] : [m, ...(Number.isNaN(theirs) ? [] : [into(theirs)]), s[0], s[1]].filter((q, i, l) => l.findIndex((o) => Math.abs(o - q) < 0.5) === i); }, vs = open(x.v, dot(top, x.L.v), mid[0]), ws = open(x.w, dot(top, x.L.w), mid[1]), all = ws.flatMap((w) => vs.map((v): [number, number] => [v, w])).sort((p, q) => Math.abs(p[0] - vs[0]) + Math.abs(p[1] - ws[0]) - Math.abs(q[0] - vs[0]) - Math.abs(q[1] - ws[0]));
  const off = (h: Hold, q: readonly [number, number]) => Math.hypot(...W.map((k, i) => Math.max(0, Math.abs(dot(h.at, k) - q[i]) - x.size[i] / 2))), spots = all.filter((q) => hands.every((h) => off(h, q) <= NEAR)); return spots.length ? { spots } : { spots, lost: hands.reduce((p, h) => (off(h, all[0]) > off(p, all[0]) ? h : p)) };
}
const middleOf = (x: Try, [v, w]: readonly [number, number]): Vec => add(mul(x.L.u, x.from + x.long / 2), add(mul(x.L.v, v), mul(x.L.w, w)));
function straightOf(x: Try, spot: readonly [number, number]): Straight { const gaps = x.needs.flatMap((q) => q.gaps.map((g): Gap => ({ s: g.u - x.from - x.long / 2, d: g.d, off: g.way ? g.v - spot[0] : g.w - spot[1], way: g.way }))); return { ...x.L, mid: middleOf(x, spot), long: x.long, sec: oblong(...x.size), gaps }; }
/** How near its limits it is on paper: 1 is all the way. */
const paper = (a: Ask, x: Try, spot: readonly [number, number]): Worked & { most: number } => { const r = worked(straightOf(x, spot), a.holds.map((h) => h.at), a.cases, stuffed(a, x.stuff), a.still); return { ...r, most: Math.max(r.share, r.bows, ...a.still.map((z, i) => r.far[i] / z.mm)) }; };
const stickOf = (x: Try) => `A ${r1(x.sold.w)} × ${r1(x.sold.t)} mm stick of ${called(x.stuff)}`;

// ---- one stick, proved ----
const sawnOf = (a: Ask, x: Try, spot: readonly [number, number]): Sawn => { const flat = x.size[0] >= x.size[1], W = flat ? x.L.v : x.L.w; return { stuff: x.stuff, sold: [x.sold], sticks: [{ at: middleOf(x, spot), turn: [x.L.u, W, cross(x.L.u, W)], long: x.long, sold: 0 }], joints: [], seats: x.needs.map((q, i) => ({ hold: x.want[i], p: q.p, t: q.stop ? Math.min(BEHIND, x.long) : q.t, on: 0 })), on: a.holds.map(() => 0), feet: [], bought: [{ sold: 0, cuts: [x.long] }] }; };
/** The list's figure for wood pulled across its grain comes from a test piece of 45 × 180 × 70 mm (EN 1193). A small spot holds better: by the fifth root of how much smaller it is, as in Eurocode 5, 6.4.3. This spot is 2 mm wide and as long as the hole beside it is deep, which makes it 5 to 6 times.
 * The code's own rule for a pin that splits a stick (8.4) is looked at with each pin's pad. When an 8 mm pin pushes as hard as that lets it, the spot in these cubes stands at 4.4 to 4.7 times the list's figure, so the two say much the same. */
const spotted = (deep: number) => ((45 * 180 * 70) / (4 * Math.max(1, deep))) ** 0.2;
/** How much of a hole's depth takes the hardest of the push on what's in it, by the fifth power, as above. An even push takes all of it. Something that's pushed outside the wood presses hardest at the mouth, and that's a sixth of it at most. `tips` is what its twist adds at the mouth, N. */
const mouthed = (f: number, tips: number) => { const n = 40; return f + tips > 1e-9 ? sum(Array.from({ length: n }, (_, i) => Math.abs(f + tips * ((2 * i + 1) / n - 1)) ** 5)) / n / (f + tips) ** 5 : 1; };
type Look = { share: number; mpa: number; layers: boolean; case: Case; how: string };
/** Cuts the stick itself into cubes and pushes on it: all of it with the holes that go through it, and then each end that has something in it by itself, finer. Wood splits along its grain far sooner than it breaks across it, one way or the other, so both are looked at. */
export function cubes(a: Ask, g: Gear, s: Sawn, holes: readonly Bored[], /** No more cubes than this. */ many = 40000): Finding | string {
  const q = s.sticks[0], k = s.sold[q.sold], [u, W, T] = q.turn, F: Plane = { at: q.at, u, v: W, n: T }, st = stuffOf(a, s.stuff), x = bears(s.stuff, { warm: a.warm, wet: a.wet, across: true }), size = [q.long, k.w, k.t], cases = a.cases.map((c) => SPIN(F, c)), grain = grained(s.stuff, { warm: a.warm, wet: a.wet }), ok = st.ok * st.knots, deepOf = (h: Bored) => h.deep ?? size[h.axis], stuff = { e: st.e, nu: bears(s.stuff).nu, rho: st.rho, ok, long: st.long * st.knots };
  const seat = new Map(s.seats.map((y) => [y.hold, y])), here = (p: Vec): Vec => { const d = sub(p, q.at); return [dot(d, u), dot(d, W), dot(d, T)]; }, way = (v: Vec): Vec => [dot(v, u), dot(v, W), dot(v, T)], atEnd = (y: Sawn["seats"][number]) => Math.abs(dot(y.p.out, u)) > 0.99;
  const holds = a.holds.map((h, n): FeelHold => { const y = seat.get(n); if (y) return { at: here(atEnd(y) ? y.p.at : faceAt(y.p, y.t)), out: way(y.p.out), up: way(y.p.up), line: y.p.line, deep: y.p.holes.length ? Math.min(...y.p.holes.map((o) => o.deep ?? y.t)) : Math.min(2, y.t), about: here(h.at) };
    // A hand, or an opening nothing leans on: the nearest bit of the stick's skin.
    const p = here(h.at), c = p.map((v, i) => Math.min(size[i] / 2 - Math.min(5, size[i] / 3), Math.max(Math.min(5, size[i] / 3) - size[i] / 2, v))) as Vec, i = [1, 2].sort((r, o) => size[r] / 2 - Math.abs(p[r]) - size[o] / 2 + Math.abs(p[o]))[0], side = p[i] < 0 ? -1 : 1, out = [0, 0, 0] as Vec; out[i] = side; c[i] = (side * size[i]) / 2; const half = Math.min(8, size[3 - i] / 3); return { at: c, out, up: [1, 0, 0], line: [[-half, -half], [half, -half], [half, half], [-half, half]], deep: Math.min(2, size[i]), about: p }; });
  /** The hardest-worked spot in all of these moments. `split` is how many times the list's figure a spot may be pulled across the grain, and `less` how much of that is left in each moment. */
  const look = (solid: Solid, cell: number, on: FeelHold[], l: Case[], split: number, less: number[], what: string): Look => {
    const pushed = [1, 2].map((i) => Math.max(0, ...l.flatMap((c) => c.on.map((o) => Math.abs(o.f[i]))))), ways = grain ? [0, 1].sort((i, j) => pushed[j] - pushed[i]).filter((i, n) => !n || pushed[i] > 0.05 * Math.max(...pushed)) : [0], m = shapeOf(g.k, solid), by = new Map(l.map((c, i) => [c, less[i]])); let top: Look | null = null;
    for (const i of ways) { const f = feel(g.e, { solid: { at: m.positions, tri: m.triangles }, cell, stuff: { ...stuff, ...(grain ? { across: Math.min(1, (x.ok * split) / ok), up: (i ? [0, 0, 1] : [0, 1, 0]) as Vec } : {}) }, holds: on }); try { for (const w of f.worst(l)) { const share = w.share / by.get(w.case)!; if (!top || share > top.share) top = { share, mpa: w.mpa, layers: w.layers, case: w.case, how: `${what}, cut into ${f.cubes} cubes of ${r1(f.cell)} mm, with every push on it at once.` }; } } finally { f.free(); } if (top!.share > 1) break; } return top!;
  };
  try {
    // The whole of it. What sticks out of an end pushes on all of that end here.
    const through = holes.filter((h) => h.axis !== 0), ends = holes.filter((h) => h.axis === 0), whole = holds.map((h, n): FeelHold => { const y = seat.get(n); if (!y || !atEnd(y) || !y.p.holes.length) return h; const side = cross(h.up, h.out), c: Vec = [h.at[0], 0, 0]; return { ...h, line: ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => { const d = sub(add(c, [0, (i * k.w) / 2, (j * k.t) / 2]), h.at); return [dot(d, side), dot(d, h.up)] as [number, number]; }).sort((p, o) => Math.atan2(p[1], p[0]) - Math.atan2(o[1], o[0])), deep: 2 }; });
    const thin = Math.min(k.w, k.t, ...through.flatMap((h) => [size[3 - h.axis] / 2 - Math.abs(h.at[3 - h.axis]) - h.d / 2, h.d]).map((v) => Math.max(v, 2))), fits = (mm3: number, want: number) => Math.max(want, Math.cbrt(mm3 / many)), all = look(solidIn(s, 0, through), fits(q.long * k.w * k.t, Math.min(thin / 2.5, k.t / 3, 6)), whole, cases, spotted(Math.max(k.t, ...through.map(deepOf))), cases.map(() => 1), `The stick itself${through.length ? " with the holes through it" : ""}`); let top = all;
    for (const e of [-1, 1] as const) { const l = ends.filter((h) => h.up === -e); if (!l.length || top.share > 1) continue; const long = Math.min(q.long, Math.max(...l.map(deepOf)) + Math.max(k.w, k.t)), cutAt = e * (q.long / 2 - long), in1 = (n: number) => { const h = holds[n], r = Math.max(...h.line.map((p) => Math.hypot(...p))); return (e * h.at[0] > e * cutAt + r + 2 || (seat.has(n) && atEnd(seat.get(n)!) && e * h.at[0] > 0)); }, ids = holds.flatMap((_, n) => (in1(n) ? [n] : [])), its = ids.filter((n) => { const y = seat.get(n); return y && atEnd(y) && y.p.holes.length; });
      // How hard each moment presses at the mouths of these holes, and over how much of their depth. The hardest few are enough.
      const press = cases.map((c) => { let most = 0, part = 1; for (const o of c.on) if (its.includes(o.hold)) { const y = seat.get(o.hold)!, deep = Math.min(...y.p.holes.map((z) => z.deep ?? y.t)), arm = sub(here(a.holds[o.hold].at), add(holds[o.hold].at, [(-e * deep) / 2, 0, 0])), m = add(mul(o.m, 1000), cross(arm, o.f)), f = Math.hypot(o.f[1], o.f[2]), tips = (6 * Math.hypot(m[1], m[2])) / deep; if (f + tips > most) { most = f + tips; part = mouthed(f, tips) * deep; } } return { c, most, part }; }).filter((p) => p.most > 0.01).sort((p, o) => o.most / spotted(o.part) - p.most / spotted(p.part)).slice(0, 8); if (!press.length) continue;
      const split = Math.max(...press.map((p) => spotted(p.part))), rest = q.long - long, r = look(rest > 1 ? cut(solidIn(s, 0, holes), box(rest + 1, k.w + 2, k.t + 2, [cutAt - (e * (rest + 1)) / 2, 0, 0])) : solidIn(s, 0, holes), fits(long * k.w * k.t, 1.2), ids.map((n) => holds[n]), press.map((p) => ({ ...p.c, on: p.c.on.flatMap((o) => (ids.includes(o.hold) ? [{ ...o, hold: ids.indexOf(o.hold) }] : [])) })), split, press.map((p) => spotted(p.part) / split), "The end of the stick by itself, with everything that's drilled in it"); if (r.share > top.share) top = r; }
    return finding({ id: `${a.id}-solid`, name: `${a.name}, round its holes`, value: fine(top.mpa), limit: fine(top.share > 1e-9 ? top.mpa / top.share : ok), unit: "MPa", better: "less", says: `When ${says(top.case.says)}, the hardest-worked spot ${top.layers ? "would split along the grain at" : "gets"} ${r1(top.share * 100)}% of what it may bear.`, how: top.how });
  } catch (e) { return `It couldn't be tested. ${e instanceof Error ? e.message : e}`; }
}
/** Everything that says whether one stick holds: the frame, then the cubes. */
function sure(a: Ask, g: Gear, s: Sawn, holes: readonly Bored[]): ReturnType<typeof told> | string {
  const p = told(a, s, proved(a, g, s), "The stick cut in four or more, with less of it beside each hole. Every push on it, one moment at a time."); if (p.proof.some((f) => !f.ok)) return p; const c = cubes(a, g, s, holes); if (typeof c === "string") return c; return { proof: [...p.proof, c], set: [...p.set, { by: "hole edge" as const, share: 1 / Math.max(c.margin, 1e-9), says: "how hard it works round its holes" }].sort((x, y) => y.share - x.share) };
}
/** How many get a proof before it gives up, and how much of a limit the light sums may use. */ const PROOFS = 8, LIGHT = 0.995;
/** The cheapest stick that holds everything, or why none does. `pick` leaves out what somebody doesn't want. */
export function one(a: Ask, shop: Workshop, g: Gear, pick: (s: Sold) => boolean = () => true, stuffs: readonly MaterialId[] = stuffsIn(shop)): Made | Why {
  const ways = new Map<number, Ask["keep"]>(), keepFor = (t: number) => { let k = ways.get(t); if (!k) ways.set(t, (k = [...inWay(a, g, t), ...a.holds.flatMap((h, n) => { if (!bare(h)) return []; const p = pads(h, stuffs[0], shop, "stick", n); return isNo(p) ? [] : p[0].room(t); })])); return k; };
  const { l, why: none } = stopping(g, [...keepFor(0), ...edgesOf(a, 0.3)], (jams) => tries(a, shop, stuffs, pick, jams)); let why = none, proofs = 0, tight = 1;
  for (const x of l) { if (proofs >= PROOFS) break; for (const spot of x.spots) {
    const r = paper(a, x, spot); if (Math.max(r.most, r.share * tight) > LIGHT) { why = further(why, weak(a, stickOf(x), r)); continue; } const s = sawnOf(a, x, spot), holes = boredIn(a, g, s, 0), out = a.within && outside(a, x, spot); if (out) { why = further(why, { rank: 4, no: no("It would stick out of the room there is for it.", { do: "room", says: "A little more room round it would do." }) }); continue; }
    const hit = hits(g, s, [holes], [...keepFor(Math.max(...x.size)), ...edgesOf(a, 0.3)]); if (hit) { why = further(why, { rank: 4.5, no: no(`It would run into ${hit[0].toLowerCase()}${hit.slice(1)}.`, { do: "room", says: "A little more room there would do." }) }); continue; }
    proofs++; const p = sure(a, g, s, holes); if (typeof p === "string") { why = further(why, { rank: 6, no: no(p) }); break; } const bad = p.proof.find((f) => !f.ok); if (bad) { why = further(why, { rank: 7, no: no(bad.says) }); if (bad.id.endsWith("-solid") || bad.id.endsWith("-strength")) tight = Math.max(tight, (0.99 / Math.max(bad.margin, 1e-3)) / Math.max(r.share, 1e-3)); break; } const m = writeUp(a, shop, g, s, p); if (isNo(m)) { why = further(why, { rank: 6, no: m }); break; } return m; } }
  return why ?? { rank: 0, no: no("No stick that shops sell reaches everything.") };
}
const outside = (a: Ask, x: Try, spot: readonly [number, number]) => { const c = middleOf(x, spot), h = [0, 1, 2].map((k) => (Math.abs(x.L.u[k]) * x.long) / 2 + (Math.abs(x.L.v[k]) * x.size[0]) / 2 + (Math.abs(x.L.w[k]) * x.size[1]) / 2); return h.some((r, k) => c[k] - r < a.within!.lo[k] - 0.05 || c[k] + r > a.within!.hi[k] + 0.05); };
/** Whether it has a grain, so that it splits long before it breaks. */
const grained = (m: MaterialId, at: { warm?: number; wet?: boolean } = {}) => bears(m, { ...at, across: true }).ok < bears(m, at).ok - 1e-6;
/** What's sold in strips that a ticked saw cuts, wood first. */
const stuffsIn = (shop: Workshop): MaterialId[] => { const l = [...new Set(stock(shop, { form: ["strip", "board"] }).map((s) => s.stuff))]; return [...l.filter((m) => grained(m)), ...l.filter((m) => !grained(m))]; };
const stands = (a: Ask) => a.holds.some((h) => h.kind === "foot");
/** The cheapest stick that holds on paper, in a few milliseconds. */
function light(a: Ask, shop: Workshop): { total: number; kg: number } | Why { const { l, why } = tries(a, shop, stuffsIn(shop), () => true); let last = why; for (const x of l) { const r = paper(a, x, x.spots[0]); if (r.most <= LIGHT) return { total: x.total, kg: x.kg }; last = further(last, weak(a, stickOf(x), r)); } return last ?? { rank: 0, no: no("No stick that shops sell reaches everything.") }; }

export const stick: Way = {
  id: "stick", name: "Sawn and drilled",
  can(shop) { const l = stuffsIn(shop); if (l.length) return true; const c = able(shop).stick; return c === true ? no("Nothing in strips that shops sell fits the tools you've ticked.") : c; },
  guess(a, shop) { const c = never(a) ?? this.can(shop); if (c !== true) return c; const x = stands(a) ? null : light(a, shop); if (x && "total" in x) return x; const y = roughly(a, shop); return isNo(y) && x && "rank" in x ? x.no : y; },
  bid(a, shop, g) { const c = never(a) ?? this.can(shop); if (c !== true) return c; const x = stands(a) ? null : one(a, shop, g); if (x && "way" in x) return [x]; const y = several(a, shop, g); return isNo(y) ? (x && "rank" in x ? x.no : y) : [y]; },
  prove(m, a, shop, g) {
    const lost = (says: string): Finding[] => [finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, value: 1, limit: 0, unit: "times what it may", better: "less", says, how: "The finished part, with the new pushes on it." })], n = never(a); if (n) return lost(n.no); const s = readBack(m, a, shop, g); if (typeof s === "string") return lost(s); const far = lostHand(a, s); if (far >= 0) return lost(`Nothing of it is anywhere near ${named(a, far)} now.`); const holes = s.sticks.map((_, i) => boredIn(a, g, s, i)), hit = hits(g, s, holes, [...inWay(a, g, Math.max(...s.seats.map((q) => q.t))), ...edgesOf(a, 0.3), ...floorIn(a)]); if (hit) return lost(`${big(hit)} is in its way now.`);
    if (s.sticks.length > 1) return told(a, s, proved(a, g, s)).proof; const p = sure(a, g, s, holes[0]); return typeof p === "string" ? lost(p) : p.proof;
  },
};
