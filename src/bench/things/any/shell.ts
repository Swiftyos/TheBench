// A hard shell round part of somebody, or a band that follows them: a helmet, a mask, a bracer, a breastplate, a strap. Both follow the same lumps a body is made of, stand off them by as much air or padding as they're told, and a shell can be made so that it comes off again.
import { both, cut, plate, type Solid, type V2 } from "../../machine/solid";
import { cross, type Lump } from "./lumps";
import type { Vec } from "./way";

const { cos, sin, max, min } = Math, DEG = Math.PI / 180;
/** How far out from `c`, going `d`, these lumps reach once they're moved out by `g`. 0 if `c` isn't in them. */
export const reach = (l: Lump[], c: Vec, d: Vec, g: number, far = 700): number => { const deep = (r: number) => max(...l.map((q) => q.f(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r, g))); if (deep(0) <= 0) return 0; let a = 0, b = far; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (deep(m) > 0) a = m; else b = m; } return a; };
export type Drawn = { solid: Solid; lo: Vec; hi: Vec };
const bounds = (rings: Vec[][]): { lo: Vec; hi: Vec } => { const all = rings.flat(); return { lo: [0, 1, 2].map((k) => all.reduce((m, p) => min(m, p[k]), Infinity)) as Vec, hi: [0, 1, 2].map((k) => all.reduce((m, p) => max(m, p[k]), -Infinity)) as Vec }; };

/**
 * A shell round `l` from the height `lo` up to `hi`, or closed over the top if that isn't said. `off`: which way it's lifted off, so nowhere is it narrower than what has to go past. `more` stands it off further in places, by height and by degrees round from the front. `full` is the same without the hollow, and `at` a point on the outside.
 */
export function cast(l: Lump[], o: { lo: number; hi?: number; gap: number; wall: number; c?: [number, number]; off?: "up" | "down"; more?: (z: number, deg: number) => number }): Drawn & { full: Solid; at: (z: number, deg: number) => Vec } {
  const N = 48, c = o.c ?? [(l[0].lo[0] + l[0].hi[0]) / 2, (l[0].lo[1] + l[0].hi[1]) / 2], mid = o.hi === undefined ? (l[0].lo[2] + l[0].hi[2]) / 2 : (o.lo + o.hi) / 2, m = o.more ?? (() => 0);
  const skin = (g: number, from: number, to?: number): Vec[][] => {
    const top = to ?? mid + reach(l, [c[0], c[1], mid], [0, 0, 1], g), n = to === undefined ? 20 : max(3, min(22, Math.ceil((top - from) / 14))), zs = Array.from({ length: n + (to === undefined ? 0 : 1) }, (_, i) => (to === undefined ? from + (top - from) * sin((i / n) * 90 * DEG) : from + ((top - from) * i) / n)), r = zs.map((z) => Array.from({ length: N }, (_, k) => { const d = (k * 360) / N, x = max(0.6, reach(l, [c[0], c[1], z], [cos(d * DEG), sin(d * DEG), 0], g)); return x < 1 ? x : x + m(z, d > 180 ? d - 360 : d); }));
    if (o.off === "up") for (let i = r.length - 2; i >= 0; i--) r[i] = r[i].map((x, k) => max(x, r[i + 1][k])); else if (o.off === "down") for (let i = 1; i < r.length; i++) r[i] = r[i].map((x, k) => max(x, r[i - 1][k]));
    return r.map((row, i) => row.map((x, k): Vec => [c[0] + x * cos((k * 360 * DEG) / N), c[1] + x * sin((k * 360 * DEG) / N), zs[i]]));
  }, out = skin(o.gap + o.wall, o.lo, o.hi), full: Solid = { k: "loft", rings: out }, at = (z: number, deg: number): Vec => { const i = max(0, out.findLastIndex((q) => q[0][2] <= z)), k = ((Math.round((deg / 360) * N) % N) + N) % N; return [out[i][k][0], out[i][k][1], z]; };
  return { solid: cut(full, { k: "loft", rings: skin(o.gap, o.lo - 1, o.hi === undefined ? undefined : o.hi + 1) }), full, at, ...bounds(out) };
}
/** Only what's between these angles, going round from the front to the left. */
export const slice = (s: Drawn, from: number, to: number, c: [number, number] = [0, 0]): Drawn => { const line: V2[] = [c, ...Array.from({ length: 13 }, (_, i): V2 => { const a = (from + ((to - from) * i) / 12) * DEG; return [c[0] + 1500 * cos(a), c[1] + 1500 * sin(a)]; })], solid = both(s.solid, plate(line, s.hi[2] - s.lo[2] + 10, [], [0, 0, s.lo[2] - 5])), over = Math.abs(to - from) < 200 ? min(cos(from * DEG), cos(to * DEG)) : -1, R = s.hi[0] - c[0]; return { solid, lo: [from <= -90 || to >= 90 ? s.lo[0] * -min(0, over) + c[0] * (1 + min(0, over)) : c[0] + R * max(0, over) * 0.8, s.lo[1], s.lo[2]], hi: s.hi }; };
/** A band that follows them in one plane: under a chin, over a shoulder, right round a waist. Degrees run from `u` towards `v`, seen from the middle `c`, which has to be inside them. Pulled tight, so it goes straight across hollows. */
export function strip(l: Lump[], o: { c: Vec; u: Vec; v: Vec; from?: number; to?: number; gap: number; thick: number; wide: number; /** How far out both its ends are, when they're fixed to something that stands off. */ ends?: number }): Drawn & { a: Vec; b: Vec } {
  const from = o.from ?? 0, to = o.to ?? 360, n = Math.ceil((to - from) / 5), w = cross(o.u, o.v), way = (a: number): Vec => [0, 1, 2].map((k) => o.u[k] * cos(a) + o.v[k] * sin(a)) as Vec, as = Array.from({ length: n + 1 }, (_, i) => (from + ((to - from) * i) / n) * DEG), r = as.map((a, i) => (o.ends && (i === 0 || i === n) ? o.ends : reach(l, o.c, way(a), o.gap)));
  // Where a straight line between two places on it would go further out, that's where a tight band is.
  const tight = r.map((x, i) => { let best = x; for (let p = max(0, i - 24); p < i; p++) for (let q = i + 1; q <= min(n, i + 24); q++) { const A = as[i] - as[p], B = as[q] - as[i]; if (A + B > 2.9) continue; best = max(best, (r[p] * r[q] * sin(A + B)) / max(1e-6, r[p] * sin(A) + r[q] * sin(B))); } return best; });
  const pt = (i: number, x: number, s: number): Vec => { const d = way(as[i]); return [0, 1, 2].map((k) => o.c[k] + d[k] * x + (w[k] * s * o.wide) / 2) as Vec; }, rings = tight.map((x, i) => [pt(i, x, -1), pt(i, x, 1), pt(i, x + o.thick, 1), pt(i, x + o.thick, -1)]); return { solid: { k: "loft", rings }, ...bounds(rings), a: pt(0, tight[0] + o.thick / 2, 0), b: pt(n, tight[n] + o.thick / 2, 0) };
}
