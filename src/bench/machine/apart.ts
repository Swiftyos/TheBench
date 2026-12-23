// Takes a machine to pieces on the screen: which way each part really comes off, how far it goes and when. Nothing here knows what the machine is.
import type { Shape } from "../geometry";
import { add, dot, euler, EYE, flip, mul, sub, times, turned, type Mat, type Vec } from "../sim/engine";
import { SCREWS } from "./fasten";
import type { Built } from "./model";
import type { Solid } from "./solid";

/** A straight move in the room's own directions, mm, and the point on the slider where it starts. */
export type Go = { by: Vec; from: number };
/** One thing that comes off by itself: a part, or one screw out of a set that's kept as a single part. Its moves add up. */
export type Loose = { item: number; /** Tipped out before anything comes apart: a drink isn't a part. */ poured?: true; /** Which piece of the set, as `lumps` counts them. */ one?: number; moves: Go[] };
/** The last things to come off start when there's this much of the slider left. Everything arrives together at the end of it, so nothing ever overtakes what it's hidden behind. */
const TAKES = 0.6;
/** How far something has gone, with the slider at `open`, 0 for together and 1 for all apart. */
export const gone = (moves: Go[], open: number): Vec => { const o: Vec = [0, 0, 0]; for (const { by, from } of moves) { const t = Math.min(1, Math.max(0, (open - from) / (1 - from))); if (t) for (let k = 0; k < 3; k++) o[k] += by[k] * t; } return o; };

type Box = { lo: Vec; hi: Vec };
/** How far a unit reaches each way along one axis, cell by cell. */
type Relief = { x: number; y: number; w: number; h: number; lo: Float32Array; hi: Float32Array; cells: number };
/** A screw, nut or insert: where it is, which way it comes out and how long it is that way. */
type Pin = { item: number; one?: number; at: Vec; d: Vec; a: number; b: number; r: number; seat: number; out: number };
/** Things that move as one for now: a part, or everything on a joint, which comes apart by itself afterwards. */
type Unit = Box & { ids: number[]; kid: number; type: string; maps: Relief[]; pins: Pin[]; bends: boolean };
type Layer = { units: Unit[]; pins: Pin[]; base: number; span: number; order: { i: number; axis: number; way: 1 | -1; round: number }[]; /** What each one sits on. */ under: Map<string, number> };
const AXES = [[1, 2], [2, 0], [0, 1]] as const, NONE = (): Box => ({ lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
const grow = (b: Box, lo: Vec, hi: Vec = lo) => { for (let k = 0; k < 3; k++) { if (lo[k] < b.lo[k]) b.lo[k] = lo[k]; if (hi[k] > b.hi[k]) b.hi[k] = hi[k]; } }, moved = (b: Box, s: Vec): Box => ({ lo: add(b.lo, s), hi: add(b.hi, s) });
const cornersOf = (b: Box): Vec[] => Array.from({ length: 8 }, (_, c) => [c & 1 ? b.hi[0] : b.lo[0], c & 2 ? b.hi[1] : b.lo[1], c & 4 ? b.hi[2] : b.lo[2]]);
/** What's in it when it's used, not what it's made of. */
const POURED = /^(water|drink|liquid|milk|coffee|tea|soup|juice|beer|wine)(-|$)/;
/** Things that bend or stretch, so they're off first and never hold anything else in: straps, ties, seals, tape. */
const BENDS = /^(strap|cable-tie|tie-|tape|foam-tape|seal|o-?ring|band|cord|rope|wire|cable|velcro|elastic|gasket)|-(strap|seal|gasket|band)$/;
/** Left and right hand versions of a part, and ones the bench told apart by their holes, come off together. */
const plain = (type: string) => type.replace(/-[b-h]$/, "").replace(/-(l|r|fl|fr|bl|br|rl|rr|left|right|front|back|rear)$/, "");

const PIECES = new WeakMap<Shape, Shape[]>();
/** The separate pieces of a shape, the way its triangles join up. */
export function lumps(s: Shape): Shape[] {
  const had = PIECES.get(s); if (had) return had; const n = s.positions.length / 3, up = new Int32Array(n).map((_, i) => i), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, t = s.triangles;
  for (let i = 0; i < t.length; i += 3) { const a = top(t[i]); up[top(t[i + 1])] = a; up[top(t[i + 2])] = a; } const by = new Map<number, number[]>(); for (let i = 0; i < t.length; i += 3) { const r = top(t[i]), l = by.get(r); if (l) l.push(t[i], t[i + 1], t[i + 2]); else by.set(r, [t[i], t[i + 1], t[i + 2]]); }
  const out = by.size < 2 ? [s] : [...by.values()].map((l): Shape => { const at = new Map<number, number>(), p: number[] = [], q = l.map((v) => { let k = at.get(v); if (k === undefined) { at.set(v, (k = at.size)); p.push(s.positions[v * 3], s.positions[v * 3 + 1], s.positions[v * 3 + 2]); } return k; }); return { ...s, positions: new Float32Array(p), triangles: new Uint32Array(q) }; }); PIECES.set(s, out); return out;
}
/** Where each screw of a set was put, and which way its head looks, in the part's own frame. One by itself looks along z. */
const spots = (s: Solid): { at: Vec; d: Vec }[] => { const one = (q: Solid) => ({ at: q.at ?? ([0, 0, 0] as Vec), d: turned(euler(q.turn ?? [0, 0, 0]), [0, 0, 1]) }); return s.k === "join" && !s.at && !s.turn && s.of.length > 1 && s.of.every((q) => q.k === "join" && q.turn) ? s.of.map(one) : [one(s)]; };
/** Whether the view should draw this part piece by piece, because it's a set of screws that come out one at a time. */
export const isSet = (b: Built, i: number): boolean => SCREWS.test(b.m.items[i].type) && b.shapes[i].length === 1 && lumps(b.shapes[i][0]).length > 1;

/** The part each screen's picture is on, by its place in the list, so the two stay together. */
export const holding = (b: Built): (number | undefined)[] => b.m.screens.map((s) => b.m.items.map((x, i) => ({ i, x })).filter(({ x }) => x.link === s.link && !SCREWS.test(x.type)).map(({ i, x }) => { const { lo, hi } = b.bulk[i], q = turned(flip(euler(x.turn)), sub(s.at, x.at)); return { i, far: Math.hypot(...q.map((v, k) => Math.max(0, lo[k] - v, v - hi[k]))), big: [0, 1, 2].reduce((a, k) => a * Math.max(1, hi[k] - lo[k]), 1) }; }).sort((p, q) => p.far - q.far || p.big - q.big)[0]?.i);
const KNOWN = new WeakMap<Built["shapes"], { loose: Loose[]; size: number }>();
/** Which way everything comes off. `size` is how far apart it ends up next to how big it is put together. */
export function apart(b: Built): { loose: Loose[]; size: number } { let k = KNOWN.get(b.shapes); if (!k) KNOWN.set(b.shapes, (k = undo(b))); return k; }
function undo(b: Built): { loose: Loose[]; size: number } {
  const { m } = b, on = m.links.map((): number[] => []), kids = m.links.map((): number[] => []), roots: number[] = []; m.items.forEach((x, i) => { if (!POURED.test(x.type)) on[x.link].push(i); }); m.links.forEach((l, i) => (l.parent < 0 ? roots : kids[l.parent]).push(i));
  const fast = m.items.map((x) => SCREWS.test(x.type)), under = (l: number): number[] => [...on[l], ...kids[l].flatMap(under)], turnOf = (l: number): Mat => (l < 0 ? EYE : b.rest[l].turn), atOf = (l: number): Vec => (l < 0 ? [0, 0, 0] : b.rest[l].at);
  /** Where a part sits, as something on link `l` sees it. */
  const pose = (i: number, l: number): { R: Mat; t: Vec } => { const x = m.items[i], own = euler(x.turn); if (x.link === l) return { R: own, t: x.at }; const back = flip(turnOf(l)); return { R: times(back, times(turnOf(x.link), own)), t: turned(back, sub(add(atOf(x.link), turned(turnOf(x.link), x.at)), atOf(l))) }; };

  // ---- one joint at a time: what's on it, and the order it comes off in ----
  const layers = new Map<number, Layer>();
  const layer = (l: number): Layer => {
    const had = layers.get(l); if (had) return had; const mine = l < 0 ? [] : on[l], parts: { ids: number[]; kid: number }[] = [...mine.filter((i) => !fast[i]).map((i) => ({ ids: [i], kid: -1 })), ...(l < 0 ? roots : kids[l]).map((k) => ({ ids: under(k).filter((i) => !fast[i]), kid: k })).filter((q) => q.ids.length)];
    const all = NONE(), pts = parts.map(({ ids }) => ids.map((i) => { const { R, t } = pose(i, l); return b.shapes[i].map((s) => { const p = s.positions, w = new Float32Array(p.length); for (let j = 0; j < p.length; j += 3) for (let k = 0; k < 3; k++) w[j + k] = R[k * 3] * p[j] + R[k * 3 + 1] * p[j + 1] + R[k * 3 + 2] * p[j + 2] + t[k]; return { w, t: s.triangles }; }); }).flat());
    const boxes = pts.map((q) => { const o = NONE(); for (const { w } of q) for (let j = 0; j < w.length; j += 3) for (let k = 0; k < 3; k++) { const v = w[j + k]; if (v < o.lo[k]) o.lo[k] = v; if (v > o.hi[k]) o.hi[k] = v; } if (o.lo[0] <= o.hi[0]) grow(all, o.lo, o.hi); return o; });
    const span = Math.max(1, ...[0, 1, 2].map((k) => all.hi[k] - all.lo[k]).filter(Number.isFinite)), g = span / 200, units = parts.map((q, n): Unit => ({ ...q, ...boxes[n], type: q.kid < 0 ? plain(m.items[q.ids[0]].type) : q.ids.map((i) => plain(m.items[i].type)).sort().join(), maps: AXES.map((_, a) => relief(pts[n], boxes[n], all.lo, g, a)), pins: [], bends: q.kid < 0 && BENDS.test(m.items[q.ids[0]].type) })).filter((u) => u.lo[0] <= u.hi[0]);
    const size = (u: Unit) => u.hi.reduce((a, v, k) => a * Math.max(1, v - u.lo[k]), 1), made = (u: Unit) => u.kid < 0 && m.items[u.ids[0]].how !== "buy" && !m.items[u.ids[0]].own, base = units.map((u, i) => ({ i, v: size(u) * (made(u) ? 1000 : u.kid < 0 ? 30 : 1) })).sort((p, q) => q.v - p.v)[0]?.i ?? 0;
    const out: Layer = { units, pins: pinsOn(mine.filter((i) => fast[i]), units, all.lo, g, l), base, span, order: peel(units, base, all, g), under: new Map() }; layers.set(l, out); return out;
  };
  /** The screws on a joint, and what each one's head sits on. */
  const pinsOn = (list: number[], units: Unit[], from: Vec, g: number, l: number): Pin[] => {
    const pins = list.flatMap((i): Pin[] => { const { R, t } = pose(i, l), set = isSet(b, i) ? lumps(b.shapes[i][0]) : null, ways = spots(m.items[i].bits[0].s), one = (all: Shape[], n?: number): Pin => {
      const box = NONE(), w = all.flatMap((s) => { const q: Vec[] = [], p = s.positions; for (let j = 0; j < p.length; j += 3) { const v = add(turned(R, [p[j], p[j + 1], p[j + 2]]), t); q.push(v); grow(box, v); } return q; }), at = box.lo.map((v, k) => (v + box.hi[k]) / 2) as Vec, own = ways.length > 1 ? ways.map((s) => ({ s, far: Math.hypot(...sub(add(turned(R, s.at), t), at)) })).sort((p, q) => p.far - q.far)[0].s : ways[0], d = turned(R, own.d); let a = Infinity, c = -Infinity, r = 0; for (const v of w) { const z = dot(sub(v, at), d); a = Math.min(a, z); c = Math.max(c, z); r = Math.max(r, Math.hypot(...sub(sub(v, at), mul(d, z)))); } return { item: i, one: n, at, d, a, b: c, r, seat: -1, out: 0 }; };
      return set ? set.map((s, n) => one([s], n)) : [one(b.shapes[i])]; });
    // A nut leaves the far side from the head, and an insert comes out the way its screw went in.
    const heads = pins.filter((p) => /^(screw|bolt|grub)/.test(m.items[p.item].type)); for (const p of pins) { const type = m.items[p.item].type; if (/^(screw|bolt|grub|rivet)/.test(type)) continue; const h = heads.map((q) => { const v = sub(p.at, q.at), z = dot(v, q.d); return { q, z, off: Math.hypot(...sub(v, mul(q.d, z))) }; }).filter((x) => x.off < 1.5 && Math.abs(x.z) < (x.q.b - x.q.a) / 2 + 12).sort((x, y) => Math.abs(x.z) - Math.abs(y.z))[0]; if (!h) continue; const way = /^insert/.test(type) || (/^washer/.test(type) && h.z > 0) ? 1 : -1, d = mul(h.q.d, way); if (dot(d, p.d) < 0) [p.a, p.b] = [-p.b, -p.a]; p.d = d; }
    for (const p of pins) { const axis = [0, 1, 2].sort((x, y) => Math.abs(p.d[y]) - Math.abs(p.d[x]))[0], way = Math.sign(p.d[axis]) || 1, [B, C] = AXES[axis], reach = Math.max(1, Math.ceil((p.r + g) / g)), cx = Math.floor((p.at[B] - from[B]) / g), cy = Math.floor((p.at[C] - from[C]) / g), top = p.at[axis] * way + p.b, foot = p.at[axis] * way + p.a, near = new Set(m.items[p.item].through ?? []); let best = -Infinity, level = top; units.forEach((u, n) => { const q = u.maps[axis]; let hi = -Infinity; for (let y = Math.max(q.y, cy - reach); y <= Math.min(q.y + q.h - 1, cy + reach); y++) for (let x = Math.max(q.x, cx - reach); x <= Math.min(q.x + q.w - 1, cx + reach); x++) { const c = (y - q.y) * q.w + x - q.x; if (q.hi[c] >= q.lo[c]) hi = Math.max(hi, way > 0 ? q.hi[c] : -q.lo[c]); } if (hi < foot - 2) return; const score = -Math.abs(Math.min(hi, top + 40) - (/^(insert|nut|tnut)/.test(m.items[p.item].type) ? top : top - 1.5)) + (u.ids.some((i) => near.has(i)) ? 1000 : 0); if (score > best) { best = score; p.seat = n; level = hi; } });
      if (p.seat < 0) p.seat = units.map((u, n) => ({ n, far: Math.hypot(...[0, 1, 2].map((k) => Math.max(0, u.lo[k] - p.at[k], p.at[k] - u.hi[k]))) })).sort((x, y) => x.far - y.far)[0]?.n ?? -1; p.out = Math.max(p.b - p.a, Math.min(level, top + 60) - foot); if (p.seat >= 0) units[p.seat].pins.push(p); }
    // Two on the same line, a washer under a head say, come out one after the other.
    for (const u of units) { const done: Pin[] = []; for (const p of [...u.pins].sort((x, y) => dot(x.at, x.d) + x.b - dot(y.at, y.d) - y.b)) { for (const q of done) { const v = sub(p.at, q.at), z = dot(v, p.d); if (dot(p.d, q.d) > 0.99 && Math.hypot(...sub(v, mul(p.d, z))) < Math.max(1.2, Math.min(p.r, q.r) * 0.5)) p.out = Math.max(p.out, q.out + q.b - z - p.a + 2); } done.push(p); } } return pins;
  };

  // ---- how far each one goes, with gaps `K` times the usual ----
  type Step = Go & { t: number }; type Done = Box & { moves: Map<Unit | Pin, Step[]>; last: number };
  const place = (l: number, K: number, t0: number, all: Map<Unit | Pin, { l: number; steps: Step[] }>): Box & { last: number } => {
    const { units, base, span, order } = layer(l), shift = units.map((): Step[] => []), sum = (s: Step[]): Vec => s.reduce((a, q) => add(a, q.by), [0, 0, 0] as Vec), rounds = Math.max(0, ...order.map((o) => o.round)) + 1; let last = t0;
    /** A unit with its screws pulled out, or already in pieces itself. */
    const full = units.map((u, i): Box => { const o = NONE(); grow(o, u.lo, u.hi); const round = order.find((q) => q.i === i)?.round ?? rounds; if (u.kid >= 0) { const k = place(u.kid, K, t0 + round + 1, all), R = times(flip(turnOf(l)), turnOf(u.kid)), at = turned(flip(turnOf(l)), sub(atOf(u.kid), atOf(l))); if (k.lo[0] <= k.hi[0]) for (const c of cornersOf(k)) grow(o, add(turned(R, c), at)); last = Math.max(last, k.last); } for (const p of u.pins) { const s = mul(p.d, pull(p)), e = add(p.at, s); for (const z of [p.a, p.b]) { const c = add(e, mul(p.d, z)); grow(o, c.map((v) => v - p.r) as Vec, c.map((v) => v + p.r) as Vec); } } return o; });
    function pull(p: Pin) { return p.out + K * Math.max(3, (p.b - p.a) * 0.3, span * 0.012); }
    const placed: Box[] = units[base] ? [full[base]] : [], seated = [base], side = Math.max(1, span * 0.012), meets = (p: Box, q: Box, a: number, gap: number) => [0, 1, 2].every((k) => { const s = k === a ? gap - 0.01 : side; return p.lo[k] < q.hi[k] + s && p.hi[k] > q.lo[k] - s; });
    for (let r = rounds - 1; r >= 0; r--) {
      // Matching parts move together, the ones nearest the middle first, so later ones clear them.
      const now = order.filter((o) => o.round === r), many = new Map<string, number>(); for (const o of now) if (o.axis < 2) many.set(units[o.i].type, (many.get(units[o.i].type) ?? 0) + 1);
      const sets = new Map<string, typeof order>(), mid = units[base].lo.map((v, k) => (v + units[base].hi[k]) / 2) as Vec, round = (o: (typeof order)[number]) => o.axis < 2 && many.get(units[o.i].type)! > 2, core = (o: (typeof order)[number]) => units[o.i].lo.map((v, k) => (v + units[o.i].hi[k]) / 2 - mid[k]) as Vec; for (const o of now) { const key = round(o) ? `${units[o.i].type}/round` : `${units[o.i].type}/${o.axis}/${o.way}`, had = sets.get(key); if (had) had.push(o); else sets.set(key, [o]); } const out = (s: typeof order) => s.reduce((a, o) => a + o.way * core(o)[o.axis], 0) / s.length;
      for (const set of [...sets.values()].sort((p, q) => out(p) - out(q))) {
        const { axis: a } = set[0], [B, C] = AXES[a], ring = round(set[0]), wide = [0, 1].map((k) => Math.max(1, ...set.map((o) => Math.abs(core(o)[k])))), dirs = set.map((o): Vec => { const d: Vec = [0, 0, 0]; if (!ring) { d[o.axis] = o.way; return d; } const c = core(o), x = c[0] / wide[0], y = c[1] / wide[1], l = Math.hypot(x, y) || 1; return [x / l, y / l, 0]; });
        const from = set.map((o) => seat(layer(l), o, seated)), base0 = from.map((s) => sum(shift[s])), thick = Math.max(...set.map((o) => units[o.i].hi[o.axis] - units[o.i].lo[o.axis])), gap = K * (span * 0.05 + 0.35 * Math.min(thick, span * 0.3)); let need = gap;
        const spread = set.map((): Vec => [0, 0, 0]), at = (n: number): Vec => add(add(base0[n], spread[n]), mul(dirs[n], need)), /* how much further along `d` before one box is clear of the other */ more = (p: Box, q: Box, d: Vec, gap: number) => Math.min(...[0, 1, 2].filter((k) => Math.abs(d[k]) > 0.25).map((k) => (d[k] > 0 ? q.hi[k] + gap - p.lo[k] : p.hi[k] - q.lo[k] + gap) / Math.abs(d[k]))), clear = () => { for (let k = 0; k < 60; k++) { let push = 0; set.forEach((o, n) => { const p = moved(full[o.i], at(n)); for (const q of placed) if (meets(p, q, o.axis, gap)) push = Math.max(push, more(p, q, dirs[n], gap)); if (ring) for (let j = 0; j < n; j++) { const q = moved(full[set[j].i], at(j)), d = sub(dirs[n], dirs[j]); if (Math.hypot(...d) > 0.3 && meets(p, q, o.axis, gap * 0.5)) push = Math.max(push, more(p, q, d, gap * 0.5)); } }); if (!(push > 0.05)) return; need += push; } }; clear();
        // Two of the same side by side, a pair of legs say, may need more room between them once they're in pieces.
        if (set.length > 1 && !ring) for (let k = 0; k < 4; k++) { let want = 1, along: number = B; const c = set.map((_, n) => { const p = moved(full[set[n].i], at(n)); return { p, m: [0, 1, 2].map((q) => (units[set[n].i].lo[q] + units[set[n].i].hi[q]) / 2) }; }); for (let i = 0; i < set.length; i++) for (let j = 0; j < i; j++) { if (!meets(c[i].p, c[j].p, a, side)) continue; const best = [B, C].map((q) => ({ q, d: Math.abs(c[i].m[q] - c[j].m[q]), s: (Math.min(c[i].p.hi[q] - c[j].p.lo[q], c[j].p.hi[q] - c[i].p.lo[q]) + gap * 0.6) })).filter((x) => x.d > span * 0.02).map((x) => ({ ...x, by: 1 + x.s / x.d })).sort((x, y) => x.by - y.by)[0]; if (best && best.by > want) { want = best.by; along = best.q; } } if (want < 1.001) break; const middle = c.reduce((s, q) => s + q.m[along], 0) / c.length; spread.forEach((s, n) => (s[along] += (c[n].m[along] - middle) * (want - 1))); clear(); }
        set.forEach((o, n) => { const by = sub(at(n), base0[n]); shift[o.i] = [{ by, from: 0, t: t0 + o.round }, ...shift[from[n]]]; last = Math.max(last, t0 + o.round); placed.push(moved(full[o.i], at(n))); }); for (const o of set) seated.push(o.i);
      }
    }
    units.forEach((u, i) => { all.set(u, { l, steps: shift[i] }); for (const p of u.pins) all.set(p, { l, steps: [{ by: mul(p.d, pull(p)), from: 0, t: Math.max(0, Math.min(...shift[i].map((s) => s.t), t0 + rounds) - 0.7) }, ...shift[i]] }); });
    const o = NONE(); for (const p of placed) grow(o, p.lo, p.hi); return { ...o, last };
  };
  /** What a unit sits on, looking back the way it came: the closest thing already in place behind it. */
  const seat = (q: Layer, o: Layer["order"][number], seated: number[]): number => { const key = `${o.i}/${seated.length}`, had = q.under.get(key); if (had !== undefined) return had; const p = q.units[o.i].maps[o.axis]; let best = q.base, close = Infinity; for (const j of seated) { const c = q.units[j].maps[o.axis]; let near = Infinity, n = 0; for (let y = Math.max(p.y, c.y); y < Math.min(p.y + p.h, c.y + c.h); y++) for (let x = Math.max(p.x, c.x); x < Math.min(p.x + p.w, c.x + c.w); x++) { const i = (y - p.y) * p.w + x - p.x, k = (y - c.y) * c.w + x - c.x; if (p.hi[i] < p.lo[i] || c.hi[k] < c.lo[k]) continue; n++; near = Math.min(near, Math.abs(o.way > 0 ? p.lo[i] - c.hi[k] : c.lo[k] - p.hi[i])); } if (n && near - Math.min(1, n / p.cells) < close) { close = near - Math.min(1, n / p.cells); best = j; } } q.under.set(key, best); return best; };

  // Simple things need more room to look taken apart, and long chains of parts need less.
  const top = roots.length === 1 ? roots[0] : -1, was = Math.hypot(...sub(b.hi, b.lo)) || 1; let all = new Map<Unit | Pin, { l: number; steps: Step[] }>(), size = 1, last = 0;
  const lay = (K: number) => { all = new Map(); const o = place(top, K, 0, all); last = o.last; size = o.lo[0] <= o.hi[0] ? Math.hypot(...sub(o.hi, o.lo)) / was : 1; }; for (const K of [1, 1.5, 2.2, 3.2, 4.8, 7]) { lay(K); if (size > 2.4) break; } for (const K of [0.75, 0.55, 0.4, 0.28, 0.2, 0.13]) { if (size <= 3.1) break; lay(K); }
  // Everything on a joint goes along with it, then comes apart by itself.
  const upon = new Map<number, { l: number; steps: Step[] }>(); for (const [u, v] of all) if ("kid" in u && u.kid >= 0) upon.set(u.kid, v); const go = (l: number, steps: Step[]): Go[] => { const R = turnOf(l), mine = steps.map((s) => ({ by: turned(R, s.by), from: last ? ((1 - TAKES) * Math.min(s.t, last)) / last : 0 })), p = upon.get(l); return [...mine, ...(p ? go(p.l, p.steps) : [])]; };
  const loose: Loose[] = []; for (const [u, v] of all) { if ("kid" in u) { if (u.kid < 0) for (const i of u.ids) loose.push({ item: i, moves: go(v.l, v.steps) }); } else loose.push({ item: u.item, one: u.one, moves: go(v.l, v.steps) }); }
  // Anything that found no place, a screw on a joint with nothing else on it, goes with its joint.
  const seen = new Set(loose.map((x) => x.item)); m.items.forEach((x, i) => { if (!seen.has(i)) loose.push({ item: i, moves: go(x.link, []), ...(POURED.test(x.type) ? { poured: true as const } : {}) }); }); return { loose, size };
}

/** The order things come off in, worked out by looking: whatever can slide straight out goes first, and so on down to the piece everything hangs on. */
function peel(units: Unit[], base: number, all: Box, g: number): Layer["order"] {
  const n = units.length, order: Layer["order"] = [], left = new Set(units.map((_, i) => i)), slack = Math.max(g * 0.6, 0.6), mid = all.lo.map((v, k) => (v + all.hi[k]) / 2), half = all.hi.map((v, k) => Math.max(1, (v - all.lo[k]) / 2)), shut = new Map<number, number>(), /* something low and wide has its room above it */ rise = 0.35 + 0.27 * Math.min(1, Math.max(0, 1.15 - half[2] / Math.max(half[0], half[1]))); left.delete(base);
  /** Share of a unit that would run into another on its way out. */
  const blocked = (i: number, j: number, axis: number, way: 1 | -1): number => { const key = ((i * n + j) * 3 + axis) * 2 + (way > 0 ? 1 : 0), had = shut.get(key); if (had !== undefined) return had; const p = units[i].maps[axis], q = units[j].maps[axis]; let hit = 0; if (way > 0 ? units[j].hi[axis] > units[i].lo[axis] + slack : units[j].lo[axis] < units[i].hi[axis] - slack) for (let y = Math.max(p.y, q.y); y < Math.min(p.y + p.h, q.y + q.h); y++) for (let x = Math.max(p.x, q.x); x < Math.min(p.x + p.w, q.x + q.w); x++) { const a = (y - p.y) * p.w + x - p.x, c = (y - q.y) * q.w + x - q.x; if (p.hi[a] < p.lo[a] || q.hi[c] < q.lo[c]) continue; if (way > 0 ? q.hi[c] > p.lo[a] + slack : q.lo[c] < p.hi[a] - slack) hit++; } const out = hit / Math.max(1, p.cells); shut.set(key, out); return out; };
  for (let round = 0; left.size && round < 60; round++) {
    const free: Layer["order"] = [], here = [...left, base]; let least = Infinity, forced: Layer["order"][number] | null = null;
    for (const i of left) { const u = units[i]; let best = -Infinity, pick: Layer["order"][number] | null = null; for (const axis of [2, 1, 0]) for (const way of [1, -1] as const) { let worst = 0; for (const j of here) if (j !== i && !units[j].bends && !u.bends) { worst = Math.max(worst, blocked(i, j, axis, way)); if (worst > 0.5) break; } const out = (way * ((u.lo[axis] + u.hi[axis]) / 2 - mid[axis])) / half[axis], score = out + (axis === 2 ? (way > 0 ? rise : -0.1) : 0); if (worst < 0.08) { if (score > best) { best = score; pick = { i, axis, way, round }; } } else if (worst - score * 0.05 < least) { least = worst - score * 0.05; forced = { i, axis, way, round }; } } if (pick) free.push(pick); }
    for (const f of free.length ? free : forced ? [forced] : []) { order.push(f); left.delete(f.i); } if (!free.length && !forced) break;
  }
  return order;
}
function relief(pts: { w: Float32Array; t: ArrayLike<number> }[], box: Box, from: Vec, g: number, axis: number): Relief {
  if (box.lo[0] > box.hi[0]) return { x: 0, y: 0, w: 0, h: 0, lo: new Float32Array(), hi: new Float32Array(), cells: 0 }; const [B, C] = AXES[axis], x = Math.floor((box.lo[B] - from[B]) / g), y = Math.floor((box.lo[C] - from[C]) / g), w = Math.floor((box.hi[B] - from[B]) / g) - x + 1, h = Math.floor((box.hi[C] - from[C]) / g) - y + 1, L = new Float32Array(w * h).fill(Infinity), H = new Float32Array(w * h).fill(-Infinity), dab = (c: number, r: number, z: number) => { if (c < 0 || r < 0 || c >= w || r >= h) return; const k = r * w + c; if (z < L[k]) L[k] = z; if (z > H[k]) H[k] = z; }; let cells = 0;
  for (const { w: q, t } of pts) for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ax = (q[a + B] - from[B]) / g - x, ay = (q[a + C] - from[C]) / g - y, bx = (q[b + B] - from[B]) / g - x, by = (q[b + C] - from[C]) / g - y, cx = (q[c + B] - from[B]) / g - x, cy = (q[c + C] - from[C]) / g - y, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-9) continue; for (let r = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), r1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); r <= r1; r++) for (let k = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), k1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)); k <= k1; k++) { const X = k + 0.5, Y = r + 0.5, u = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / area, v = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / area; if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue; dab(k, r, q[a + axis] + u * (q[b + axis] - q[a + axis]) + v * (q[c + axis] - q[a + axis])); } }
  for (let k = 0; k < w * h; k++) if (H[k] >= L[k]) cells++;
  // Something thinner than a cell still has to count for something.
  if (cells < 4) { for (const { w: q } of pts) for (let i = 0; i < q.length; i += 3) dab(Math.floor((q[i + B] - from[B]) / g) - x, Math.floor((q[i + C] - from[C]) / g) - y, q[i + axis]); cells = 0; for (let k = 0; k < w * h; k++) if (H[k] >= L[k]) cells++; }
  return { x, y, w, h, lo: L, hi: H, cells };
}
