// What the workshop recipes share: flat pieces stood on edge, bolts and screws at shop sizes, string, steel sections, and the sums for swinging, throwing and rolling.
import { finding, type Finding } from "../../lab/finding";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { along, ball, box, cone, cut, hull, join, rod, spin, tube, type Axis, type Solid, type V2 } from "../../machine/solid";
import type { Bit, Item } from "../../machine/model";
import type { Sim } from "../../machine/play";
import { add, cross, turned, type Vec } from "../../sim/engine";
import { along as length, bent } from "../parts";
import type { Thing } from "../thing";

export const R = Math.round, G = 9.80665, TAU = Math.PI * 2, DEG = Math.PI / 180;
/** Rounded to so many places, without the tail. */
export const fine = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
export const clampTo = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** The next one up in a list of sizes, or the biggest. */
export const next = (list: readonly number[], x: number) => list.find((y) => y >= x - 1e-6) ?? list[list.length - 1];
/** Evenly spaced places from -span/2 to span/2, no more than `gap` apart, at least `least` of them. */
export const spaced = (span: number, gap: number, least = 2): number[] => { const n = Math.max(least, Math.ceil(span / Math.max(1, gap)) + 1); return n < 2 ? [0] : Array.from({ length: n }, (_, i) => -span / 2 + (span * i) / (n - 1)); };
export const check = (id: string, name: string, value: number, limit: number, unit: string, better: "less" | "more", says: string, how: string, o: Partial<Finding> = {}): Finding => finding({ id, name, value, limit, unit, better, says, how, ...o });

// ---- flat pieces stood on edge ----
/** For a piece drawn in x and z that faces left: `t` thick, its middle at `y`. */
export const onY = (y: number, t: number, x = 0, z = 0) => ({ at: [x, y + t / 2, z] as Vec, turn: [90, 0, 0] as Vec });
/** For a piece drawn in y and z that faces ahead: `t` thick, its middle at `x`. */
export const onX = (x: number, t: number, y = 0, z = 0) => ({ at: [x - t / 2, y, z] as Vec, turn: [90, 0, 90] as Vec });
/** An outline mirrored left to right, still running the same way round. */
export const mirrored = (l: V2[]): V2[] => l.map(([x, y]): V2 => [-x, y]).reverse();

/** Makes a part you can see through. */
export const clear = (i: Item): Item => { i.bits[0].shine = "glass"; return i; };

// ---- screws, bolts, pegs and string ----
/** A countersunk wood screw. Its head is flush at z = 0 and it goes down. */
export const WOODSCREW = (d: 3 | 3.5 | 4 | 5 | 6, long: number): Bought => part(`wood-screw-${d}x${long}`, `${d} × ${long} mm wood screw`, d * d * long * 4.2e-6, 0.03 + d * long * 0.0002, [metal(join(cone(d / 2, d, d * 0.55, "z", [0, 0, -d * 0.275]), rod(d * 0.42, long, "z", [0, 0, -long / 2], 10)))], { size: `${d} × ${long} mm, countersunk`, note: `Drill a ${fine(d * 0.62)} mm hole first, or the wood splits` });
/** A wooden peg that joins two boards. */
export const PEG = (d: number, long: number, axis: Axis = "z"): Bought => part(`dowel-${d}x${long}`, `Beech dowel, ${d} × ${long} mm`, Math.PI * d * d * long * 1.8e-7, 0.06, [bit(rod(d / 2, long, axis, [0, 0, 0], 16), "#d6b283", "wood")], { size: `Ø${d} × ${long} mm`, search: `${d} mm fluted dowel`, fix: "wood glue" });
/** A steel pin with rounded ends. */
export const PIN = (d: number, long: number, axis: Axis = "z"): Bought => part(`pin-${d}x${long}`, `Steel pin, ${d} × ${long} mm`, Math.PI * d * d * long * 1.96e-6, 0.3 + d * long * 0.0006, [metal(rod(d / 2, long, axis, [0, 0, 0], 20))], { size: `Ø${d} × ${long} mm`, search: `${d} mm steel dowel pin`, fix: "a tight fit in its hole" });
/** Hole for a bolt to drop through, ISO 273 medium fit, and the area that carries the load in its thread, ISO 898. */
export const CLEAR: Record<number, number> = { 3: 3.4, 4: 4.5, 5: 5.5, 6: 6.6, 8: 9, 10: 11, 12: 13.5, 16: 17.5, 20: 22 }, THREAD: Record<number, number> = { 3: 5.03, 4: 8.78, 5: 14.2, 6: 20.1, 8: 36.6, 10: 58, 12: 84.3, 16: 157, 20: 245 };
const LONG = [10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200, 220, 240, 260, 300, 340, 400];
/** Hexagon bolt, its nut and its washer. The bolt hangs down from z = 0; the nut and washer sit on z = 0 and go up. */
export const HEX = (d: number, long: number): Bought => part(`bolt-m${d}x${long}-hex`, `M${d} × ${long} mm hexagon bolt`, (d * d * long * 0.62 + d ** 3 * 1.7) * 7.8e-6, 0.06 + long * d * 0.0011, [metal(join(rod(d * 0.9, d * 0.65, "z", [0, 0, d * 0.325], 6), rod(d / 2 - 0.05, long, "z", [0, 0, -long / 2], 20)))], { size: `M${d} × ${long} mm, grade 8.8` });
export const HEXNUT = (d: number): Bought => part(`nut-m${d}-hex`, `M${d} lock nut`, d ** 3 * 8.5e-6, 0.05 + d * 0.012, [metal(cut(rod(d * 0.9, d * 0.9, "z", [0, 0, d * 0.45], 6), rod(d / 2, d * 3, "z", [0, 0, 0], 16)))], { size: `M${d}` });
export const WASHER = (d: number): Bought => part(`washer-m${d}`, `M${d} washer`, d ** 3 * 2.6e-6, 0.02 + d * 0.003, [metal(cut(rod(d * 1.05, Math.max(0.8, d * 0.16), "z", [0, 0, Math.max(0.8, d * 0.16) / 2], 28), rod(d / 2 + 0.3, d, "z", [0, 0, 0], 20)))], { size: `M${d}` });
export const WINGNUT = (d: number): Bought => part(`nut-m${d}-wing`, `M${d} wing nut`, d ** 3 * 1.4e-5, 0.12 + d * 0.02, [metal(cut(join(cone(d * 0.95, d * 0.75, d * 1.1, "z", [0, 0, d * 0.55]), ...[-1, 1].map((s) => ({ k: "hull", of: [box(d * 0.6, d * 0.32, d * 0.7, [s * d * 0.8, 0, d * 0.6]), rod(d * 0.5, d * 0.32, "y", [s * d * 1.75, 0, d * 1.5], 14)] }) as Solid)), rod(d / 2, d * 5, "z", [0, 0, 0], 16)))], { size: `M${d}` });
/** Puts a bolt through something `grip` thick. Its head sits at `at` and it points along `dir`, with a washer and a nut at the far end. */
export function bolted(k: Thing, link: number, d: number, at: Vec, dir: Vec, grip: number, o: { nut?: "lock" | "wing" | "none"; washers?: boolean } = {}): string {
  const n = Math.hypot(...dir), u = dir.map((x) => x / n) as Vec, w = o.washers === false ? 0 : Math.max(0.8, d * 0.16), h = o.nut === "none" ? 0 : d * 0.9, need = grip + (o.nut === "none" ? 0 : w + h + 1.5), long = next(LONG, need), turn = along([-u[0], -u[1], -u[2]]), out = along(u), end = (q: number): Vec => [at[0] + u[0] * q, at[1] + u[1] * q, at[2] + u[2] * q], b = HEX(d, long);
  k.buy(link, { ...b, fix: o.nut === "none" ? "its thread" : "its own nut" }, at, turn); if (o.nut !== "none") { if (w) k.buy(link, WASHER(d), end(grip), out); k.buy(link, o.nut === "wing" ? WINGNUT(d) : HEXNUT(d), end(grip + w), out); } return b.type;
}
/** Cord, string or wire along a line of points. */
export const CORD = (path: Vec[], d: number, tint: string, name = "Cord", o: { round?: boolean; price?: number; search?: string; fix?: string; type?: string; spare?: number; metal?: boolean } = {}): Bought => { const long = Math.ceil((length(path) * 1.05 + (o.spare ?? 60)) / 50) * 50; return part(o.type ?? "string", `${name}, ${d} mm, ${long < 1000 ? `${long} mm` : `${fine(long / 1000)} m`}`, (Math.PI * d * d * long * (o.metal ? 1.9e-6 : 2e-7)), o.price ?? 1 + long * 0.0004, [bit(bent(path, d / 2, { round: o.round ?? false, n: 8 }), tint, o.metal ? "metal" : "cloth")], { size: `Ø${d} × ${long} mm`, search: o.search ?? `${d} mm ${name.toLowerCase()}`, fix: o.fix ?? "a knot at each end" }); };
/** A glass marble, a steel ball, or a turned wooden one. */
export const BALL = (d: number, what: "glass" | "steel" | "wood", tint = "#5aa9c9"): Bought => { const rho = what === "glass" ? 2.5e-6 : what === "steel" ? 7.8e-6 : 6.8e-7; return part(`ball-${what}-${d}`, what === "glass" ? `Glass marble, ${d} mm` : what === "steel" ? `Steel ball, ${d} mm` : `Wooden ball, ${d} mm`, (Math.PI * d ** 3 * rho) / 6, what === "glass" ? 0.1 : what === "steel" ? 0.1 + d ** 3 * 3e-5 : 0.3, [bit(ball(d / 2), what === "steel" ? "#c9ccce" : tint, what === "glass" ? "glass" : what === "steel" ? "metal" : "wood")], { size: `Ø${d} mm` }); };

// ---- steel sections you can buy, mm ----
export const FLATS = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40], SHEETS = [1, 1.5, 2, 3, 4, 5, 6], ROUNDS = [6, 8, 10, 12, 16, 20, 25, 30, 40];
export const ANGLES: [number, number][] = [[20, 3], [25, 3], [30, 3], [40, 4], [50, 5], [60, 6], [70, 7], [80, 8], [100, 10], [120, 12], [150, 15]], SQUARES: [number, number][] = [[20, 2], [25, 2], [30, 2], [40, 3], [50, 3], [60, 4], [80, 4], [100, 5], [120, 6]];
/** An equal angle's outline, its corner at the origin and both legs going up and across. Rounded inside the way it's rolled. */
export const angleLine = (a: number, t: number, b = a): V2[] => { const r = Math.min(t, a / 5), e = t / 2, bend = (cx: number, cy: number, q: number, from: number, to: number): V2[] => Array.from({ length: 5 }, (_, i) => { const f = (from + ((to - from) * i) / 4) * DEG; return [cx + q * Math.cos(f), cy + q * Math.sin(f)]; }); return [[0, 0], [a, 0], ...bend(a - e, t - e, e, 0, 90), ...bend(t + r, t + r, r, 270, 180), ...bend(t - e, b - e, e, 0, 90), [0, b]]; };
/** Stiffness (mm⁴) and strength (mm³) of a section bent about its middle, and its area (mm²). */
export const angleOf = (a: number, t: number) => { const area = t * (2 * a - t), c = (a * a + a * t - t * t) / (2 * (2 * a - t)), i = (t * (a - c) ** 3 + a * c ** 3 - (a - t) * (c - t) ** 3) / 3; return { area, i, z: i / (a - c), c }; }, tubeOf = (a: number, t: number) => { const b = a - 2 * t, i = (a ** 4 - b ** 4) / 12; return { area: a * a - b * b, i, z: (2 * i) / a, c: a / 2 }; };
/** What a grade 8.8 bolt may carry sideways and in tension, N. EN 1993-1-8, table 3.4, with its 1.25 margin. */
export const bolt88 = (d: number) => ({ shear: (0.6 * 800 * THREAD[d]) / 1.25, pull: (0.9 * 800 * THREAD[d]) / 1.25 });
/** Newtons a millimetre of fillet weld carries in S235, throat 0.7 of its leg. EN 1993-1-8, 4.5.3.3. */
export const weldFor = (leg: number) => (0.7 * leg * 360) / (Math.sqrt(3) * 0.8 * 1.25);
/** A bead of weld along a line of points, for looks: it's part of the joint and weighs next to nothing. */
export const bead = (path: Vec[], leg: number, tint = "#a7abad") => bit(bent(path, leg * 0.62, { round: false, n: 8 }), tint);

// ---- sums ----
/** How far something thrown goes and how fast it lands, with air drag, on level ground `h` below where it leaves. `cda` in m², SI throughout. */
export function thrown(v: number, up: number, h: number, kg: number, cda = 0): { far: number; high: number; time: number; hit: number } { let x = 0, z = h, vx = v * Math.cos(up), vz = v * Math.sin(up), t = 0, high = h; const dt = 0.0005, k = (0.5 * 1.225 * cda) / kg; while (z >= 0 && t < 60) { const s = Math.hypot(vx, vz), ax = -k * s * vx, az = -G - k * s * vz, mx = vx + (ax * dt) / 2, mz = vz + (az * dt) / 2, q = Math.hypot(mx, mz); x += mx * dt; z += mz * dt; vx -= k * q * mx * dt; vz += (-G - k * q * mz) * dt; t += dt; high = Math.max(high, z); } return { far: x, high, time: t, hit: Math.hypot(vx, vz) }; }
/** Rods hinged end to end that swing in one plane, as weights on them: weight `i` sits at the sum of `arm[i][j]` metres along each rod `j`. Angles are from hanging straight down. `spin` is each rod's own moment of inertia. Lagrange's equations, stepped by Runge and Kutta's fourth-order rule. */
export function swing(kg: number[], arm: number[][], spin: number[], from: { a: number[]; w: number[] }, dt: number, each: (t: number, a: number[], w: number[]) => boolean | void, twist?: (a: number[], w: number[]) => number[]) {
  const n = spin.length, rate = (a: number[], w: number[]): number[] => { const M = spin.map((s, j) => spin.map((_, q) => (j === q ? s : 0) + kg.reduce((x, m, i) => x + m * arm[i][j] * arm[i][q] * Math.cos(a[j] - a[q]), 0))), f = spin.map((_, j) => -kg.reduce((x, m, i) => x + m * arm[i][j] * (G * Math.sin(a[j]) + arm[i].reduce((y, r, q) => y + r * w[q] * w[q] * Math.sin(a[j] - a[q]), 0)), 0)); if (twist) twist(a, w).forEach((x, j) => (f[j] += x)); for (let i = 0; i < n; i++) for (let r = i + 1; r < n; r++) { const q = M[r][i] / M[i][i]; for (let c = i; c < n; c++) M[r][c] -= q * M[i][c]; f[r] -= q * f[i]; } const o = Array(n).fill(0) as number[]; for (let i = n - 1; i >= 0; i--) { let s = f[i]; for (let c = i + 1; c < n; c++) s -= M[i][c] * o[c]; o[i] = s / M[i][i]; } return o; };
  let a = [...from.a], w = [...from.w]; const plus = (x: number[], y: number[], h: number) => x.map((v, i) => v + y[i] * h); for (let t = 0; t < 60; t += dt) { if (each(t, a, w)) return; const k1 = rate(a, w), a2 = plus(a, w, dt / 2), w2 = plus(w, k1, dt / 2), k2 = rate(a2, w2), a3 = plus(a, w2, dt / 2), w3 = plus(w, k2, dt / 2), k3 = rate(a3, w3), a4 = plus(a, w3, dt), w4 = plus(w, k3, dt), k4 = rate(a4, w4); a = a.map((v, i) => v + (dt / 6) * (w[i] + 2 * w2[i] + 2 * w3[i] + w4[i])); w = w.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); }
}

// ---- things that move ----
/** Four feet at the corners of a base, so something with moving parts can stand in the simulator, and any more places it could land on. */
export const stands = (k: Thing, link: number, x0: number, x1: number, y: number, more: Vec[] = [], o: { z?: number; r?: number; mu?: number } = {}) => { const { z = 0, r = 3, mu = 0.6 } = o; for (const x of [x0 + r, x1 - r]) for (const q of [-1, 1]) k.foot(link, [x, q * (y - r), z + r], r, mu); for (const p of more) k.foot(link, p, r, mu); };
/** The outline round some points, anticlockwise, for a flat piece. */
export function around(list: V2[]): V2[] { const p = [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l: V2[]) => { const o: V2[] = []; for (const q of l) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (q[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (q[0] - o[o.length - 2][0]) <= 1e-9) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half([...p].reverse())]; }
/** Weight, balance point and own moment of a bar whose width changes along it: `wide` in mm at each place from `z0` to `z1`. SI out, places from z = 0. */
export function barOf(z0: number, z1: number, t: number, rho: number, wide: (z: number) => number): { kg: number; at: number; spin: number } { const n = 60, h = (z1 - z0) / n; let kg = 0, first = 0, second = 0; for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) * h, m = wide(z) * t * h * rho * 1e-9; kg += m; first += (m * z) / 1000; second += m * ((z / 1000) ** 2 + (wide(z) / 1000) ** 2 / 12); } const at = first / kg; return { kg, at, spin: second - kg * at * at }; }
/** A die-cast toy car as they come: 74 × 31 × 24 mm, its middle at the origin and its wheels 13.4 mm below. */
export const carBits = (c: string): Bit[] => [bit(join(hull(box(72, 28, 5, [0, 0, -5], 4), box(70, 26, 3, [0, 0, 0], 4)), hull(box(34, 24, 2, [-5, 0, 1], 4), box(22, 20, 2, [-7, 0, 9], 4))), c), bit(join(...[-1, 1].flatMap((x) => [-1, 1].map((y) => rod(5.6, 6, "y", [x * 23, y * 12.4, -7.8], 20)))), "#23221f", "rubber"), bit(box(23, 20.6, 5, [-7, 0, 5.5], 3), "#9cc4d4", "glass")];

/** Joints that only ever move together, like meshed gears. Held still by the others, each can only shake a hair, and that's how far the check for room swings it alone. Once it runs, `loosen` takes the limits off and `pose` puts them all where the sums say. */
export const shakes = (q: number) => ({ q, lo: q - 5e-5, hi: q + 5e-5 });
export const loosen = (s: Sim, links: number[]) => { for (const i of links) { s.w.set("body", i, 2, -1e9); s.w.set("body", i, 3, 1e9); } };
/** Puts a joint somewhere, moving at some speed. Radians or metres. */
export const pose = (s: Sim, link: number, q: number, w = 0) => { s.w.put_(link, [q], true); if (w) s.w.launch(link, [w]); };

// ---- gears ----
const inv = (a: number) => Math.tan(a) - a;
/** The outline of a spur gear with involute teeth at 20°, module `m`, `z` teeth, the first tooth's middle at angle `at`. `slack` is how much is shaved off each side of a tooth so a pair runs free. */
export function gearLine(m: number, z: number, at = 0, slack = 0.05): V2[] {
  const rp = (m * z) / 2, rb = rp * Math.cos(20 * DEG), ra = rp + m, rf = rp - 1.25 * m, half = Math.PI / (2 * z) - slack / rp + inv(20 * DEG), side = (r: number) => half - inv(Math.acos(Math.min(1, rb / r))), r0 = Math.max(rb, rf), n = 6, flank = Array.from({ length: n + 1 }, (_, i): [number, number] => { const r = r0 + ((ra - r0) * i) / n; return [r, side(r)]; }), out: V2[] = [];
  for (let i = 0; i < z; i++) { const a = at + (i * TAU) / z, p = (r: number, q: number) => out.push([r * Math.cos(a + q), r * Math.sin(a + q)]); if (rf < rb) p(rf, -side(r0)); for (const [r, q] of flank) p(r, -q); for (const [r, q] of [...flank].reverse()) p(r, q); if (rf < rb) p(rf, side(r0)); } return out;
}
/** Where the next gear's first tooth has to point so it falls in a gap of this one. `way` is the direction from this one to the next. */
export const meshes = (z1: number, at1: number, z2: number, way: number) => way + Math.PI - Math.PI / z2 + ((way - at1) * z1) / z2;
/** How many pairs of teeth touch at once, on average. */
export const contact = (z1: number, z2: number) => { const c = Math.cos(20 * DEG), leg = (z: number) => Math.sqrt((z / 2 + 1) ** 2 - ((z / 2) * c) ** 2); return (leg(z1) + leg(z2) - ((z1 + z2) / 2) * Math.sin(20 * DEG)) / (Math.PI * c); };
/** Lewis's form factor for 20° full-depth teeth: rows of the table that machine design books print, with straight lines between them. */
const LEWIS: V2[] = [[12, 0.245], [13, 0.261], [14, 0.277], [15, 0.29], [16, 0.296], [17, 0.303], [18, 0.309], [19, 0.314], [20, 0.322], [22, 0.331], [24, 0.337], [28, 0.353], [34, 0.371], [43, 0.397], [60, 0.422], [100, 0.447], [150, 0.46]];
export const lewis = (z: number) => { const i = Math.max(1, LEWIS.findIndex(([n]) => n >= z)), [a, p] = LEWIS[i - 1], [b, q] = LEWIS[i]; return z >= 150 ? 0.46 : p + ((q - p) * (Math.max(z, 12) - a)) / (b - a); };
/** A smooth closed outline through these points: each stretch is a Catmull-Rom curve, `n` steps long. */
export const flow = (p: V2[], n = 5): V2[] => p.flatMap((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], d = p[(i + 2) % p.length]; return Array.from({ length: n }, (_, k): V2 => { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); return [f(0), f(1)]; }); });
/** Holds loosened links still again where they rest, so their weight is back on whatever carries them. */
export const tighten = (s: Sim, links: number[], q = 0) => { for (const l of links) { s.w.set("body", l, 2, q - 5e-5); s.w.set("body", l, 3, q + 5e-5); } };
/** A bottle of squeezed air pushing water, then itself, out of its neck: newtons and kilograms every tenth of a millisecond, and how high that throws it straight up.
 *  Water leaves at the speed its pressure gives it and pushes with 2 × pressure × area; the air left over goes through the neck as through a nozzle. `gamma` is 1.4 for air that has no time to warm up, 1 for air that stays warm. */
export function jetted(o: { litres: number; water: number; bar: number; bore: number; kg: number; cda: number; gamma?: number; pa?: number; rho?: number; dry?: boolean; air?: number }) {
  const { gamma: g = 1.4, pa = 101325, rho = 1000, air = 1.2 } = o, A = (Math.PI * (o.bore / 2000) ** 2), V = o.litres / 1000, p0 = pa + o.bar * 1e5, V0 = V - o.water / 1000, dt = 1e-4, path: { n: number; kg: number }[] = [], k = 0.5 * air * o.cda; let v = 0, z = 0, t = 0, wet = o.water / 1000, p = p0, wetFor = 0, most = 0;
  const step = (n: number, kg: number) => { path.push({ n, kg }); most = Math.max(most, n); const a = (n - k * v * Math.abs(v)) / kg - G; v = Math.max(z > 0 ? -1e9 : 0, v + a * dt); z += v * dt; t += dt; };
  while (wet > 0 && p > pa * 1.0005 && t < 3) { p = p0 * (V0 / (V - wet)) ** g; const u = Math.sqrt((2 * Math.max(0, p - pa)) / rho); step(2 * Math.max(0, p - pa) * A, o.kg + wet * rho); wet -= A * u * dt; } wetFor = t;
  if (!o.dry && wet <= 0) { let T = 293 * (p / p0) ** ((g - 1) / g), m = (p * V) / (287 * T); const c = 1.4, m0 = m, pe0 = p, T0 = T; while (p > pa * 1.02 && t < 3) { const choked = p / pa > 1.893, pe = choked ? p * 0.5283 : pa, M = Math.sqrt((2 / (c - 1)) * ((p / pe) ** ((c - 1) / c) - 1)), Te = T / (1 + 0.2 * M * M), u = M * Math.sqrt(c * 287 * Te), q = (pe / (287 * Te)) * A * u; step(q * u + (pe - pa) * A, o.kg + m); m -= q * dt; p = pe0 * (m / m0) ** c; T = T0 * (m / m0) ** (c - 1); } }
  const out = v, high = z + (o.kg / (2 * k)) * Math.log(1 + (k * v * Math.max(0, v)) / (o.kg * G)); return { path, dt, wetFor, burn: t, out, high, most, at: (s: number) => path[Math.floor(s / dt)] ?? null };
}
/** Fizzy-drink bottles by litres: width, height and weight, mm and kg. All share one neck, 21.7 mm inside with a 33 mm ring under the thread (PCO 1881). Nominal: makers vary. */
export const SODA: Record<string, { d: number; h: number; kg: number }> = { "0.5": { d: 65, h: 228, kg: 0.024 }, "1": { d: 83, h: 275, kg: 0.034 }, "1.5": { d: 92, h: 325, kg: 0.041 }, "2": { d: 108, h: 330, kg: 0.048 } };
/** One standing on its foot at 0,0,0, or neck down with the mouth there: a thin see-through skin. */
export function sodaBottle(litres: number, down = false): { shell: Solid; d: number; h: number; kg: number; /** Its outline from the mouth down, radius and depth. */ line: V2[] } {
  const { d, h, kg } = SODA[String(litres)], R0 = d / 2, line: V2[] = [[13.6, 0], [13.6, 13], [12.6, 14], [16.5, 15.5], [16.5, 18], [12.8, 19], [13.4, 28], [R0 * 0.5 + 4, 44], [R0 * 0.8, 44 + R0 * 0.55], [R0 * 0.96, 44 + R0 * 1.02], [R0, 44 + R0 * 1.3], [R0, h - 16], [R0 * 0.94, h - 5], [R0 * 0.72, h]], inner = line.map(([r, z], i): V2 => [i < 7 ? 10.87 : r - 0.8, i === line.length - 1 ? z - 1.2 : i > 10 ? z - 0.8 : z]);
  const z = (q: number) => (down ? q : h - q), out: V2[] = [...line.map(([r, q]): V2 => [r, z(q)]), [0, z(h - 6)], [0, z(h - 7)], ...[...inner].reverse().map(([r, q]): V2 => [r, z(q)])]; return { shell: spin(out, [0, 0, 0], "z", 48), d, h, kg, line };
}
/** Half-inch pressure pipe, 21.3 mm outside, which slides into a drinks bottle's neck, and what joins it. */
export const PIPE = (long: number, axis: "x" | "y" | "z" = "z"): Bought => part(`pipe-21-${R(long)}`, `PVC pipe, ½ inch (21.3 mm), ${R(long)} mm`, long * 2.4e-4, 0.4 + long * 0.0018, [bit(tube(10.65, 7.9, long, axis), "#e9e7e0")], { size: `Ø21.3 × ${R(long)} mm` });
export const ELBOW: Bought = part("pipe-elbow-21", "PVC elbow, ½ inch", 0.022, 0.7, [bit(cut(join(rod(13.5, 32, "x", [-16, 0, 0], 32), rod(13.5, 32, "z", [0, 0, 16], 32), ball(13.5, [0, 0, 0])), rod(10.7, 20, "x", [-23, 0, 0], 32), rod(10.7, 20, "z", [0, 0, 23], 32), rod(7.9, 40, "x", [-20, 0, 0], 24), rod(7.9, 40, "z", [0, 0, 20], 24), ball(7.9, [0, 0, 0])), "#dedbd2")], { size: "for 21.3 mm pipe" });
/** A clip that holds pipe down on a flat top: middle of the pipe at 0,0,0, screws at y ±21. */
export const PIPECLIP: Bought = part("pipe-clip-21", "Pipe strap, ½ inch", 0.008, 0.4, [bit(join(cut(tube(12.4, 10.75, 14, "x"), box(20, 40, 20, [0, 0, -10])), box(14, 17, 1.4, [0, 19.6, 0.7]), box(14, 17, 1.4, [0, -19.6, 0.7])), "#b9bdc0", "metal")], { size: "for 21.3 mm pipe" });
/** A rocket that sits on its launcher until it's let go, then flies as a free body. `push` gives the newtons along its own axis and its weight, from the seconds since it left, its speed and how far it's come; null when that's over. */
export function flight(s: Sim, link: number, seat: Vec, o: { push: (t: number, v: number, z: number) => { n: number; kg: number } | null; empty: number; tail: Vec; nose: Vec; /** Its drag area, m². */ chute?: number }) {
  const m = (v: Vec): Vec => [v[0] / 1000, v[1] / 1000, v[2] / 1000], d = m(seat); let on = true, t = 0, z0 = 0, top = 0, best = 0, aloft = 0, down = false;
  const rest = () => { const p = s.w.poses, T = s.w.turn(0), a = turned(T, d); s.w.put_(link, [p[0] + a[0], p[1] + a[1], p[2] + a[2], p[3], p[4], p[5], p[6]], true); };
  return { rest, go() { on = false; t = 0; top = 0; best = 0; aloft = 0; down = false; z0 = s.w.place(link)[2]; }, back() { on = true; s.w.set("body", link, 0, o.empty); rest(); },
    get flying() { return !on && !down; }, get top() { return top; }, get fast() { return best; }, get aloft() { return aloft; }, get high() { return on ? 0 : s.w.place(link)[2] - z0; },
    tick(dt: number) { if (on) return rest(); const v = s.w.speed(link), T = s.w.turn(link), z = s.w.place(link)[2] - z0, f = o.push(t, v[2], z); t += dt; if (f) { s.w.set("body", link, 0, f.kg); s.w.push(link, m(o.tail), turned(T, [0, 0, f.n])); } else s.w.set("body", link, 0, o.empty); top = Math.max(top, z); best = Math.max(best, v[2]); if (!down) aloft = t; if (t > 0.5 && z < 0.12 && v[2] > -0.5) down = true;
      if (o.chute && v[2] < -0.5 && !down) { /* the parachute pulls against the nose's own speed, swinging and all */ const w = add(v, cross(s.w.spin(link), turned(T, m(o.nose)))), q = -0.6 * o.chute * Math.hypot(w[0], w[1], w[2]); s.w.push(link, m(o.nose), [w[0] * q, w[1] * q, w[2] * q]); } } };
}
/** Weight, balance height and how hard it is to spin for something turned round z, from its outline [radius, height] in mm: kg, mm, and kg·m² about its own axis and sideways about its middle. */
export function turnedBulk(line: V2[], rho: number): { kg: number; h: number; axis: number; side: number } {
  let v = 0, m = 0, a = 0, b = 0; line.forEach((p, i) => { const q = line[(i + 1) % line.length], n = 12, dz = (q[1] - p[1]) / n; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, r = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; v += r * r * dz; m += r * r * z * dz; a += (r ** 4 / 2) * dz; b += (r ** 4 / 4 + r * r * z * z) * dz; } });
  const s = Math.sign(v) || 1, kg = s * Math.PI * v * rho * 1e-9, h = m / v; return { kg, h, axis: s * Math.PI * a * rho * 1e-15, side: s * Math.PI * b * rho * 1e-15 - (kg * h * h) / 1e6 };
}
/** What the air takes from a flat round thing spinning on its own, N·m: von Kármán's sum for both faces while the flow's smooth. */
export const windage = (w: number, r: number) => { const re = (Math.abs(w) * r * r) / 1.5e-5; return re < 1 ? 0 : 0.5 * 1.2 * w * w * r ** 5 * (3.87 / Math.sqrt(re)); };
/** Turns a loose body about one of its own axes with so many N·m, as two equal and opposite pushes. */
export const twisted = (s: Sim, link: number, nm: number, axis: "x" | "y" | "z" = "z") => { const T = s.w.turn(link), a: Vec = axis === "x" ? [0, 0.01, 0] : axis === "y" ? [0, 0, 0.01] : [0.01, 0, 0], d: Vec = axis === "x" ? [0, 0, 1] : axis === "y" ? [1, 0, 0] : [0, 1, 0], f = turned(T, d).map((x) => (x * nm) / 0.02) as Vec; s.w.push(link, a, f); s.w.push(link, [-a[0], -a[1], -a[2]], [-f[0], -f[1], -f[2]]); };
/** Area of an outline and its middle. */
export const areaOf = (l: V2[]): { a: number; x: number; y: number } => { let a = 0, x = 0, y = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length], c = p[0] * q[1] - q[0] * p[1]; a += c / 2; x += ((p[0] + q[0]) * c) / 6; y += ((p[1] + q[1]) * c) / 6; }); return { a: Math.abs(a), x: x / a, y: y / a }; };
const both = (l: V2[]): V2[] => [...l, ...l.slice(1, -1).map(([x, y]): V2 => [x, -y]).reverse()];
/** Cut-out shapes one unit wide, heading along x, their middle near 0,0. */
export const SHAPES: Record<string, V2[]> = {
  bird: flow([[-0.5, 0.02], [-0.3, 0.06], [-0.12, 0.13], [-0.03, 0.33], [0.05, 0.44], [0.1, 0.3], [0.12, 0.15], [0.26, 0.16], [0.38, 0.14], [0.5, 0.06], [0.38, 0.03], [0.29, -0.05], [0.12, -0.12], [-0.1, -0.1], [-0.28, -0.02], [-0.46, -0.07]].map(([x, y]): V2 => [x, y]).reverse(), 4),
  fish: flow([[0.5, 0], [0.36, 0.13], [0.12, 0.2], [-0.12, 0.13], [-0.28, 0.035], [-0.46, 0.18], [-0.41, 0], [-0.46, -0.18], [-0.28, -0.035], [-0.12, -0.13], [0.12, -0.18], [0.36, -0.11]], 4),
  plane: both([[0.5, 0], [0.45, 0.04], [0.2, 0.05], [0.02, 0.44], [-0.09, 0.44], [-0.03, 0.05], [-0.33, 0.035], [-0.42, 0.17], [-0.49, 0.17], [-0.45, 0]]),
  star: Array.from({ length: 10 }, (_, i): V2 => { const r = i % 2 ? 0.22 : 0.52, a = Math.PI / 2 + (i * Math.PI) / 5; return [r * Math.cos(a), r * Math.sin(a)]; }),
  leaf: flow([[0.5, 0.02], [0.3, 0.16], [0.02, 0.24], [-0.26, 0.15], [-0.4, 0.035], [-0.52, 0.02], [-0.52, -0.02], [-0.4, -0.035], [-0.26, -0.16], [0.02, -0.22], [0.3, -0.13]], 4),
  robot: [[-0.2, -0.5], [-0.05, -0.5], [-0.05, -0.2], [0.05, -0.2], [0.05, -0.5], [0.2, -0.5], [0.2, -0.2], [0.23, -0.2], [0.23, 0.03], [0.29, 0.03], [0.29, -0.16], [0.38, -0.16], [0.38, 0.16], [0.23, 0.16], [0.23, 0.2], [0.06, 0.2], [0.06, 0.25], [0.17, 0.25], [0.17, 0.46], [0.02, 0.46], [0.02, 0.55], [-0.02, 0.55], [-0.02, 0.46], [-0.17, 0.46], [-0.17, 0.25], [-0.06, 0.25], [-0.06, 0.2], [-0.23, 0.2], [-0.23, 0.16], [-0.38, 0.16], [-0.38, -0.16], [-0.29, -0.16], [-0.29, 0.03], [-0.23, 0.03], [-0.23, -0.2], [-0.2, -0.2]],
};
/** A quaternion that turns straight up into this direction. */
export const upTo = (d: Vec): [number, number, number, number] => { const l = Math.hypot(...d), z = d[2] / l, w = Math.sqrt(Math.max(1e-9, (1 + z) / 2)); return [w, -d[1] / l / (2 * w), d[0] / l / (2 * w), 0]; };
/** A round bar, wire or cord along a smooth path, in one piece with no joins to see. Corners need their own few points. `r` may change along the way. */
export const pipe = (path: Vec[], r: number | ((i: number) => number), n = 16): Solid => {
  const dir = (a: Vec, b: Vec): Vec => { const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }; let u: Vec = [0, 0, 0];
  return { k: "loft", rings: path.map((p, i) => { const t = dir(path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]); if (!i) u = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const q = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = dir([0, 0, 0], [u[0] - q * t[0], u[1] - q * t[1], u[2] - q * t[2]]); const v = cross(t, u), R_ = typeof r === "number" ? r : r(i); return Array.from({ length: n }, (_, k): Vec => { const a = (k * TAU) / n, c = Math.cos(a) * R_, w = Math.sin(a) * R_; return [p[0] + u[0] * c + v[0] * w, p[1] + u[1] * c + v[1] * w, p[2] + u[2] * c + v[2] * w]; }); }) };
};
/** A path with each corner swept round at radius `r`, ready for `pipe`. */
export const swept = (path: Vec[], r: number, n = 6): Vec[] => path.flatMap((p, i) => { if (!i || i === path.length - 1) return [p]; const a = path[i - 1], b = path[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]), lb = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]), u = a.map((x, k) => (x - p[k]) / la), v = b.map((x, k) => (x - p[k]) / lb), c = clampTo(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -0.9999, 0.9999), half = Math.acos(c) / 2, back = Math.min(r / Math.tan(half), la * 0.49, lb * 0.49), rr = back * Math.tan(half), m = u.map((x, k) => x + v[k]), lm = Math.hypot(...m) || 1, o = p.map((x, k) => x + (m[k] / lm) * (rr / Math.sin(half))), s = u.map((x, k) => p[k] + x * back - o[k]), e = v.map((x, k) => p[k] + x * back - o[k]), w = Math.PI - 2 * half; return Array.from({ length: n + 1 }, (_, k): Vec => { const f = k / n, A = Math.sin((1 - f) * w) / Math.sin(w), B = Math.sin(f * w) / Math.sin(w); return [0, 1, 2].map((q) => o[q] + s[q] * A + e[q] * B) as Vec; }); });
/** Something that rolls, followed step by step: pushed along, held back by wheels, axles and air. `f` is all the rolling drag as a share of its weight, `extra` the wheels' spin as if it were weight, `slope` the fall of the ground in radians. */
export const rolls = (o: { kg: number; f: number; extra?: number; cda?: number; v?: number; push?: (x: number, v: number, t: number) => number; slope?: (x: number) => number }) => { let x = 0, v = o.v ?? 0, t = 0, top = v; const dt = 0.001; while (t < 90) { const s = o.slope?.(x) ?? 0, a = ((o.push?.(x, v, t) ?? 0) + o.kg * G * (Math.sin(s) - o.f * Math.cos(s)) - 0.6 * (o.cda ?? 0) * v * v) / (o.kg + (o.extra ?? 0)); if (v < 0.005 && a <= 0) break; v = Math.max(0, v + a * dt); x += v * dt; t += dt; top = Math.max(top, v); } return { far: x, secs: t, top }; };
/** Where a point on a link is now, in metres, and the link's own directions. */
export const spot = (s: Sim, link: number, mm: Vec): Vec => add(s.w.place(link), turned(s.w.turn(link), [mm[0] / 1000, mm[1] / 1000, mm[2] / 1000]));
/** A thread shown as short lengths that slide over each other, so it can grow and shrink. `lay` puts it between two places. */
export const thread = (k: Thing, name: string, at: Vec, longest: number, d: number, tint: string, n = 10) => { const piece = longest / n, links = Array.from({ length: n }, (_, i) => { const l = k.link(`${name}-${i + 1}`, { joint: "free", at }); k.made(l, "string-run", "String", rod(d / 2, piece, "z", [0, 0, 0], 8), "cotton", { color: tint, own: true, kg: 0.00005, size: "the string" }); return l; }); return { links, lay: (s: Sim, a: Vec, b: Vec, shown = true) => { const v: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.max(1e-6, Math.hypot(...v)), q = upTo(v), half = Math.min(0.5, piece / 2000 / long); links.forEach((l, i) => { const f = half + (1 - 2 * half) * (n < 2 ? 0.5 : i / (n - 1)); s.w.put_(l, shown ? [a[0] + v[0] * f, a[1] + v[1] * f, a[2] + v[2] * f, ...q] : [a[0], a[1], -40, ...q], true); }); } }; };
/** Where a link starts, in millimetres, as long as nothing above it is turned. */
export const origin = (k: Thing, link: number): Vec => { let at: Vec = [0, 0, 0]; for (let i = link; i >= 0; i = k.m.links[i].parent) at = add(at, k.m.links[i].at); return at; };
/** Strings tied between links, given by where their ends are at rest. Each pulls when it's tight, does nothing when it's slack, and is drawn as two straight halves that fold in the middle. `tick` wants every step of the simulator, so set `play.every` to 1. `pulls` is how hard each one pulls now, N. */
export const strung = (k: Thing, list: { name: string; a: number; from: Vec; b: number; to: Vec; slack?: number }[], o: { d?: number; tint?: string; k?: number; c?: number; sag?: Vec } = {}) => {
  const { d = 1, tint = "#f3efe2", k: K = 500, c: C = 0.5, sag = [0, 0, -1] } = o, sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mid = (a: Vec, b: Vec, half: number): Vec => { const l = Math.hypot(...sub(b, a)) / 2, f = Math.sqrt(Math.max(0, half * half - l * l)); return [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + sag[i] * f) as Vec; };
  const ties = list.map((s) => { const long = Math.hypot(...sub(s.to, s.from)) + (s.slack ?? 0), m = mid(s.from, s.to, long / 2), halves = [[s.from, m], [m, s.to]].map(([a, b]) => { const v = sub(b, a), l = Math.hypot(...v), link = k.link(`${s.name}-${a === m ? "b" : "a"}`, { on: k.root, joint: "fixed", loose: true, /* A link of its own even when the thing is held, or its strings would freeze in the air. */ at: mid(a, b, 0), turn: [-Math.asin(clampTo(v[1] / l, -1, 1)) / DEG, Math.atan2(v[0], v[2]) / DEG, 0] }); k.made(link, "string-run", "String", rod(d / 2, long / 2, "z", [0, 0, 0], 8), "cotton", { color: tint, own: true, kg: 0.00005, size: "the string" }); return link; }); return { ...s, long: long / 1000, pa: sub(s.from, origin(k, s.a)), pb: sub(s.to, origin(k, s.b)), halves, was: -1 }; }), pulls = ties.map(() => 0);
  return { ties, pulls, tick(s: Sim, dt: number) { ties.forEach((t, i) => {
    const a = spot(s, t.a, t.pa), b = spot(s, t.b, t.pb), v = sub(b, a), l = Math.hypot(...v), f = l > t.long ? Math.max(0, K * (l - t.long) + (t.was < 0 ? 0 : (C * (l - t.was)) / dt)) : 0, F = v.map((x) => (x * f) / (l || 1)) as Vec; t.was = l; pulls[i] = f;
    if (f) { s.w.push(t.a, t.pa.map((x) => x / 1000) as Vec, F); s.w.push(t.b, t.pb.map((x) => x / 1000) as Vec, F.map((x) => -x) as Vec); } const m = mid(a, b, Math.max(t.long, l) / 2); [[a, m], [m, b]].forEach(([p, q], j) => s.w.put_(t.halves[j], [...mid(p, q, 0), ...upTo(sub(q, p))], true)); }); } };
};
/** Something you already have, shown so it's clear what a jig or clamp is for. It isn't bought and doesn't count as part of the thing. */
export const yours = (type: string, name: string, kg: number, bits: Bit[], size: string, fix = "yours, shown in place"): Bought & { own: boolean } => ({ ...part(type, name, kg, 0, bits, { size }), fix, own: true });
/** Puts one there. */
export const have = (k: Thing, link: number, b: ReturnType<typeof yours>, at: Vec = [0, 0, 0], turn: Vec = [0, 0, 0]) => { const i = k.buy(link, b, at, turn); i.own = true; return i; };
