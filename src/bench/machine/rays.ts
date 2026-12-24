// Straight lines through a finished machine: which parts they go into, where they come out, and how thick everything is on the way.
import { add, cross, dot, euler, mul, times, turned, type Mat, type Vec } from "../sim/engine";
import { restOf, type Built } from "./model";

type Grid = { u: Vec; v: Vec; d: Vec; p: Float64Array; tri: Uint32Array; u0: number; v0: number; cell: number; nu: number; nv: number; from: Uint32Array; list: Uint32Array };
/** From where to where along the line it's inside something solid. */
export type Span = [number, number];
export type Layer = { i: number; a: number; b: number; /** How far the far side is from flat, over the ring. */ rough: number };
const RING = Array.from({ length: 8 }, (_, k) => ((k + 0.37) * Math.PI) / 4);
/** Two directions square to this one. */
export const square = (d: Vec): [Vec, Vec] => { const a: Vec = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], c = cross(a, d), n = Math.hypot(...c), u: Vec = [c[0] / n, c[1] / n, c[2] / n]; return [u, cross(d, u)]; };

export class Rays {
  /** Where each part sits in the machine at rest. */ readonly at: { R: Mat; t: Vec }[]; readonly lo: Vec[] = []; readonly hi: Vec[] = []; private world: { p: Float64Array; tri: Uint32Array; /** Where each of its pieces starts in `tri`, and where the last one ends. */ from: number[] }[] = []; private grids = new Map<string, Grid>();
  constructor(readonly b: Pick<Built, "m" | "shapes">) {
    const rest = restOf(b.m.links); this.at = b.m.items.map((it) => { const l = rest[it.link]; return { R: times(l.turn, euler(it.turn)), t: add(l.at, turned(l.turn, it.at)) }; });
    b.m.items.forEach((it, i) => {
      const use = it.how === "buy" ? b.shapes[i] : b.shapes[i].slice(0, 1), { R, t } = this.at[i], p = new Float64Array(use.reduce((a, s) => a + s.positions.length, 0)), tri = new Uint32Array(use.reduce((a, s) => a + s.triangles.length, 0)), lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; let n = 0, k = 0; const from = [0];
      for (const s of use) { const base = n / 3; for (const q of s.triangles) tri[k++] = q + base; for (let j = 0; j < s.positions.length; j += 3) { const x = s.positions[j], y = s.positions[j + 1], z = s.positions[j + 2]; for (let c = 0; c < 3; c++) { const v = R[c * 3] * x + R[c * 3 + 1] * y + R[c * 3 + 2] * z + t[c]; p[n++] = v; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; } } from.push(k); }
      this.world.push({ p, tri, from }); this.lo.push(lo); this.hi.push(hi);
    });
  }
  /** Sorts a part's triangles into squares as seen along one direction, so a line only meets the few in its own square. */
  private grid(i: number, d: Vec): Grid {
    const key = `${i}:${d.map((x) => Math.round(x * 1e4)).join()}`, had = this.grids.get(key); if (had) return had; const [u, v] = square(d), { p: w, tri } = this.world[i], n = w.length / 3, p = new Float64Array(w.length); let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
    for (let k = 0; k < n; k++) { const x = w[k * 3], y = w[k * 3 + 1], z = w[k * 3 + 2], a = u[0] * x + u[1] * y + u[2] * z, b = v[0] * x + v[1] * y + v[2] * z; p[k * 3] = a; p[k * 3 + 1] = b; p[k * 3 + 2] = d[0] * x + d[1] * y + d[2] * z; if (a < u0) u0 = a; if (a > u1) u1 = a; if (b < v0) v0 = b; if (b > v1) v1 = b; }
    const T = tri.length / 3, side = Math.min(90, Math.max(4, Math.ceil(Math.sqrt(T / 2)))), cell = Math.max(0.5, Math.max(u1 - u0, v1 - v0) / side), nu = Math.floor((u1 - u0) / cell) + 1, nv = Math.floor((v1 - v0) / cell) + 1, from = new Uint32Array(nu * nv + 1), each = (f: (c: number, t: number) => void) => { for (let t = 0; t < T; t++) { const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3, x0 = Math.floor((Math.min(p[a], p[b], p[c]) - u0) / cell), x1 = Math.floor((Math.max(p[a], p[b], p[c]) - u0) / cell), y0 = Math.floor((Math.min(p[a + 1], p[b + 1], p[c + 1]) - v0) / cell), y1 = Math.floor((Math.max(p[a + 1], p[b + 1], p[c + 1]) - v0) / cell); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f(y * nu + x, t); } };
    each((c) => { from[c + 1]++; }); for (let c = 0; c < nu * nv; c++) from[c + 1] += from[c]; const list = new Uint32Array(from[nu * nv]), next = from.slice(); each((c, t) => { list[next[c]++] = t; });
    const g: Grid = { u, v, d, p, tri, u0, v0, cell, nu, nv, from, list }; this.grids.set(key, g); return g;
  }
  /** Every stretch of a line that's inside one part, as distances from `o`. */
  through(i: number, o: Vec, d: Vec): Span[] {
    const lead = d.find((x) => Math.abs(x) > 1e-6) ?? 1, s = lead > 0 ? 1 : -1, g = this.grid(i, s > 0 ? d : mul(d, -1)), U = dot(o, g.u) + 3.1e-4, V = dot(o, g.v) + 1.7e-4, W = dot(o, g.d), x = Math.floor((U - g.u0) / g.cell), y = Math.floor((V - g.v0) / g.cell); if (x < 0 || y < 0 || x >= g.nu || y >= g.nv) return [];
    const { p, tri } = g, c = y * g.nu + x, hits: [number, number][] = [];
    for (let k = g.from[c]; k < g.from[c + 1]; k++) { const t = g.list[k] * 3, a = tri[t] * 3, b = tri[t + 1] * 3, e = tri[t + 2] * 3, au = p[a] - U, av = p[a + 1] - V, bu = p[b] - U, bv = p[b + 1] - V, eu = p[e] - U, ev = p[e + 1] - V, q0 = bu * ev - bv * eu, q1 = eu * av - ev * au, q2 = au * bv - av * bu; if ((q0 > 0 && q1 > 0 && q2 > 0) || (q0 < 0 && q1 < 0 && q2 < 0)) { const n = q0 + q1 + q2; hits.push([(q0 * p[a + 2] + q1 * p[b + 2] + q2 * p[e + 2]) / n - W, n > 0 ? -1 : 1]); } }
    hits.sort((a, b) => a[0] - b[0]); const out: Span[] = []; let deep = 0, start = 0; for (const [t, way] of hits) { if (deep === 0) start = t; deep += way; if (deep === 0) { const last = out.at(-1); if (last && start - last[1] < 0.03) last[1] = t; else if (t - start > 1e-3) out.push([start, t]); } }
    return s > 0 ? out : out.reverse().map(([a, b]): Span => [-b, -a]);
  }
  /** Parts whose box comes near a stretch of line. */
  near(o: Vec, d: Vec, from: number, upto: number, wide: number, skip?: (i: number) => boolean): number[] {
    const a = add(o, mul(d, from)), b = add(o, mul(d, upto)), out: number[] = []; for (let i = 0; i < this.lo.length; i++) { if (skip?.(i)) continue; const lo = this.lo[i], hi = this.hi[i]; if ([0, 1, 2].every((k) => Math.min(a[k], b[k]) - wide <= hi[k] && Math.max(a[k], b[k]) + wide >= lo[k])) out.push(i); } return out;
  }
  /** Which of a part's pieces a spot belongs to, in the part's own measurements, or the first that a hole from `at` down to `end` comes to. Where boxes overlap it's the smallest. -1 for none. */
  piece(i: number, at: Vec, end: Vec = at): number {
    let best = -1, first = Infinity, least = Infinity; this.b.shapes[i].forEach(({ positions: p }, k) => {
      if (!p.length) return; const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (let n = 0; n < p.length; n++) { const c = n % 3; if (p[n] < lo[c]) lo[c] = p[n]; if (p[n] > hi[c]) hi[c] = p[n]; }
      let a = 0, b = 1; for (let c = 0; c < 3; c++) { const d = end[c] - at[c], l = lo[c] - 0.2 - at[c], h = hi[c] + 0.2 - at[c]; if (Math.abs(d) < 1e-9) { if (l > 0 || h < 0) return; } else { a = Math.max(a, Math.min(l / d, h / d)); b = Math.min(b, Math.max(l / d, h / d)); } } if (a > b) return;
      const big = (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]); if (a < first - 1e-6 || (a < first + 1e-6 && big < least)) { first = a; least = big; best = k; }
    }); return best;
  }
  private rings = new Map<string, Float64Array>();
  /** Does part `i`, turned all the way round a line, come through a ring of space? The ring is from how far off the line to how far, and from how far along it to how far. Works on the skin alone, so something wholly inside the part doesn't count. `but` leaves out some of its pieces. */
  sweeps(i: number, o: Vec, d: Vec, r0: number, r1: number, z0: number, z1: number, but?: (piece: number) => boolean): boolean {
    const { p, tri, from } = this.world[i], key = `${i}:${[...o, ...d].map((x) => Math.round(x * 1e3)).join()}`; let q = this.rings.get(key); if (!q) { const [u, v] = square(d); q = new Float64Array(p.length); for (let k = 0; k < p.length; k += 3) { const x = p[k] - o[0], y = p[k + 1] - o[1], z = p[k + 2] - o[2]; q[k] = u[0] * x + u[1] * y + u[2] * z; q[k + 1] = v[0] * x + v[1] * y + v[2] * z; q[k + 2] = d[0] * x + d[1] * y + d[2] * z; } this.rings.set(key, q); }
    // The nearest a flat triangle comes to the line, seen along it.
    const edge = (ax: number, ay: number, bx: number, by: number) => { const x = bx - ax, y = by - ay, t = Math.min(1, Math.max(0, -(ax * x + ay * y) / (x * x + y * y || 1))); return Math.hypot(ax + x * t, ay + y * t); }, close = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => { const s = ax * by - ay * bx, t = bx * cy - by * cx, w = cx * ay - cy * ax; return (s > 0 && t > 0 && w > 0) || (s < 0 && t < 0 && w < 0) ? 0 : Math.min(edge(ax, ay, bx, by), edge(bx, by, cx, cy), edge(cx, cy, ax, ay)); };
    const hit = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, deep: number): boolean => {
      if (Math.min(az, bz, cz) > z1 || Math.max(az, bz, cz) < z0) return false; const a = Math.hypot(ax, ay), b = Math.hypot(bx, by), c = Math.hypot(cx, cy); if (Math.max(a, b, c) < r0 || close(ax, ay, bx, by, cx, cy) > r1) return false;
      if ((a >= r0 && a <= r1 && az >= z0 && az <= z1) || (b >= r0 && b <= r1 && bz >= z0 && bz <= z1) || (c >= r0 && c <= r1 && cz >= z0 && cz <= z1)) return true; if (deep > 11 || Math.max(Math.hypot(ax - bx, ay - by, az - bz), Math.hypot(bx - cx, by - cy, bz - cz), Math.hypot(cx - ax, cy - ay, cz - az)) < 0.25) return false;
      const px = (ax + bx) / 2, py = (ay + by) / 2, pz = (az + bz) / 2, qx = (bx + cx) / 2, qy = (by + cy) / 2, qz = (bz + cz) / 2, sx = (cx + ax) / 2, sy = (cy + ay) / 2, sz = (cz + az) / 2; return hit(ax, ay, az, px, py, pz, sx, sy, sz, deep + 1) || hit(px, py, pz, bx, by, bz, qx, qy, qz, deep + 1) || hit(sx, sy, sz, qx, qy, qz, cx, cy, cz, deep + 1) || hit(px, py, pz, qx, qy, qz, sx, sy, sz, deep + 1);
    };
    for (let k = 0; k + 1 < from.length; k++) if (!but?.(k)) for (let t = from[k]; t < from[k + 1]; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3; if (hit(q[a], q[a + 1], q[a + 2], q[b], q[b + 1], q[b + 2], q[c], q[c + 1], q[c + 2], 0)) return true; } return false;
  }
  /** Starting points in a ring round a line. */
  round(o: Vec, d: Vec, r: number): Vec[] { const [u, v] = square(d); return RING.map((a) => add(o, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a))))); }
  /** What a ring of lines goes through, one part after another, for as long as each starts where the last one ends. It has to be there nearly all the way round. */
  stack(o: Vec, d: Vec, r: number, upto: number, skip?: (i: number) => boolean, slack = 0.8, need = 6, /** Parts to take as solid all through, such as a bar with slots. */ whole?: (i: number) => boolean): Layer[] {
    const list = this.near(o, d, -1, upto, r, skip), rays = this.round(o, d, r), spans = new Map(list.map((i) => [i, rays.map((q) => { const l = this.through(i, q, d); return l.length > 1 && whole?.(i) ? [[l[0][0], l[l.length - 1][1]] as Span] : l; })])), out: Layer[] = []; let z = 0, used = new Set<number>();
    for (;;) { let best: Layer | null = null, most = 0; for (const [i, l] of spans) { if (used.has(i)) continue; const ends: number[] = [], starts: number[] = []; for (const s of l) { const q = s.find(([a, b]) => b > z + 0.25 && a < z + slack); if (q) { ends.push(q[1]); starts.push(q[0]); } } if (ends.length >= need && ends.length > most) { most = ends.length; ends.sort((a, b) => a - b); starts.sort((a, b) => a - b); const mid = ends.length >> 1; best = { i, a: Math.max(starts[mid], out.length ? z : -9), b: ends[mid], rough: ends[Math.min(ends.length - 1, mid + 3)] - ends[Math.max(0, mid - 3)] }; } } if (!best || best.a > upto) return out; out.push(best); used.add(best.i); z = best.b; slack = 0.45; }
  }
  /** How far it's clear in front of a disc, up to `most`. */
  clear(o: Vec, d: Vec, r: number, most: number, skip?: (i: number) => boolean): number {
    let far = most; const list = this.near(o, d, 0, most, r, skip); if (!list.length) return far; for (const q of [o, ...this.round(o, d, r), ...(r > 2 ? this.round(o, d, r * 0.5) : [])]) for (const i of list) for (const [a, b] of this.through(i, q, d)) if (b > 0.05 && a < far) far = Math.max(0, a); return far;
  }
}
