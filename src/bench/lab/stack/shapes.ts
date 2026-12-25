// Reading a machine: where its faces, rods and holes are.
import type { Built, Item } from "../../machine/model";
import type { Solid } from "../../machine/solid";
import { add, clamp, cross, dot, euler, len, mul, sub, times, turned, unit, type Mat, type Vec } from "../../sim/engine";
import { type Printer, SCREW } from "./sizes";
import type { Chain, Fix } from "./chains";

// ---- reading a machine ----
export type Verdict = "goes in by hand" | "needs sanding" | "rattles" | "won't go" | "turns freely" | "may rub" | "hits";
export type Fit = { what: string; a: string; b: string; count: number; /** Room across, both sides together, as drawn. */ drawn: number; /** Where it lands 19 times in 20. */ likely: [number, number]; verdict: Verdict; /** Chance it's too tight, or too loose. */ tight: number; loose: number; todo?: string; items: string[]; chain: Chain };
export type Mesh = { p: Float64Array; n: Float64Array; count: number; lo: Vec; hi: Vec };
type Spot = { R: Mat; t: Vec };
export const spotOf = (b: Built, i: Item): Spot => { const l = b.rest[i.link]; return { R: times(l.turn, euler(i.turn)), t: add(l.at, turned(l.turn, i.at)) }; };
export const col = (R: Mat, k: number): Vec => [R[k], R[k + 3], R[k + 6]];
/** An item's triangles where it really sits. `only` keeps the walls of one piece of it, given by `neck`. */
type Neck = { lo: Vec; hi: Vec; /** Which way it goes in. */ k: number };
export function meshOf(b: Built, n: number, bits?: number[], only?: Neck): Mesh {
  const item = b.m.items[n], { R, t } = spotOf(b, item), use = b.shapes[n].filter((_, i) => (bits ? bits.includes(i) : item.how === "buy" || i === 0)).map((s) => (only ? { positions: s.positions, triangles: s.triangles.filter((_, i, all) => { const at = (c: number, k: number) => s.positions[all[i - (i % 3) + c] * 3 + k], z = [0, 1, 2].map((c) => at(c, only.k)); return Math.max(...z) - Math.min(...z) > 0.02 && [0, 1, 2].every((c) => [0, 1, 2].every((k) => at(c, k) > only.lo[k] - 0.02 && at(c, k) < only.hi[k] + 0.02)); }) } : s)), count = use.reduce((a, s) => a + s.triangles.length / 3, 0), p = new Float64Array(count * 9), q = new Float64Array(count * 3), lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; let k = 0;
  for (const s of use) for (let f = 0; f < s.triangles.length; f += 3, k++) {
    for (let c = 0; c < 3; c++) { const v = s.triangles[f + c] * 3, x = s.positions[v], y = s.positions[v + 1], z = s.positions[v + 2]; for (let a = 0; a < 3; a++) { const w = R[a * 3] * x + R[a * 3 + 1] * y + R[a * 3 + 2] * z + t[a]; p[k * 9 + c * 3 + a] = w; if (w < lo[a]) lo[a] = w; if (w > hi[a]) hi[a] = w; } }
    const o = k * 9, u: Vec = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]], v: Vec = [p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]], m = unit(cross(u, v)); q[k * 3] = m[0]; q[k * 3 + 1] = m[1]; q[k * 3 + 2] = m[2];
  }
  return { p, n: q, count, lo, hi };
}
export const touching = (a: { lo: Vec; hi: Vec }, b: { lo: Vec; hi: Vec }, by: number) => [0, 1, 2].every((k) => a.lo[k] - by <= b.hi[k] && b.lo[k] - by <= a.hi[k]);
/** The triangles of `m` that come within `by` of a box. */
export const close = (m: Mesh, at: { lo: Vec; hi: Vec }, by: number): number[] => { const out: number[] = []; for (let f = 0; f < m.count; f++) { let ok = true; for (let a = 0; a < 3 && ok; a++) { const x = m.p[f * 9 + a], y = m.p[f * 9 + 3 + a], z = m.p[f * 9 + 6 + a]; if (Math.min(x, y, z) > at.hi[a] + by || Math.max(x, y, z) < at.lo[a] - by) ok = false; } if (ok) out.push(f); } return out; };
/** Where a line from `o` along `d` crosses triangle f, or nothing. */
function crossing(m: Mesh, f: number, o: Vec, d: Vec): number | undefined {
  const i = f * 9, p = m.p, nx = m.n[f * 3], ny = m.n[f * 3 + 1], nz = m.n[f * 3 + 2], den = nx * d[0] + ny * d[1] + nz * d[2]; if (Math.abs(den) < 1e-9) return;
  const t = ((p[i] - o[0]) * nx + (p[i + 1] - o[1]) * ny + (p[i + 2] - o[2]) * nz) / den, x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
  for (let c = 0; c < 3; c++) { const a = i + c * 3, e = i + ((c + 1) % 3) * 3, ex = p[e] - p[a], ey = p[e + 1] - p[a + 1], ez = p[e + 2] - p[a + 2], qx = x - p[a], qy = y - p[a + 1], qz = z - p[a + 2]; if ((ey * qz - ez * qy) * nx + (ez * qx - ex * qz) * ny + (ex * qy - ey * qx) * nz < -1e-7) return; }
  return t;
}
/** Points spread evenly over some triangles, about `step` apart: rows along the longest edge. */
export function* dots(m: Mesh, list: number[], step: number): Generator<{ p: Vec; n: Vec }> {
  for (const f of list) {
    const at = (c: number): Vec => [m.p[f * 9 + (c % 3) * 3], m.p[f * 9 + (c % 3) * 3 + 1], m.p[f * 9 + (c % 3) * 3 + 2]], edge = [0, 1, 2].map((c) => len(sub(at(c + 1), at(c)))), c = edge.indexOf(Math.max(...edge)), P = at(c), Q = at(c + 1), S = at(c + 2), n: Vec = [m.n[f * 3], m.n[f * 3 + 1], m.n[f * 3 + 2]], base = edge[c] || 1e-9, tall = len(cross(sub(Q, P), sub(S, P))) / base, rows = clamp(Math.ceil(tall / step), 1, 200);
    for (let r = 0; r < rows; r++) { const k = (r + 0.5) / rows, from = add(P, mul(sub(S, P), k)), to = add(Q, mul(sub(S, Q), k)), many = clamp(Math.ceil((base * (1 - k)) / step), 1, 200); for (let i = 0; i < many; i++) yield { p: add(from, mul(sub(to, from), (i + 0.5) / many)), n }; }
  }
}
export type Face = { n: Vec; p: Vec; g: number; /** Which way the wall faces. */ w: Vec };
/** Every place where `a` looks straight at a face of `b` close by, and how far off it is. Minus means they overlap. */
export function facing(a: Mesh, b: Mesh, reach: number, step: number, deep = 2.5): Face[] {
  const near = close(b, a, reach); if (!near.length) return []; const out: Face[] = [];
  for (const { p, n } of dots(a, close(a, b, reach), step)) {
    const o = sub(p, mul(n, deep)); let best = Infinity, at = 0;
    for (const f of near) { if (b.n[f * 3] * n[0] + b.n[f * 3 + 1] * n[1] + b.n[f * 3 + 2] * n[2] > -0.9) continue; const t = crossing(b, f, o, n); if (t !== undefined && t >= 0 && t <= deep + reach && Math.abs(t - deep) < Math.abs(best)) { best = t - deep; at = f; } }
    if (best < Infinity) out.push({ n, p, g: best, w: [b.n[at * 3], b.n[at * 3 + 1], b.n[at * 3 + 2]] });
  }
  return out;
}
export const R2 = Math.SQRT1_2, AXES: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [R2, R2, 0], [R2, -R2, 0], [R2, 0, R2], [R2, 0, -R2], [0, R2, R2], [0, R2, -R2]];
export const reachOf = (m: Mesh, d: Vec): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < m.p.length; i += 3) { const v = m.p[i] * d[0] + m.p[i + 1] * d[1] + m.p[i + 2] * d[2]; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
export type Held = { axis: number; d: Vec; room: number; /** What it needs from wall to wall, and how far it's tilted in there. */ needs: number; tilt: number; /** The middle of it along `d`, and how far that is from the middle of the room. */ mid: number; off: number; /** Measured from corner to corner. */ corner?: boolean; /** The other part is inside its bore, not round it. */ inner?: boolean };
/** Room across along each axis that has a wall on both sides. Square things are judged on their three faces, round ones all the way round. */
export const across = (a: Mesh, faces: Face[], R: Mat, round: boolean): Held[] => AXES.slice(0, round ? 9 : 3).flatMap((v, axis) => {
  const d = turned(R, v), flat = (f: Face) => Math.abs(dot(f.w, d)) > 0.9995, side = (s: number) => { const l = faces.filter((f) => dot(f.n, d) * s > 0.985), k = round ? [] : l.filter(flat); return (k.length > l.length / 2 ? k : l).reduce<Face | undefined>((a, f) => (!a || f.g < a.g ? f : a), undefined); }, up = side(1), down = side(-1); if (!up || !down) return []; // a mostly flat side goes by its flat part, and `corners` sees to the rest
  const mid = dot(add(up.p, down.p), d) / 2, off = (up.g - down.g) / 2, w = mul(up.w, -1), lean = dot(w, d), tilt = lean < 0.9995 && !round && dot(down.w, w) > 0.9995 ? (Math.acos(Math.min(1, lean)) * 180) / Math.PI : 0; if (!tilt) { const [lo, hi] = reachOf(a, d), needs = round ? hi - lo : dot(sub(up.p, down.p), d); return needs < (hi - lo) * 0.5 ? [] : [{ axis, d, room: up.g + down.g, needs, tilt, mid, off, ...(dot(sub(up.p, down.p), d) < 0 ? { inner: true } : {}) }]; }
  const [lo, hi] = reachOf(a, w), wide = dot(add(up.p, mul(up.n, up.g)), w) - dot(add(down.p, mul(down.n, down.g)), w); return [{ axis, d: w, room: wide - (hi - lo), needs: hi - lo, tilt, mid: (lo + hi) / 2, off: 0 }];
});
/** Room from corner to corner, if an opening with rounded corners closes in on a square part there before its sides do. The part is stood in the middle first. */
export function corners(a: Mesh, b: Mesh, held: Held[]): Held | undefined {
  const [u, v, other] = held; if (!v || other || u.tilt || v.tilt) return; const out = unit(cross(u.d, v.d)), [lo, hi] = reachOf(a, out), near = close(b, a, 3).filter((f) => Math.abs(b.n[f * 3] * out[0] + b.n[f * 3 + 1] * out[1] + b.n[f * 3 + 2] * out[2]) < 0.1), best = [3, 3, 3, 3], seen = new Set<string>();
  for (let i = 0; i < a.p.length; i += 3) {
    const p: Vec = [a.p[i], a.p[i + 1], a.p[i + 2]], x = dot(p, u.d) - u.mid, y = dot(p, v.d) - v.mid; if ([[x, u.needs], [y, v.needs]].some(([q, w]) => Math.abs(q) > w / 2 + 0.05 || Math.abs(q) < w * 0.3)) continue; const key = p.map((q) => Math.round(q * 50)).join(); if (seen.has(key)) continue; seen.add(key);
    const q = add(add(p, add(mul(u.d, u.off), mul(v.d, v.off))), mul(out, ((lo + hi) / 2 - dot(p, out)) * 0.02)); let d = 3; for (const f of near) d = Math.min(d, offFace(b, f, q).d); if (d < 3) { const k = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0); best[k] = Math.min(best[k], inside(b, q) ? -d : d); }
  }
  const room = Math.min(best[0] + best[3], best[1] + best[2]), sharp = u.room < 0 && v.room < 0 ? -Math.hypot(u.room, v.room) : Math.min(u.room, v.room); return room < sharp - 0.05 ? { axis: 9, d: unit(add(u.d, v.d)), room, needs: Math.hypot(u.needs, v.needs), tilt: 0, mid: 0, off: 0, corner: true } : undefined;
}
/** Drawn into the floor of an open pocket: how far it has to back out before the walls mean anything. */
export const sunk = (faces: Face[], R: Mat): Vec | undefined => { for (const k of [0, 1, 2]) for (const s of [1, -1]) { const d = mul(col(R, k), s), g = Math.min(0, ...faces.filter((f) => dot(f.n, d) > 0.985).map((f) => f.g)); if (g < -0.25 && !faces.some((f) => dot(f.n, d) < -0.985)) return mul(d, g); } return; };
export const moved = (m: Mesh, v: Vec): Mesh => ({ ...m, p: m.p.map((x, i) => x + v[i % 3]), lo: add(m.lo, v), hi: add(m.hi, v) });
/** How much of the best way out of `b` is blocked for `a`, from 0 to 1. It only has to travel its own length. */
export function blocked(a: Mesh, b: Mesh, R: Mat, step: number): number {
  let best = 1; for (const k of [0, 1, 2]) for (const s of [1, -1]) {
    const d = mul(col(R, k), s), [lo, hi] = reachOf(a, d), far = hi - lo, path = { lo: [0, 1, 2].map((i) => Math.min(a.lo[i], a.lo[i] + d[i] * far)) as Vec, hi: [0, 1, 2].map((i) => Math.max(a.hi[i], a.hi[i] + d[i] * far)) as Vec }, near = close(b, path, 0), front: number[] = []; for (let f = 0; f < a.count; f++) if (a.n[f * 3] * d[0] + a.n[f * 3 + 1] * d[1] + a.n[f * 3 + 2] * d[2] > 0.5) front.push(f);
    let shut = 0, all = 0; for (const { p } of dots(a, front, step)) { all++; if (near.some((f) => { const t = crossing(b, f, p, d); return t !== undefined && t > 0.02 && t < far; })) shut++; } if (all) best = Math.min(best, shut / all);
  }
  return best;
}
/** The walls a line from a point leaves a solid by, less the ones it comes in by, or nothing if it runs through an edge or a corner, where the facets that meet there would be counted twice or not at all. */
const leaves = (m: Mesh, [px, py, pz]: Vec, [dx, dy, dz]: Vec): number | undefined => {
  const q = m.p; let n = 0; const side = (a: number, b: number) => { const ax = q[a] - px, ay = q[a + 1] - py, az = q[a + 2] - pz, bx = q[b] - px, by = q[b + 1] - py, bz = q[b + 2] - pz; return dx * (ay * bz - az * by) + dy * (az * bx - ax * bz) + dz * (ax * by - ay * bx); };
  for (let f = 0; f < m.count; f++) { const i = f * 9; if ((q[i] < px && q[i + 3] < px && q[i + 6] < px) || (q[i + 1] < py && q[i + 4] < py && q[i + 7] < py) || (q[i + 2] < pz && q[i + 5] < pz && q[i + 8] < pz)) continue; const u = side(i, i + 3), v = side(i + 3, i + 6), w = side(i + 6, i), lo = Math.min(u, v, w), hi = Math.max(u, v, w); if (lo < -1e-7 && hi > 1e-7) continue; const nx = m.n[f * 3], ny = m.n[f * 3 + 1], nz = m.n[f * 3 + 2], den = nx * dx + ny * dy + nz * dz; if (((q[i] - px) * nx + (q[i + 1] - py) * ny + (q[i + 2] - pz) * nz) * den < 0) continue; if (lo <= 1e-7 && hi >= -1e-7) return; n += den > 0 ? 1 : -1; }
  return n;
};
/** Lines to try, all of them up and away on three axes, so whatever is behind the point can be skipped. */
const LINES = ([[2, 1, 3], [1, 3, 1.3], [3, 1.7, 1], [1, 1.9, 4.1], [2.3, 3.1, 1.1]] as Vec[]).map(unit);
/** Is a point inside a solid? Pieces drawn over each other don't cancel out. */
export const inside = (m: Mesh, p: Vec): boolean => { if ([0, 1, 2].some((k) => p[k] < m.lo[k] || p[k] > m.hi[k])) return false; for (const d of LINES) { const n = leaves(m, p, d); if (n !== undefined) return n > 0; } return false; };
/** How far a point is from triangle f, its edges included, and how far it's behind it. */
const offFace = (m: Mesh, f: number, p: Vec): { d: number; behind: number } => { const at = (c: number): Vec => { const i = f * 9 + (c % 3) * 3; return [m.p[i], m.p[i + 1], m.p[i + 2]]; }, n: Vec = [m.n[f * 3], m.n[f * 3 + 1], m.n[f * 3 + 2]], behind = dot(sub(at(0), p), n); return { behind, d: crossing(m, f, p, n) !== undefined ? Math.abs(behind) : Math.min(...[0, 1, 2].map((c) => { const a = at(c), e = sub(at(c + 1), a); return len(sub(p, add(a, mul(e, clamp(dot(sub(p, a), e) / (dot(e, e) || 1e-12), 0, 1))))); })) }; };
/** How far under a solid's skin a point lies, up to `most`. From inside a wall, the nearest bit of a round hole is often the edge between two of its flats. */
export const under = (m: Mesh, p: Vec, most: number): number => { let d = most; for (const f of close(m, { lo: p, hi: p }, most)) { const g = offFace(m, f, p); if (g.behind >= 0 && g.d < d) d = g.d; } return d; };
/** How far a line from `p` along `d` runs before it meets a wall that faces it, starting `back` behind the point. */
export const ahead = (m: Mesh, near: number[], p: Vec, d: Vec, back: number, far: number): number => { const o = sub(p, mul(d, back)); let g = Infinity; for (const f of near) { if (m.n[f * 3] * d[0] + m.n[f * 3 + 1] * d[1] + m.n[f * 3 + 2] * d[2] > -0.9) continue; const t = crossing(m, f, o, d); if (t !== undefined && t >= 0 && t - back < far && t - back < g) g = t - back; } return g; };
/** A tube whose hole comes out through the side of what it runs in: how far it stands out at worst, along how much of its length, and which way. */
export function proud(b: Mesh, at: Spot, r: number, tall: number): { far: number; share: number; way: Vec } | undefined {
  const axis = col(at.R, 2), half = mul(axis, tall / 2), ends = [add(at.t, half), sub(at.t, half)], near = close(b, { lo: [0, 1, 2].map((k) => Math.min(ends[0][k], ends[1][k]) - r) as Vec, hi: [0, 1, 2].map((k) => Math.max(ends[0][k], ends[1][k]) + r) as Vec }, 16); let far = 0, bad = 0, all = 0, way: Vec = [0, 0, 1];
  for (let z = 6 - tall / 2; z < tall / 2 - 5; z += Math.max(6, tall / 40)) {
    const c = add(at.t, mul(axis, z)), four = ([[0, 1], [0, -1], [1, 1], [1, -1]] as const).map(([k, s]) => { const d = mul(col(at.R, k), s); return { d, e: col(at.R, 1 - k), wall: ahead(b, near, add(c, mul(d, r)), d, 2, 2.5) }; }); if (![0, 2].some((i) => four[i].wall < Infinity && four[i + 1].wall < Infinity)) continue; all++; let worst = 0;
    // No wall that way: look at the skin either side of the slot, and see how far the tube stands past it.
    for (const { d, e, wall } of four) if (wall === Infinity) for (const s of [1.4, -1.4]) { const t = ahead(b, near, add(add(c, mul(d, r + 14)), mul(e, s * r)), mul(d, -1), 0, 30) - 14; if (t > 0.3 && t < r * 2 && t > worst) { worst = t; if (t > far) { far = t; way = d; } } } if (worst) bad++;
  }
  return bad > all * 0.05 ? { far, share: bad / all, way } : undefined;
}
/** The round bar or tube a part is drawn as, however many wrappers it's in, and where its middle and axis are. */
export const barOf = (s: Solid, up: Spot): { r: number; len: number; spot: Spot } | undefined => { const spot = { R: s.turn ? times(up.R, euler(s.turn)) : up.R, t: s.at ? add(up.t, turned(up.R, s.at)) : up.t }; return s.k === "rod" ? { r: s.r, len: s.len, spot } : (s.k === "join" || s.k === "cut" || s.k === "edge") && s.of[0] ? barOf(s.of[0], spot) : undefined; };
/** Every rod in a part, such as the heads and threads of a set of screws. */
export const rodsOf = (s: Solid, up: Spot): { r: number; len: number; spot: Spot }[] => { const spot = { R: s.turn ? times(up.R, euler(s.turn)) : up.R, t: s.at ? add(up.t, turned(up.R, s.at)) : up.t }; return s.k === "rod" ? [{ r: s.r, len: s.len, spot }] : s.k === "join" ? s.of.flatMap((x) => rodsOf(x, spot)) : (s.k === "cut" || s.k === "edge") && s.of[0] ? rodsOf(s.of[0], spot) : []; };
/** Panel parts have a rim that stops them falling through. The box round the piece that does go through, in the part's own frame, or nothing if there's no rim. */
export function neck(s: Solid): Neck | undefined {
  const pieces = (s: Solid, up: Spot): { lo: Vec; hi: Vec; w: Vec }[] => { const R = s.turn ? times(up.R, euler(s.turn)) : up.R, t = s.at ? add(up.t, turned(up.R, s.at)) : up.t; if (s.k === "join") return s.of.flatMap((x) => pieces(x, { R, t })); if (s.k === "cut" || s.k === "edge") return pieces(s.of[0], { R, t }); if (s.k !== "box" && s.k !== "rod") return []; const h: Vec = s.k === "box" ? mul(s.size, 0.5) : [s.r, s.r, s.len / 2], w = [0, 1, 2].map((k) => Math.abs(R[k * 3]) * h[0] + Math.abs(R[k * 3 + 1]) * h[1] + Math.abs(R[k * 3 + 2]) * h[2]) as Vec; return [{ lo: sub(t, w), hi: add(t, w), w }]; };
  const all = pieces(s, { R: euler([0, 0, 0]), t: [0, 0, 0] }), found = all.flatMap((p) => { const k = [0, 1, 2].find((k) => all.some((q) => q !== p && q.w[k] < 1.6 && p.w[k] > q.w[k] * 2 && [0, 1, 2].every((j) => j === k || q.w[j] > p.w[j] - 0.01))); return k === undefined ? [] : [{ ...p, k, big: p.w[0] * p.w[1] * p.w[2] }]; }); return found.sort((p, q) => q.big - p.big)[0];
}
export const an = (n: number) => (/^(8|11|18)(\D|$)/.test(String(n)) ? "an" : "a");
// Round holes as they were written down, in the machine's frame.
export type Hole = { item: number; at: Vec; axis: Vec; r: number; /** Across the flats: a drawn circle is really a polygon. */ wide: number; /** Where there's really a wall round it, along the axis from `at`. */ from: number; to: number };
const ringOf = (l: [number, number][]) => { const n = l.length, x = l.reduce((a, p) => a + p[0], 0) / n, y = l.reduce((a, p) => a + p[1], 0) / n, r = l.reduce((a, p) => a + Math.hypot(p[0] - x, p[1] - y), 0) / n; return n >= 8 && l.every((p) => Math.abs(Math.hypot(p[0] - x, p[1] - y) - r) < r * 0.02) ? { x, y, r, n } : undefined; };
const sides = (r: number) => Math.max(12, Math.min(48, Math.round((6 * Math.sqrt(r + 1)) / 2) * 4));
export function holesIn(b: Built, item: number, mesh: Mesh): Hole[] {
  const out: Hole[] = [], base = spotOf(b, b.m.items[item]);
  const go = (s: Solid, up: Spot, cutting: boolean) => {
    const R = s.turn ? times(up.R, euler(s.turn)) : up.R, t = s.at ? add(up.t, turned(up.R, s.at)) : up.t, here = { R, t };
    if (s.k === "cut") s.of.forEach((x, i) => go(x, here, i ? !cutting : cutting)); else if (s.k === "join") s.of.forEach((x) => go(x, here, cutting)); else if (s.k === "both" || s.k === "edge" || s.k === "shell") go(s.of[0], here, cutting);
    else if (s.k === "plate" && !cutting) for (const h of s.holes ?? []) { const c = ringOf(h); if (c) out.push({ item, at: add(t, turned(R, [c.x, c.y, s.t / 2])), axis: col(R, 2), r: c.r, wide: 2 * c.r * Math.cos(Math.PI / c.n), from: -s.t / 2, to: s.t / 2 }); }
    else if (s.k === "rod" && cutting && s.r2 === undefined && s.r <= 16) {
      // Cutters run on past the material, so feel for the wall along the way.
      const n = s.n ?? sides(s.r), wide = 2 * s.r * Math.cos(Math.PI / n), axis = col(R, 2), ex = col(R, 0), ey = col(R, 1), near = close(mesh, { lo: [0, 1, 2].map((k) => t[k] - Math.abs(axis[k]) * s.len * 0.5 - s.r) as Vec, hi: [0, 1, 2].map((k) => t[k] + Math.abs(axis[k]) * s.len * 0.5 + s.r) as Vec }, 0.1), bit = Math.max(0.4, s.len / 160); let open: number | undefined;
      for (let z = -s.len / 2 + bit / 2; ; z += bit) { const past = z > s.len / 2, o = add(t, mul(axis, z)), wall = !past && [0.3, 1.5, 2.6, 3.7, 4.9, 5.9].filter((q) => { const d = add(mul(ex, Math.cos(q)), mul(ey, Math.sin(q))); return near.some((f) => { const h = crossing(mesh, f, o, d); return h !== undefined && h > wide / 2 - 0.03 && h < s.r + 0.03; }); }).length >= 5; if (wall && open === undefined) open = z - bit / 2; if (!wall && open !== undefined) { if (z - bit / 2 - open > 0.6) out.push({ item, at: t, axis, r: s.r, wide, from: open, to: z - bit / 2 }); open = undefined; } if (past) break; }
    }
  };
  go(b.m.items[item].bits[0].s, base, false);
  // A hole that was drilled out wider since, all the way through, isn't there any more.
  return out.filter((h) => !out.some((g) => g.r > h.r + 0.01 && Math.abs(dot(g.axis, h.axis)) > 0.999 && apart(g, h.at) < g.r - h.r + 0.01 && [h.from, h.to].every((z) => { const q = dot(sub(add(h.at, mul(h.axis, z)), g.at), g.axis); return q > g.from - 0.7 && q < g.to + 0.7; })));
}
/** How far apart two lines run, for holes that should share a screw. */
export const apart = (a: { at: Vec; axis: Vec }, p: Vec): number => { const d = sub(p, a.at); return len(sub(d, mul(a.axis, dot(d, a.axis)))); };
/** Things that go into other things: which piece of the drawing is the body, how true it's made, and the room it likes across. `through`: it goes through a panel, up to its rim. A star in `what` stands for the part's name. */
export type Goes = { is: RegExp; what: string; bit: number; round?: boolean; through?: boolean; give: number; want: [number, number]; loose: string; reach?: number };
export const GOES: Goes[] = [
  { is: /^servo-/, what: "Servo in its pocket", bit: 0, give: 0.1, want: [0, 1], loose: "A strip of tape on the servo takes up the slack" },
  { is: /^(lipo|liion|lfp|npf)/, what: "Battery in its bay", bit: 0, give: 0.5, want: [0.4, 5], loose: "Pack it with foam so it can't slide", reach: 3.5 },
  { is: /^cam-/, what: "Camera in its mount", bit: 0, give: 0.1, want: [0, 1.4], loose: "A dab of hot glue or tape holds it still" },
  { is: /^(dc-jack|usb-c)-round/, what: "*", bit: 0, round: true, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut holds it" },
  { is: /^(button-|encoder|dc-jack)/, what: "*", bit: 1, round: true, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut holds it" },
  { is: /^(led-|light-ring)/, what: "*", bit: 0, round: true, through: true, give: 0.1, want: [0, 0.8], loose: "A drop of glue holds it" },
  { is: /^mx-switch/, what: "Key switch in its hole", bit: 0, give: 0.05, want: [0, 0.3], loose: "The clips won't bite. Glue it, or draw the hole smaller" },
  { is: /^estop/, what: "*", bit: 2, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut holds it" },
  { is: /^dc-inlet/, what: "*", bit: 3, through: true, give: 0.1, want: [0, 1.5], loose: "Its two screws hold it" },
  { is: /^(switch-(?!slide)|usb|jack)/, what: "*", bit: 0, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut or clip holds it" },
  { is: /^bearing-/, what: "Bearing in its seat", bit: 0, round: true, give: 0.01, want: [-0.1, 0.06], loose: "It will creep round in there. Use retaining compound, or draw the seat smaller" },
  { is: /^(gm-|nema|motor-(?![A-Z]\d))/, what: "Motor in its cradle", bit: 0, give: 0.1, want: [0, 1], loose: "Shim it with tape, or it will twist under load" },
  { is: /^(spar|carbon|tube|boom)-?/, what: "Tube in its hole", bit: 0, round: true, give: 0.1, want: [0, 0.8], loose: "Bed it in glue" },
  { is: /^(display|driver|speaker|lidar|ld19|fan)-?/, what: "", bit: 0, give: 0.2, want: [0, 2], loose: "Hold it with a frame or a bead of glue" },
];
export const SCREWED = /\bM(\d(?:\.\d)?)\b/g, BRAND = /^(Feetech|Dynamixel|Raspberry|Jetson|Bluetooth|Arduino|[A-Z][a-z]+[A-Z]|[A-Z][a-z]+ [A-Z][a-z])/, lower = (n: string) => (/^[A-Z][a-z]/.test(n) && !BRAND.test(n) ? n[0].toLowerCase() + n.slice(1) : n), plain = (i: Item) => lower(i.name.split(",")[0].replace(/\s*\(.*?\)/g, "")), many = (s: string) => { const head = s.split(/ (?:with|for|of|on|in|to|and|under|from|through|that) /)[0]; return /^(two|three|four|five|six|seven|eight)\b/i.test(s) || (/[a-z]s$/.test(head) && !/(ss|us|is|\b(lens|canvas|gas))$/i.test(head)); }, cap = (s: string) => s.replace(/^./, (x) => x.toUpperCase()), list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
export type Look = { /** Your own printer, from `tune`. */ printer?: Printer };
export type Told = { value: number; limit: number; unit: string; better: "less" | "more" };
/** How thick a bought screw's thread is, in mm, and whether it cuts its own way into wood. 0 if it isn't a screw. */
export const threadOf = (i: Item): { d: number; wood: boolean } => { const own = /^(?:wood-)?screw-(\d|wood|wall-\d|round)/.test(i.type) ? Number(/(\d+(?:\.\d)?) × \d/.exec(i.name)?.[1]) || 0 : 0, m = Number(/\bM(\d+(?:\.\d)?)/.exec(i.name)?.[1]); return own ? { d: own, wood: true } : { d: /^(?!u-)(\w+-)?bolts?(-|$)|^(screw-m|grub-|thumb-screw)/.test(i.type) && SCREW[m] ? m : 0, wood: false }; };
export type Row = Fit & { spin?: boolean; say?: string; told?: Told; /** Changes worked out for the whole joint, where one size isn't enough. */ cures?: Fix[] };
