// What a solid's triangles say about its shape, without asking the modeller: how thick it is, how much of its box it fills, whether it's flat or round, and what a cut across it shows.
import type { Shape } from "../../geometry";
import type { Vec } from "../../sim/engine";
import type { V2 } from "../solid";
import { areaOf } from "./outline";
import { boxOf } from "./read";

/** What a solid's triangles say about it. */
export type Gist = { size: Vec; vol: number; skin: number; /** How thick a thin thing is: twice its volume over its skin. */ wall: number; /** For each axis: 1 if it's as thick as its box all over, seen along it. */ even: Vec; /** Its outline seen along each axis, mm². */ seen: Vec; /** For each axis: how much of its side goes round it. */ round: Vec };
const known = new WeakMap<Shape, Gist>();
export function gistOf(s: Shape): Gist {
  const had = known.get(s); if (had) return had; const { lo, hi } = boxOf(s), size = hi.map((v, k) => v - lo[k]) as Vec, mid = hi.map((v, k) => (v + lo[k]) / 2), p = s.positions, t = s.triangles, seen: Vec = [0, 0, 0], on: Vec = [0, 0, 0], side: Vec = [0, 0, 0]; let vol = 0, skin = 0;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
    vol += (ax * nx + ay * ny + az * nz) / 6; skin += l / 2; const n = [nx / l, ny / l, nz / l], g = [ax + (ux + vx) / 3 - mid[0], ay + (uy + vy) / 3 - mid[1], az + (uz + vz) / 3 - mid[2]];
    // Every bit of its outline is covered once from above and once from below. A face goes round an axis if it points straight at it.
    for (let k = 0; k < 3; k++) { seen[k] += (Math.abs(n[k]) * l) / 4; const e = (k + 1) % 3, f = (k + 2) % 3, flat = Math.hypot(n[e], n[f]), r = Math.hypot(g[e], g[f]); if (flat < 0.02) continue; side[k] += flat * l; if (r < 1e-6 || Math.abs(n[e] * g[f] - n[f] * g[e]) < 0.13 * r * flat) on[k] += flat * l; }
  }
  const out: Gist = { size, vol, skin, wall: (2 * vol) / (skin || 1), seen, even: seen.map((v, k) => vol / (v * size[k] || 1)) as Vec, round: on.map((v, k) => { const [e, f] = [size[(k + 1) % 3], size[(k + 2) % 3]]; return Math.abs(e - f) > Math.max(e, f) * 0.03 ? 0 : v / (side[k] || 1); }) as Vec }; known.set(s, out); return out;
}
/** A cut across it, square to an axis: closed outlines, holes the other way round. */
export function sliceOf(s: Shape, k: number, at: number): V2[][] {
  const e = (k + 1) % 3, f = (k + 2) % 3, p = s.positions, t = s.triangles, z = at + 1.37e-5, from = new Map<string, { to: V2; at: V2 }[]>(), key = (q: V2) => `${Math.round(q[0] * 100)},${Math.round(q[1] * 100)}`;
  for (let i = 0; i < t.length; i += 3) { const c = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], up = c.map((q) => p[q + k] > z); if (up[0] === up[1] && up[1] === up[2]) continue; const cross = (a: number, b: number): V2 => { const u = (z - p[a + k]) / (p[b + k] - p[a + k]); return [p[a + e] + (p[b + e] - p[a + e]) * u, p[a + f] + (p[b + f] - p[a + f]) * u]; }; let a: V2 | null = null, b: V2 | null = null; for (let q = 0; q < 3; q++) { const [g, h] = [q, (q + 1) % 3]; if (up[g] && !up[h]) a = cross(c[g], c[h]); else if (!up[g] && up[h]) b = cross(c[g], c[h]); } if (!a || !b || (Math.abs(a[0] - b[0]) < 5e-3 && Math.abs(a[1] - b[1]) < 5e-3)) continue; const w = key(b); from.set(w, [...(from.get(w) ?? []), { at: b, to: a }]); }
  const out: V2[][] = []; for (const l of from.values()) while (l.length) { const q = l.pop()!, loop = [q.at]; let to = q.to; for (let n = 0; n < 1e5 && key(to) !== key(q.at); n++) { loop.push(to); const next = from.get(key(to))?.pop(); if (!next) break; to = next.to; } if (loop.length > 2 && Math.abs(areaOf(loop)) > 0.05) out.push(loop); }
  // The one that holds the rest goes anticlockwise.
  out.sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a))); return out[0] && areaOf(out[0]) < 0 ? out.map((l) => l.reverse()) : out;
}
/** Strip bent on edge: how wide, how thick and how long before it's bent. Nothing if it isn't one. */
export function stripOf(g: Gist, least = 0.97): { w: number; t: number; long: number } | null {
  for (const k of [0, 1, 2]) { if (g.even[k] < least) continue; const w = g.size[k], A = g.vol / w, half = (g.skin - 2 * A) / w / 2, root = half * half - 4 * A; if (root <= 0) continue; const t = (half - Math.sqrt(root)) / 2, long = half - t, [a, b] = [0, 1, 2].filter((n) => n !== k).map((n) => g.size[n]); if (t < Math.min(a, b) * 0.4 && long > t * 6 && long > Math.max(a, b) * 1.08) return { w, t, long }; } return null;
}
/** A band standing on its edge, open at both ends, such as a barrel's hoop: the strip it's bent from, and how much wider across one end is than the other. A ring that's about as thick as it's wide isn't one: that's cut from plate. */
export function bandOf(g: Gist): { w: number; t: number; long: number; flare: number } | null {
  const k = g.round.findIndex((v) => v > 0.9), q = k < 0 || g.even[k] < 0.5 ? null : stripOf(g, 0.5); if (!q) return null; const d = (g.size[(k + 1) % 3] + g.size[(k + 2) % 3]) / 2, flare = g.even[k] > 0.985 ? 0 : 2 * q.t * (1 / g.even[k] - 1);
  return q.w === g.size[k] && q.w < d / 2 && q.t < d * 0.1 && q.w > q.t * 1.5 && flare < q.w * 0.2 && Math.abs(q.long - Math.PI * (d - q.t)) < q.long * 0.1 ? { ...q, flare } : null;
}
/** How much of one end of a round shell is solid, mm, or 0. The shut end of a bowl is only as thick as its wall, but a shade can be drawn with a plug in its top, and nobody can spin that. */
export function plugOf(s: Shape, N = 40): number {
  const g = gistOf(s), k = g.round.indexOf(Math.max(...g.round)), low = boxOf(s).lo[k], step = g.size[k] / N, /* A tube with a slot down it has no hole in its cut, but it's far from a full round. */ hollow = (i: number) => { const l = sliceOf(s, k, low + (i + 0.5) * step); return !l.length || l.some((q) => areaOf(q) < 0) || (4 * Math.PI * areaOf(l[0])) / roundOf(l[0]) ** 2 < 0.3; }, run = (at: number, by: number) => { let n = 0; while (n < N && !hollow(at + by * n)) n++; return n * step; }, most = Math.max(run(0, 1), run(N - 1, -1));
  return most > Math.max(3 * g.wall, 2.5 * step) && most < g.size[k] - step ? Math.round(most) : 0;
}
/** A round section bent into a ring, such as a handle or a link: how thick, and how long before it's bent. */
export const hoopOf = (g: Gist): { d: number; long: number } | null => { const k = g.round.findIndex((v) => v > 0.9); if (k < 0) return null; const d = g.size[k], D = (g.size[(k + 1) % 3] + g.size[(k + 2) % 3]) / 2, long = Math.PI * (D - d); return D > d * 2.2 && Math.abs(g.vol - (Math.PI / 4) * d * d * long) < g.vol * 0.12 ? { d, long } : null; };
const far = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** How far it is round an outline. */
export const roundOf = (l: V2[]) => l.reduce((a, p, i) => a + far(p, l[(i + 1) % l.length]), 0);
/** The shadow it throws along an axis, mm², to about one part in a hundred. Unlike the sum over its faces, this counts what's behind something else only once. */
export function shadowOf(s: Shape, k: number, N = 128): number {
  const { lo, hi } = boxOf(s), [e, f] = [(k + 1) % 3, (k + 2) % 3], de = (hi[e] - lo[e]) / N || 1, df = (hi[f] - lo[f]) / N || 1, on = new Uint8Array(N * N), p = s.positions, t = s.triangles;
  for (let i = 0; i < t.length; i += 3) { const [ax, ay, bx, by, cx, cy] = [0, 1, 2].flatMap((q) => [(p[t[i + q] * 3 + e] - lo[e]) / de - 0.5, (p[t[i + q] * 3 + f] - lo[f]) / df - 0.5]), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue; for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(N - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(N - 1, Math.max(ax, bx, cx)); x++) { const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) on[y * N + x] = 1; } }
  return on.reduce((a, v) => a + v, 0) * de * df;
}
/** Whether each end of something hollow is shut, looking along an axis: it is if most of what you see from there faces you close to that end. A bag is shut at the bottom and open at the top. */
export function shutAt(s: Shape, k: number): [boolean, boolean] {
  const g = gistOf(s), { lo, hi } = boxOf(s), p = s.positions, t = s.triangles, seen = [0, 0], [e, f] = [(k + 1) % 3, (k + 2) % 3], all = shadowOf(s, k); if (all < 0.4 * g.size[e] * g.size[f]) return [false, false];
  for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], n = ((p[b + e] - p[a + e]) * (p[c + f] - p[a + f]) - (p[b + f] - p[a + f]) * (p[c + e] - p[a + e])) / 2, z = (p[a + k] + p[b + k] + p[c + k]) / 3; if (n < 0 && z < lo[k] + g.size[k] * 0.3) seen[0] -= n; else if (n > 0 && z > hi[k] - g.size[k] * 0.3) seen[1] += n; } return [seen[0] > all * 0.55, seen[1] > all * 0.55];
}
/** A cut across something thin, as somebody who has to cut it out flat sees it: how far it is along the middle of its wall, whether that comes back to where it started, and the circle that suits it best. For something solid it's the outside that counts. */
export type Ring = { at: number; long: number; shut: boolean; r: number; c: V2; /** How far it strays from that circle, as a share of its radius. */ off: number; outer: V2[]; area: number };
export function ringAt(s: Shape, k: number, at: number, hollow: boolean, t: number): Ring | null {
  const l = sliceOf(s, k, at); if (!l.length) return null; const outer = l[0], A = areaOf(outer), P = roundOf(outer), hole = l.filter((q) => areaOf(q) < 0).sort((a, b) => areaOf(a) - areaOf(b))[0], area = l.reduce((a, q) => a + areaOf(q), 0), lid = hollow && !hole && (4 * Math.PI * A) / (P * P) > 0.5, shut = !hollow || lid || (!!hole && -areaOf(hole) > A * 0.4), use = !hollow || lid ? [outer] : shut ? [outer, hole] : l;
  const long = !hollow || lid ? P : shut ? (P + roundOf(hole)) / 2 : l.filter((q) => areaOf(q) > 0).reduce((a, q) => a + Math.max(0, roundOf(q) / 2 - t), 0); let W = 0, x = 0, y = 0; const bits = use.flatMap((q) => q.map((p, i) => { const n = q[(i + 1) % q.length], w = far(p, n), m: V2 = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; W += w; x += w * m[0]; y += w * m[1]; return { w, m }; })); x /= W; y /= W;
  let uu = 0, vv = 0, uv = 0, u3 = 0, v3 = 0; for (const { w, m } of bits) { const u = m[0] - x, v = m[1] - y, q = u * u + v * v; uu += w * u * u; vv += w * v * v; uv += w * u * v; u3 += w * u * q; v3 += w * v * q; } const det = 2 * (uu * vv - uv * uv); if (Math.abs(det) < 1e-9) return null;
  const cu = (u3 * vv - v3 * uv) / det, cv = (v3 * uu - u3 * uv) / det, r = Math.sqrt(cu * cu + cv * cv + (uu + vv) / W), c: V2 = [x + cu, y + cv]; return { at, long, shut, r, c, off: Math.sqrt(bits.reduce((a, { w, m }) => a + w * (far(m, c) - r) ** 2, 0) / W) / r, outer, area };
}
