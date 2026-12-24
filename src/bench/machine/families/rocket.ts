// Model rockets for certified motors bought from a shop. Fins do all the steadying and a parachute brings it back.
import type { Vec } from "../../sim/engine";
import type { Family, Set } from "../family";
import { Maker, type Machine } from "../model";
import { S, clamp, type Play } from "../play";
import { airAt, RAIL, rocketBrain, windAt, type RocketPlan } from "../brains/rocket";
import type { Thing } from "../place";
import { G, RHO } from "../power";
import { bit, BOARD, lipo, metal, part, sizeOf } from "../shelf";
import { both, box, cone, cut, join, plate, put, rod, spin, strut, tube, type Solid, type V2 } from "../solid";
import { STUFF, type Mat } from "../stuff";
import type { Look } from "./drone";

// ---- motors ----
/** A certified motor. `curve` is the published thrust, seconds then newtons, and starts from nothing. */
export type Motor = { id: string; maker: string; d: number; len: number; /** Certified total push, newton seconds. */ ns: number; burn: number; /** Propellant and whole motor, grams. */ fuel: number; g: number; delays: number[]; /** Nominal. */ price: number; curve: number[] };
const estes = (id: string, d: number, len: number, ns: number, burn: number, fuel: number, g: number, delays: number[], price: number, curve: number[]): Motor => ({ id, maker: "Estes", d, len, ns, burn, fuel, g, delays, price, curve });
/** Sizes, weights, total push and curves as published (ThrustCurve.org, and OpenRocket's motor files for the AeroTech ones). Booster motors with no delay are left out. */
export const MOTORS: Motor[] = [
  estes("B4", 18, 70, 4.3, 1.03, 6, 18.9, [2, 4, 6], 5, [0.058, 2.361, 0.102, 2.921, 0.122, 3.797, 0.15, 5.866, 0.18, 8.373, 0.199, 9.882, 0.208, 10.88, 0.216, 11.367, 0.238, 11.245, 0.245, 10.832, 0.262, 8.982, 0.293, 6.134, 0.322, 5.306, 0.357, 4.917, 0.388, 4.795, 0.416, 4.746, 0.46, 4.625, 0.502, 4.576, 0.544, 4.357, 0.575, 4.503, 0.605, 4.527, 0.674, 4.552, 0.731, 4.454, 0.88, 4.454, 0.915, 4.503, 0.96, 4.406, 1, 4.065, 1.047, 2.556, 1.049, 0]),
  estes("B6", 18, 70, 4.33, 0.86, 5.6, 19.1, [2, 4, 6], 5, [0.036, 1.364, 0.064, 2.727, 0.082, 4.215, 0.111, 6.694, 0.135, 9.05, 0.146, 9.545, 0.172, 11.901, 0.181, 12.149, 0.191, 11.901, 0.211, 9.174, 0.239, 7.314, 0.264, 6.074, 0.275, 5.95, 0.333, 5.207, 0.394, 4.835, 0.445, 4.835, 0.556, 4.339, 0.667, 4.587, 0.723, 4.339, 0.78, 4.339, 0.793, 4.091, 0.812, 2.603, 0.833, 1.24, 0.857, 0]),
  estes("C6", 18, 70, 8.82, 1.86, 10.8, 24.1, [3, 5, 7], 6, [0.031, 0.946, 0.092, 4.826, 0.139, 9.936, 0.192, 14.09, 0.209, 11.446, 0.231, 7.381, 0.248, 6.151, 0.292, 5.489, 0.37, 4.921, 0.475, 4.448, 0.671, 4.258, 0.702, 4.542, 0.723, 4.164, 0.85, 4.448, 1.063, 4.353, 1.211, 4.353, 1.242, 4.069, 1.303, 4.258, 1.468, 4.353, 1.656, 4.448, 1.821, 4.448, 1.834, 2.933, 1.847, 1.325, 1.86, 0]),
  estes("C11", 24, 70, 8.8, 0.81, 12, 35.23, [3, 5, 7], 9, [0.034, 1.692, 0.066, 3.782, 0.107, 7.566, 0.145, 10.946, 0.183, 14.832, 0.214, 17.618, 0.226, 18.213, 0.256, 20.107, 0.281, 21.208, 0.298, 21.73, 0.306, 20.206, 0.323, 17.321, 0.337, 14.931, 0.358, 13.236, 0.385, 11.947, 0.413, 11.65, 0.468, 10.946, 0.539, 10.45, 0.619, 10.648, 0.683, 10.648, 0.715, 10.648, 0.726, 10.053, 0.74, 8.163, 0.758, 5.773, 0.778, 3.185, 0.795, 1.394, 0.81, 0]),
  estes("D12", 24, 70, 16.84, 1.65, 21.1, 44, [3, 5, 7], 10, [0.049, 2.569, 0.116, 9.369, 0.184, 17.275, 0.237, 24.258, 0.282, 29.73, 0.297, 27.01, 0.311, 22.589, 0.322, 17.99, 0.348, 14.126, 0.386, 12.099, 0.442, 10.808, 0.546, 9.876, 0.718, 9.306, 0.879, 9.105, 1.066, 8.901, 1.257, 8.698, 1.436, 8.31, 1.59, 8.294, 1.612, 4.613, 1.65, 0]),
  estes("E16", 29, 114, 33.38, 2.09, 40, 84, [4, 6, 8], 17, [0.15, 1.371, 0.186, 1.92, 0.206, 3.387, 0.242, 5.587, 0.252, 7.422, 0.277, 8.705, 0.333, 13.474, 0.359, 15.858, 0.374, 16.592, 0.394, 18.609, 0.435, 21.544, 0.476, 24.661, 0.521, 26.44, 0.643, 21.72, 0.725, 20.432, 0.821, 19.511, 0.898, 18.958, 1.025, 18.219, 1.142, 18.032, 1.259, 17.844, 1.396, 17.472, 1.569, 17.282, 1.757, 17.275, 1.895, 17.086, 2.027, 17.816, 2.042, 12.494, 2.052, 8.457, 2.063, 4.97, 2.09, 0]),
  estes("F15", 29, 114, 49.61, 3.45, 60, 102, [4, 6, 8], 19, [0.148, 7.638, 0.228, 12.253, 0.294, 16.391, 0.353, 20.21, 0.382, 22.756, 0.419, 25.26, 0.477, 23.074, 0.52, 20.845, 0.593, 19.093, 0.688, 17.5, 0.855, 16.225, 1.037, 15.427, 1.205, 14.948, 1.423, 14.627, 1.452, 15.741, 1.503, 14.785, 1.736, 14.623, 1.955, 14.303, 2.21, 14.141, 2.494, 13.819, 2.763, 13.338, 3.12, 13.334, 3.382, 13.013, 3.404, 9.352, 3.418, 4.895, 3.45, 0]),
  { id: "F50T", maker: "AeroTech", d: 29, len: 98, ns: 76.83, burn: 1.43, fuel: 37.9, g: 84.9, delays: [4, 6, 7, 9], price: 32, curve: [0.013, 73.762, 0.0326, 70.383, 0.267, 69.82, 0.518, 67.005, 0.792, 56.87, 0.906, 50.676, 1, 44.482, 1.036, 39.978, 1.107, 23.649, 1.199, 6.194, 1.316, 1.126, 1.43, 0] },
  { id: "G40W", maker: "AeroTech", d: 29, len: 124, ns: 97.14, burn: 2.38, fuel: 53.8, g: 123, delays: [4, 6, 7, 8, 10], price: 36, curve: [0.024, 74.325, 0.057, 67.005, 0.252, 65.879, 0.5, 63.063, 0.765, 60.248, 1, 54.054, 1.25, 47.298, 1.502, 36.599, 1.751, 25.338, 1.999, 12.951, 2.121, 3.941, 2.3, 0] },
  { id: "G80T", maker: "AeroTech", d: 29, len: 124, ns: 136.6, burn: 1.7, fuel: 62.5, g: 127.9, delays: [6, 7, 8, 9, 10, 11, 12, 13, 14], price: 40, curve: [0.008, 7.49, 0.01, 33.76, 0.012, 64.6, 0.014, 62.93, 0.016, 58.83, 0.018, 74.91, 0.02, 85.01, 0.022, 91.11, 0.026, 93.99, 0.028, 98.43, 0.032, 97.65, 0.038, 102.2, 0.074, 97.32, 0.124, 95.43, 0.376, 99.32, 0.68, 99.43, 0.994, 91.66, 1.246, 83.01, 1.282, 77.35, 1.316, 61.93, 1.36, 44.63, 1.424, 29.1, 1.504, 21.22, 1.598, 19.34, 1.656, 16.34, 1.676, 13.9, 1.678, 11.79, 1.714, 5.09, 1.734, 1.39, 1.808, 0] },
];
type Curve = { t: number[]; f: number[]; i: number[] };
const curves = new WeakMap<Motor, Curve>();
/** The published shape, stretched so the area under it is the certified total. */
function curveOf(m: Motor): Curve { let c = curves.get(m); if (c) return c; const t = [0], f = [0], i = [0]; for (let k = 0; k < m.curve.length; k += 2) { i.push(i.at(-1)! + ((m.curve[k] - t.at(-1)!) * (m.curve[k + 1] + f.at(-1)!)) / 2); t.push(m.curve[k]); f.push(m.curve[k + 1]); } const all = i.at(-1)!; c = { t, f: f.map((v) => (v * m.ns) / all), i: i.map((v) => v / all) }; curves.set(m, c); return c; }
const spot = (c: Curve, t: number) => { let k = 1; while (k < c.t.length - 1 && c.t[k] < t) k++; return k; };
/** Push in newtons, `t` seconds after lighting. */
export const thrustAt = (m: Motor, t: number): number => { const c = curveOf(m); if (t <= 0 || t >= c.t.at(-1)!) return 0; const k = spot(c, t); return c.f[k - 1] + ((c.f[k] - c.f[k - 1]) * (t - c.t[k - 1])) / (c.t[k] - c.t[k - 1]); };
/** Share of the total push already given, which is also the share of propellant gone. */
export const spent = (m: Motor, t: number): number => { const c = curveOf(m); if (t <= 0) return 0; if (t >= c.t.at(-1)!) return 1; const k = spot(c, t), d = t - c.t[k - 1]; return c.i[k - 1] + (d * (c.f[k - 1] + thrustAt(m, t))) / 2 / m.ns; };
/** When the published curve ends. */
export const burnt = (m: Motor) => curveOf(m).t.at(-1)!;

// ---- air ----
/** Fins: root and tip length, reach, how far the tip's front sits behind the root's, thickness, and where the root starts, measured from the tip of the nose. */
export type Fins = { n: number; cr: number; ct: number; s: number; m: number; t: number; at: number; /** Length of the half-chord line, when it isn't worked out from the rest. */ lf?: number };
/** What the air sees. Any one unit of length for the lift sums; metres for drag. */
export type Hull = { d: number; len: number; nose: number; /** Where the nose lifts, as a share of its length: 2/3 for a cone, 0.466 for an ogive. */ lift: number; fins: Fins; wet: number; side: number; mid: number; /** Nozzle end of the motor. */ mouth: number; /** Lumps in the wind: frontal area times drag number. */ bumps: number; rough?: number; /** Fin edges left square. */ square?: boolean };
/** Barrowman's method: how strongly the nose and fins steer it straight, per radian, and where that pull acts, measured from the tip of the nose. */
export function barrowman(b: Pick<Hull, "d" | "nose" | "lift" | "fins">) {
  const f = b.fins, r = b.d / 2, lf = f.lf ?? Math.hypot(f.s, f.m + f.ct / 2 - f.cr / 2), fins = ((1 + r / (f.s + r)) * 4 * f.n * (f.s / b.d) ** 2) / (1 + Math.sqrt(1 + ((2 * lf) / (f.cr + f.ct)) ** 2)), at = f.at + ((f.m / 3) * (f.cr + 2 * f.ct)) / (f.cr + f.ct) + (f.cr + f.ct - (f.cr * f.ct) / (f.cr + f.ct)) / 6;
  return { nose: 2, fins, cn: 2 + fins, at, x: (2 * b.lift * b.nose + fins * at) / (2 + fins) };
}
/** Drag number of the whole rocket at a speed and height, the way OpenRocket's handbook builds it up: skin, fin edges, tail and lumps. */
export function dragFor(b: Hull): (v: number, lit: boolean, h?: number) => number {
  const f = b.fins, front = (Math.PI * b.d ** 2) / 4, chord = (f.cr + f.ct) / 2, rs = (b.rough ?? 60e-6) / b.len, coarse = 51 * rs ** -1.039, worn = 0.032 * rs ** 0.2, sweep = f.s ** 2 / (f.s ** 2 + f.m ** 2), wet = (1 + b.d / (2 * b.len)) * b.wet + (1 + (2 * f.t) / chord) * 2 * f.n * chord * f.s, edges = f.n * f.t * f.s, hole = (b.mouth / b.d) ** 2;
  return (v, lit, h = 0) => {
    const M = Math.min(0.9, v / 340), re = Math.max(1e4, (v * b.len) / (1.5e-5 * (RHO / airAt(h)))), skin = (re > coarse ? worn : 1 / (1.5 * Math.log(re) - 5.6) ** 2) * (1 - 0.1 * M * M), base = 0.12 + 0.13 * M * M, stop = 0.85 * (1 + (M * M) / 4 + M ** 4 / 40);
    return (skin * wet + edges * ((b.square ? stop : (1 - M * M) ** -0.417 - 1) * sweep + (b.square ? base : base / 2)) + b.bumps) / front + base * (1 - (lit ? hole : 0));
  };
}
export const dragOf = (b: Hull, v: number, lit: boolean, h = 0): number => dragFor(b)(v, lit, h);
/** Speed at which a fin starts to flap itself to bits (NACA TN 4197 as corrected in Apogee's newsletter 615). `g` is stiffness in shear, `thin` the air pressure as a share of sea level's. */
export function flutter(f: Pick<Fins, "cr" | "ct" | "s" | "m" | "t">, g: number, thin = 1, sound = 340.3): number {
  const { cr, ct, s, m, t } = f, A = s / ((cr + ct) / 2), middle = (2 * ct * m + ct * ct + m * cr + ct * cr + cr * cr) / (3 * (cr + ct)), e = middle / cr - 0.25, dn = (24 * e * 1.4 * 101325) / Math.PI;
  return sound * Math.sqrt(g / (((dn * A ** 3) / ((t / cr) ** 3 * (A + 2))) * ((ct / cr + 1) / 2) * thin));
}
/** Stiffness in shear, Pa, from the same newsletter. */
export const SHEAR = { balsa: 230e6, ply: 613.6e6 };

// ---- a flight on paper ----
export type Trip = { height: number; top: number; /** Speed as the upper button leaves the rail. */ off: number; /** Seconds from burnout to the top. */ coast: number; up: number; /** Speed through the air when the parachute comes out. */ out: number; land: number; /** Metres from the pad when it lands; minus is upwind. */ far: number; time: number; rows: { t: number; h: number; v: number; x: number }[] };
/** Flies it as a point that always faces the air it meets. No simulator needed, so sizes can be tried quickly. */
export function fly(b: Hull, m: Motor, o: { /** Ready to fly, with its motor. */ kg: number; /** Guided distance. */ rail: number; delay?: number; wind?: number; chute?: { d: number; cd: number }; /** Same air all the way up. */ thick?: boolean; /** Stop once the motor has burnt: only the top speed is wanted. */ short?: boolean; dt?: number; drag?: (v: number, lit: boolean, h: number) => number }): Trip {
  const front = (Math.PI * b.d ** 2) / 4, end = burnt(m), wind = o.wind ?? 0, cd = o.drag ?? dragFor(b), silk = o.chute ? ((Math.PI * o.chute.d ** 2) / 4) * o.chute.cd : 0, open = o.delay === undefined ? Infinity : end + o.delay, rows: Trip["rows"] = [];
  let t = 0, y = [0, 0, 0, 0], top = 0, off = 0, up = 0, height = 0, out = 0; // x, height, and their speeds
  const push = (t: number, y: number[]) => { const [, z, vx, vz] = y, F = thrustAt(m, t), kg = o.kg - (m.fuel / 1000) * spent(m, t), ax = vx - windAt(wind, z), rail = z < o.rail && t < open, u = rail ? Math.abs(vz) : Math.hypot(ax, vz), rho = o.thick ? RHO : airAt(z), out = t >= open ? clamp((t - open) / 0.5, 0, 1) ** 2 : 0, D = 0.5 * rho * u * u * (front * cd(u, F > 0, z) + out * silk);
    if (rail) return [0, vz, 0, z <= 0 && F < kg * G ? 0 : (F - D * Math.sign(vz)) / kg - G]; const nx = u > 0.3 ? ax / u : 0, nz = u > 0.3 ? vz / u : 1; return [vx, vz, ((F - D) * nx) / kg, ((F - D) * nz) / kg - G]; };
  const fine = o.dt ?? 0.01;
  while (t < 600) {
    const dt = silk && t > open + 1.5 ? Math.max(fine, 0.04) : fine, a = push(t, y), s = (k: number[], h: number) => y.map((v, i) => v + k[i] * h), p = push(t + dt / 2, s(a, dt / 2)), q = push(t + dt / 2, s(p, dt / 2)), r = push(t + dt, s(q, dt)), was = y; y = y.map((v, i) => v + ((a[i] + 2 * p[i] + 2 * q[i] + r[i]) * dt) / 6); t += dt; const v = Math.hypot(y[2], y[3]); top = Math.max(top, v);
    if (!off && y[1] >= o.rail) { const before = Math.hypot(was[2], was[3]); off = before + (v - before) * (y[1] > was[1] ? clamp((o.rail - was[1]) / (y[1] - was[1]), 0, 1) : 1); } if (y[1] > height) { height = y[1]; up = t; } if (!out && t >= open) out = Math.hypot(y[2] - windAt(wind, y[1]), y[3]); if (rows.length < 4000) rows.push({ t, h: y[1], v, x: y[0] });
    if (t > end && ((y[3] <= 0 && was[3] > 0 && !silk) || o.short)) break; if (y[1] <= 0 && t > end) { y[1] = 0; break; } if (t > end * 1.5 && y[1] <= 0) break;
  }
  return { height, top, off, coast: up - end, up, out, land: Math.abs(y[3]), far: y[0], time: t, rows };
}

// ---- working out a rocket ----
/** Card tubes as sold, mm (nominal sizes for BT-50, BT-55, BT-60 and BT-80), and which motors fit inside them. */
const TUBES = { 25: { name: "BT-50", D: 24.8, d: 24.1, fits: [18] }, 34: { name: "BT-55", D: 33.7, d: 32.6, fits: [18, 24] }, 42: { name: "BT-60", D: 41.6, d: 40.5, fits: [18, 24, 29] }, 66: { name: "BT-80", D: 66, d: 65, fits: [24, 29] } } as const;
/** The smaller tube that holds the motor. */
const MOUNT: Record<number, { D: number; d: number; name: string }> = { 18: { D: 18.7, d: 18, name: "BT-20" }, 24: { D: 24.8, d: 24.1, name: "BT-50" }, 29: { D: 30.7, d: 29.1, name: "29 mm motor tube" } };
/** Nose length and fin outline in tube diameters. */
const STYLES = { classic: { nose: 3, ogive: true, cr: 2, ct: 1.05, s: 1.35, m: 1.1, name: "Classic" }, dart: { nose: 4.4, ogive: true, cr: 2.9, ct: 0.75, s: 1.15, m: 2.5, name: "Dart" }, retro: { nose: 2, ogive: false, cr: 1.9, ct: 1.35, s: 1.5, m: 1.5, name: "Retro" } } as const;
const CHUTES = [30, 38, 46, 61, 76, 91, 107], CHUTE_CD = 0.8, CARD = 0.68e-6, CLAY = 1.6e-6, PLA = STUFF.pla.rho * 1e-9, SLED = 37, STEADY = 1.5, /** Steadier than this at lift-off and it leans into the wind. */ CALM = 2.9, /** 30 miles an hour. */ LEAST = 13.4, SOFT = 4.7, BREEZE = 3;
type Tube = keyof typeof TUBES; type Style = keyof typeof STYLES;
type Want = { height: number; carry: string; tube: Tube; fins: number; style: Style };
/** Volume and height of the middle of an outline spun round z. */
const lathe = (l: V2[]) => { let v = 0, m = 0; l.forEach(([r, z], i) => { const [q, y] = l[(i + 1) % l.length], h = y - z, a = (r * r + r * q + q * q) / 3; v += Math.PI * h * a; m += Math.PI * h * (z * a + (h * (r * r + 2 * r * q + 3 * q * q)) / 12); }); return { v: Math.abs(v), z: m / v }; };
/** The nose from tip (x = 0) to base: radius at each x. */
const profile = (R: number, len: number, ogive: boolean, n = 26): V2[] => { const p = (R * R + len * len) / (2 * R); return Array.from({ length: n + 1 }, (_, i): V2 => { const x = len * (1 - Math.cos((i / n) * (Math.PI / 2))); return [ogive ? Math.max(0, Math.sqrt(p * p - (len - x) ** 2) + R - p) : R * Math.sqrt(Math.max(0, 1 - (1 - x / len) ** 2)), x]; }); };
export type Rocket = ReturnType<typeof shape>;
/** One whole rocket for a motor, with its fins stretched to reach the margin and its parachute picked for a soft landing. Weights here are sums; the finished parts are weighed again later. */
export function shape(w: Want, motor: Motor, clay = 0, like?: { k: number; long: number; t: number; clay: number }) {
  const T = TUBES[w.tube], { D, d } = T, R = D / 2, st = STYLES[w.style], mt = MOUNT[motor.d], ply = motor.d >= 29, mat: Mat = ply ? "ply" : "balsa", noseLen = st.nose * D, neck = Math.max(24, 0.8 * D), wall = D > 60 ? 1.2 : 1, line = profile(R, noseLen, st.ogive), roof = noseLen - wall * (st.ogive ? 5 : 1.6);
  const inner = profile(R - wall, roof, st.ogive), rs = d / 2 - 0.2, shell: V2[] = [...[...line].reverse().map(([r, x]): V2 => [r, noseLen - x]), ...inner.slice(0, -1).map(([r, x]): V2 => [r, roof - x]), [rs - wall, 0], [rs - wall, -neck], [rs, -neck], [rs, 0]];
  /** How wide the nose is inside, `z` above its base. The shoulder is narrower. */
  const bore = (z: number) => { if (z <= 0) return rs - wall; const x = Math.max(0, roof - z), i = Math.max(1, inner.findIndex((p) => p[1] >= x)), [r0, x0] = inner[i - 1], [r1, x1] = inner[i]; return r0 + ((r1 - r0) * (x - x0)) / (x1 - x0); };
  /** Clay pressed up into the tip: its outline and the height of its middle. The recorder's sled stands on the plug, and clay has to stay above it. */
  const upTo = (z: number): V2[] => [...inner.filter((p) => p[1] < roof - z).map(([r, x]): V2 => [r, roof - x]), [bore(z), z], [0, z]], pack = (kg: number) => { let lo = 0, hi = roof * 0.99; for (let n = 0; n < 24; n++) { const z = (lo + hi) / 2; if (lathe(upTo(z)).v < kg / CLAY) hi = z; else lo = z; } const l = upTo(lo); return { line: l, z: lathe(l).z }; };
  const sled = { foot: 3 - neck, top: SLED + 3 - neck, half: Math.min(rs - wall, bore(SLED + 3 - neck)) - 0.6 }, room = w.carry === "recorder" ? lathe(upTo(sled.top + 2)).v * CLAY * 0.9 : lathe(upTo(0)).v * CLAY * 0.65;
  /** A nose too tall for a usual printer comes in two halves, joined on a collar inside. */
  const seam = noseLen + neck > 240 ? Math.round((noseLen - neck) / 2) : 0, lip = bore(seam + 12) - 1.4, collar: V2[] = [[bore(seam - 8) + 0.3, seam - 8], [bore(seam) + 0.3, seam], [bore(seam) - 0.2, seam], [bore(seam + 12) - 0.2, seam + 12], [lip, seam + 12], [lip, seam - 8 + bore(seam - 8) - lip]], collarV = seam ? lathe(collar) : { v: 0, z: 0 };
  const plug = rs - wall - 0.2, cap: V2[] = [[0, -neck], [plug, -neck], [plug, -neck + 3], [0, -neck + 3]], ring: V2[] = [[mt.D / 2 + 0.225, 0], [d / 2 - 0.225, 0], [d / 2 - 0.225, 4], [mt.D / 2 + 0.225, 4]], noseV = lathe(shell), capV = lathe(cap), ringV = lathe(ring), stick = 6, mount = motor.len + 4;
  let lump = clay, wad = pack(Math.max(lump, 1e-4)), chute = CHUTES[0], k = 1, stretch = 1, t = ply ? 2 : 2.4, tube = 0, kg = 0, cg = 0, fins!: Fins, hull!: Hull, list: [string, number, number][] = [], margin = 0;
  const wetNose = line.slice(1).reduce((a, [r, x], i) => a + Math.PI * (r + line[i][0]) * Math.hypot(r - line[i][0], x - line[i][1]), 0), sideNose = line.slice(1).reduce((a, [r, x], i) => a + (r + line[i][0]) * (x - line[i][1]), 0), volNose = lathe([...line, [0, noseLen]]).v, lift = 1 - volNose / (Math.PI * R * R * noseLen);
  /** How far the cord pays out. */ const travel = () => clamp(noseLen + D * 0.4, 60, tube - mount - 30);
  const roll = () => { const v = (Math.PI * chute * chute * 100) / 4 * 0.33, r = 0.42 * d; return { r, len: v / (Math.PI * r * r) }; };
  const lay = (long = 1) => { // How long the tube is: motor, wadding, parachute, nose shoulder, and never stubby.
    stretch = long; tube = Math.ceil(Math.max(mount + 18 + d * 0.9 + roll().len + 14 + neck, 11.5 * D - noseLen * 0.75, 215) * long / 5) * 5;
    const len = tube + noseLen, cr = st.cr * D * k, foot = 4; fins = { n: w.fins, cr, ct: st.ct * D * k, s: st.s * D * k, m: st.m * D * k, t, at: len - foot - cr };
    const area = ((fins.cr + fins.ct) / 2) * fins.s, fz = foot + fins.cr - (fins.m * (fins.cr + 2 * fins.ct) + (fins.cr ** 2 + fins.cr * fins.ct + fins.ct ** 2)) / (3 * (fins.cr + fins.ct)), tab = ply ? Math.max(0, Math.min(foot + cr - 3, motor.len - 16) - 9) * (R - mt.D / 2) : 0, rho = STUFF[mat].rho * 1e-9;
    list = [["tube", (CARD * Math.PI * (D * D - d * d)) / 4 * tube + Math.PI * D * tube * 70e-9, tube / 2], ["mount", (CARD * Math.PI * (mt.D ** 2 - mt.d ** 2)) / 4 * mount + 0.0015 * (D / 42), mount / 2], ["rings", 2 * ringV.v * PLA, mount / 2], ["hook", 0.0015, motor.len / 2], ["case", (motor.g - motor.fuel) / 1000, motor.len / 2 - stick], ["fuel", motor.fuel / 1000, motor.len * 0.36 - stick], ["fins", w.fins * (area + tab) * t * rho, fz], ["chute", chuteKg(chute), mount + 18 + d * 0.9 + roll().len / 2], ["wadding", 0.0018 * (d / 40.5) ** 2, mount + 8 + d * 0.4], ["cord", 0.0025 + 0.0015 * (D / 42), tube - (travel() + 11 + neck) / 2], ["buttons", 0.0024, tube * 0.28], ["nose", (noseV.v + capV.v + collarV.v) * PLA + 0.0006, tube + (noseV.v * noseV.z + capV.v * capV.z + collarV.v * collarV.z) / (noseV.v + capV.v + collarV.v)], ["clay", lump, tube + wad.z], ...(w.carry === "recorder" ? [["recorder", 0.0077 + sled.half * 2 * 1.6 * SLED * PLA, tube + sled.foot + 18] as [string, number, number]] : []), ...(w.carry === "camera" ? [["camera", 0.0246, tube * 0.66] as [string, number, number]] : [])];
    kg = list.reduce((a, p) => a + p[1], 0); cg = list.reduce((a, p) => a + p[1] * p[2], 0) / kg; const mm = (v: number) => v / 1000;
    hull = { d: mm(D), len: mm(len), nose: mm(noseLen), lift, fins: { n: w.fins, cr: mm(fins.cr), ct: mm(fins.ct), s: mm(fins.s), m: mm(fins.m), t: mm(t), at: mm(fins.at) }, wet: (wetNose + Math.PI * D * tube) * 1e-6, side: (sideNose + D * tube) * 1e-6, mid: mm(tube / 2), mouth: mm(motor.d), bumps: (0.8 * 2 * 30 + (w.carry === "camera" ? 0.35 * 23 * 11.5 : 0)) * 1e-6 };
    hull.mid = (sideNose * (tube + noseLen * 0.38) + (D * tube * tube) / 2) / (sideNose + D * tube) / 1000; margin = (barrowman(hull).x * 1000 - (len - cg)) / D; return margin;
  };
  /** Smallest fins that reach the margin. If sensible ones can't, a longer tube does it, and after that clay in the nose. No fin may be bigger than `most`: past that it would shake at top speed. */
  let most = 1.3; const steady = () => {
    if (like) { lump = Math.max(clay, like.clay); wad = pack(Math.max(lump, 1e-4)); k = like.k; t = like.t; lay(like.long); return; }
    const small = Math.min(0.75, most); lump = clay; for (const long of [1, 1.15, 1.3, 1.5]) { k = small; if (lay(long) >= STEADY) return; k = most; if (lay(long) < STEADY) continue; let lo = small, hi = most; for (let i = 0; i < 12; i++) { k = (lo + hi) / 2; if (lay(long) >= STEADY) hi = k; else lo = k; } k = hi; lay(long); return; }
    let lo = clay, hi = Math.max(clay, room); for (let i = 0; i < 12; i++) { lump = (lo + hi) / 2; wad = pack(lump); if (lay(1.5) >= STEADY) hi = lump; else lo = lump; } lump = hi; wad = pack(lump); lay(1.5);
  };
  /** The rocket with one thickness of wood: a parachute for a soft landing, and fins kept small enough not to shake until half as fast again as it goes. */
  const sized = (x: number) => { t = x; most = 1.3; for (let i = 0; i < 6; i++) { steady(); chute = CHUTES.find((c) => landing(kg - motor.fuel / 1000, c / 100) <= SOFT) ?? CHUTES.at(-1)!; steady(); const calm = like ? 1 : flutter(fins, SHEAR[mat as "ply"]) / (1.5 * fly(hull, motor, { kg, rail: 0.9, dt: 0.02, short: true }).top); if (calm > 0.995) break; most = k * calm ** (2 / 3); } return { x, cost: margin > STEADY - 0.02 ? kg : 99 - margin }; };
  sized(like ? like.t : (ply ? [2, 3, 4, 5] : [2.4, 3.2, 4.8]).map(sized).sort((a, b) => a.cost - b.cost)[0].x); // The lightest that is steady.
  steady(); const low = Math.min(-stick, 4 + fins.cr - fins.m - fins.ct), button = Math.round(clamp(cg, tube * 0.3, tube * 0.62)), rail = RAIL.top - RAIL.seat - (button - low) / 1000;
  return { w, motor, T, D, d, R, st, mt, mat, ply, noseLen, neck, wall, line, shell, cap, ring, mount, stick, tube, len: tube + noseLen, fins, hull, chute, roll: roll(), clay: lump, wad, room, list, kg, cg, margin, low, button, rail, rs, k, long: stretch, t, bore, sled, plug, seam, collar, travel: travel() };
}
const chuteKg = (cm: number) => 0.0012 + 0.055 * ((Math.PI * (cm / 100) ** 2) / 4);
const landing = (kg: number, d: number) => Math.sqrt((2 * kg * G) / (RHO * CHUTE_CD * ((Math.PI * d * d) / 4)));
/** Picks the motor that comes nearest the height asked for, the smaller one when it's close and the one that needs no clay when there's little in it. Clay in the nose holds down one that would go higher. */
export function choose(w: Want): Rocket {
  const list = MOTORS.filter((m) => (TUBES[w.tube].fits as readonly number[]).includes(m.d)).sort((a, b) => a.ns - b.ns || b.fuel - a.fuel), go = (r: Rocket) => fly(r.hull, r.motor, { kg: r.kg, rail: r.rail, wind: BREEZE, dt: 0.02 }), fast = LEAST * 1.01; let best: Rocket | undefined, near = Infinity;
  for (const m of list) {
    let r = shape(w, m), f = go(r); const bare = r.clay, slow = f.off < fast, over = f.height > w.height * 1.05; // Closer than that isn't worth clay: the height itself is only good to 15%.
    // Clay two ways: fins cut down to suit the new balance, or the same fins for more drag. Whichever ends nearer.
    if (over && !slow) for (const like of [undefined, r]) { if (f.height < w.height * 1.05) break; const was = r.clay; let lo = was, hi = Math.max(lo, Math.min(r.kg * 0.25, r.room)); for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2, t = shape(w, m, mid, like), g = go(t); if (g.height < w.height || g.off < fast || t.margin > CALM) hi = mid; else lo = mid; } if (lo > was + 0.0008) { const t = shape(w, m, Math.round(lo * 1000) / 1000, like), g = go(t); if (g.off >= fast && t.margin <= CALM + 0.05 && Math.abs(Math.log(g.height / w.height)) < Math.abs(Math.log(f.height / w.height))) { r = t; f = g; } } }
    const miss = Math.abs(Math.log(f.height / w.height)) + (r.clay > bare ? 0.05 : 0) + (slow ? 2 + (fast - f.off) / 10 : 0); if (!best || miss < near - (m.ns > best.motor.ns * 1.1 ? 0.08 : 0)) { near = miss; best = r; } if (over && !slow) break;
  }
  return best!;
}

// ---- building it ----
const deg = Math.PI / 180, r0 = (v: number) => Math.round(v), WHITE = "#f2efe4", INK = "#1b1c1e";
/** A rectangle with round corners, always 32 points, so rings of it can be joined up. */
const soft = (x0: number, x1: number, y0: number, y1: number, r: number): V2[] => ([[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]] as V2[]).flatMap(([x, y], k) => Array.from({ length: 8 }, (_, i): V2 => { const a = ((k + i / 7) * Math.PI) / 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }));
/** The clay's outline, held a hair off the plastic it's pressed against so the two aren't drawn in the same place. */
const shy = (l: V2[]): V2[] => { const in_ = l.slice(0, -1).filter(([r]) => r > 0.6).map(([r, z]): V2 => [r - 0.25, z]); return [[0, in_[0][1]], ...in_, l.at(-1)!]; };
/** Every bit of a ring round the tube that falls in some of its quarters. */
export const quarters = (R: number, h: number, z: number, which: number[], proud = 0.18): Solid => join(...which.map((i) => both(tube(R + proud, R - 0.1, h, "z", [0, 0, z]), box(R * 1.2, R * 1.2, h + 2, [R * 0.6 * (i % 3 ? -1 : 1), R * 0.6 * (i < 2 ? 1 : -1), z]))));
export const motorPart = (m: Motor, delay: number, fuel: boolean) => { const name = `${m.maker} ${m.id}-${delay} motor`; return part(`motor-${m.id}-${delay}`, name, (m.g - (fuel ? 0 : m.fuel)) / 1000, m.price, [bit(cut(rod(m.d / 2 - 0.1, m.len), cone(m.d * 0.24, m.d * 0.1, m.d * 0.5, "z", [0, 0, -m.len / 2 + m.d * 0.24])), m.maker === "Estes" ? "#a5573a" : "#2a2c2f"), bit(tube(m.d / 2 + 0.02, m.d / 2 - 0.4, m.len * 0.5, "z", [0, 0, m.len * 0.12]), m.maker === "Estes" ? "#f0c23a" : "#c93a2b")], { size: `⌀${m.d} × ${m.len} mm`, search: `${m.maker} ${m.id}-${delay} model rocket motor`, note: "Certified and single use. Buy it, use it once, never open, alter or refill it. Price is nominal." }); };
/** An open canopy and its lines, with the knot at the origin. Only drawn; the pull is worked out. It and the flame have no shape to bump into, as waiting underground with one took most of the time in every step. */
function canopy(d: number, line: number, a: string, b: string): Thing[] {
  const R = d * 1000 * 0.35, L = line * 1000, H = R * 0.72, n = 14, arc = (r: number, h: number): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => { const t = (i / n) * (Math.PI / 2); return [r * Math.cos(t), L + h * Math.sin(t)]; }), dome: Solid = { k: "spin", n: 32, line: [...arc(R, H), ...arc(R - 5, H - 5).reverse()] }, gore = (i: number): Solid => put({ k: "plate", line: [[0, 0], [R * 1.3, 0], [R * 1.3 * Math.SQRT1_2, R * 1.3 * Math.SQRT1_2]], t: H * 1.4 }, [0, 0, L - H * 0.2], [0, 0, i * 45]);
  const lines = join(...Array.from({ length: 8 }, (_, i) => strut([0, 0, 0], [(R - 3) * Math.cos((i * Math.PI) / 4), (R - 3) * Math.sin((i * Math.PI) / 4), L + 2], 0.9))), far: Vec = [0, 0, -300], loose = { kg: 0.01 }, hits: Thing["hits"] = [];
  return [{ id: "canopy", name: "the parachute", at: far, hits, ...loose, bits: [bit(both(dome, join(...[0, 2, 4, 6].map(gore))), a, "cloth"), bit(both(dome, join(...[1, 3, 5, 7].map(gore))), b, "cloth"), bit(lines, WHITE)] }, { id: "bundle", name: "the parachute", at: far, hits, ...loose, bits: [bit(join(cone(4, R * 0.2, L * 0.7, "z", [0, 0, L * 0.45]), cone(R * 0.2, R * 0.12, R * 0.4, "z", [0, 0, L * 0.8 + R * 0.2])), a, "cloth")] }];
}
const flame = (d: number): Thing => ({ id: "flame", name: "the flame", at: [0, 0, -300], kg: 0.01, hits: [], bits: [bit(cone(0.8, d * 0.42, d * 5.5, "z", [0, 0, -d * 2.75]), "#ff8a3a", "glow"), bit(cone(0.6, d * 0.44, d * 2.4, "z", [0, 0, -d * 1.19]), "#fff0b0", "glow")] });

function rocket(set: Set, look: Look): Machine {
  const w: Want = { height: Number(set.height), carry: String(set.carry), tube: Number(set.tube) as Tube, fins: Number(set.fins), style: String(set.style) as Style }, r = choose(w), { motor, D, d, R, mt, tube: tall, noseLen, neck, fins, hull } = r, front = (Math.PI * hull.d ** 2) / 4, n = w.fins, ply = r.ply;
  const silk = { d: r.chute / 100, cd: CHUTE_CD }, trip = (kg: number, delay?: number) => fly(hull, motor, { kg, rail: r.rail, wind: BREEZE, delay, chute: delay === undefined ? undefined : silk }), coast = trip(r.kg).coast, delay = motor.delays.reduce((a, b) => (Math.abs(b - coast) < Math.abs(a - coast) ? b : a));
  const travel = r.travel, plan: RocketPlan = { name: look.label, push: (t) => thrustAt(motor, t), gone: (t) => spent(motor, t), burn: burnt(motor), delay, fuel: motor.fuel / 1000, area: front, drag: dragFor(hull), base: front * dragOf(hull, 40, false), side: hull.side, mid: hull.mid, chute: { ...silk, line: silk.d * 1.05 }, button: r.button / 1000, nozzle: -r.stick / 1000, tall: hull.len, off: hull.d / 2 + RAIL.gap + RAIL.half, cord: travel / 1000 };
  const m = new Maker("rocket", look.label, look.color, look.accent, play(plan, r, look)), body = m.link("body"), fuel = m.link("fuel", { on: body }), cord = m.link("cord", { on: body, joint: "slide", at: [0, 0, tall], lo: 0, hi: travel / 1000, damping: 0.05, armature: 0.02 }), nose = m.link("nose", { on: cord, joint: "hinge", axis: [0, 1, 0], lo: 0, hi: 2.6, damping: 2e-4, armature: 1e-5 });
  // ---- tubes and motor ----
  /* A strong motor's fins have tabs that go through slots in the tube. The hook stands between two fins, whether there are three or four. */ const slot = ply ? { lo: 9, hi: Math.min(4 + fins.cr - 3, motor.len - 16) } : undefined, slots = slot ? Array.from({ length: n }, (_, i) => put(box(R - d / 2 + 2, fins.t + 0.3, slot.hi - slot.lo + 0.3, [(R + d / 2) / 2, 0, (slot.hi + slot.lo) / 2]), [0, 0, 0], [0, 0, ((i + 0.5) * 360) / n])) : [], hookAt = n === 3 ? -60 : 0, tail = Math.min(tall - 20, 4 + fins.cr + 5), beside = (s: Solid) => put(s, [0, 0, 0], [0, 0, hookAt]);
  const paint = Math.PI * D * tall * 70e-9; m.buy(body, part(`tube-${T0(w.tube)}`, `Card tube, ${D} mm, cut to ${tall} mm`, (CARD * Math.PI * (D * D - d * d)) / 4 * tall + paint, 5, (slot ? [bit(tube(R, d / 2, tall - tail, "z", [0, 0, (tall + tail) / 2]), look.color), /* the slotted tail, up to just past the fins, drawn by itself so the plain part still reads as a round tube */ bit(cut(tube(R, d / 2, tail, "z", [0, 0, tail / 2]), ...slots), look.color)] : [bit(tube(R, d / 2, tall, "z", [0, 0, tall / 2]), look.color)]), { size: `⌀${D} × ${tall} mm, ${((D - d) / 2).toFixed(2)} mm wall`, search: `${TUBES[w.tube].name} model rocket body tube`, note: "Weight includes the paint. Price and card weight are nominal." }));
  const band = D * 0.5, low = Math.min(r.fins.cr + 14, tall * 0.4), high = tall - band * 1.1; m.buy(body, part("stripes", "Vinyl tape for the stripes", 0.0008, 3, [bit(join(tube(R + 0.16, R - 0.1, band, "z", [0, 0, high]), tube(R + 0.16, R - 0.1, band * 0.22, "z", [0, 0, high - band * 0.85])), look.accent), bit(join(quarters(R, band * 0.55, low + band * 0.28, [0, 2]), quarters(R, band * 0.55, low + band * 0.83, [1, 3])), INK), bit(join(quarters(R, band * 0.55, low + band * 0.28, [1, 3]), quarters(R, band * 0.55, low + band * 0.83, [0, 2])), WHITE)], { search: "vinyl striping tape", note: "The squares show whether it spins on the way up" }));
  m.buy(body, part(`mount-${motor.d}`, `Motor tube, ${mt.d} mm inside`, (CARD * Math.PI * (mt.D ** 2 - mt.d ** 2)) / 4 * r.mount + 0.0015 * (D / 42), 2, [bit(tube(mt.D / 2, mt.d / 2, r.mount, "z", [0, 0, r.mount / 2]), "#c9b48c")], { size: `⌀${mt.D} × ${r.mount} mm`, search: `${mt.name} model rocket tube`, note: "Weight includes the glue" }));
  for (const z of [3, motor.len - 14]) m.made(body, "ring", "Centring ring", cut(spin(r.ring), beside(d - mt.D < 6 ? box(6, 4.6, 6, [-mt.D / 2 - 2.8, 0, 2]) : box(1.2, 4.6, 6, [-mt.D / 2 - 0.4, 0, 2]))) /* a notch for the hook to pass through, right across a ring too thin to leave a wall behind it */, "pla", { at: [0, 0, z], fill: 1, note: "Four walls, solid" });
  m.buy(body, part("hook", "Motor hook, spring steel", 0.0015, 1, [metal(beside(join(box(0.6, 4, motor.len + 10, [-mt.D / 2 - 0.4, 0, motor.len / 2 - r.stick]), box(3.4, 4, 0.8, [-mt.D / 2 + 1, 0, -r.stick - 5]), box(3.4, 4, 0.8, [-mt.D / 2 + 1, 0, motor.len - r.stick + 4]))))], { search: `model rocket engine hook ${motor.len} mm` }));
  m.buy(body, motorPart(motor, delay, false), [0, 0, motor.len / 2 - r.stick]); m.buy(fuel, part("propellant", "Propellant, inside the motor", motor.fuel / 1000, 0, [bit(rod(motor.d * 0.36, motor.len * 0.5), "#5b5d60")]), [0, 0, motor.len * 0.36 - r.stick]).own = true;
  m.m.jets.push({ link: body, at: [0, 0, -r.stick], dir: [0, 0, 1] });
  // ---- fins: a flat blade standing out from the tube, with a tab through the wall when the motor is a strong one ----
  const foot = 4, tab = slot, blade: V2[] = [[R - 0.1, foot], [R + fins.s, foot + fins.cr - fins.m - fins.ct], [R + fins.s, foot + fins.cr - fins.m], [R - 0.1, foot + fins.cr], ...(tab ? ([[R - 0.1, tab.hi], [mt.D / 2, tab.hi], [mt.D / 2, tab.lo], [R - 0.1, tab.lo]] as V2[]) : [])], air = barrowman(hull), reach = (fins.s / 3) * ((fins.cr + 2 * fins.ct) / (fins.cr + fins.ct)), panel = ((hull.fins.cr + hull.fins.ct) / 2) * hull.fins.s, slope = ((2 / n) * air.fins * front) / panel;
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) * 360) / n, c = Math.cos(a * deg), s = Math.sin(a * deg); m.made(body, "fin", "Fin", plate(blade, fins.t, [], [0, 0, -fins.t / 2]), r.mat, { turn: [90, 0, a], color: i ? look.accent : INK, note: ply ? "Grain along the front edge. The tab goes through a slot in the tube." : "Grain along the front edge" });
    m.m.strips.push({ link: body, at: [(R + reach) * c, (R + reach) * s, r.len - air.at * 1000], fwd: [0, 0, 1], up: [-s, c, 0], area: panel, slope, top: 1, cd0: 0, k: 1 / slope }); m.foot(body, [(R + fins.s - 2) * c, (R + fins.s - 2) * s, foot + fins.cr - fins.m - fins.ct + 3], 2.5, 0.6); }
  for (const up of [[1, 0, 0], [0, 1, 0]] as Vec[]) m.m.strips.push({ link: nose, at: [0, 0, noseLen * (1 - hull.lift)], fwd: [0, 0, 1], up, area: front, slope: 2, top: 0.7, cd0: 0, k: 0.5 }); m.m.drags.push({ link: body, at: [0, 0, tall / 2], cda: [0, 0, plan.base] });
  for (const z of [Math.max(24, r.button * 0.2), r.button]) m.made(body, "button", "Rail button", spin([[1.6, 0], [2.8, 0], [2.8, 2.6], [4.8, 2.6], [4.8, 4.8], [1.6, 4.8]], [0, 0, 0], "x"), "pla", { at: [R, 0, z], color: INK, kg: 0.0012, note: "Weight includes its M3 × 10 screw. Fits a 6 mm slot." });
  // ---- what comes out of the top ----
  const eye = w.carry === "recorder" ? 3.4 - r.plug : 0; // Where the cord ties on, off to one side when the recorder needs the middle.
  const over = r.mount + 6; m.buy(body, part("wadding", "Flame-proof recovery wadding", 0.0018 * (d / 40.5) ** 2, 5, [bit(rod(d * 0.46, d * 0.8, "z", [0, 0, over + d * 0.4]), "#cfd8d2", "cloth")], { note: "One pack lasts about ten flights" }));
  m.buy(body, part(`chute-${r.chute}`, `Parachute, ${r.chute} cm, ripstop nylon, with lines and swivel`, chuteKg(r.chute), 6 + r.chute * 0.12, [bit(rod(r.roll.r, r.roll.len, "z", [0, 0, r.mount + 18 + d * 0.9 + r.roll.len / 2]), look.accent, "cloth")], { size: `${r.chute} cm across, laid flat`, search: `${r.chute} cm nylon model rocket parachute`, note: "Price is nominal" }));
  m.buy(cord, part("cord", "Elastic shock cord, 6 mm wide", 0.0025 + 0.0015 * (D / 42), 2, [bit(rod(0.9, travel + 5 - neck, "z", [0, eye, -(travel + 11 + neck) / 2]), WHITE, "cloth")], { size: `${r0((3 * r.len) / 100) / 10} m`, search: "6 mm elastic model rocket shock cord" }));
  const whole: Solid = { k: "spin", line: r.shell, n: 48 }, all = noseLen + neck, slab = (from: number): Solid => box(D * 2, D * 2, all, [0, 0, from]), skin = { color: look.accent, fill: 1, note: "Print it standing on its shoulder with three walls, solid" /* its wall is drawn as solid plastic, and the fins are sized for that weight up front */ };
  if (r.seam) { m.made(nose, "nose", "Nose cone, lower half", join(cut(whole, slab(r.seam + all / 2)), spin(r.collar, [0, 0, 0], "z", 48)), "pla", { ...skin, size: `⌀${D} × ${r0(r.seam + 12 + neck)} mm, ${r.wall} mm wall` }); m.made(nose, "tip", "Nose cone, upper half", cut(whole, slab(r.seam - all / 2)), "pla", { ...skin, size: `${r0(noseLen - r.seam)} mm tall, ${r.wall} mm wall`, note: "Print it standing on its wide end. It glues onto the collar of the lower half." }); }
  else m.made(nose, "nose", "Nose cone", whole, "pla", { ...skin, size: `⌀${D} × ${r0(all)} mm, ${r.wall} mm wall` });
  // The eye takes the parachute's whole pull. With a recorder it moves aside for two holes: one for a charging lead, one to reach the switch.
  m.made(nose, "plug", "Nose plug with an eye for the cord", w.carry === "recorder" ? cut(join(spin(r.cap), tube(4, 2.2, 3, "y", [0, eye, -neck - 1.6])), plate(soft(-6.2, 6.2, 1, 7.6, 2.4), 9, [], [0, 0, -neck - 1]), box(7, 3.6, 9, [0, -2.7, -neck])) : join(spin(r.cap), tube(5, 2.6, 4, "x", [0, 0, -neck - 2])), "pla", { fill: 1, color: INK });
  if (r.clay) m.buy(nose, part("clay", `Modelling clay, ${r0(r.clay * 1000)} g`, r.clay, 2, [bit({ k: "spin", line: shy(r.wad.line), n: 48 }, "#8d8f94")], { note: "Pressed into the tip of the nose" }));
  for (const p of [[R - 2, 0], [-R + 2, 0], [0, R - 2], [0, -R + 2]]) m.foot(body, [p[0], p[1], tall - 4], 2.5, 0.6); m.foot(nose, [0, 0, noseLen - 3], 2.5, 0.6);
  extras(m, r, w, look); words(m, r, w, delay, travel); facts(m, r, w, delay, trip);
  m.test({ kind: "block", id: "fin", name: "One fin", says: `Held along the root, pushed sideways at the tip as hard as a gust at top speed`, item: "fin-1", held: [{ lo: [-1e3, -1e3, -1e3], hi: [R + 0.9, 1e3, 1e3] }], push: [{ lo: [R + fins.s * 0.55, -1e3, -1e3], hi: [1e3, 1e3, 1e3], force: [0, 0, Math.max(3, 0.5 * RHO * trip(r.kg).top ** 2 * panel * slope * 0.1)] }], h: fins.t / 3, sag: fins.s * 0.08 });
  m.test({ kind: "tunnel", id: "air", name: "Air over the body", says: `At ${r0(trip(r.kg).top * 3.6)} km/h, nose first`, speed: trip(r.kg).top, toward: [0, 0, 1], area: front });
  return m.m;
}
const T0 = (t: Tube) => TUBES[t].name.toLowerCase();
/** The height recorder in the nose, or the camera on the side. */
function extras(m: Maker, r: Rocket, w: Want, look: Look) {
  const { R, tube: tall, sled } = r, nose = 3, body = 0, { foot } = sled;
  if (w.carry === "recorder") { // Board on one side with its USB port down by the plug; switch, battery and barometer on the other.
    const cell = lipo(1, 110), [l, wide] = sizeOf(cell); m.made(nose, "sled", "Recorder sled", box(sled.half * 2, 1.6, SLED, [0, 0, foot + SLED / 2]), "pla", { fill: 1, color: look.accent, note: "Prints flat, then glued upright on the plug" });
    m.buy(nose, BOARD.keyMatrix(), [0, 2.1, foot + 18], [-90, -90, 0]); m.buy(nose, part("bmp390", "BMP390 barometer board", 0.0012, 11, [bit(box(13, 1.4, 10), "#5a2d82"), metal(box(2, 0.8, 2, [2, 1, 0]))], { size: "13 × 10 mm", note: "Size is nominal" }), [0, -1.7, foot + 5.6 + l + 5.4], [0, 0, 180]);
    m.buy(nose, cell, [0, -1.1 - wide / 2, foot + 5.2 + l / 2], [0, 90, 0]); m.buy(nose, part("switch-slide", "Tiny slide switch", 0.0005, 0.6, [bit(box(8.5, 3.5, 3.6)), metal(box(2, 2, 2, [0, 0, 2.4]))], { size: "8.5 × 3.5 mm" }), [0, -2.7, foot + 2.2], [180, 0, 0]);
    m.comp("G", "BAT", "3.7 V LiPo, 110 mAh", [["+", "CELL"], ["-", "GND"]]); m.comp("S", "SW", "Slide switch", [["1", "CELL"], ["2", "VBAT"]]); m.comp("A", "module", "nRF52840 board", [["B+", "VBAT"], ["GND", "GND"], ["VCC", "3V3"], ["017", "SDA"], ["020", "SCL"]]); m.comp("A", "module", "BMP390 barometer", [["VIN", "3V3"], ["GND", "GND"], ["SDA", "SDA"], ["SCL", "SCL"]]);
    m.m.code["boot.py"] = BOOT; m.m.code["code.py"] = LOGGER;
  }
  if (w.carry === "camera") {
    // The camera lies against the tube and the cover fits over both, its sides stopping where they'd turn to a feather edge.
    const z = tall * 0.66, back = Math.sqrt(R * R - 10.6 ** 2), ring = (h: number, out: number, across: number, round: number) => soft(-R - out, 4 - back, -across / 2, across / 2, round).map(([x, y]): Vec => [x, y, z + h]);
    m.buy(body, part("cam-keyring", "Keyring video camera, 1080p, with card", 0.015, 20, [bit(box(9, 20, 48, [0, 0, 0], 2)), bit(rod(3.2, 3, "z", [0, 0, -25]), "#16233f", "glass")], { size: "48 × 20 × 9 mm", note: "Size and weight are nominal: measure yours before printing its cover" }), [-R - 4.8, 0, z]);
    m.made(body, "pod", "Camera cover", cut({ k: "loft", rings: [ring(-31, 11.1, 23, 3.5), ring(26, 11.1, 23, 3.5), ring(40, 8, 18, 3.5), ring(54, 1.4, 8, 2)] }, rod(R + 0.05, 200, "z", [0, 0, z]), box(60, 60, 200, [30 - back, 0, z]), plate(soft(-R - 9.9, 4 - back, -10.3, 10.3, 2.3), 56.6, [], [0, 0, z - 32])), "pla", { fill: 1, note: "Glue or tape it on over the camera, open end down" });
  }
}
/** Side of the smallest field by motor, metres, and how far to stand back (NAR safety code). */
const FIELD: Record<string, number> = { B: 61, C: 122, D: 152, E: 305, F: 305, G: 305 }, back = (m: Motor) => (m.id < "E" ? 5 : 10);
/** How to make it and fly it, in order. */
function words(m: Maker, r: Rocket, w: Want, delay: number, travel: number) {
  const { motor, tube: tall, fins, mat } = r, n = w.fins, ply = r.ply, wood = `${fins.t} mm ${mat === "ply" ? "birch plywood" : "balsa"}`, name = `${motor.maker} ${motor.id}-${delay}`, at = r0(r.button);
  m.step("Print the small parts", `Nose cone${r.seam ? " in two halves" : ""}, nose plug, two centring rings and two rail buttons, all in PLA. Stand the nose on its ${r.seam ? "wide ends and give both" : "shoulder and give it"} a brim.${r.seam ? " Glue the upper half onto the collar and sand the joint smooth." : ""} Sand the shoulder until it slides into the tube with a light push and never sticks. Leave the plug loose for now.`, ["nose", ...(r.seam ? ["tip"] : []), "plug", "ring", "button"]);
  m.step("Cut and mark the tube", `Cut the tube to ${tall} mm with a sharp blade rolled round a tin. Wrap a strip of paper round it, fold that into ${n} equal parts and use it to draw ${n} fin lines from the tail, then one more line half-way between two of them for the rail buttons.${ply ? ` Cut a ${fins.t} mm slot on each fin line, from ${9} to ${r0(Math.min(4 + fins.cr - 3, motor.len - 16))} mm above the tail.` : ""} Can't get card tube? Print one with a 0.8 mm wall, and expect it to be heavier and fly lower.`, [`tube-${T0(w.tube)}`]);
  m.step("Cut the fins", `Cut ${n} fins from ${wood} with the grain along the front edge: ${r0(fins.cr)} mm at the root, ${r0(fins.ct)} mm at the tip, reaching out ${r0(fins.s)} mm, tip set back ${r0(fins.m)} mm. Stack them and sand them as one so they match, then round the front and back edges. Leave the root square.`, ["fin"]);
  m.step("Build the motor mount", `Slide the hook over the motor tube so a motor clicks in and stops, tape it down, then glue one ring near each end with its notch over the hook. Wood glue is right for card. Try the motor before the glue sets.`, [`mount-${motor.d}`, "ring", "hook"]);
  m.step("Glue the mount in", `Ring of glue inside the tail, push the mount in with one steady movement until it sits level with the tail. Stop half-way and it will stick there.`, [`mount-${motor.d}`]);
  m.step("Fix the fins on", `Glue one fin at a time, ${ply ? "tab through the slot and onto the motor tube, " : ""}and hold it square with a folded card until it grips. Look straight down the tube: every fin should point at its middle. When dry, run a finger of glue along both sides of each root. That fillet is most of the strength.`, ["fin"]);
  m.step("Add the rail buttons", `Screw both buttons on the spare line, ${r0(Math.max(24, r.button * 0.2))} and ${at} mm above the tail, into small blocks of wood glued inside the tube. Slide the rocket along the rail: it should run freely with no wobble.`, ["button"]);
  m.step("Cord and parachute", `Glue one end of the elastic cord inside the tube under a folded card patch, deeper than the nose reaches. Tie the other end to the eye on the nose plug, and clip the parachute's swivel on ${r0(travel / 10)} cm from the tube. Pull hard on every knot.`, ["cord", `chute-${r.chute}`, "plug"]);
  if (w.carry === "recorder") m.step("Fit the height recorder", `Solder the board, barometer, switch and battery as drawn, copy both files across, and glue the sled upright on the plug. Drill four 1.5 mm holes, evenly spaced, through the tube and the nose's shoulder above the plug so it can feel the air outside. The two holes in the plug are for a USB lead, to charge it and copy the flights off, and for reaching the switch with a pen. Tape over both before every flight, or the motor's charge blows in. It only listens and writes: that charge is what pushes the parachute out.`, ["sled", "supermini", "bmp390", "switch-slide"]);
  if (w.carry === "camera") m.step("Fit the camera", `Tape the camera to the tube opposite the rail buttons with its lens facing the tail, then glue the cover over it. Start it filming before you walk away from the pad.`, ["cam-keyring", "pod"]);
  m.step("Finish it", `Fill the wood, prime, sand, then two light coats of spray paint outdoors. Smooth fins are worth more height than anything else here. Keep the weight down: paint is not free.`, ["stripes"]);
  m.step("Check the balance", `Load a motor, wadding${r.clay ? `, the parachute and ${r0(r.clay * 1000)} g of clay in the tip of the nose` : " and the parachute"}, push the plug in dry, then balance it on a finger. It must balance at least ${r0(r.cg)} mm above the tail. If it's lower, press more clay into the nose until it does. Then glue the plug in all the way round, because it takes the parachute's whole pull. Check the balance again before flying any other motor.`, r.clay ? ["clay", "plug"] : ["plug"]);
  m.step("Launch day", `Buy the ${name} from a model shop: it comes with its own starter and a leaflet, and the leaflet wins over anything written here. Pack four squares of flame-proof wadding, then the parachute, then the nose. Clip the starter to an electrical launch controller with a safety key, key in your pocket. Point the rail within 30 degrees of straight up, a touch into the wind. Everyone ${back(motor)} m back and looking, count down from five out loud, then press. If nothing happens, take the key out and wait a full minute before going near.`, [`motor-${motor.id}-${delay}`, "wadding"]);
  m.extra("Launch rail, 1.8 m of 20 × 20 mm T-slot extrusion, with a stand and a steel plate under it", 1, 28, "Guides it until it is fast enough for the fins to work"); m.extra("Electrical launch controller with a safety key", 1, 25, "Fires the motor from a safe distance and can't go off by accident"); m.extra("M3 × 10 screws", 2, 0.1, "Hold the rail buttons"); m.extra("Primer and spray paint", 1, 14, "A smooth finish flies higher"); m.extra("Wood glue and fine sandpaper", 1, 8, "Card and wood");
}
function facts(m: Maker, r: Rocket, w: Want, delay: number, trip: (kg: number, delay?: number) => Trip) {
  const { hull, motor } = r, x = barrowman(hull).x, safe = flutter({ cr: hull.fins.cr, ct: hull.fins.ct, s: hull.fins.s, m: hull.fins.m, t: hull.fins.t }, SHEAR[r.mat as "ply"]), least = FIELD[motor.id[0]], name = `${motor.maker} ${motor.id}-${delay}`;
  m.m.after = ({ kg, com }) => {
    const t = trip(kg, delay), margin = (x - (hull.len - com[2])) / hull.d, dry = kg - motor.fuel / 1000, tail = (motor.len * 0.36 - r.stick) / 1000, later = (x - (hull.len - (kg * com[2] - (motor.fuel / 1000) * tail) / dry)) / hull.d, blow = Math.min(8.9, t.off / 4), away = Math.abs(t.far), field = Math.max(least, Math.ceil((away * 1.3) / 10) * 10);
    m.fact("long", "Length", hull.len * 1000, "mm") /* nose to tail: it's drawn standing up, so front to back is only its fins */; m.fact("height", "Goes up to", t.height, "m", "more"); m.fact("top", "Top speed", t.top * 3.6, "km/h"); m.fact("push", "Average push against its weight", motor.ns / burnt(motor) / (kg * G), "times"); m.fact("rail", "Speed leaving the rail", t.off, "m/s", "more"); m.fact("margin", "Stability margin", margin, "calibres"); m.fact("balance", "Balances, above the tail", com[2] * 1000, "mm"); m.fact("pressure", "Air pushes, above the tail", (hull.len - x) * 1000, "mm"); m.fact("coast", "Coasts up for", t.coast, "s"); m.fact("delay", "Delay to buy", delay, "s"); m.fact("land", "Lands at", t.land, "m/s", "less"); m.fact("flutter", "Fins flutter above", safe * 3.6, "km/h", "more"); m.fact("drift", "Comes down this far off, in a light breeze", away, "m", "less"); m.fact("wind", "Most wind to fly in", blow * 3.6, "km/h"); m.fact("field", "Smallest field, side to side", field, "m"); m.fact("motor", "Costs to fly again", motor.price + 0.5, "$", "less");
    if (t.height < w.height * 0.93) m.note("warn", `About ${r0(t.height)} m, not ${w.height}`, `The ${motor.id} is the best fit for this tube. A ${w.tube < 42 ? "wider tube takes a bigger motor" : "narrower tube has less drag"}.`); else if (t.height > w.height * 1.08) m.note("warn", `About ${r0(t.height)} m, not ${w.height}`, `The next motor down falls short or leaves the rail too slowly. A wider tube or something to carry would hold it back.`);
    m.note("ok", "Motors are bought, never made", `It flies on an ${name}: certified, single use, from a model shop. Use it once as its leaflet says, with the starter it came with. Never open, alter or refill one. Who may buy which size differs by country, so ask the shop or a local club.`);
    m.note("warn", "Follow the safety code", `The NAR Model Rocket Safety Code, or your own country's rules. For this one: a field at least ${field} m across, clear of roads, power lines and dry grass, starting from the upwind side; everyone ${back(motor)} m back; an electrical controller with a key; never in wind over ${r0(blow * 3.6)} km/h; never aimed at anything; and if it comes down in a power line or a tall tree, leave it there.`);
    if (margin < 1) m.note("stop", "Not steady enough", `The balance point is only ${margin.toFixed(1)} tube widths ahead of where the air pushes. It needs 1 or more. Add clay to the nose before flying.`); else if (margin > 3.1) m.note("warn", "Turns into the wind", `A margin of ${margin.toFixed(1)} at lift-off and ${later.toFixed(1)} once the motor has burnt is more than it needs, so it leans into any breeze. Fly it on a calm day.`); else m.note("ok", "Steady on its fins", `The balance point is ${margin.toFixed(1)} tube widths ahead of where the air pushes at lift-off, and ${later.toFixed(1)} once the motor has burnt. Between 1 and 3 at lift-off is right.`);
    if (t.off < LEAST) m.note("warn", "Slow off the rail", `It leaves at ${t.off.toFixed(1)} m/s. The fins want about ${LEAST} m/s to work. Use a longer rail, or make it lighter.`); if (safe < t.top * 1.25) m.note("warn", "Fins may flutter", `They start to flap at about ${r0(safe * 3.6)} km/h and it reaches ${r0(t.top * 3.6)}. Use thicker wood.`); if (t.land > 5.5) m.note("warn", "Lands hard", `${t.land.toFixed(1)} m/s. Use the next parachute up.`); if (r.clay) m.note("ok", `${r0(r.clay * 1000)} g of clay in the nose`, r.margin > STEADY + 0.05 ? "It holds the height down to what was asked and moves the balance point forward." : "The motor is heavy for this tube. Clay up front keeps it steady.");
    if (away > least) m.note("warn", "It drifts", `In a light breeze it comes down about ${r0(away)} m away. The code lets a motor this size use a field ${least} m across, and that is too small for this one. Use a bigger field or pick a calm day.`); m.note("ok", "How sure is the height", `Give or take 15%. The same sums put two well-known kits and the test rocket the OpenRocket project flew between 13% under and 15% over what is published for them. Finish and wind make up the rest.`);
  };
}
const BOOT = `# Lets the recorder write to its own drive. A computer can still copy the flights off.
# To change these files, press reset again while the light blinks yellow at start-up.
import storage
storage.remount("/", readonly=False)
`;
const LOGGER = `# Height recorder for a model rocket. It only listens and writes: nothing here can fire anything.
# Needs adafruit_bmp3xx and adafruit_bus_device from the CircuitPython library bundle in /lib.
import array, os, time
import board, digitalio
import adafruit_bmp3xx

led = digitalio.DigitalInOut(board.LED)
led.switch_to_output()
bmp = adafruit_bmp3xx.BMP3XX_I2C(board.I2C())
bmp.pressure_oversampling = 4
bmp.filter_coefficient = 2

def height(now, ground):
    return 44330.0 * (1.0 - (now / ground) ** 0.190263)  # metres, standard atmosphere

ground = sum(bmp.pressure for _ in range(20)) / 20
early = []                                    # the moments before it moves, so the start isn't lost
while True:                                   # on the pad: one slow blink a second
    p, t = bmp.pressure, time.monotonic()
    h = height(p, ground)
    early = early[-24:] + [(t, h)]
    if h > 8 and early[len(early) // 2][1] > 2:
        break
    ground += (p - ground) * 0.002            # follows the weather, too slowly to follow a rocket
    led.value = t % 1 < 0.1
    time.sleep(0.02)

start = early[0][0]
times = array.array("f", [t - start for t, _ in early])
heights = array.array("f", [h for _, h in early])
top = still_at = max(heights)
still = time.monotonic()
while len(times) < 5000:                      # flying: fifty times a second, then five once it is on the parachute
    time.sleep(0.02 if t - start < 25 else 0.2)
    t = time.monotonic()
    h = height(bmp.pressure, ground)
    times.append(t - start)
    heights.append(h)
    top = max(top, h)
    if abs(h - still_at) > 2:
        still_at, still = h, t
    if t - still > 8:                         # no change for eight seconds: it's down
        break

n = 1
while "flight%d.csv" % n in os.listdir("/"):
    n += 1
with open("/flight%d.csv" % n, "w") as f:
    f.write("seconds,metres\\n")
    for t, h in zip(times, heights):
        f.write("%.2f,%.1f\\n" % (t, h))

while True:                                   # blinks the greatest height, digit by digit; ten blinks is a nought
    for digit in str(round(top)):
        for _ in range(int(digit) or 10):
            led.value = True
            time.sleep(0.15)
            led.value = False
            time.sleep(0.25)
        time.sleep(1)
    time.sleep(3)
`;
const play = (plan: RocketPlan, r: Rocket, look: Look): Play => ({
  places: ["launch"], start: () => ({ at: [-plan.off, 0, RAIL.seat - r.low / 1000], yaw: 0 }), dt: 0.001, every: 2, sticks: [S.z("Launch")], hint: "Press R to start the count. The fins do the rest: there is nothing to steer.", self: [{ do: "launch" }], view: { far: 2.7, from: [0.55, -1, 0.24] }, things: [...canopy(plan.chute.d, plan.chute.line, look.accent, look.color), flame(r.motor.d)],
  skills: [{ id: "launch", name: "Count down and launch", says: "count down from five and launch" }, { id: "again", name: "Back to the pad", says: "put it back on the pad with a fresh motor" }], brain: (s) => rocketBrain(s, plan) });

export const ROCKET: Family = { id: "rocket", name: "Model rocket", what: "a model rocket with fins, a shop-bought motor and a parachute", build: rocket,
  slots: [{ id: "height", name: "How high", unit: "m", min: 50, max: 600, step: 10, usual: 150, says: "metres it should climb" }, { id: "carry", name: "What it carries", pick: { nothing: "Nothing", recorder: "A recorder that logs its height", camera: "A small video camera" }, usual: "nothing", says: "nothing, height recorder or camera" }, { id: "tube", name: "Tube size", pick: { 25: "25 mm, slim", 34: "34 mm", 42: "42 mm, the usual", 66: "66 mm, big" }, usual: "42", says: "width of the body tube in millimetres" }, { id: "fins", name: "Fins", pick: { 3: "Three", 4: "Four" }, usual: "3", says: "how many fins" }, { id: "style", name: "Looks", pick: { classic: "Classic", dart: "Long and swept back", retro: "Round nose, big fins" }, usual: "classic", says: "classic, dart or retro" }],
  ready: [{ ask: "a rocket I can build with my daughter", name: "Kestrel", blurb: "Three fins, a card tube and a printed nose. Climbs 150 metres and floats down on a parachute.", set: { height: 150, carry: "nothing", tube: "42", fins: "3", style: "classic" }, look: { color: "white", accent: "orange", label: "KESTREL" } }, { ask: "a slim rocket that records how high it went", name: "Swift", blurb: "Long, swept and slippery. A recorder in the nose logs the flight and blinks the height when it lands.", set: { height: 200, carry: "recorder", tube: "34", fins: "3", style: "dart" }, look: { color: "black", accent: "lime", label: "SWIFT" } }, { ask: "a fat retro rocket with a camera on it", name: "Marmalade", blurb: "Round nose, big fins and a camera looking back at the ground.", set: { height: 110, carry: "camera", tube: "66", fins: "4", style: "retro" }, look: { color: "orange", accent: "bone", label: "MARMALADE" } }] };
