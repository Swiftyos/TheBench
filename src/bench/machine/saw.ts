// Saws a machine open, to see what's inside. A part's surface is closed, so a flat cut through it leaves closed loops, and filling those in gives the sawn face.
import { Earcut } from "three/src/extras/Earcut.js";
import type { Shape } from "../geometry";
import { cross, dot, euler, times, turned, unit, unturned, type Mat, type Vec } from "../sim/engine";
import type { Built } from "./model";
import { tint } from "./screens";

/** A flat cut. Whatever is further along `n` than `d` goes. */
export type Cut = { n: Vec; d: number };
export type Sawn = { /** What's left, without the new face. */ rest: Shape; /** The new face, looking the way the cut does. Null where the saw misses. */ face: Shape | null; /** Its outline: pairs of points. */ rim: Float32Array; /** How deep its loops go inside each other: 1 is solid, 2 is hollow, 3 has something in the hollow. */ deep: number };
const NONE: Shape = { positions: new Float32Array(0), triangles: new Uint32Array(0) }, NO_RIM = new Float32Array(0);
/** Cuts one shape. With `only`, just the face is worked out, for when something else hides the half that goes. */
export function saw(s: Shape, { n, d }: Cut, only = false): Sawn {
  const { positions: p, triangles: t } = s, V = p.length / 3, off = new Uint8Array(V); let gone = 0; for (let i = 0; i < V; i++) if (n[0] * p[i * 3] + n[1] * p[i * 3 + 1] + n[2] * p[i * 3 + 2] > d) { off[i] = 1; gone++; }
  if (!gone) return { rest: s, face: null, rim: NO_RIM, deep: 0 }; if (gone === V) return { rest: NONE, face: null, rim: NO_RIM, deep: 0 };
  // Every edge that crosses gets one new point, shared by the triangles on both sides of it. That's what makes the loops close.
  const made = new Map<number, number>(), pts: number[] = [], on = (a: number, b: number) => { const i = Math.min(a, b), j = Math.max(a, b), key = i * V + j; let q = made.get(key); if (q === undefined) { const x = i * 3, y = j * 3, u = n[0] * p[x] + n[1] * p[x + 1] + n[2] * p[x + 2] - d, v = n[0] * p[y] + n[1] * p[y + 1] + n[2] * p[y + 2] - d, k = u / (u - v || 1); q = pts.length / 3; pts.push(p[x] + (p[y] - p[x]) * k, p[x + 1] + (p[y + 1] - p[x + 1]) * k, p[x + 2] + (p[y + 2] - p[x + 2]) * k); made.set(key, q); } return q; };
  const next: number[] = [], kept: number[] = []; for (let i = 0; i < t.length; i += 3) {
    const a = t[i], b = t[i + 1], c = t[i + 2], k = off[a] + off[b] + off[c]; if (k === 3) continue; if (!k) { if (!only) kept.push(a, b, c); continue; }
    // Turned so that the odd one out comes first: x alone, then y and z on the other side of the cut.
    const [x, y, z] = off[a] !== off[b] && off[a] !== off[c] ? [a, b, c] : off[b] !== off[a] && off[b] !== off[c] ? [b, c, a] : [c, a, b], q = on(x, y), r = on(z, x); if (off[x]) { next[q] = r; if (!only) kept.push(V + q, y, z, V + q, z, V + r); } else { next[r] = q; if (!only) kept.push(x, V + q, V + r); }
  }
  const rest = only ? s : { positions: Float32Array.from({ length: p.length + pts.length }, (_, i) => (i < p.length ? p[i] : pts[i - p.length])), triangles: Uint32Array.from(kept) };
  // ---- the loops, seen from the side that went ----
  const u = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), v = cross(n, u), flat = Float64Array.from({ length: (pts.length / 3) * 2 }, (_, i) => { const o = (i >> 1) * 3, w = i & 1 ? v : u; return pts[o] * w[0] + pts[o + 1] * w[1] + pts[o + 2] * w[2]; }), been = new Uint8Array(pts.length / 3), loops: { l: number[]; area: number; box: number[] }[] = [], rim: number[] = [];
  for (let i = 0; i < been.length; i++) { if (been[i]) continue; const l: number[] = []; let q: number | undefined = i; while (q !== undefined && !been[q]) { been[q] = 1; l.push(q); q = next[q]; } if (q !== i || l.length < 3) continue; let area = 0; const box = [1e18, 1e18, -1e18, -1e18]; l.forEach((a, k) => { const b = l[(k + 1) % l.length], x = flat[a * 2], y = flat[a * 2 + 1]; area += x * flat[b * 2 + 1] - flat[b * 2] * y; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); rim.push(...pts.slice(a * 3, a * 3 + 3), ...pts.slice(b * 3, b * 3 + 3)); }); if (Math.abs(area) > 1e-9) loops.push({ l, area: area / 2, box }); }
  const within = (x: number, y: number, o: (typeof loops)[0]) => { if (x < o.box[0] || y < o.box[1] || x > o.box[2] || y > o.box[3]) return false; let is = false; for (let i = 0, j = o.l.length - 1; i < o.l.length; j = i++) { const a = o.l[i] * 2, b = o.l[j] * 2; if (flat[a + 1] > y !== flat[b + 1] > y && x < ((flat[b] - flat[a]) * (y - flat[a + 1])) / (flat[b + 1] - flat[a + 1]) + flat[a]) is = !is; } return is; };
  // Loops that run one way are outsides, and the others are holes. A hole belongs to the smallest outside round it.
  const outs = loops.filter((o) => o.area > 0).map((o) => ({ o, holes: [] as (typeof loops)[0][] })), tri: number[] = []; let deep = outs.length ? 1 : 0; for (const h of loops) if (h.area < 0) { const x = flat[h.l[0] * 2], y = flat[h.l[0] * 2 + 1]; let best: (typeof outs)[0] | undefined; for (const a of outs) if (a.o.area > -h.area && (!best || a.o.area < best.o.area) && within(x, y, a.o)) best = a; if (best) { best.holes.push(h); deep = Math.max(deep, 2); } }
  for (const { o } of outs) if (deep < 3 && outs.some((b) => b.holes.some((h) => -h.area > o.area && within(flat[o.l[0] * 2], flat[o.l[0] * 2 + 1], h)))) deep = 3;
  for (const { o, holes } of outs) { const all = [...o.l], at: number[] = []; for (const h of holes) { at.push(all.length); all.push(...h.l); } const xy = all.flatMap((q) => [flat[q * 2], flat[q * 2 + 1]]); for (const q of Earcut.triangulate(xy, at, 2)) tri.push(all[q]); }
  // The filler doesn't promise which way round its triangles go, so each is turned to face the way the cut does.
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i] * 2, tri[i + 1] * 2, tri[i + 2] * 2]; if ((flat[b] - flat[a]) * (flat[c + 1] - flat[a + 1]) - (flat[c] - flat[a]) * (flat[b + 1] - flat[a + 1]) < 0) [tri[i + 1], tri[i + 2]] = [tri[i + 2], tri[i + 1]]; }
  return { rest, face: tri.length ? { positions: Float32Array.from(pts), triangles: Uint32Array.from(tri) } : null, rim: Float32Array.from(rim), deep };
}
/** What's left, closed up again with its new face on. For cutting something that's only known by its surface. */
export function sawn(s: Shape, cut: Cut): Shape {
  const { rest, face } = saw(s, cut); if (!face) return rest; const P = rest.positions, T = rest.triangles, positions = new Float32Array(P.length + face.positions.length), triangles = new Uint32Array(T.length + face.triangles.length);
  positions.set(P); positions.set(face.positions, P.length); triangles.set(T); face.triangles.forEach((q, i) => { triangles[T.length + i] = q + P.length / 3; }); return { positions, triangles };
}
/** The same cut as a part sees it, given where the part is. Both in the same units. */
export const cutFor = ({ n, d }: Cut, turn: Mat, at: Vec): Cut => ({ n: unturned(turn, n), d: d - dot(n, at) });
/** Where a part is once the machine's put together. Millimetres, as it rests. */
export const placed = (b: Pick<Built, "m" | "rest">, i: number): { turn: Mat; at: Vec } => { const item = b.m.items[i], r = b.rest[item.link], m = turned(r.turn, item.at); return { turn: times(r.turn, euler(item.turn)), at: [r.at[0] + m[0], r.at[1] + m[1], r.at[2] + m[2]] }; };
/** The colour of a sawn face: the part's own, a little darker. Black goes lighter instead, or the cut wouldn't show. */
export const raw = (c: string): string => { const [r, g, b] = tint(c), dark = r * 0.3 + g * 0.6 + b * 0.1 < 0.24; return `#${[r, g, b].map((v) => Math.round(255 * (dark ? v * 0.6 + 0.17 : v * 0.76)).toString(16).padStart(2, "0")).join("")}`; };
/** A hair off the round number, so that the saw never runs along the face of a part. */
const HAIR = 0.0137;
/** A cut somebody has chosen: straight across one axis. It takes away the far end of that axis, or the near end when flipped. */
export type Way = { axis: 0 | 1 | 2; flip: boolean };
/** The best cut to see into a machine: straight down through it, along the way that shows the most, with the half nearer the eye taken off. `share` is how far through, 0 to 1. Millimetres, as it rests. */
export function across(b: Pick<Built, "lo" | "hi">, share = 0.5, way?: Way): Cut & { /** Where to stand to look into it. */ from: Vec } {
  if (way) { const { axis, flip } = way, up = flip ? -1 : 1, n: Vec = [0, 0, 0]; n[axis] = up; const at = up > 0 ? b.hi[axis] - (b.hi[axis] - b.lo[axis]) * share : b.lo[axis] + (b.hi[axis] - b.lo[axis]) * share, look: Vec = [0.42, -0.6, 0.45]; look[axis] = up; return { n, d: up * at - HAIR, from: look }; }
  const long = b.hi[0] - b.lo[0], wide = b.hi[1] - b.lo[1], front = wide > long * 1.15; return front ? { n: [1, 0, 0], d: b.hi[0] - long * share - HAIR, from: [1, -0.42, 0.34] } : { n: [0, -1, 0], d: -(b.lo[1] + wide * share) - HAIR, from: [0.42, -1, 0.34] };
}
/** Whether there's more to see inside than one solid lump or one plain shell: a part within a part, or a wall within a wall. */
export function layered(b: Built): boolean {
  const cut = across(b), boxes = b.m.items.map((_, i) => { const { turn, at } = placed(b, i), { lo, hi } = b.bulk[i], c = [0, 1, 2, 3, 4, 5, 6, 7].map((k): Vec => { const q = turned(turn, [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]); return [q[0] + at[0], q[1] + at[1], q[2] + at[2]]; }); return { i, turn, at, lo: [0, 1, 2].map((k) => Math.min(...c.map((q) => q[k]))), hi: [0, 1, 2].map((k) => Math.max(...c.map((q) => q[k]))) }; });
  if (boxes.some((p) => b.shapes[p.i].some((s) => saw(s, cutFor(cut, p.turn, p.at), true).deep > 2))) return true;
  return boxes.some((p) => boxes.some((q) => p !== q && [0, 1, 2].every((k) => p.lo[k] > q.lo[k] - 0.01 && p.hi[k] < q.hi[k] + 0.01) && [0, 1, 2].some((k) => p.hi[k] - p.lo[k] > (q.hi[k] - q.lo[k]) * 0.4)));
}
