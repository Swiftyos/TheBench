// Which parts touch, from their surfaces: near enough to be fixed together, or run through each other. And which are really a handful of loose things.
import type { Shape } from "../../geometry";
import type { Vec } from "../../sim/engine";
import { reach } from "./scene";
import type { Body } from "./see";

type Skin = { /** Corners of its triangles, nine numbers each. */ v: Float32Array; /** The box round each. */ b: Float32Array; lo: Vec; hi: Vec };
const skinOf = (b: Body): Skin => { const p = b.s.positions, t = b.s.triangles, { R, at } = b, w = new Float32Array(p.length), v = new Float32Array(t.length * 3), box = new Float32Array(t.length * 2); for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) w[i + k] = R[k * 3] * p[i] + R[k * 3 + 1] * p[i + 1] + R[k * 3 + 2] * p[i + 2] + at[k];
  for (let i = 0; i < t.length; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] = w[t[i] * 3 + k]; for (let i = 0; i < t.length / 3; i++) for (let k = 0; k < 3; k++) { const a = v[i * 9 + k], c = v[i * 9 + 3 + k], d = v[i * 9 + 6 + k]; box[i * 6 + k] = Math.min(a, c, d); box[i * 6 + 3 + k] = Math.max(a, c, d); } return { v, b: box, ...reach(b.s, b) }; };
/** Square of the distance between two straight edges. */
function edges(p: Float32Array, a: number, b: number, q: Float32Array, c: number, d: number): number {
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = q[d] - q[c], vy = q[d + 1] - q[c + 1], vz = q[d + 2] - q[c + 2], wx = p[a] - q[c], wy = p[a + 1] - q[c + 1], wz = p[a + 2] - q[c + 2], uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, D = uu * vv - uv * uv;
  let s = D > 1e-9 * uu * vv ? Math.max(0, Math.min(1, (uv * vw - vv * uw) / D)) : 0, t = vv > 0 ? (uv * s + vw) / vv : 0; if (t < 0 || t > 1) { t = t < 0 ? 0 : 1; s = uu > 0 ? Math.max(0, Math.min(1, (uv * t - uw) / uu)) : 0; } return (wx + s * ux - t * vx) ** 2 + (wy + s * uy - t * vy) ** 2 + (wz + s * uz - t * vz) ** 2;
}
/** Is a corner of one triangle straight over the other and within reach of it, or does an edge of it go through? */
function over(p: Float32Array, a: number, q: Float32Array, c: number, by: number): boolean {
  const ux = q[c + 3] - q[c], uy = q[c + 4] - q[c + 1], uz = q[c + 5] - q[c + 2], vx = q[c + 6] - q[c], vy = q[c + 7] - q[c + 1], vz = q[c + 8] - q[c + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nn = nx * nx + ny * ny + nz * nz; if (nn < 1e-18) return false; const l = Math.sqrt(nn), uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz;
  const inside = (x: number, y: number, z: number) => { const wu = x * ux + y * uy + z * uz, wv = x * vx + y * vy + z * vz, s = (wu * vv - wv * uv) / nn, t = (wv * uu - wu * uv) / nn; return s >= 0 && t >= 0 && s + t <= 1; }, h: number[] = [];
  for (let i = 0; i < 3; i++) { const x = p[a + i * 3] - q[c], y = p[a + i * 3 + 1] - q[c + 1], z = p[a + i * 3 + 2] - q[c + 2]; h.push((x * nx + y * ny + z * nz) / l); if (Math.abs(h[i]) <= by && inside(x, y, z)) return true; }
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (h[i] * h[j] >= 0) continue; const f = h[i] / (h[i] - h[j]), at = (k: number) => p[a + i * 3 + k] + f * (p[a + j * 3 + k] - p[a + i * 3 + k]) - q[c + k]; if (inside(at(0), at(1), at(2))) return true; } return false;
}
function meet(a: Skin, b: Skin, by: number): boolean {
  // Only what's in the space both are in can touch, and what's left of each makes that space smaller again.
  let lo = a.lo.map((v, k) => Math.max(v, b.lo[k]) - by), hi = a.hi.map((v, k) => Math.min(v, b.hi[k]) + by), A: number[] | null = null, B: number[] | null = null;
  const pick = (s: Skin, from: number[] | null) => { const l: number[] = [], q = s.b, n = from ? from.length : q.length / 6, x = [Infinity, Infinity, Infinity], y = [-Infinity, -Infinity, -Infinity]; for (let e = 0; e < n; e++) { const i = from ? from[e] : e * 6; if (q[i] > hi[0] || q[i + 3] < lo[0] || q[i + 1] > hi[1] || q[i + 4] < lo[1] || q[i + 2] > hi[2] || q[i + 5] < lo[2]) continue; l.push(i); for (let k = 0; k < 3; k++) { if (q[i + k] < x[k]) x[k] = q[i + k]; if (q[i + 3 + k] > y[k]) y[k] = q[i + 3 + k]; } } lo = lo.map((v, k) => Math.max(v, x[k] - by)); hi = hi.map((v, k) => Math.min(v, y[k] + by)); return l; };
  for (let go = 0; go < 6; go++) { const was = (A?.length ?? 1e9) + (B?.length ?? 1e9); A = pick(a, A); if (!A.length) return false; B = pick(b, B); if (!B.length) return false; if (A.length + B.length > was * 0.8) break; }
  const size = hi.map((v, k) => v - lo[k]), u = size[0] >= size[1] && size[0] >= size[2] ? 0 : size[1] >= size[2] ? 1 : 2, v = (u + 1) % 3, w = (u + 2) % 3, p = a.b, q = b.b, near = by * by; B!.sort((i, j) => q[i + u] - q[j + u]); let wide = 0; for (const j of B!) wide = Math.max(wide, q[j + 3 + u] - q[j + u]);
  for (const i of A!) { let f = 0, g = B!.length; const from = p[i + u] - by - wide; while (f < g) { const m = (f + g) >> 1; if (q[B![m] + u] < from) f = m + 1; else g = m; }
    for (; f < B!.length; f++) { const j = B![f]; if (q[j + u] > p[i + 3 + u] + by) break; if (q[j + 3 + u] < p[i + u] - by || q[j + v] > p[i + 3 + v] + by || q[j + 3 + v] < p[i + v] - by || q[j + w] > p[i + 3 + w] + by || q[j + 3 + w] < p[i + w] - by) continue; const x = i * 1.5, y = j * 1.5; if (over(a.v, x, b.v, y, by) || over(b.v, y, a.v, x, by)) return true; for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) if (edges(a.v, x + e * 3, x + ((e + 1) % 3) * 3, b.v, y + k * 3, y + ((k + 1) % 3) * 3) <= near) return true; } } return false;
}
/** Is one wholly inside the stuff of the other, with none of their surfaces near? A line from any corner of it then leaves the other's skin once more than it goes in. */
function sunk(a: Skin, b: Skin): boolean {
  if ([0, 1, 2].some((k) => a.lo[k] < b.lo[k] || a.hi[k] > b.hi[k])) return false; const x = a.v[0], y = a.v[1] + 1.37e-4, z = a.v[2] + 2.11e-4, { v } = b; let out = 0;
  for (let i = 0, q = 0; i < v.length; i += 9, q += 6) { if (b.b[q + 3] < x || b.b[q + 1] > y || b.b[q + 4] < y || b.b[q + 2] > z || b.b[q + 5] < z) continue; const side = (p: number, r: number) => (v[r + 1] - v[p + 1]) * (z - v[p + 2]) - (v[r + 2] - v[p + 2]) * (y - v[p + 1]), e0 = side(i, i + 3), e1 = side(i + 3, i + 6), e2 = side(i + 6, i), all = e0 + e1 + e2; if (!all || Math.min(e0, e1, e2) * Math.max(e0, e1, e2) < 0) continue; if ((e1 * v[i] + e2 * v[i + 3] + e0 * v[i + 6]) / all > x) out += Math.sign(all); } return out !== 0;
}
/** Everything that comes within `by` millimetres of a part, leaving out things that are only drawn with the machine. Each pair is looked at once, when somebody asks. */
export function touching(bodies: Body[], not: (i: number) => boolean, by = 1): (i: number) => number[] {
  const skins: Skin[] = [], skin = (i: number) => (skins[i] ??= skinOf(bodies[i])), box = bodies.map((b) => reach(b.s, b)), said = new Map<number, boolean>(), got: number[][] = [], n = bodies.length;
  return (i) => (got[i] ??= not(i) ? [] : bodies.flatMap((_, j) => { if (j === i || not(j) || [0, 1, 2].some((k) => box[i].lo[k] > box[j].hi[k] + by || box[j].lo[k] > box[i].hi[k] + by)) return []; const key = Math.min(i, j) * n + Math.max(i, j); let yes = said.get(key); if (yes === undefined) said.set(key, (yes = meet(skin(i), skin(j), by) || sunk(skin(i), skin(j)) || sunk(skin(j), skin(i)))); return yes ? [j] : []; }));
}
/** Longest side of a shape's own box. */
const long = (s: Shape) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], p = s.positions; for (let i = 0; i < p.length; i++) { if (p[i] < lo[i % 3]) lo[i % 3] = p[i]; if (p[i] > hi[i % 3]) hi[i % 3] = p[i]; } return Math.max(...hi.map((v, k) => v - lo[k])); };
const tops = (n: number) => { const up = Int32Array.from({ length: n }, (_, i) => i), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return { top, join: (a: number, b: number) => void (up[top(a)] = top(b)) }; };
/** The pieces of a scatter of small things modelled as one part, such as all the bolts of a frame, or nothing if it's a single thing. */
export function scatter(s: Shape): Shape[] | null {
  const p = s.positions, t = s.triangles, n = p.length / 3, quick = tops(n); for (let i = 0; i < t.length; i += 3) { quick.join(t[i], t[i + 1]); quick.join(t[i + 2], t[i + 1]); } const some = new Set<number>(); for (const i of t) some.add(quick.top(i)); if (some.size < 4) return null;
  // Corners in the same place are one corner, however often the mesh repeats them.
  const ids = new Map<string, number>(), id = Array.from({ length: n }, (_, i) => { const k = [0, 1, 2].map((q) => Math.round(p[i * 3 + q] * 1e3)).join(); let at = ids.get(k); if (at === undefined) ids.set(k, (at = i)); return at; }), same = tops(n); for (let i = 0; i < t.length; i += 3) { same.join(id[t[i]], id[t[i + 1]]); same.join(id[t[i + 2]], id[t[i + 1]]); }
  const by = new Map<number, number[]>(); for (let i = 0; i < t.length; i += 3) { const r = same.top(id[t[i]]), l = by.get(r); if (l) l.push(i); else by.set(r, [i]); } if (by.size < 4) return null;
  const out = [...by.values()].map((l): Shape => { const at = new Map<number, number>(), pts: number[] = [], tri: number[] = []; for (const i of l) for (let q = 0; q < 3; q++) { const v = t[i + q]; let k = at.get(v); if (k === undefined) { at.set(v, (k = at.size)); pts.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); } tri.push(k); } return { positions: Float32Array.from(pts), triangles: Uint32Array.from(tri) }; }), whole = long(s); return out.every((q) => long(q) < whole * 0.25) ? out : null;
}
/** Several shapes in one, just as they lie. */
export const heap = (l: Shape[]): Shape => { let n = 0; const from = l.map((q) => { const was = n; n += q.positions.length / 3; return was; }), positions = new Float32Array(n * 3), triangles = new Uint32Array(l.reduce((a, q) => a + q.triangles.length, 0)); let at = 0; l.forEach((q, i) => { positions.set(q.positions, from[i] * 3); for (const v of q.triangles) triangles[at++] = v + from[i]; }); return { positions, triangles }; };
