// Which shapes touch, where, how far apart they are, and how far one can go before it meets another: the page's side of engine/src/touch.rs. Lengths in mm.
import type { Shape } from "../geometry";
import { Engine, type Mat, type Vec } from "./engine";

/** One shape as the engine knows it: a tree of boxes over its triangles, kept there. */
export type Tree = { of: Shape; /** How many triangles. */ size: number; /** The box round it: its middle, then half its size. */ box: number[]; volume: number; skin: number; /** A point on each separate piece. */ seeds: Vec[]; kept: Kept };
type Kept = { e: Engine; /** Where it is in the engine, or 0 if it isn't there now. */ id: number; bytes: number; used: number };
/** One or more shapes, and where they stand. */
export type Placed = { trees: Tree[]; R: Mat; t: Vec };
/** One flat place where two parts lie against each other, in mm, where the thing stands. */
export type Spot = { at: Vec; /** Which way the first part faces there. */ n: Vec; area: number; /** Two directions in it, and how far it reaches along each. */ u: Vec; v: Vec; hu: number; hv: number };
/** Two bodies out of a list, and a length for these two: how far to look. */
export type Pair = [a: number, c: number, most: number];

const had = new WeakMap<Shape, Tree>(), all = new Set<Kept>(), /** The engine keeps this many bytes of trees. Past that, those used longest ago go, and are sent again if they're needed. */ ROOM = 96e6; let bytes = 0, turn = 0;
const drop = (k: Kept) => { if (k.id) { k.e.x.touch_free(k.id); k.id = 0; bytes -= k.bytes; all.delete(k); } }, gone = typeof FinalizationRegistry === "undefined" ? undefined : new FinalizationRegistry<Kept>(drop);
const here = (): Engine => { const e = Engine.now; if (!e) throw new Error("The physics engine isn't loaded yet, so nothing can be measured against anything else."); return e; };
/** Where a shape is in the engine. It's sent if it isn't there. */
const idOf = (t: Pick<Tree, "of" | "kept">, e: Engine): number => {
  const k = t.kept; k.used = turn; if (k.id && k.e === e) return k.id; drop(k); const { positions: P, triangles: T } = t.of; k.e = e; k.id = e.lend([P instanceof Float32Array ? P : Float32Array.from(P), T instanceof Uint32Array ? T : Uint32Array.from(T)], (p, q) => e.x.touch_new(p, P.length, q, T.length) as number); if (!k.id) throw new Error(e.why());
  /* about what it takes up there */ k.bytes = P.length * 8 + T.length * 52; bytes += k.bytes; all.add(k); if (bytes > ROOM) for (const o of [...all].sort((a, b) => a.used - b.used)) { if (o.used === turn || bytes < ROOM * 0.7) break; drop(o); } return k.id;
};
/** Works out a shape's tree. The same shape is only ever done once. */
export function treeOf(of: Shape): Tree {
  const was = had.get(of); if (was) return was; const e = here(), kept: Kept = { e, id: 0, bytes: 0, used: 0 }; turn++; const id = idOf({ of, kept }, e), o = e.guard(() => e.out(e.x.touch_about(id))), t: Tree = { of, size: of.triangles.length / 3, box: [...o.subarray(0, 6)], volume: o[6], skin: o[7], seeds: Array.from({ length: (o.length - 8) / 3 }, (_, i) => [o[8 + i * 3], o[9 + i * 3], o[10 + i * 3]] as Vec), kept };
  had.set(of, t); gone?.register(t, kept); return t;
}
/** Lets go of a shape's tree now, for whoever makes a great many. Asked about again, it's sent again. */
export const forget = (of: Shape) => { const t = had.get(of); if (t) drop(t.kept); };

/** Bodies, and whatever else, as one list for the engine. */
const listed = (e: Engine, lots: Placed[][], ...rest: ArrayLike<number>[]): Float64Array => {
  let n = 0; for (const l of lots) { n++; for (const b of l) n += 13 + b.trees.length; } for (const r of rest) n += r.length; const o = new Float64Array(n); let i = 0;
  for (const l of lots) { o[i++] = l.length; for (const b of l) { o.set(b.R, i); o.set(b.t, i + 9); i += 12; o[i++] = b.trees.length; for (const t of b.trees) o[i++] = idOf(t, e); } } for (const r of rest) { o.set(r, i); i += r.length; } return o;
}, paired = (l: Pair[]) => { const o = new Float64Array(1 + l.length * 3); o[0] = l.length; l.forEach((p, i) => o.set(p, 1 + i * 3)); return o; };

/** Round a joint's own axis two parts are meant to touch: a shaft in its hub, a screw in a horn. Nothing closer to the line than `r` counts. */
export type Hub = { at: Vec; u: Vec; r: number };
const NONE = [0, 0, 0, 0, 0, 0, 0] as const, around = (h?: Hub) => (h ? ([h.r, ...h.at, ...h.u] as const) : NONE);
/** The gap between two shapes in mm, looking no further than `most`: beyond that it's infinity. R and t put the first shape into the second's measurements. It stops looking once it's down to `enough`. Shapes inside one another still have a gap between their skins: `sunk` sees those. */
export function gapOf(a: Tree, c: Tree, R: Mat, t: Vec, most: number, enough = 0, hub?: Hub): number { const e = here(); turn++; const p = idOf(a, e), q = idOf(c, e), g = e.guard(() => e.x.touch_gap(p, q, ...R, ...t, most, enough, ...around(hub)) as number); return g < 0 ? Infinity : g; }
/** Is one shape inside the other, or a separate piece of it? */
export function sunk(a: Tree, c: Tree, R: Mat, t: Vec, hub?: Hub): boolean { const e = here(); turn++; const p = idOf(a, e), q = idOf(c, e); return e.guard(() => e.x.touch_sunk(p, q, ...R, ...t, ...around(hub)) as number) > 0; }
/** Is a point inside a shape's material? */
export function inside(c: Tree, x: number, y: number, z: number): boolean { const e = here(); turn++; const p = idOf(c, e); return e.guard(() => e.x.touch_inside(p, x, y, z) as number) > 0; }

/** A shape as a joint sees it: a point on the joint's line, the way that runs and a way square to it, in the shape's own measurements. */
export type Seen = { of: Tree; at: Vec; u: Vec; v: Vec; slide: boolean };
/** Could two shapes ever touch, however far one of them turns about the pin or slides along it? No is certain. Nothing within `hub` of the pin counts. The first can be moved over a little to begin with: `up` the pin and `out` from it, or square to the slide. */
export function ever(a: Seen, c: Seen, hub = 0, up = 0, out = 0): boolean { const e = here(); turn++; const p = idOf(a.of, e), q = idOf(c.of, e); return e.lend([Float64Array.of(...a.at, ...a.u, ...a.v, ...c.at, ...c.u, ...c.v, a.slide ? 1 : 0, hub, up, out)], (l) => e.x.touch_ever(p, q, l) as number) > 0; }

/** The gap for each of these pairs, in mm, or infinity if it's more than that pair's own length. Bodies that share space have none. It may stop once it's down to `enough`. */
export function gaps(list: Placed[], pairs: Pair[], enough = 0): number[] { if (!pairs.length) return []; const e = here(); turn++; const l = listed(e, [list], paired(pairs)), o = e.lend([l], (p) => e.out(e.x.touch_gaps(p, l.length, enough))); return pairs.map((_, i) => (o[i + 1] < 0 ? Infinity : o[i + 1])); }
/** For each of these pairs: could they share any space? No is certain. Yes means their skins touch or cross, or one is inside the other. */
export function touching(list: Placed[], pairs: Pair[] | [number, number][]): boolean[] { if (!pairs.length) return []; const e = here(); turn++; const l = listed(e, [list], paired(pairs.map(([a, c]) => [a, c, 0]))), o = e.lend([l], (p) => e.out(e.x.touch_meets(p, l.length))); return pairs.map((_, i) => o[i + 1] > 0); }
/** For each of these pairs: every place they lie face to face, no further apart than that pair's own length, the biggest first, and what those come to in mm². `gap` is only looked for if that's no more than `least`: otherwise it's 0. Infinity means they're further apart. */
export function facing(list: Placed[], pairs: Pair[], least = 1): { spots: Spot[]; area: number; gap: number }[] {
  if (!pairs.length) return []; const e = here(); turn++; const l = listed(e, [list], paired(pairs)), o = e.lend([l], (p) => e.out(e.x.touch_facing(p, l.length, least))); let i = 1; const v = (): Vec => [o[i++], o[i++], o[i++]];
  return pairs.map(() => { const gap = o[i++], n = o[i++], spots: Spot[] = []; let area = 0; for (let k = 0; k < n; k++) { const s = { at: v(), n: v(), area: o[i++], u: v(), v: v(), hu: o[i++], hv: o[i++] }; area += s.area; spots.push(s); } return { spots, area, gap: gap < 0 ? Infinity : gap }; });
}
/** Moves a group along each of these ways in turn (each one long), no further than `most`, until one of it is `near` mm from one of the rest. Back comes the shortest way, how far that is, and which two meet, or nothing if none ever do. A later way only wins if it's shorter than `share` of the best so far, less `by`. */
export function reach(group: Placed[], rest: Placed[], ways: Vec[], most: number, o: { near?: number; share?: number; by?: number } = {}): { way: number; far: number; a: number; c: number } | null {
  if (!group.length || !rest.length || !ways.length) return null; const e = here(); turn++; const l = listed(e, [group, rest], [ways.length], ways.flat()), r = e.lend([l], (p) => e.out(e.x.touch_reach(p, l.length, most, o.near ?? 0.25, o.share ?? 1, o.by ?? 0))); return r[0] < 0 ? null : { way: r[0], far: r[1], a: r[2], c: r[3] };
}
