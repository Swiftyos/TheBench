// Rounded bodies and what grows on them, for anything that should look alive. Everything is drawn where it really is, in millimetres: x to the front, y to its own left, z up. Pairs are drawn once, on the left, and turned over for the right.
import { join, oval, plate, put, trimmed, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { smooth } from "../parts";
import { ball as egglump, block, limb as sausage, placed, tower, type Lump } from "./lumps";
import type { Piece, Seat, Table } from "./way";

/** To a hundredth of a millimetre: nobody can make it finer, and it's a third of the writing. */
const short = (p: Vec): Vec => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, Math.round(p[2] * 100) / 100];
const RAD = Math.PI / 180, clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v));
export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: Vec): Vec => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- bodies ----
/** One slice of a body: how far along, how deep, how wide, how far its middle is moved, and how square it is (2 is round, 6 nearly a box). */
export type Row = [along: number, deep: number, wide: number, off: number, square: number];
/** Slices going up from `at`, or from back to front when it lies down. */
export type Body = { rows: Row[]; at: Vec; lying?: boolean; /** Degrees its front is lifted, when it lies. */ tilt?: number };
/** An egg this long, deep and wide. `low` and `top` are how fat its two ends are beside each other, `n` how square it is from above and `m` from the side. `lean` moves its far end over. */
export function egg(at: Vec, long: number, deep: number, wide: number, o: { low?: number; top?: number; n?: number; m?: number; lean?: number; lying?: boolean; tilt?: number } = {}): Body {
  const { low = 1, top = 1, n = 2, m = 2, lean = 0 } = o, N = 14, f = (u: number) => Math.max(0.04, (1 - Math.abs(2 * u - 1) ** m) ** (1 / m)) * (low + (top - low) * u), us = Array.from({ length: N + 1 }, (_, i) => (1 - Math.cos((i / N) * Math.PI)) / 2), most = Math.max(...us.map(f)); return { at, ...(o.lying ? { lying: true, tilt: o.tilt ?? 0 } : {}), rows: us.map((u): Row => [(u - 0.5) * long, (deep * f(u)) / most, (wide * f(u)) / most, lean * (u - 0.5), n]) };
}
/** A body from slices somebody has worked out, `long` from end to end, each a share of its depth and width. */
export const slices = (at: Vec, long: number, deep: number, wide: number, rows: [number, number, number, number?, number?][], lying = false): Body => ({ at, ...(lying ? { lying } : {}), rows: rows.map(([u, d, w, off = 0, n = 2.2]): Row => [(u - 0.5) * long, deep * d, wide * w, off * deep, n]) });
const place = (b: Body, x: number, y: number, z: number): Vec => { if (!b.lying) return [b.at[0] + x, b.at[1] + y, b.at[2] + z]; const a = (b.tilt ?? 0) * RAD, c = Math.cos(a), s = Math.sin(a); return [b.at[0] + z * c - x * s, b.at[1] + y, b.at[2] + z * s + x * c]; };
/** Is this place in it? */
export const inside = (b: Body, p: Vec): boolean => { const [dx, y, dz] = add(p, b.at, -1), a = (b.tilt ?? 0) * RAD, c = Math.cos(a), s = Math.sin(a), [x, z] = b.lying ? [dz * c - dx * s, dx * c + dz * s] : [dx, dz], [z0, z1] = ends(b); if (z < z0 || z > z1) return false; const [, l, w, off, n] = rowAt(b, z); return (2 * Math.abs(x - off) / l) ** n + (2 * Math.abs(y) / w) ** n <= 1; };
export const rowAt = (b: Body, z: number): Row => { const r = b.rows; if (z <= r[0][0]) return r[0]; for (let i = 1; i < r.length; i++) if (z <= r[i][0]) { const a = r[i - 1], c = r[i], f = (z - a[0]) / (c[0] - a[0] || 1); return a.map((v, k) => v + (c[k] - v) * f) as Row; } return r[r.length - 1]; };
export const ends = (b: Body): [number, number] => [b.rows[0][0], b.rows[b.rows.length - 1][0]];
/** The solid itself, `grow` mm fatter all round, or only what's between two places along it: a belt, a sleeve, a coat. */
export function flesh(b: Body, grow = 0, from = -Infinity, to = Infinity): Solid {
  const [z0, z1] = ends(b), lo = Math.max(from, z0), hi = Math.min(to, z1), rows = [rowAt(b, lo), ...b.rows.filter((r) => r[0] > lo + 0.01 && r[0] < hi - 0.01), rowAt(b, hi)].map((r, i, l): Row => [i === 0 && from <= z0 ? r[0] - grow : i === l.length - 1 && to >= z1 ? r[0] + grow : i === 0 ? lo : i === l.length - 1 ? hi : r[0], r[1] + 2 * grow, r[2] + 2 * grow, r[3], r[4]]);
  return telling({ k: "loft", rings: rows.map(([z, l, w, x, n]) => oval(l, w, n, 36).map(([p, q]) => short(place(b, p + x, q, z)))) }, (p) => inside({ ...b, rows }, p), (part) => { const most = Math.max(...rows.map((r) => Math.min(r[1], r[2]))) / 2; return [stout(placed(tower(part, rows.map(([z, l, w, x]) => ({ z, deep: Math.max(most * 0.12, l / 2), wide: Math.max(most * 0.12, w / 2), x }))), b.at, b.lying ? [0, (b.tilt ?? 0) - 90, 180] : undefined), most * 0.3)]; });
}
/** A place on its skin and which way it faces there: `a` degrees round from the front (from the top when it lies), towards its left, and `z` along it. */
export function on(b: Body, a: number, z: number, out = 0): { at: Vec; way: Vec } {
  const p = (a: number, z: number): Vec => { const [, l, w, x, n] = rowAt(b, z), c = Math.cos(a * RAD), s = Math.sin(a * RAD), r = (Math.abs(c / (l / 2)) ** n + Math.abs(s / (w / 2)) ** n) ** (-1 / n); return place(b, x + r * c, r * s, z); }, [z0, z1] = ends(b), e = (z1 - z0) * 0.03, q = p(a, clamp(z, z0, z1)), w = unit(cross(add(p(a + 2, z), p(a - 2, z), -1), add(p(a, Math.min(z1, z + e)), p(a, Math.max(z0, z - e)), -1))), way = b.lying ? (w.map((v) => -v) as Vec) : w; return { at: add(q, way, out), way };
}
/** Looking at some bodies from the front: where the skin is this far to the left and this high, and which way it faces there. */
export type Skin = (y: number, z: number, out?: number) => { at: Vec; way: Vec };
export const skinOf = (...l: Body[]): Skin => {
  const far = l.flatMap((b) => b.rows.flatMap(([z, d, , off]) => [place(b, off + d / 2, 0, z)[0], place(b, off - d / 2, 0, z)[0]])), hi = Math.max(...far) + 1, lo = Math.min(...far), size = Math.max(...l.map((b) => ends(b)[1] - ends(b)[0])), e = size * 0.03, is = (x: number, y: number, z: number) => l.some((b) => inside(b, [x, y, z])), had = new Map<string, number>();
  // Where nothing is straight ahead the nearest place to the middle that has something will do.
  const x = (y: number, z: number): number => { const k = `${y.toFixed(2)},${z.toFixed(2)}`, was = had.get(k); if (was !== undefined) return was; const step = (hi - lo) / 48; let a = hi; while (a > lo && !is(a, y, z)) a -= step; if (a <= lo) { const v = Math.abs(y) > size * 0.02 ? x(y * 0.93, z) : lo; had.set(k, v); return v; } let b = a + step; for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (is(m, y, z)) a = m; else b = m; } had.set(k, a); return a; };
  return (y, z, out = 0) => { const q = x(y, z), way = unit([1, clamp(-(x(y + e, z) - x(y - e, z)) / (2 * e), -2.5, 2.5), clamp(-(x(y, z + e) - x(y, z - e)) / (2 * e), -2.5, 2.5)]); return { at: add([q, y, z], way, out), way }; };
};
/** How high its top is this far to the left. */
export const topAt = (b: Body, y: number): number => { const [z0, z1] = ends(b); for (let i = 40; i >= 0; i--) { const z = z0 + ((z1 - z0) * i) / 40; if (rowAt(b, z)[2] / 2 >= Math.abs(y)) return b.at[2] + z; } return b.at[2] + z0; };

// ---- limbs, tails, horns ----
/** Follows a path, thinning as it goes: `r` is how thick it is from 0 at the start to 1 at the end, or [sideways, up] where it's flat. Rounded at both ends. */
export function worm(path: Vec[], r: (u: number) => number | V2, o: { n?: number; up?: Vec; straight?: boolean; square?: number } = {}): Solid {
  const pts = o.straight ? path : smooth(path, 6), n = o.n ?? 16, N = pts.length - 1, rings: Vec[][] = [], along: { p: Vec; t: Vec; u: Vec; v: Vec; R: V2 }[] = []; let up: Vec = o.up ?? [0, 0, 1];
  pts.forEach((p, i) => { const t = unit(add(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)], -1)); if (!i && Math.abs(dot(up, t)) > 0.97) up = Math.abs(t[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]; up = unit(add(up, t, -dot(up, t))); const u = up, v = cross(t, u), q = r(i / N), R: V2 = typeof q === "number" ? [q, q] : q, low = Math.min(...R), gap = add(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)], -1), ring = (c: Vec, k: number) => oval(R[0] * 2 * k, R[1] * 2 * k, o.square ?? 2, n).map(([a, b]): Vec => short([c[0] + v[0] * a + u[0] * b, c[1] + v[1] * a + u[1] * b, c[2] + v[2] * a + u[2] * b]));
    along.push({ p, t: gap.map((v) => v / (dot(gap, gap) || 1)) as Vec, u, v, R }); if (!i) for (const g of [80, 55, 28]) rings.push(ring(add(p, t, -low * Math.sin(g * RAD)), Math.cos(g * RAD))); rings.push(ring(p, 1)); if (i === N) for (const g of [28, 55, 80]) rings.push(ring(add(p, t, low * Math.sin(g * RAD)), Math.cos(g * RAD))); });
  return telling({ k: "loft", rings }, (q) => along.some(({ p, t, u, v, R }) => { const d = add(q, p, -1); return Math.abs(dot(d, t)) < 0.6 && (dot(d, v) / R[0]) ** 2 + (dot(d, u) / R[1]) ** 2 < 1; }), (part) => { const each = o.straight ? 1 : 4, l = along.filter((_, i) => i % each === 0 || i === N), thick = (R: V2) => (R[0] + R[1]) / 2; const most = Math.max(...along.map((q) => thick(q.R))); return along.some(({ R }) => Math.max(...R) > 2.4 * Math.min(...R)) ? [] : l.slice(1).map((q, i) => stout(sausage(part, l[i].p, q.p, Math.max(most * 0.2, thick(l[i].R)), Math.max(most * 0.2, thick(q.R))), most * 0.4)); });
}
/** Straight, or bent once in the middle, from one thickness to another. */
export const limb = (a: Vec, b: Vec, r0: number, r1: number, o: { by?: Vec; square?: number } = {}): Solid => (o.by ? worm([a, o.by, b], (u) => r0 + (r1 - r0) * u, { square: o.square }) : worm([a, b], (u) => r0 + (r1 - r0) * u, { straight: true, square: o.square }));

// ---- flat things: ears, wings, fins, as outlines from [0, 0] ----
const curve = (p: V2[], each = 7): V2[] => smooth(p.map(([x, y]): Vec => [x, y, 0]), each).map(([x, y]): V2 => [x, y]);
/** From one place to another in `n` bows, out for feathers or in for a bat's wing. */
const scallops = (a: V2, b: V2, n: number, bow: number): V2[] => Array.from({ length: n * 6 }, (_, i): V2 => { const u = i / (n * 6), k = (u * n) % 1, d: V2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n], s = Math.sin(k * Math.PI) * bow; return [a[0] + (b[0] - a[0]) * u + d[1] * s, a[1] + (b[1] - a[1]) * u - d[0] * s]; });
/** Outlines one long and one wide, root at [0, 0] and growing along the first number. The second is up, or to the front. */
export const FLAT: Record<string, V2[]> = {
  leaf: curve([[0, 0], [0.12, 0.3], [0.45, 0.5], [0.8, 0.32], [1, 0], [0.8, -0.32], [0.45, -0.5], [0.12, -0.3], [0, 0]]).slice(0, -1),
  point: curve([[0, 0.5], [0.45, 0.4], [0.8, 0.14], [1, 0]]).concat(curve([[1, 0], [0.8, -0.14], [0.45, -0.4], [0, -0.5]]).slice(1)),
  round: Array.from({ length: 28 }, (_, i): V2 => { const a = (i / 28) * 2 * Math.PI; return [0.5 - 0.5 * Math.cos(a), 0.5 * Math.sin(a)]; }),
  feather: [...curve([[0, 0.12], [0.22, 0.42], [0.55, 0.56], [0.86, 0.44], [1, 0.16]]), ...scallops([1, 0.16], [0, -0.44], 5, 0.34)],
  bat: [...curve([[0, 0.05], [0.2, 0.36], [0.42, 0.56]]), ...curve([[0.42, 0.56], [0.75, 0.42], [1, 0.02]]).slice(1), ...scallops([1, 0.02], [0, -0.3], 3, -0.3)],
  butterfly: [...curve([[0, 0.06], [0.35, 0.46], [0.8, 0.6], [1, 0.42], [0.86, 0.12], [0.56, 0]]), ...curve([[0.56, 0], [0.76, -0.16], [0.74, -0.44], [0.46, -0.56], [0.14, -0.32], [0, -0.06]]).slice(1)],
  fin: curve([[0, 0.5], [0.4, 0.34], [0.8, 0.02], [1, -0.34]]).concat(curve([[1, -0.34], [0.62, -0.3], [0.25, -0.42], [0, -0.5]]).slice(1)),
  fork: [...curve([[0, 0.12], [0.4, 0.26], [1, 0.5]]), ...curve([[1, 0.5], [0.72, 0.14], [0.68, 0], [0.72, -0.14], [1, -0.5]]).slice(1), ...curve([[1, -0.5], [0.4, -0.26], [0, -0.12]]).slice(1)],
};
/** One of those outlines, `long` by `wide`, `t` thick, growing from `at` along `out` with its other side along `up`. */
export function flat(line: V2[], long: number, wide: number, t: number, at: Vec, out: Vec, up: Vec): Solid {
  const x = unit(out), z = unit(cross(x, up)), y = cross(z, x), turn = euler([[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]]); return put(plate(line.map(([a, b]): V2 => [a * long, b * wide]), t, [], [0, 0, -t / 2]), at, turn);
}
type M3 = [Vec, Vec, Vec];
/** Degrees about x, then y, then z, for a turn written as rows of a matrix. */
function euler(m: M3): Vec { const b = -Math.asin(clamp(m[2][0], -1, 1)), c = Math.cos(b); return Math.abs(c) > 1e-6 ? [Math.atan2(m[2][1], m[2][2]) / RAD, b / RAD, Math.atan2(m[1][0], m[0][0]) / RAD] : [0, b / RAD, Math.atan2(-m[0][1], m[1][1]) / RAD]; }

// ---- on the skin ----
/** Something flat that follows the skin: a painted eye, a cheek, a pale belly, a mask. `half` is half its width and half its height, `t` how far it stands proud. */
export function patch(skin: Skin, y: number, z: number, half: V2, t: number, o: { n?: number; sink?: number } = {}): Solid {
  const rings: Vec[][] = [], sink = o.sink ?? 0.8, ring = (k: number, out: number) => oval(half[0] * 2 * k, half[1] * 2 * k, o.n ?? 2, 24).map(([u, v]) => short(skin(y + u, z + v, out).at)); for (const k of [0.05, 0.35, 0.65, 0.88]) rings.push(ring(k, t)); rings.push(ring(0.97, t * 0.72), ring(1, 0.1)); for (const k of [1, 0.65, 0.35, 0.05]) rings.push(ring(k, -sink)); return { k: "loft", rings };
}
/** A line drawn on the skin through these places, each how far to its left and how high: a mouth, a seam, an eyebrow. */
export const line = (skin: Skin, pts: V2[], r: number): Solid => worm(pts.map(([y, z]) => skin(y, z, r * 0.25).at), () => r, { n: 10 });
/** Cloth, or anything thin and bent: rows of places on its outside, `t` thick, growing inwards. */
export function sheet(rows: Vec[][], t: number): Solid {
  const R = rows.length, C = rows[0].length, way = (i: number, j: number): Vec => unit(cross(add(rows[i][Math.min(C - 1, j + 1)], rows[i][Math.max(0, j - 1)], -1), add(rows[Math.min(R - 1, i + 1)][j], rows[Math.max(0, i - 1)][j], -1))), p: number[] = [], tri: number[] = [], id = (i: number, j: number, b: number) => (b * R + i) * C + j; for (const b of [0, 1]) rows.forEach((r, i) => r.forEach((q, j) => p.push(...add(q, way(i, j), b ? -t : 0))));
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) { tri.push(id(i, j, 0), id(i, j + 1, 0), id(i + 1, j + 1, 0), id(i, j, 0), id(i + 1, j + 1, 0), id(i + 1, j, 0), id(i, j, 1), id(i + 1, j + 1, 1), id(i, j + 1, 1), id(i, j, 1), id(i + 1, j, 1), id(i + 1, j + 1, 1)); }
  const edge = (a: [number, number], b: [number, number]) => tri.push(id(...a, 0), id(...a, 1), id(...b, 1), id(...a, 0), id(...b, 1), id(...b, 0)); for (let j = 0; j + 1 < C; j++) { edge([0, j], [0, j + 1]); edge([R - 1, j + 1], [R - 1, j]); } for (let i = 0; i + 1 < R; i++) { edge([i + 1, 0], [i, 0]); edge([i, C - 1], [i + 1, C - 1]); } return { k: "mesh", p, t: tri };
}

// ---- from a drawing to a piece ----
const box = (l: Vec[]): [Vec, Vec] => [[0, 1, 2].map((k) => l.reduce((m, p) => Math.min(m, p[k]), Infinity)) as Vec, [0, 1, 2].map((k) => l.reduce((m, p) => Math.max(m, p[k]), -Infinity)) as Vec];
/** Places on a solid, enough of them to say how far it reaches and whether any of it shows. */
export function points(s: Solid): Vec[] {
  const corners = ([a, b]: [Vec, Vec]): Vec[] => [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec => [i & 1 ? a[0] : b[0], i & 2 ? a[1] : b[1], i & 4 ? a[2] : b[2]]), ringed = (r: number, z: number): Vec[] => Array.from({ length: 24 }, (_, i): Vec => [r * Math.cos((i * Math.PI) / 12), r * Math.sin((i * Math.PI) / 12), z]);
  const turn = (p: Vec, d?: Vec): Vec => { if (!d) return p; let [x, y, z] = p; const [a, b, c] = d.map((v) => v * RAD); [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]; [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)]; return [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c), z]; }, set = (s: Solid, l: Vec[]) => l.map((p) => add(turn(p, s.turn), s.at ?? [0, 0, 0]));
  const go = (s: Solid): Vec[] => { switch (s.k) {
    case "box": return set(s, corners([s.size.map((v) => -v / 2) as Vec, s.size.map((v) => v / 2) as Vec])); case "rod": return set(s, [...ringed(s.r, -s.len / 2), ...ringed(s.r2 ?? s.r, s.len / 2)]); case "ball": return set(s, Array.from({ length: 13 }, (_, i) => ringed(s.r * Math.sin((i * Math.PI) / 12), s.r * Math.cos((i * Math.PI) / 12))).flat().map((p): Vec => (s.squash ? [p[0] * s.squash[0], p[1] * s.squash[1], p[2] * s.squash[2]] : p)));
    case "plate": return set(s, s.line.flatMap(([x, y]): Vec[] => [[x, y, 0], [x, y, s.t]])); case "spin": return set(s, s.line.flatMap(([r, z]) => ringed(r, z))); case "loft": return set(s, s.rings.flatMap((r, i) => { const q = s.rings[i - 1], n = i ? Math.min(6, Math.floor(Math.hypot(...add(r[0], q[0], -1)) / (Math.hypot(...add(r[0], r[r.length >> 1], -1)) || 1))) : 0; return [...Array.from({ length: n }, (_, j) => r.map((p, m) => add(q[m], add(p, q[m], -1), (j + 1) / (n + 1)))).flat(), ...r]; })); case "mesh": return set(s, Array.from({ length: s.p.length / 3 }, (_, i): Vec => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]]));
    case "cut": return set(s, go(s.of[0])); case "both": { const l = s.of.map((x) => box(go(x))); return set(s, corners([[0, 1, 2].map((k) => Math.max(...l.map((b) => b[0][k]))) as Vec, [0, 1, 2].map((k) => Math.min(...l.map((b) => b[1][k]))) as Vec])); } default: return set(s, s.of.flatMap(go)); } };
  return go(s);
}
/** Where half way is between how far places reach one way and the other: the plane something even lies along. */
const middle = (l: Vec[], way: Vec): number => { const d = l.map((p) => dot(p, way)); return (d.reduce((a, v) => Math.min(a, v), Infinity) + d.reduce((a, v) => Math.max(a, v), -Infinity)) / 2; };
/** How far a solid reaches, near enough. */
export const reach = (s: Solid): [Vec, Vec] => box(points(s));
/** Whether a place is inside the lumps and tubes made here. What isn't known says no. */
const knows = new WeakMap<Solid, (p: Vec) => boolean>(), lumpy = new WeakMap<Solid, (part: string) => Lump[]>(), telling = (s: Solid, f: (p: Vec) => boolean, l: (part: string) => Lump[]): Solid => { knows.set(s, f); lumpy.set(s, l); return s; };
/** Whoever makes a skin for it looks as closely as its thinnest place needs. A tip doesn't count, or that would take all day. */
const stout = (l: Lump, r: number): Lump => ({ ...l, r: Math.max(l.r, r) });
/** The same drawing in plain lumps, for whoever cuts cloth to it or works yarn round it. Nothing for what's flat. */
export function lumpsIn(s: Solid, part: string): Lump[] {
  const k = s.k === "ball" ? s.squash ?? [1, 1, 1] : [1, 1, 1], l = s.k === "join" ? s.of.flatMap((q) => lumpsIn(q, part)) : s.k === "cut" ? lumpsIn(s.of[0], part) : s.k === "ball" ? [stout(egglump(part, [0, 0, 0], k.map((v) => v * s.r) as Vec), s.r * 0.4)] : s.k === "box" ? [stout(block(part, [0, 0, 0], s.size.map((v) => v / 2) as Vec, Math.min(...s.size) * 0.3), Math.max(...s.size) * 0.15)] : lumpy.get(s)?.(part) ?? []; return s.at || s.turn ? l.map((x) => placed(x, s.at ?? [0, 0, 0], s.turn)) : l;
}
export function within(s: Solid, p: Vec): boolean {
  let q = add(p, s.at ?? [0, 0, 0], -1); if (s.turn) { let [x, y, z] = q; const [a, b, c] = s.turn.map((v) => -v * RAD); [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]; [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)]; [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]; q = [x, y, z]; }
  const f = knows.get(s); if (f) return f(q); switch (s.k) { case "ball": { const k = s.squash ?? [1, 1, 1]; return Math.hypot(q[0] / k[0], q[1] / k[1], q[2] / k[2]) < s.r; } case "box": return s.size.every((v, i) => Math.abs(q[i]) < v / 2); case "join": return s.of.some((o) => within(o, q)); case "cut": return within(s.of[0], q) && !s.of.slice(1).some((o) => within(o, q)); default: return false; }
}
/** One place for a drawing: as it is, turned over to its right about the plane it's the same on both sides of (`flat` is square to that), and then turned about something upright. */
export type Spot = { s: Solid; over?: Vec; turn?: number; about?: Vec; /** The same again, this far away. */ off?: Vec };
/** Everything drawn on this Table so far, where it really is. */
const drawn = new WeakMap<Table, { p: Piece; s: Solid; lo: Vec; hi: Vec }[]>();
/** What has been drawn for a piece, one solid for each copy, where it really is. */
export const drawnFor = (t: Table, p: Piece): Solid[] => (drawn.get(t) ?? []).filter((q) => q.p === p).map((q) => q.s);
/** Puts a piece where it was drawn, one copy for each drawing, each cut to clear whatever was drawn before it. A copy that would be hidden is left out. */
export function draw(t: Table, p: Piece, spots: Solid | Spot[], more: Partial<Seat> = {}): Seat[] {
  const shapes: Solid[] = [], before = drawn.get(t) ?? [], seats: Seat[] = []; for (const q of Array.isArray(spots) ? spots : [{ s: spots } as Spot]) {
    const dots = points(q.s), [lo, hi] = box(dots), c = add(lo, hi).map((v) => v / 2) as Vec, size = add(hi, lo, -1).map((v) => Math.max(0.3, v)) as Vec, own = put(q.s, c.map((v) => -v) as Vec), n = q.over && unit(q.over); let m: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c1 = n ? add(c, n, 2 * (middle(dots, n) - dot(c, n))) : c, at = add(n ? [c1[0], -c1[1], c1[2]] : c, q.off ?? [0, 0, 0]);
    if (n) m = [0, 1, 2].map((i) => [0, 1, 2].map((j) => ((i === j ? 1 : 0) - 2 * n[i] * n[j]) * (i === 1 ? -1 : 1))) as M3; if (q.turn) { const a = q.turn * RAD, [x, y] = [Math.cos(a), Math.sin(a)], o = q.about ?? [0, 0, 0], d = add(at, o, -1); at = [o[0] + d[0] * x - d[1] * y, o[1] + d[0] * y + d[1] * x, at[2]]; m = [m[0].map((v, j) => v * x - m[1][j] * y) as Vec, m[0].map((v, j) => v * y + m[1][j] * x) as Vec, m[2]]; }
    const turn = q.over || q.turn ? euler(m) : undefined, s = put(own, at, turn), [l2, h2] = turn ? reach(s) : [add(lo, add(at, c, -1)), add(hi, add(at, c, -1))], back = (o: Solid): Solid => { const there = put(o, at.map((v) => -v) as Vec); return turn ? put(put(put(there, [0, 0, 0], [0, 0, -turn[2]]), [0, 0, 0], [0, -turn[1], 0]), [0, 0, 0], [-turn[0], 0, 0]) : there; };
    const away = before.filter((b) => [0, 1, 2].every((k) => b.lo[k] < h2[k] && b.hi[k] > l2[k])).map((b) => back(b.s)); if (away.length && dots.filter((v) => { const w = add(v, c, -1).map((x) => x * 0.97) as Vec; return !away.some((o) => within(o, w)); }).length <= dots.length * 0.05) continue;
    before.push({ p, s, lo: l2, hi: h2 }); shapes.push(trimmed(own, ...away)); seats.push({ at, size, ...(turn ? { roll: turn[0], tip: turn[1], turn: turn[2] } : {}), as: "box", ...more }); }
  if (!seats.length) { t.drop(p, "it would be hidden inside the rest"); return []; } drawn.set(t, before); p.fitted = true; p.form = (_, k) => [{ id: "", name: "", s: shapes[k] ?? shapes[0] }]; return t.put(p, ...seats);
}
/** Both of a pair, from the left one. `flat` is square to the plane that cuts it into two alike halves. */
export const both = (s: Solid, flat: Vec): Spot[] => [{ s }, { s, over: flat }];
export { join, put };
