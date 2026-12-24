// Taking one thing out, the battery say, without taking the whole of it to pieces: which way it comes, what has to come off first, and the slide out and back in. Which way things come off is `apart`'s answer. This looks at what's really in the way.
import * as THREE from "three";
import type { Shape } from "../geometry";
import { add, cross, dot, euler, len, mul, sub, times, turned, unit, type Vec } from "../sim/engine";
import { apart, gone, holding, isSet, lumps, type Go, type Loose } from "./apart";
import { SCREWS } from "./fasten";
import type { Built, Item } from "./model";

/** One thing on its way out: how far in the room's own directions, mm, and its turn. The first go at 0. */
export type Trip = { item: number; /** Which piece of a set of screws. */ one?: number; by: Vec; turn: number };
const PACK = /^(lipo|liion|life-|nimh|battery|batt-(?!socket|dock|board|plug|cap|lid))/, CASE = /^batt-(?!socket|dock)/, STUCK = /\b(glue[ds]?|gluing|cement|rivets?|nails?|sewn|stitch\w*|weld\w*|solder\w*|silicone|mortar|epoxy)\b/i, ROUND = /^(strap|cable-tie|band|buckle)/, SCREWED = /\b(screws?|bolts?|bolted|screwed)\b/i;
/** What people lift off or pull out when they use a thing. Words that start one of these names but mean something else are kept out: a lid's own frame, a drawer's front. The second says whether it still counts when screws hold it. */
/** What closes a way in. */ const DOOR = /^((.+-)?lid|hatch|canopy|cover)(-\d+)?$/;
const LIFTS: [RegExp, boolean][] = [[/^(tray|basket|bin|crumb-tray|drip-tray)(-\d+)?$/, false], [/^((.+-)?lid|hatch|canopy|cover)(-\d+)?$/, true], [/^(stopper|cork|cap)(-\d+)?$/, false], [/^(cartridge|filter|insert-tea-light|sd-card)/, false]];
const plain = (n: string) => n.split(/[,:;(]/)[0].trim();
const near = (a: Vec, b: Vec) => len(sub(a, b)) < 0.01;
/** A battery's own case with everything in it, and the same for one that's bare: just itself. */
function whole(b: Built, i: number): number[] {
  const { items } = b.m, it = items[i]; if (!PACK.test(it.type)) return [i]; const mid = (n: number) => boxOf(b, [n]), me = mid(i), cases = items.flatMap((x, n) => (x.type === "batt-case" && x.link === it.link ? [n] : [])), mine = cases.find((n) => { const q = mid(n), c = mul(add(me.lo, me.hi), 0.5); return n === i || c.every((v, k) => v > q.lo[k] - 1 && v < q.hi[k] + 1); }); if (mine === undefined) return [i];
  const q = mid(mine); return items.flatMap((x, n) => { if (n === mine || n === i) return [n]; if (x.link !== it.link || !(CASE.test(x.type) || PACK.test(x.type))) return []; const o = mid(n), c = mul(add(o.lo, o.hi), 0.5); return c.every((v, k) => v > q.lo[k] - 12 && v < q.hi[k] + 12) ? [n] : []; });
}
/** What somebody would take out of it in ordinary use, batteries first. Things that are glued in, turn on a hinge or belong to the owner aren't on the list, and nor are screws. */
export function outable(b: Built): { key: string; name: string }[] {
  const { items, links, packs } = b.m, seen = new Set<number>(), out: { i: number; rank: number; name: string }[] = [], still = (it: Item) => { for (let l = it.link; l >= 0; l = links[l].parent) if (links[l].joint === "hinge" || links[l].joint === "slide") return false; return true; };
  items.forEach((it, i) => { if (it.own || seen.has(i) || !(PACK.test(it.type) || packs.some((p) => p.name === it.name))) return; const all = whole(b, i); all.forEach((n) => seen.add(n)); out.push({ i, rank: 0, name: "Battery" }); });
  items.forEach((it, i) => { if (it.own || seen.has(i) || SCREWS.test(it.type) || !still(it)) return; const k = LIFTS.findIndex(([re]) => re.test(it.type)); if (k < 0 || STUCK.test(it.fix ?? "") || (!LIFTS[k][1] && SCREWED.test(it.fix ?? ""))) return; out.push({ i, rank: k + 1, name: plain(it.name) }); });
  // Half a rocket's nose, a shelf the wiring lives on, or one of a row of corks on a string, isn't something people open.
  const kinds = (o: { i: number; rank: number }) => out.filter((x) => x.rank && items[x.i].type === items[o.i].type).length; for (let n = out.length - 1; n >= 0; n--) if (out[n].rank && (/^half\b|\bshelf\b/i.test(out[n].name) || kinds(out[n]) > 4)) out[n].rank = -1; for (let n = out.length - 1; n >= 0; n--) if (out[n].rank < 0) out.splice(n, 1);
  out.sort((p, q) => p.rank - q.rank || p.i - q.i); const many = new Map<string, number>(), so = new Map<string, number>(); for (const o of out) many.set(o.name, (many.get(o.name) ?? 0) + 1); return out.map(({ i, name }) => { const n = (so.get(name) ?? 0) + 1; so.set(name, n); return { key: items[i].key, name: many.get(name)! > 1 ? `${name} ${n}` : name }; });
}

const PTS = new WeakMap<Shape, Map<string, Float32Array>>();
/** A shape's points where they are in the machine at rest, mm. */
function pointsOf(b: Built, i: number, s: Shape): Float32Array {
  const it = b.m.items[i]; let m = PTS.get(s); if (!m) PTS.set(s, (m = new Map())); const l = b.rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)), id = `${R.map((v) => v.toFixed(5))} ${t.map((v) => v.toFixed(3))}`, had = m.get(id); if (had) return had;
  const p = s.positions, w = new Float32Array(p.length); for (let j = 0; j < p.length; j += 3) for (let k = 0; k < 3; k++) w[j + k] = R[k * 3] * p[j] + R[k * 3 + 1] * p[j + 1] + R[k * 3 + 2] * p[j + 2] + t[k]; m.set(id, w); return w;
}
type Box = { lo: Vec; hi: Vec };
const grown = (o: Box, w: Float32Array) => { for (let j = 0; j < w.length; j++) { const k = j % 3; if (w[j] < o.lo[k]) o.lo[k] = w[j]; if (w[j] > o.hi[k]) o.hi[k] = w[j]; } return o; };
const boxOf = (b: Built, ids: number[]): Box => { const o: Box = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }; for (const i of ids) for (const s of b.shapes[i]) grown(o, pointsOf(b, i, s)); return o; };
const touching = (p: Box, q: Box, gap: number) => p.lo.every((v, k) => v < q.hi[k] + gap && p.hi[k] > q.lo[k] - gap);
/** How far a box reaches along a line, from its low end to its high end. */
const span = ({ lo, hi }: Box, d: Vec): [number, number] => { let a = 0, z = 0; d.forEach((v, k) => { a += v * (v > 0 ? lo[k] : hi[k]); z += v * (v > 0 ? hi[k] : lo[k]); }); return [a, z]; };

/** What has to happen for these to come out, by their keys, in the order it happens. */
export function wayOut(b: Built, keys: string[]): Trip[] {
  const { items } = b.m, { loose } = apart(b), of = items.map((): Loose[] => []); for (const l of loose) if (!l.poured) of[l.item].push(l); const high = (b.hi[2] - b.lo[2]) * 0.4, /* Everything else comes off the biggest part, and now and then that's a cover. Then it's the cover that lifts. */ steps = (i: number): Go[] => { const l = of[i][0]?.moves ?? []; return l.length || !of[i].length || !DOOR.test(items[i].type) ? l : [{ by: [0, 0, high], from: 0 }]; }, first = (i: number): Vec | null => { const g = steps(i)[0]; return g && len(g.by) > 0.01 ? unit(g.by) : null; };
  const busy = new Set<number>(), put = new Map<string, Trip>(), box = items.map((_, i) => (b.shapes[i].length ? boxOf(b, [i]) : null)), big = len(sub(b.hi, b.lo)) || 1, gone_ = new Map<number, Trip[]>(), add_ = (t: Trip) => { const id = `${t.item} ${t.one ?? ""}`; if (put.has(id)) return; put.set(id, t); const l = gone_.get(t.item); if (l) l.push(t); else gone_.set(t.item, [t]); };
  /** Whatever sits on these goes along with them: its own way out ends with theirs, and it's no bigger than they are. */
  const riders = (ids: number[]): number[] => { const me = boxOf(b, ids), long = Math.max(...sub(me.hi, me.lo)), fits = (o: Box) => Math.max(...sub(o.hi, o.lo)) < long * 1.2 && mul(add(o.lo, o.hi), 0.5).every((v, k) => v > me.lo[k] - long * 0.3 && v < me.hi[k] + long * 0.3), all = [...ids], M = ids.map(steps).filter((m) => m.length); for (let q = 0; q < all.length; q++) { const at = box[all[q]]; if (at) items.forEach((_, i) => { const mine = steps(i); if (SCREWS.test(items[i].type) || all.includes(i) || !box[i] || !touching(box[i]!, at, 2) || !fits(box[i]!)) return; if (M.some((m) => mine.length > m.length && m.every((g, k) => near(g.by, mine[mine.length - m.length + k].by)))) all.push(i); }); } return all; };
  const around = (i: number, o: Box) => !DOOR.test(items[i].type) && o.lo.every((v, k) => v > box[i]!.lo[k] - 1 && o.hi[k] < box[i]!.hi[k] + 1);
  /** Which other parts something would run into on its way, looking along the way it goes, square by square. A brush at the rim doesn't count, and nor does a bit of the body all round it when there's a lid or a hatch that way: that's what the hatch is for. */
  const seen = new Map<string, number[]>(), blocks = (ids: number[], d: Vec): number[] => { const id = `${ids} ${d.map((v) => v.toFixed(3))}`; let l = seen.get(id); if (!l) seen.set(id, (l = inWay(ids, d))); return l.filter((i) => !busy.has(i)); };
  const inWay = (ids: number[], d: Vec): number[] => {
    const u = unit(cross(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d)), v = cross(d, u), mine = boxOf(b, ids), [u0, u1] = span(mine, u), [v0, v1] = span(mine, v), [w0] = span(mine, d), N = 56, g = Math.max(0.3, Math.max(u1 - u0, v1 - v0) / N), W = Math.ceil((u1 - u0) / g) + 1, H = Math.ceil((v1 - v0) / g) + 1, slack = Math.max(g * 0.6, 0.6);
    const lay = (i: number, map: Float32Array, low: boolean) => { for (const s of b.shapes[i]) { const w = pointsOf(b, i, s), t = s.triangles, P = new Float32Array(w.length); for (let j = 0; j < w.length; j += 3) { const x = w[j], y = w[j + 1], z = w[j + 2]; P[j] = (x * u[0] + y * u[1] + z * u[2] - u0) / g; P[j + 1] = (x * v[0] + y * v[1] + z * v[2] - v0) / g; P[j + 2] = x * d[0] + y * d[1] + z * d[2]; }
      for (let j = 0; j < t.length; j += 3) { const a = t[j] * 3, c = t[j + 1] * 3, e = t[j + 2] * 3, ax = P[a], ay = P[a + 1], cx = P[c], cy = P[c + 1], ex = P[e], ey = P[e + 1], area = (cx - ax) * (ey - ay) - (ex - ax) * (cy - ay); if (Math.abs(area) < 1e-9) continue; const x1 = Math.min(W - 1, Math.floor(Math.max(ax, cx, ex) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, cy, ey) - 0.5));
        for (let y = Math.max(0, Math.ceil(Math.min(ay, cy, ey) - 0.5)); y <= y1; y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, cx, ex) - 0.5)); x <= x1; x++) { const X = x + 0.5, Y = y + 0.5, p = ((X - ax) * (ey - ay) - (ex - ax) * (Y - ay)) / area, q = ((cx - ax) * (Y - ay) - (X - ax) * (cy - ay)) / area; if (p < -1e-9 || q < -1e-9 || p + q > 1 + 1e-9) continue; const z = P[a + 2] + p * (P[c + 2] - P[a + 2]) + q * (P[e + 2] - P[a + 2]), k = y * W + x; if (low ? z < map[k] : z > map[k]) map[k] = z; } } } };
    const own = new Float32Array(W * H).fill(Infinity); for (const i of ids) lay(i, own, true); let cells = 0; for (const z of own) if (z < Infinity) cells++; if (!cells) return []; const most = new Set<number>();
    return items.flatMap((x, i) => { const o = box[i]; if (!o || ids.includes(i) || SCREWS.test(x.type) || x.soft || !of[i].length) return []; const [a, c] = span(o, u), [p, q] = span(o, v), [, far] = span(o, d); if (c < u0 || a > u1 || q < v0 || p > v1 || far < w0 + slack) return []; const map = new Float32Array(W * H).fill(-Infinity); lay(i, map, false); let hit = 0; for (let k = 0; k < map.length; k++) if (own[k] < Infinity && map[k] > own[k] + slack) hit++; if (hit > cells * 0.35) most.add(i); return hit > cells * 0.08 ? [i] : []; }).filter((i, _, l) => most.has(i) || !l.some((q) => DOOR.test(items[q].type)) || !around(i, mine));
  };
  /** Which parts each screw goes into. */
  const holds = new Map<Loose, number[]>(), into = (s: number, l: Loose): number[] => { const had = holds.get(l); if (had) return had; const own: Box = isSet(b, s) && l.one !== undefined ? grown({ lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }, pointsOf(b, s, lumps(b.shapes[s][0])[l.one])) : box[s]!, all = (items[s].through ?? items.map((_, i) => i)).filter((i) => { if (SCREWS.test(items[i].type) || !box[i] || !touching(own, box[i]!, 0.5)) return false; let n = 0; for (const q of b.shapes[i]) { const w = pointsOf(b, i, q); for (let j = 0; j < w.length && n < 4; j += 3) if (w[j] > own.lo[0] - 1 && w[j] < own.hi[0] + 1 && w[j + 1] > own.lo[1] - 1 && w[j + 1] < own.hi[1] + 1 && w[j + 2] > own.lo[2] - 1 && w[j + 2] < own.hi[2] + 1) n++; } return n > 3; }); holds.set(l, all); return all; };
  const screws = (ids: number[]) => items.flatMap((x, s) => (SCREWS.test(x.type) && box[s] && of[s].length ? of[s].map((l) => ({ l, in: into(s, l) })).filter((q) => q.in.some((i) => ids.includes(i))) : [])), free = (l: Loose) => !put.has(`${l.item} ${l.one ?? ""}`);
  /** Undoes the screws that hold these. One that comes out the way they go would be in front of them, so it goes along, a little ahead. The others go first. Says whose turn it is after. */
  const undo = (ids: number[], d: Vec, by: Vec, turn: number): number => { let next = turn; const along: Loose[] = []; for (const { l: p, in: q } of screws(ids)) { if (!free(p)) continue; /* One that holds only these to each other stays with them, and so does a brass thread pressed into them. */ const set = items[p.item].type.startsWith("insert"); if (set ? !ids.includes(q[0]) : q.every((i) => ids.includes(i))) { add_({ item: p.item, one: p.one, by, turn }); along.push(p); continue; } if (set) continue; const own = p.moves[0]?.by ?? [0, 0, 0], same = dot(unit(own), d) > 0.7; add_({ item: p.item, one: p.one, by: same ? add(by, own) : own, turn }); if (!same) next = turn + 1; } for (const p of along) for (const t of gone_.get(p.item) ?? []) if (t.one === p.one) t.turn = next; return next; };
  /** Gets something that's in the way off by its usual way, after whatever is in its own way. Says which turn it had. */
  const shift = (ids: number[], deep: number): number => { if (ROUND.test(items[ids[0]].type)) { for (const l of of[ids[0]]) add_({ item: ids[0], one: l.one, by: gone(l.moves, 1), turn: 0 }); return 0; } const all = riders(ids), way = first(ids[0]); for (const i of all) busy.add(i); let turn = 0; const by = gone(steps(ids[0]), 1); if (way && deep < 12) { turn = clear(all, way, deep); turn = undo(all, way, by, turn); } for (const i of all) busy.delete(i); for (const i of all) for (const l of of[i]) add_({ item: i, one: l.one, by, turn }); return turn; };
  const clear = (ids: number[], d: Vec, deep: number): number => { let turn = 0; const l = blocks(ids, d).filter((i) => first(i)).sort((p, q) => steps(p).length - steps(q).length), straps = l.filter((i) => ROUND.test(items[i].type)); for (const i of l) if (!straps.includes(i)) turn = Math.max(turn, (gone_.has(i) ? Math.max(...gone_.get(i)!.map((t) => t.turn)) : shift([i], deep + 1)) + 1);
    // A strap goes round what it holds, so it's undone last, once there's room to get at it.
    for (const i of straps) if (!gone_.has(i)) { shift([i], deep); for (const t of gone_.get(i) ?? []) t.turn = turn; turn++; } return turn; };
  for (const key of keys) {
    const i = items.findIndex((x) => x.key === key); if (i < 0 || !of[i].length || gone_.has(i)) continue; if (SCREWS.test(items[i].type)) { for (const l of of[i]) add_({ item: i, one: l.one, by: l.moves[0]?.by ?? [0, 0, 0], turn: 0 }); continue; }
    const mine = whole(b, i), all = riders(mine), votes: { d: Vec; n: number }[] = []; for (const q of mine) { const d = first(q); if (!d) continue; const v = votes.find((x) => dot(x.d, d) > 0.97); if (v) v.n++; else votes.push({ d, n: 1 }); } votes.sort((p, q) => q.n - p.n);
    // The way it's drawn coming off, unless it's walled in that way, or there's a way with nothing in it at all. Straight down is into the table.
    const L = b.rest[items[i].link].turn, sides = [0, 1, 2].flatMap((k): Vec[] => [1, -1].map((s) => [L[k] * s, L[k + 3] * s, L[k + 6] * s] as Vec)).filter((d) => d[2] > -0.7), me = boxOf(b, all), down = (d: Vec) => d[2] < -0.7 && me.lo[2] - (me.hi[2] - me.lo[2]) * 1.6 < b.lo[2],
      /** How many parts have to come off first, found by trying it. Pulling the body itself off is the last thing anybody would do. */ cost = (d: Vec) => { const l = blocks(all, d); if (down(d) || l.some((q) => !first(q))) return Infinity; const had = new Set(put.keys()); clear(all, d, 0); let n = 0; for (const [id, t] of [...put]) if (!had.has(id)) { put.delete(id); gone_.set(t.item, gone_.get(t.item)!.filter((q) => q !== t)); if (!gone_.get(t.item)!.length) gone_.delete(t.item); if (!SCREWS.test(items[t.item].type)) n += around(t.item, me) ? 40 : 1; } return n; }, up = votes[0]?.d ?? [0, 0, 1], upN = cost(up), best = sides.map((d) => ({ d, n: cost(d) })).sort((p, q) => p.n - q.n || q.d[2] - p.d[2])[0], least = Math.min(upN, best.n),
      // Shut in on every side, but there's a hatch: it's tilted out through that, which no straight line can show. So the hatch comes off, and it goes the same way.
      door = least < 40 || mine.some((q) => DOOR.test(items[q].type)) ? undefined : items.flatMap((x, n) => (DOOR.test(x.type) && x.link === items[i].link && box[n] && first(n) ? [n] : [])).sort((p, q) => [p, q].map((n) => len(sub(add(box[n]!.lo, box[n]!.hi), add(me.lo, me.hi)))).reduce((a, c) => a - c))[0],
      d = door !== undefined ? first(door)! : upN <= best.n * 1.5 || best.n === Infinity ? up : best.d;
    let turn = door !== undefined ? shift([door], 1) + 1 : clear(all, d, 0);
    // Far enough to be clear of everything it was among, and of whatever has gone that way before it.
    const [from, to] = span(me, d), u = unit(cross(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d)), v = cross(d, u), [u0, u1] = span(me, u), [v0, v1] = span(me, v), gap = big * 0.045; let need = (to - from) * 0.6; items.forEach((_, n) => { const o = box[n]; if (!o || all.includes(n) || gone_.has(n)) return; const [a, c] = span(o, u), [p, q] = span(o, v), [low, top] = span(o, d); if (c > u0 + 0.5 && a < u1 - 0.5 && q > v0 + 0.5 && p < v1 - 0.5 && low < to + gap) need = Math.max(need, top - from); }); need = Math.min(need + gap, big * 1.3); turn = undo(all, d, mul(d, need), turn);
    // A strap comes off just ahead of what it held, and no further than whatever came off before it.
    for (const [n, l] of gone_) if (ROUND.test(items[n].type) && box[n] && touching(box[n]!, me, 2)) for (const t of l) if (t.turn === turn - 1) t.by = mul(d, need + gap * 0.5);
    let more = 0; for (const [n, l] of gone_) for (const t of l) { if (t.turn >= turn || SCREWS.test(items[n].type) || dot(unit(t.by), d) < 0.9) continue; const [low] = span(box[n]!, d); more = Math.max(more, to + need + gap - (low + dot(t.by, d))); } if (more > 0) for (const l of gone_.values()) for (const t of l) if (len(t.by) > 0.01 && dot(unit(t.by), d) > 0.9 && t.turn < turn) t.by = add(t.by, mul(d, more));
    for (const q of all) for (const l of of[q]) add_({ item: q, one: l.one, by: mul(d, need), turn });
  }
  return [...put.values()].filter((t) => len(t.by) > 0.01).sort((p, q) => p.turn - q.turn);
}

// ---- on the screen ----
type Held = { group: THREE.Group; home: THREE.Matrix4 };
type Going = { o: THREE.Object3D; home: THREE.Matrix4; by: THREE.Vector3; turn: number; now: number; set: THREE.Vector3 };
/** Seconds each turn takes, and how long after one the next sets off. */ const TAKES = 0.42, AFTER = 0.2;
/** Things sliding out and back in. Everything is put where it belongs as a share of its way, so stopping half way and turning back is smooth. */
export class Outing {
  private going = new Map<THREE.Object3D, Going>(); private out = new Set<THREE.Object3D>(); private clock = 0; private last = 0; private moving = false; private m = new THREE.Matrix4(); private on?: (number | undefined)[]; /** What's out, and how far. */ trips: Trip[] = [];
  constructor(private b: Built, private parts: Map<string, Held>, private screens: { name: string; mesh: THREE.Mesh }[], private still: boolean) {}
  /** Which parts should be out from now on. Gives back the keys of everything that has to move for it. */
  want(keys: string[] | null): string[] {
    const { items, screens } = this.b.m, trips = keys?.length ? wayOut(this.b, keys) : [], back = (R: THREE.Matrix3, by: Vec) => new THREE.Vector3(...by).applyMatrix3(R); this.trips = trips; this.out.clear(); this.on ??= holding(this.b);
    const go = (o: THREE.Object3D, home: THREE.Matrix4, by: THREE.Vector3, turn: number) => { const had = this.going.get(o); if (had) { if (had.now < 1e-4) had.by.copy(by); else if (had.by.distanceTo(by) > 0.01) had.by.copy(by); had.turn = turn; } else this.going.set(o, { o, home, by, turn, now: 0, set: new THREE.Vector3() }); this.out.add(o); };
    for (const t of trips) { const it = items[t.item], p = this.parts.get(it.key); if (!p) continue; const link = new THREE.Matrix3().set(...this.b.rest[it.link].turn), one = t.one !== undefined, R = (one ? link.clone().multiply(new THREE.Matrix3().set(...euler(it.turn))) : link).transpose(), o = one ? p.group.children[t.one!] : p.group; if (o) go(o, one ? new THREE.Matrix4() : p.home, back(R, t.by), t.turn);
      this.on.forEach((i, n) => { if (i !== t.item || one) return; const s = this.screens.find((x) => x.name === screens[n].name)?.mesh; if (!s) return; const R2 = new THREE.Matrix3().set(...this.b.rest[screens[n].link].turn).transpose(); const q = screens[n], [a, c, d, e, f, h, i2, j, k] = euler(q.turn); go(s, new THREE.Matrix4().set(a, c, d, q.at[0] / 1000, e, f, h, q.at[1] / 1000, i2, j, k, q.at[2] / 1000, 0, 0, 0, 1), back(R2, t.by).divideScalar(1000), t.turn); }); }
    this.last = Math.max(0, ...[...this.going.values()].map((g) => g.turn)); this.clock = 0; this.moving = this.going.size > 0; return [...new Set(trips.map((t) => items[t.item].key))];
  }
  /** Moves everything on. Says whether anything on the screen has changed. With `drop`, somebody else is moving the parts now, so it lets go of them. */
  step(dt: number, drop = false): boolean {
    if (!this.going.size) return false; if (drop) { this.going.clear(); this.out.clear(); this.moving = false; return false; } let changed = false; if (this.moving) { this.clock += dt; this.moving = false; for (const g of this.going.values()) { const out = this.out.has(g.o), wait = (out ? g.turn : this.last - g.turn) * AFTER, to = out ? 1 : 0; if (g.now === to) continue; if (this.still) g.now = to; else if (this.clock >= wait) g.now = out ? Math.min(1, g.now + dt / TAKES) : Math.max(0, g.now - dt / TAKES); if (g.now !== to) this.moving = true; } }
    for (const g of [...this.going.values()]) { const t = g.now, k = t * t * (3 - 2 * t), e = g.o.matrix.elements, h = g.home.elements, x = h[12] + g.by.x * k, y = h[13] + g.by.y * k, z = h[14] + g.by.z * k; /* A picture taken of the whole of it puts everything back, so it's looked at every time. */ if (e[12] !== x || e[13] !== y || e[14] !== z) { this.m.copy(g.home).setPosition(x, y, z); g.o.matrixAutoUpdate = false; g.o.matrix.copy(this.m); g.o.matrixWorldNeedsUpdate = true; changed = true; } if (!t && !this.out.has(g.o)) this.going.delete(g.o); } return changed || this.moving;
  }
  /** Puts everything where it belongs for a moment. The next `step` has it out again. */
  rest() { for (const g of this.going.values()) { g.o.matrix.copy(g.home); g.o.matrixWorldNeedsUpdate = true; } }
  /** Puts everything back at once. */
  back() { this.rest(); this.going.clear(); this.out.clear(); this.moving = false; }
}
