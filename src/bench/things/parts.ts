// Shapes and sums that many everyday things share: screw threads, seals, loops of rope, hollow things that hold so much, boards at shop sizes, seams.
import type { Vec } from "../sim/engine";
import { part, bit, type Bought } from "../machine/shelf";
import { cut, join, put, rod, spin, type Solid, type V2 } from "../machine/solid";
import { STUFF, type Mat } from "../machine/stuff";

const TAU = Math.PI * 2;
// ---- hollow things ----
/** Millilitres inside an outline of [radius, height] spun round z, up to a height. */
export function litres(line: V2[], top = Infinity): number { let v = 0; for (let i = 0; i + 1 < line.length; i++) { let [r0, z0] = line[i], [r1, z1] = line[i + 1]; if (z1 <= z0 || z0 >= top) continue; if (z1 > top) { r1 = r0 + ((r1 - r0) * (top - z0)) / (z1 - z0); z1 = top; } v += (Math.PI * (z1 - z0) * (r0 * r0 + r0 * r1 + r1 * r1)) / 3; } return v / 1000; }
/** The number between `lo` and `hi` that makes something come out at `want`, where more of it gives more. */
export function solve(want: number, lo: number, hi: number, f: (x: number) => number): number { for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) < want) lo = m; else hi = m; } return (lo + hi) / 2; }
/** A wall of the same thickness inside an outline of [radius, height] that runs from the bottom up. */
export function within(line: V2[], wall: number): V2[] { return line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1; return [Math.max(0, p[0] - (d[1] / l) * wall), p[1] + (d[0] / l) * wall] as V2; }); }

// ---- screw threads you can print ----
export type Screw = { /** Across the plain neck, and across the tops of its thread. */ neck: number; over: number; pitch: number; turns: number; /** Room between the two threads, all round. */ gap: number };
/** The two everyone knows. The small one takes the cap off any drinks bottle (PCO 1881). */
export const WIDE: Screw = { neck: 59.6, over: 63, pitch: 5, turns: 1.6, gap: 0.35 }, SODA: Screw = { neck: 24.94, over: 27.43, pitch: 2.7, turns: 1.8, gap: 0.3 };
/** A ridge winding round z. `r0` is buried in the part, `r1` is its edge, `w0` and `w1` how wide it is at each. It fades in and out so it starts by itself. */
export function ridge(r0: number, r1: number, w0: number, w1: number, pitch: number, turns: number, z: number, from = 0): Solid {
  const n = Math.ceil(turns * 30), fade = Math.ceil(30 / 9), rings: Vec[][] = []; for (let i = 0; i <= n; i++) { const a = from + (i / 30) * TAU, k = Math.min(1, Math.max(0.04, Math.min(i, n - i) / fade)), h = z + (i / 30) * pitch, r = r0 + (r1 - r0) * k, w = w0 + (w1 - w0) * k, c = Math.cos(a), s = Math.sin(a); rings.push([[r0 * c, r0 * s, h - w0 / 2], [r * c, r * s, h - w / 2], [r * c, r * s, h + w / 2], [r0 * c, r0 * s, h + w0 / 2]]); } return { k: "loft", rings };
}
const flank = (s: Screw) => { const d = (s.over - s.neck) / 2, lean = Math.min(0.577, (s.pitch * 0.17) / d); return { d, lean, tip: s.pitch * 0.18, base: s.pitch * 0.18 + 2 * d * lean }; };
/** The thread on the outside of a neck. It starts at `z` and winds upwards. */
export const outer = (s: Screw, z: number): Solid => { const f = flank(s), sink = 0.4; return ridge(s.neck / 2 - sink, s.over / 2, f.base + 2 * sink * f.lean, f.tip, s.pitch, s.turns, z); };
/** The one inside its cap, half a turn of the pitch away so they sit between each other. */
export const inner = (s: Screw, z: number): Solid => { const f = flank(s), sink = 0.4, open = s.pitch - f.base - 2 * s.gap, tip = Math.max(0.45, open), base = tip + 2 * f.d * f.lean; return ridge(s.over / 2 + s.gap + sink, s.neck / 2 + s.gap, base + 2 * sink * f.lean, tip, s.pitch, s.turns, z + s.pitch / 2); };
/** The plain hole the cap's thread stands in. */
export const bore = (s: Screw) => s.over / 2 + s.gap;

// ---- seals ----
/** A silicone ring you buy. `d` is across its middle, `t` how thick the cord is; flattened by `by`, a share of its thickness. */
export const oring = (d: number, t: number, by = 0): Bought => { const a = (t * (1 - by)) / 2, b = (t * t) / 4 / a; return part(`o-ring-${Math.round(d)}x${t}`, `Silicone ring, ${Math.round(d - t)} mm inside, ${t} mm thick`, (1.2e-6 * Math.PI * d * Math.PI * t * t) / 4, 1.2, [bit(spin(Array.from({ length: 16 }, (_, i): V2 => [d / 2 + b * Math.cos((i / 16) * TAU), a * Math.sin((i / 16) * TAU)])), "#c9423a", "rubber")], { search: `food grade silicone o-ring ${Math.round(d - t)} x ${t} mm` }); };

// ---- rope, wire and tube bent along a path ----
/** A round bar, rope or pipe that follows these points, bending smoothly. */
export function bent(path: Vec[], r: number, o: { round?: boolean; n?: number; flat?: number } = {}): Solid {
  const pts = o.round === false ? path : smooth(path, 8), n = o.n ?? 12, rings: Vec[][] = []; let up: Vec = [0, 0, 1];
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t: Vec = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; if (i === 0) up = Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]; const d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2]; let u: Vec = [up[0] - d * t[0], up[1] - d * t[1], up[2] - d * t[2]]; const m = Math.hypot(...u) || 1; u = [u[0] / m, u[1] / m, u[2] / m]; up = u; const v: Vec = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], f = o.flat ?? 1; rings.push(Array.from({ length: n }, (_, k): Vec => { const c = Math.cos((k / n) * TAU) * r, s = Math.sin((k / n) * TAU) * r * f; return [p[0] + v[0] * c + u[0] * s, p[1] + v[1] * c + u[1] * s, p[2] + v[2] * c + u[2] * s]; })); }); return { k: "loft", rings };
}
/** A smooth line through every one of these points. */
export function smooth(p: Vec[], each = 8): Vec[] { const out: Vec[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < each; k++) { const t = k / each, q = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([q(0), q(1), q(2)]); } } out.push(p[p.length - 1]); return out; }
/** How far it is along these points. */
export const along = (p: Vec[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2]), 0);

// ---- wood at the sizes shops sell ----
export const STOCK: Partial<Record<Mat, number[]>> = { ply: [3, 4, 6, 9, 12, 15, 18, 21, 24], mdf: [3, 6, 9, 12, 15, 18, 22, 25], pine: [18, 27, 34, 44, 69, 94], softwood: [19, 22, 38, 47, 75, 100, 150], cedar: [18, 25, 38, 50, 75, 100], oak: [12, 18, 20, 25, 32, 40], walnut: [12, 18, 20, 25, 32, 40], acrylic: [2, 3, 4, 5, 6, 8, 10], cardboard: [3, 5, 7], cork: [2, 3, 5, 10], eva: [2, 5, 6, 10], felt: [1, 2, 3, 5], leather: [1.2, 1.6, 2, 2.4, 3.2], al: [1, 1.5, 2, 3, 4, 5, 6, 8, 10], brass: [0.5, 1, 1.5, 2, 3], copper: [0.5, 1, 1.5, 2] };
/** The next thickness up that a shop sells. */
export const stocked = (mat: Mat, t: number) => STOCK[mat]?.find((x) => x >= t - 0.01) ?? STOCK[mat]?.at(-1) ?? t;
/** Middle of a board held at both ends under a load spread along it, 5wL⁴ / 384EI. Newtons a metre, metres in, millimetres out. */
export const sag = (w: number, long: number, mat: Mat, wide: number, thick: number) => ((5 * w * long ** 4) / (384 * STUFF[mat].e * ((wide * thick ** 3) / 12))) * 1000;
/** Thinnest shop board, `deep` wide over `span`, that carries `kg` spread along it and sags less than a 300th of the span. mm. */
export const boardFor = (span: number, deep: number, kg: number, mat: Mat, least = 6) => STOCK[mat]!.find((t) => t >= least && sag(((kg / (span / 1000)) + STUFF[mat].rho * deep * t * 1e-6) * 9.81, span / 1000, mat, deep / 1000, t / 1000) <= span / 300) ?? STOCK[mat]!.at(-1)!;

// ---- cloth, leather and paper ----
/** The same outline, further out all round by `g`, or in if it's negative. Corners stay sharp. For seam allowances. */
export function grown(line: V2[], g: number): V2[] {
  const area = line.reduce((a, p, i) => { const q = line[(i + 1) % line.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), way = area >= 0 ? 1 : -1, n = line.length, side = line.map((p, i) => { const q = line[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [((q[1] - p[1]) / l) * way, (-(q[0] - p[0]) / l) * way]; });
  return line.map((p, i) => { const a = side[(i + n - 1) % n], b = side[i], c = 1 + a[0] * b[0] + a[1] * b[1], k = g / Math.max(0.25, c); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k] as V2; });
}
/** Metres to buy off a roll this wide, laying the pieces side by side the way people do. */
export function yardage(pieces: { wide: number; tall: number; n: number }[], roll = 1400): number { const all = pieces.flatMap((p) => Array.from({ length: p.n }, () => (p.wide <= roll ? [p.wide, p.tall] : [p.tall, p.wide]))).sort((a, b) => b[1] - a[1]); let y = 0, x = 0, row = 0; for (const [w, h] of all) { if (x + w > roll) { y += row + 10; x = 0; row = 0; } x += w + 10; row = Math.max(row, h); } return Math.ceil(((y + row) * 1.05) / 100) / 10; }
export const boxOf = (l: V2[]) => { const x = l.map((p) => p[0]), y = l.map((p) => p[1]); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), wide: Math.max(...x) - Math.min(...x), tall: Math.max(...y) - Math.min(...y) }; };

/** Finger grooves up the outside of something round. */
export const flutes = (r: number, n: number, deep: number, z0: number, z1: number, wide = (TAU * r) / n / 2.6): Solid[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, R = (wide * wide / 4 + deep * deep) / (2 * deep); return rod(R, z1 - z0, "z", [Math.cos(a) * (r + R - deep), Math.sin(a) * (r + R - deep), (z0 + z1) / 2], 24); });
export { cut, join, put };
