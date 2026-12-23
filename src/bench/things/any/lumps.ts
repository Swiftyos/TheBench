// What gives a soft thing its shape: lumps of space, each of which can say how far inside it a point is. They come from the thing's own pieces, from the body that wears it, or from the object inside. Nothing here knows what's being made.
import type { Vec } from "../../sim/engine";
import { BODY, type Fits } from "../sizes";
import { ROUND, UP, axisOf, type Shape } from "../pieces";

const { min, max, abs, hypot, sin, cos, sqrt, PI } = Math, DEG = PI / 180;
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: Vec): Vec => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, far = (a: Vec, b: Vec) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a: Vec, b: Vec, f: number): Vec => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Millimetres inside its surface once that has been moved out by `g`. Below 0 is outside. */
export type Field = (x: number, y: number, z: number, g: number) => number;
/** Lumps of the same `part` share one smooth skin; pieces are cut apart where two parts meet. `a` to `b` is its long way, `r` about how thick it is from the middle at its thinnest. */
export type Lump = { part: string; f: Field; lo: Vec; hi: Vec; a: Vec; b: Vec; r: number; /** Its ends, or all six sides of a box: which way each looks, and how deep a point is below it. A piece of cloth can cover one by itself. */ faces?: { way: Vec; f: Field }[]; /** How deep a point is below what goes round between them. */ wall?: Field };

/** A ball, or an egg with a radius each way. */
export function ball(part: string, c: Vec, r: number | Vec): Lump {
  const [A, B, C] = typeof r === "number" ? [r, r, r] : r, R: Vec = [A, B, C], way = R.indexOf(max(...R)), e: Vec = [0, 0, 0]; e[A === B && B === C ? 2 : way] = R[way]; const small = min(...R);
  return { part, a: sub(c, e), b: add(c, e), lo: sub(c, R), hi: add(c, R), r: small, f: (x, y, z, g) => { const p = A + g, q = B + g, s = C + g, u = (x - c[0]) / p, v = (y - c[1]) / q, w = (z - c[2]) / s, k0 = sqrt(u * u + v * v + w * w), k1 = sqrt((u * u) / (p * p) + (v * v) / (q * q) + (w * w) / (s * s)); return k1 < 1e-12 ? small + g : ((1 - k0) * k0) / k1; } };
}
/** A limb: round at both ends, and as thick as `ra` at one and `rb` at the other. */
export function limb(part: string, a: Vec, b: Vec, ra: number, rb = ra): Lump {
  const d = sub(b, a), l2 = dot(d, d) || 1e-9, u = unit(d), R = max(ra, rb), L = sqrt(l2), q = Math.SQRT1_2, end = (o: Vec, w: Vec, r: number): { way: Vec; f: Field } => ({ way: w, f: (x, y, z, g) => (r + g) * q - (x - o[0]) * w[0] - (y - o[1]) * w[1] - (z - o[2]) * w[2] });
  return { part, faces: L > R * 0.5 ? [end(a, [-u[0], -u[1], -u[2]], ra), end(b, u, rb)] : undefined, a: add(a, u, -ra), b: add(b, u, rb), lo: [0, 1, 2].map((k) => min(a[k], b[k]) - R) as Vec, hi: [0, 1, 2].map((k) => max(a[k], b[k]) + R) as Vec, r: min(ra, rb), f: (x, y, z, g) => { const p = x - a[0], q = y - a[1], s = z - a[2], t = max(0, min(1, (p * d[0] + q * d[1] + s * d[2]) / l2)), i = p - d[0] * t, j = q - d[1] * t, k = s - d[2] * t; return ra + (rb - ra) * t + g - sqrt(i * i + j * j + k * k); } };
}
/** A cylinder, a disc or a cone: flat at both ends, or pointed where a radius is 0. */
export function bar(part: string, a: Vec, b: Vec, ra: number, rb = ra): Lump {
  const d = sub(b, a), L = hypot(...d) || 1e-9, u = unit(d), R = max(ra, rb), lean = L / hypot(L, rb - ra), side = [0, 1, 2].map((k) => R * sqrt(max(0, 1 - u[k] * u[k]))) as Vec, deep = (x: number, y: number, z: number) => (x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2];
  return { part, a, b, faces: [...(ra ? [{ way: [-u[0], -u[1], -u[2]] as Vec, f: ((x, y, z, g) => deep(x, y, z) + g) as Field }] : []), ...(rb ? [{ way: u, f: ((x, y, z, g) => L - deep(x, y, z) + g) as Field }] : [])], wall: (x, y, z, g) => { const t = deep(x, y, z); return (ra + ((rb - ra) * t) / L - hypot(x - a[0] - u[0] * t, y - a[1] - u[1] * t, z - a[2] - u[2] * t)) * lean + g; }, lo: [0, 1, 2].map((k) => min(a[k], b[k]) - side[k]) as Vec, hi: [0, 1, 2].map((k) => max(a[k], b[k]) + side[k]) as Vec, r: max(min(ra, rb, L / 2), R * 0.25), f: (x, y, z, g) => { const p = x - a[0], q = y - a[1], s = z - a[2], t = p * u[0] + q * u[1] + s * u[2], i = p - u[0] * t, j = q - u[1] * t, k = s - u[2] * t; return min((ra + ((rb - ra) * t) / L - sqrt(i * i + j * j + k * k)) * lean, ra ? t : Infinity, rb ? L - t : Infinity) + g; } };
}
/** A box, its edges rounded by `rd`. `half` is from its middle to each side. */
export function block(part: string, c: Vec, half: Vec, rd = 0): Lump {
  const e: Vec = [0, 0, 0], way = half.indexOf(max(...half)), q = min(rd, ...half); e[way] = half[way];
  return { part, faces: [0, 1, 2].flatMap((k) => [-1, 1].map((s) => { const w: Vec = [0, 0, 0]; w[k] = s; return { way: w, f: (x: number, y: number, z: number, g: number) => half[k] + g - s * ([x, y, z][k] - c[k]) }; })), wall: () => Infinity, a: sub(c, e), b: add(c, e), lo: sub(c, half), hi: add(c, half), r: min(...half), f: (x, y, z, g) => { const p = abs(x - c[0]) - half[0] + q, s = abs(y - c[1]) - half[1] + q, t = abs(z - c[2]) - half[2] + q, u = max(p, 0), v = max(s, 0), w = max(t, 0); return q + g - sqrt(u * u + v * v + w * w) - min(0, max(p, s, t)); } };
}
/** Something whose outline changes as it goes up: a trunk, a vase, a bottle. Each row is a height, half as deep and half as wide as it is there, and how far forward its middle is. */
export function tower(part: string, rows: { z: number; deep: number; wide: number; x?: number }[]): Lump {
  const n = rows.length, z0 = rows[0].z, z1 = rows[n - 1].z, D = max(...rows.map((r) => r.deep + abs(r.x ?? 0))), W = max(...rows.map((r) => r.wide)), slope = (k: "deep" | "wide" | "x") => { const y = rows.map((r) => r[k] ?? 0), d = y.slice(1).map((v, i) => (v - y[i]) / (rows[i + 1].z - rows[i].z)), m = y.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]))); return { y, m }; }, S = { deep: slope("deep"), wide: slope("wide"), x: slope("x") };
  const at = (z: number): Vec => { let i = 1; while (i < n - 1 && rows[i].z < z) i++; const h = rows[i].z - rows[i - 1].z, t = max(0, min(1, (z - rows[i - 1].z) / h)), t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * h, c = 3 * t2 - 2 * t3, d = (t3 - t2) * h, go = ({ y, m }: { y: number[]; m: number[] }) => a * y[i - 1] + b * m[i - 1] + c * y[i] + d * m[i]; return [go(S.deep), go(S.wide), go(S.x)]; };
  const wall: Field = (x, y, z, g) => { const [d, w, m] = at(z), p = x - m, u = p / (d + g), v = y / (w + g), k = sqrt(u * u + v * v), rho = sqrt(p * p + y * y); return k < 1e-6 ? min(d, w) + g : rho / k - rho; };
  return { part, wall, faces: [{ way: [0, 0, -1], f: (_x, _y, z, g) => z - z0 + g }, { way: [0, 0, 1], f: (_x, _y, z, g) => z1 - z + g }], a: [rows[0].x ?? 0, 0, z0], b: [rows[n - 1].x ?? 0, 0, z1], lo: [-D, -W, z0], hi: [D, W, z1], r: min(...rows.map((r) => min(r.deep, r.wide))), f: (x, y, z, g) => min(wall(x, y, z, g), z - z0 + g, z1 - z + g) };
}
/** The same lump somewhere else: turned about x, then y, then z, then moved. */
export function placed(l: Lump, at: Vec, turn: Vec = [0, 0, 0]): Lump {
  const [a, b, c] = turn.map((t) => t * DEG), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c), M = [[cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa], [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa], [-sb, cb * sa, cb * ca]], go = (p: Vec): Vec => [0, 1, 2].map((i) => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2] + at[i]) as Vec, all = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => go([i & 1 ? l.hi[0] : l.lo[0], i & 2 ? l.hi[1] : l.lo[1], i & 4 ? l.hi[2] : l.lo[2]]));
  const back = (f: Field): Field => (x, y, z, g) => { const p = x - at[0], q = y - at[1], s = z - at[2]; return f(M[0][0] * p + M[1][0] * q + M[2][0] * s, M[0][1] * p + M[1][1] * q + M[2][1] * s, M[0][2] * p + M[1][2] * q + M[2][2] * s, g); };
  return { ...l, faces: l.faces?.map((w) => ({ way: sub(go(w.way), at), f: back(w.f) })), wall: l.wall && back(l.wall), f: back(l.f), a: go(l.a), b: go(l.b), lo: [0, 1, 2].map((k) => min(...all.map((p) => p[k]))) as Vec, hi: [0, 1, 2].map((k) => max(...all.map((p) => p[k]))) as Vec };
}
/** One of the plain shapes a design is written in, as a lump round its own middle. */
export function lumpOf(part: string, shape: Shape, [X, Y, Z]: Vec): Lump {
  const o: Vec = [0, 0, 0], z: Vec = [X, Y, Z]; if (shape === "ball") return ball(part, o, [X / 2, Y / 2, Z / 2]); if (shape === "cone") return bar(part, [0, 0, -Z / 2], [0, 0, Z / 2], X / 2, 0); if (shape === "cushion") return block(part, o, [X / 2, Y / 2, Z / 2], min(X, Y, Z) * 0.45);
  if (shape === "dome") { const R = X / 2, b = ball(part, [0, 0, -Z / 2], [R, Y / 2, Z]); return { ...b, faces: [{ way: [0, 0, -1], f: (_x, _y, q, g) => q + Z / 2 + g }], wall: b.f, lo: [-R, -Y / 2, -Z / 2], a: [0, 0, -Z / 2], b: [0, 0, Z / 2], f: (x, y, q, g) => min(b.f(x, y, q, g), q + Z / 2 + g) }; }
  if (ROUND.has(shape) || UP.has(shape)) { const k = axisOf(shape, z), e: Vec = [0, 0, 0], [u, v] = [0, 1, 2].filter((i) => i !== k); e[k] = z[k] / 2; return bar(part, sub(o, e), e, (z[u] + z[v]) / 4); } return block(part, o, [X / 2, Y / 2, Z / 2], min(X, Y, Z) * 0.02);
}

// ---- bodies that wear things ----
/** How tall people are, mm. Nominal. */
const TALL: Record<Fits, number> = { child: 1280, small: 1600, medium: 1700, large: 1800 };
/** Half as deep and half as wide as something that measures `g` round and is `flat` times as deep as it is wide. Ramanujan's rule for an ellipse. */
export const girth = (g: number, flat: number): [number, number] => { const k = g / (PI * (3 * (1 + flat) - sqrt((3 + flat) * (1 + 3 * flat)))); return [k * flat, k]; };
/** Somebody standing, arms held out by so many degrees. Girths and arms from the size table, the rest in proportion to height. */
export function person(size: Fits = "medium", spread = 24): Lump[] {
  const b = Object.fromEntries(Object.entries(BODY).map(([k, v]) => [k, v[size]])) as Record<keyof typeof BODY, number>, H = TALL[size], kid = size === "child", h = (k: number) => k * H, crotch = h(kid ? 0.45 : 0.47), hips = h(kid ? 0.5 : 0.515), waist = h(kid ? 0.595 : 0.615), chest = h(kid ? 0.695 : 0.715), pit = h(kid ? 0.725 : 0.75), top = h(kid ? 0.785 : 0.812), neck = h(kid ? 0.82 : 0.85), chin = h(kid ? 0.835 : 0.868), [hd, hw] = girth(b.hips, 0.7), [wd, ww] = girth(b.waist, 0.78), [cd, cw] = girth(b.chest, 0.74), nr = b.head * 0.1, sw = h(0.118) + 6, a = spread * DEG, [kd, kw] = girth(b.head, 1.28), thick = h(0.027), wr = b.wrist / (2 * PI);
  const arm = (s: 1 | -1, d: number, x: number): Vec => [x - 2, s * (sw * 0.86 + sin(a) * d), top - h(0.036) - cos(a) * d], both = (f: (s: 1 | -1, n: string) => Lump[]) => [...f(1, "left"), ...f(-1, "right")];
  return [tower("trunk", [{ z: crotch - h(0.012), deep: hd * 0.7, wide: hw * 0.72 }, { z: crotch + h(0.014), deep: hd * 0.93, wide: hw * 0.96 }, { z: hips, deep: hd, wide: hw }, { z: waist, deep: wd, wide: ww, x: 4 }, { z: chest, deep: cd, wide: cw, x: 6 }, { z: pit, deep: cd * 0.96, wide: cw * 0.99, x: 3 }, { z: (pit + top) / 2, deep: cd * 0.84, wide: sw * 0.92 }, { z: top - h(0.008), deep: max(cd * 0.66, nr * 1.25), wide: sw * 0.8, x: -2 }, { z: top + h(0.012), deep: nr * 1.2, wide: sw * 0.5, x: -2 }, { z: neck - h(0.013), deep: nr * 1.1, wide: nr * 1.25 }]), limb("neck", [0, 0, neck - h(0.03)], [6, 0, chin + h(0.02)], nr, nr * 0.96), ball("head", [h(0.006), 0, (chin + H) / 2], [kd, kw, (H - chin) / 2]),
    ...both((s, n) => [limb(`${n} arm`, arm(s, 0, 0), arm(s, b.arm * 0.5, 6), thick * 1.1, thick * 0.86), limb(`${n} arm`, arm(s, b.arm * 0.5, 6), arm(s, b.arm, 34), thick * 0.88, wr), limb(`${n} hand`, arm(s, b.arm * 1.06, 38), arm(s, b.arm * 1.2, 46), wr * 1.12, wr * 0.8), limb(`${n} leg`, [0, s * h(0.054), crotch], [0, s * h(0.055), h(0.28)], h(0.05), h(0.034)), limb(`${n} leg`, [0, s * h(0.055), h(0.28)], [0, s * h(0.057), h(0.05)], h(0.036), h(0.022)), limb(`${n} foot`, [-h(0.012), s * h(0.058), h(0.024)], [h(0.085), s * h(0.06), h(0.016)], h(0.024), h(0.016))])];
}
/** Something on four legs, by how long its body is from chest to rump, how wide it is and how tall at the shoulder. Proportions nominal, like a spaniel's. */
export function beast(L: number, W: number, H: number): Lump[] {
  const r = W / 2, deep = H * 0.24, mid = H - deep, both = (f: (s: 1 | -1, n: string) => Lump[]) => [...f(1, "left"), ...f(-1, "right")];
  return [ball("trunk", [L * 0.27, 0, mid - deep * 0.05], [L * 0.27, r, deep * 1.04]), ball("trunk", [-L * 0.06, 0, mid + deep * 0.08], [L * 0.32, r * 0.86, deep * 0.84]), ball("trunk", [-L * 0.31, 0, mid + deep * 0.1], [L * 0.19, r * 0.9, deep * 0.88]), limb("neck", [L * 0.42, 0, mid + deep * 0.42], [L * 0.62, 0, H + deep * 0.7], r * 0.62, r * 0.5), ball("head", [L * 0.68, 0, H + deep * 0.95], [L * 0.13, r * 0.6, deep * 0.52]), limb("head", [L * 0.74, 0, H + deep * 0.78], [L * 0.9, 0, H + deep * 0.66], r * 0.32, r * 0.24), limb("tail", [-L * 0.47, 0, mid + deep * 0.6], [-L * 0.66, 0, mid + deep * 1.25], r * 0.18, r * 0.1),
    ...both((s, n) => [limb(`${n} ear`, [L * 0.65, s * r * 0.56, H + deep * 1.12], [L * 0.63, s * r * 0.72, H + deep * 0.55], r * 0.12, r * 0.2), limb(`${n} foreleg`, [L * 0.3, s * r * 0.55, mid - deep * 0.4], [L * 0.31, s * r * 0.55, r * 0.22], r * 0.33, r * 0.2), limb(`${n} hind leg`, [-L * 0.33, s * r * 0.55, mid - deep * 0.1], [-L * 0.36, s * r * 0.56, r * 0.22], r * 0.42, r * 0.2)])];
}
/** A foot and the leg above it, `long` from heel to toe. It points forwards, and stands on 0. */
export const foot = (long: number, up = long * 0.9): Lump[] => { const r = long * 0.128; return [limb("foot", [0, 0, r * 0.95], [long * 0.72, 0, r * 0.72], r * 0.98, r * 0.72), ball("foot", [long * 0.46, 0, r * 0.98], [long * 0.34, long * 0.19, r * 0.98]), limb("foot", [-long * 0.01, 0, r * 1.3], [long * 0.035, 0, up], r * 0.98, long * 0.15)]; };
