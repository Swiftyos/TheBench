// What the others in this folder share.
import { add, clamp, mul, turned, unturned, type Vec } from "../../../sim/engine";
import { type Sim, wait } from "../../play";
import { bit, part, type Bought } from "../../shelf";
import { ball, box, hull, join, plate, put, rod, spin, type Solid, type V2 } from "../../solid";
import { block as b, type Block, type Kit } from "../kit";
import type { Draft, Recipe } from "../recipe";
import { DARK, G, past, within } from "../ride";

export const RHO = 1000, KMH = 3.6, TAU = Math.PI * 2, GLASS = "#22343c";
/** Fresh water at 15 °C, m²/s. */ const NU = 1.14e-6;
export const km = (v: number) => `${(v * KMH).toFixed(1)} km/h`;
// ---- floating ----
/** The outline of a sealed shape at one place along its length: points across and up in millimetres, anticlockwise. */
export type Slice = { x: number; line: V2[] };
/** Area and middle of the part of an outline that lies below a level. */
function below(l: number[], level: number): [number, number, number] {
  let A = 0, Y = 0, Z = 0, y0 = 0, z0 = 0, first = true, ys = 0, zs = 0; const to = (y: number, z: number) => { if (first) { first = false; ys = y; zs = z; } else { const q = y0 * z - y * z0; A += q; Y += (y0 + y) * q; Z += (z0 + z) * q; } y0 = y; z0 = z; };
  for (let i = 0, n = l.length; i < n; i += 2) { const y = l[i], z = l[i + 1], j = (i + 2) % n, yn = l[j], zn = l[j + 1]; if (z <= level) to(y, z); if (z <= level !== zn <= level) to(y + ((yn - y) * (level - z)) / (zn - z), level); }
  if (first) return [0, 0, 0]; to(ys, zs); return Math.abs(A) < 1e-9 ? [0, 0, 0] : [A / 2, Y / (3 * A), Z / (3 * A)];
}
/** How a sealed shape settles when it's leaned over: the level the water comes to, and the middle of the water it pushes aside. */
export function settles(sl: Slice[], dx: number, litres: number, lean = 0): { level: number; at: Vec } {
  const c = Math.cos(lean), s = Math.sin(lean), all = sl.map((q) => { const o: number[] = []; for (const [y, z] of q.line) o.push(y * c - z * s, y * s + z * c); return o; }), want = (litres * 1e6) / dx; let lo = Infinity, hi = -Infinity; for (const l of all) for (let i = 1; i < l.length; i += 2) { lo = Math.min(lo, l[i]); hi = Math.max(hi, l[i]); }
  for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; let v = 0; for (const l of all) v += below(l, m)[0]; if (v < want) lo = m; else hi = m; } const level = (lo + hi) / 2; let v = 0, x = 0, y = 0, z = 0; all.forEach((l, i) => { const [a, p, q] = below(l, level); v += a; x += a * sl[i].x; y += a * p; z += a * q; }); return { level, at: [x / v, y / v, z / v] };
}
/** Righting arm in millimetres at each lean: how far to one side of its weight the water pushes up. Above zero it comes back upright. */
export const arms = (sl: Slice[], dx: number, kg: number, up: number, step = 10): number[] => Array.from({ length: 180 / step + 1 }, (_, i) => { const a = (i * step * Math.PI) / 180; return -up * Math.sin(a) - settles(sl, dx, kg, a).at[1]; });
/** The steepest lean it comes back from, degrees. */
export const survives = (gz: number[], step = 10) => { for (let i = 2; i < gz.length - 1; i++) if (gz[i] <= 0) return (i - 1 + gz[i - 1] / (gz[i - 1] - gz[i])) * step; return 180; };
// ---- drag ----
/** Friction line agreed by the towing tanks in 1957. */
export const skin = (v: number, L: number) => 0.075 / (Math.log10(Math.max(2e4, (v * L) / NU)) - 2) ** 2;
/** Drag from making waves, by Michell's sum for slim hulls, N. `y[i][j]` is half the width at station i and layer j below the surface, in metres. Two hulls `gap` apart help or spoil each other's waves. */
export function waves(y: number[][], dx: number, dz: number, v: number, gap = 0): number {
  const k0 = G / v ** 2, nx = y.length - 1, nz = y[0].length, dt = 0.025; let R = 0;
  for (let t = dt / 2; t < 3.4; t += dt) {
    const c = Math.cosh(t), kx = k0 * c, kz = kx * c, e = Array.from({ length: nz }, (_, j) => (Math.exp(-kz * j * dz) - Math.exp(-kz * (j + 1) * dz)) / kz), h = (kx * dx) / 2, soft = h > 1e-6 ? Math.sin(h) / h : 1; let I = 0, J = 0;
    for (let i = 0; i < nx; i++) { let s = 0; for (let j = 0; j < nz; j++) s += (y[i + 1][j] - y[i][j]) * e[j]; const a = kx * (i + 0.5) * dx; I += s * Math.cos(a); J += s * Math.sin(a); }
    R += (I * I + J * J) * soft * soft * c * c * dt * (gap ? 4 * Math.cos((k0 * c * Math.sinh(t) * gap) / 2) ** 2 : 1);
  }
  return ((4 * RHO * G * G) / (Math.PI * v * v)) * R;
}
/** Half-widths below the waterline and the wetted skin, from the slices of one hull. */
export function wetted(sl: Slice[], dx: number, level: number, nz = 10) {
  const low = Math.min(...sl.flatMap((s) => s.line.map((p) => p[1]))), dz = (level - low) / nz, y = sl.map((s) => Array.from({ length: nz }, (_, j) => { const z = level - (j + 0.5) * dz; let a = 0, b_ = 0; s.line.forEach((p, i) => { const q = s.line[(i + 1) % s.line.length]; if (p[1] <= z !== q[1] <= z) { const w = p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]); if (a === 0 && b_ === 0) a = b_ = w; else { a = Math.min(a, w); b_ = Math.max(b_, w); } } }); return (b_ - a) / 2000; }));
  let S_ = 0; for (const s of sl) s.line.forEach((p, i) => { const q = s.line[(i + 1) % s.line.length], top = Math.max(p[1], q[1]), bot = Math.min(p[1], q[1]); if (bot >= level) return; S_ += Math.hypot(q[0] - p[0], q[1] - p[1]) * (top > level ? (level - bot) / Math.max(1e-6, top - bot) : 1) * dx; }); return { y, dz: dz / 1000, skin: S_ * 1e-6, deep: level - low };
}
/** Everything that holds a hull back at a speed, N: friction with a fifth more for its shape, and the waves it makes. */
export type Drag = { at: (v: number) => number; rub: (v: number) => number };
export function dragOf(w: ReturnType<typeof wetted>, L: number, dx: number, top: number, o: { gap?: number; extra?: number } = {}): Drag {
  const n = o.gap ? 2 : 1, rub = (v: number) => 0.5 * RHO * v * v * (w.skin * n * (1.2 * skin(v, L / 1000) + 0.0004) + (o.extra ?? 0)), step = (top * 1.4) / 14, list = Array.from({ length: 16 }, (_, i) => (i ? waves(w.y, dx / 1000, w.dz, i * step, (o.gap ?? 0) / 1000) : 0));
  return { rub, at: (v) => { const u = Math.min(14.99, Math.abs(v) / step), i = Math.floor(u); return rub(Math.abs(v)) + list[i] + (list[i + 1] - list[i]) * (u - i); } };
}
// ---- pushing ----
export type Screw = { j0: number; dj: number; ct: number[]; cq: number[] };
const look = (t: number[], s: Screw, J: number) => { const u = clamp((J - s.j0) / s.dj, 0, t.length - 1.001), i = Math.floor(u); return t[i] + (t[i + 1] - t[i]) * (u - i); };
/** A thruster sold for use under water: the blades sit in a ring, which helps at walking speeds and hurts at running ones. */
export const RING: Screw = { j0: -0.4, dj: 0.1, ct: Array.from({ length: 22 }, (_, i) => 0.4 - 0.45 * (-0.4 + i * 0.1)), cq: Array.from({ length: 22 }, (_, i) => Math.max(0.012, 0.0467 - 0.03 * (-0.4 + i * 0.1))) };
/** Turns a second that give this thrust, and what it takes to turn. */
export const spinFor = (s: Screw, d: number, thrust: number, v: number) => { let lo = 0.5, hi = 260; for (let i = 0; i < 30; i++) { const n = (lo + hi) / 2; if (RHO * n * n * d ** 4 * look(s.ct, s, v / (n * d)) < thrust) lo = n; else hi = n; } const n = (lo + hi) / 2, q = RHO * n * n * d ** 5 * look(s.cq, s, v / (n * d)); return { n, q, eff: (thrust * v) / (TAU * n * q) }; };
type Motor = { kv: number; ohm: number; i0: number; imax: number };
export const feed = (m: Motor, n: number, q: number) => { const amps = (q * m.kv * TAU) / 60 + m.i0, volts = (n * 60) / m.kv + amps * m.ohm; return { amps, volts, watts: amps * volts }; };
const THRUSTERS = [{ id: "thruster-50", name: "Small underwater thruster, 50 mm", d: 0.05, kv: 700, ohm: 1.2, i0: 0.3, imax: 7, kg: 0.12, price: 48 }, { id: "thruster-76", name: "Underwater thruster, 76 mm", d: 0.076, kv: 490, ohm: 0.35, i0: 0.8, imax: 26, kg: 0.344, price: 240 }, { id: "thruster-113", name: "Large underwater thruster, 113 mm, 24 V class", d: 0.113, kv: 200, ohm: 0.21, i0: 1.4, imax: 48, kg: 1.16, price: 690 }] as const;
/** What a motor pulls at some volts with the boat held still, amps: the most its speed controller ever has to stand. */
export const flatOut = (m: Motor, s: Screw, d: number, volts: number) => { const ke = 60 / (TAU * m.kv), q = (RHO * look(s.cq, s, 0) * d ** 5) / TAU ** 2, a = (m.ohm * q) / ke, w = (Math.sqrt(ke * ke + 4 * a * Math.max(0, volts - m.ohm * m.i0)) - ke) / (2 * a); return Math.min(m.imax, (q * w * w) / ke + m.i0); };
/** What the battery gives for that, amps, when the program stops the throttle at `cap` volts. It's what the battery and fuse are sized for. */
export const held = (m: Motor, s: Screw, d: number, volts: number, cap: number) => { const v = Math.min(volts, cap); return Math.max(0.5, Math.ceil((flatOut(m, s, d, v) * v * 2) / volts) / 2); };
/** The kit picks its fuse for the worst moment, which can leave `n` motors running it too near its rating all day. Asking for a little more then takes it up a size. */
export const FUSES = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100], eased = (n: number, amps: number) => { let best = amps, least = 1e3; for (let a = amps; a < amps * 1.5 + 1; a = Math.round(a * 10 + 1) / 10) { const full = (0.8 * n * a + 0.8) / (FUSES.find((f) => f >= (n * a * 1.135) / 1.3) ?? 1e3); if (full < least) { least = full; best = a; } if (full <= 0.75) break; } return best; };
export type Thruster = (typeof THRUSTERS)[number];
/** Pushes toward +x. */
/** Epoxy for a printed hull: about 300 g for each square metre of its outside, in two coats, and half as much again for the joints. */
export const resin = (k: Kit, L: number, hulls: number) => { const g = Math.max(250, Math.ceil(((L / 1000) ** 2 * (hulls > 1 ? 0.84 : 0.65) * 450) / 250) * 250); k.m.extra(`Epoxy resin with its hardener, ${g} g, and brushes`, 1, 6 + g * 0.024, `Joins the ${hulls > 1 ? "hulls'" : "hull's"} sections, glues the deck on and seals the outside`); };
export const thruster = (t: Thruster, dir: number, tint: string): Bought => { const R = t.d * 500, d = t.d * 1000; return part(t.id + (dir > 0 ? "" : "-r"), `${t.name}, ${dir > 0 ? "clockwise" : "anticlockwise"} blades`, t.kg, t.price, [bit({ ...(spin([[R + 1.5, -d * 0.24], [R + d * 0.1, -d * 0.2], [R + d * 0.13, d * 0.12], [R + d * 0.06, d * 0.27], [R + 1.5, d * 0.16]], [0, 0, 0], "x") as Solid) }, DARK), bit(join(hull(rod(d * 0.15, d * 0.3, "x"), ball(d * 0.15, [d * 0.22, 0, 0])), hull(rod(d * 0.13, 4, "x", [-d * 0.16, 0, 0]), ball(d * 0.05, [-d * 0.42, 0, 0])), ...[0, 120, 240].map((a) => put(box(d * 0.1, 3.4, R + 3, [-d * 0.14, 0, R / 2]), [0, 0, 0], [a, 0, 0]))), "#33363a"), bit(put(join(...[0, 1, 2].map((i) => put(plate([[-3, R * 0.2], [3, R * 0.2], [d * 0.12, R * 0.6], [d * 0.1, R * 0.94], [-d * 0.1, R * 0.94], [-d * 0.12, R * 0.6]], 2.4), [0, 0, 0], [0, 38 * dir, i * 120]))), [d * 0.04, 0, 0], [0, 90, 0]), tint)], { note: "Numbers are nominal. Buy one of each hand so their twist cancels", size: `⌀${Math.round(d * 1.26)} mm` }); };
type Turning = { jet: number; at: Vec; axis: Vec; d: number; s: Screw; m: Motor; inertia: number };
/** A propeller and its motor, stepped along with the boat. The simulator's own rotors feel the wind even under water, so these are worked out here and push through a jet. */
export function turning(sim: Sim, o: Turning) {
  const ke = 60 / (TAU * o.m.kv), p = mul(o.at, 1e-3), out = { w: 0, thrust: 0, amps: 0 }; return (gas: number, dt: number) => {
    const W = sim.spin, v = sim.going, along_ = (v[0] + W[1] * p[2] - W[2] * p[1]) * o.axis[0] + (v[1] + W[2] * p[0] - W[0] * p[2]) * o.axis[1] + (v[2] + W[0] * p[1] - W[1] * p[0]) * o.axis[2], wet = clamp(0.5 - sim.point(0, o.at)[2] / o.d, 0.0012, 1), w = out.w, way = Math.sign(w), n = Math.abs(w) / TAU, J = n > 0.5 ? (along_ * way) / (n * o.d) : 0, q = RHO * wet * n * n * o.d ** 4, Q = q * o.d * look(o.s.cq, o.s, J), volts = sim.w.pack(0).volts, off = Math.abs(gas) < 0.01, amps = off ? 0 : clamp((gas * volts - ke * w) / o.m.ohm, -o.m.imax, o.m.imax), held = off || Math.abs(amps) >= o.m.imax;
    out.w = w + (dt * (ke * (amps - o.m.i0 * way) - Q * way)) / (o.inertia + dt * ((held ? 0 : (ke * ke) / o.m.ohm) + (2 * Q) / Math.max(20, Math.abs(w)))); out.thrust = q * look(o.s.ct, o.s, J) * way; out.amps = Math.max(0, amps * gas); sim.w.jet(o.jet, out.thrust); return out;
  };
}
// ---- hull shapes ----
export type Form = { L: number; B: number; D: number; tail: number; sq: number };
/** How wide the hull is at `u`, as a share of its widest. */
export const plan = (u: number, tail: number) => (u < 0.42 ? tail + (1 - tail) * Math.sin((Math.PI * u) / 0.84) : 1 - Math.max(0, (u - 0.42) / 0.58) ** 2.4);
/** One slice of a round-bottomed hull, `u` from the flat back (0) to the bow (1). `t` shrinks it by a wall thickness and `up` carries its sides straight on past the top edge. */
export function ring(f: Form, u: number, t = 0, up = 0): V2[] {
  const w = Math.max(3, (f.B / 2) * plan(u, f.tail)) - t, keel = f.D * (u < 0.2 ? 0.2 * ((0.2 - u) / 0.2) ** 1.7 : u > 0.66 ? 0.6 * ((u - 0.66) / 0.34) ** 2.1 : 0) + t, top = sheer(f, u), q = 2 / (u < 0.42 ? f.sq : f.sq - (f.sq - 1.5) * ((u - 0.42) / 0.58)), side: V2[] = Array.from({ length: 11 }, (_, k): V2 => { const a = (k * Math.PI) / 20; return [Math.max(1.2, w) * Math.sin(a) ** q, keel + (top - keel) * (1 - Math.cos(a) ** q)]; }); side[0][0] = 0; if (up) side.push([side[10][0], top + up]); return [...side, ...side.slice(1).reverse().map(([y, z]): V2 => [-y, z])];
}
export const sheer = (f: Form, u: number) => f.D * (1 + 0.2 * Math.max(0, (u - 0.45) / 0.55) ** 2);
export const linesOf = (f: Form, n = 25, y = 0): { sl: Slice[]; dx: number } => { const dx = f.L / n; return { dx, sl: Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n; return { x: (u - 0.5) * f.L, line: ring(f, u).map(([p, q]): V2 => [p + y, q]) }; }) }; };
export const loft = (f: Form, o: { t?: number; up?: number; from?: number; to?: number; n?: number; y?: number } = {}): Solid => { const { t = 0, up = 0, from = 0, to = 1, n = 30, y = 0 } = o; return { k: "loft", rings: Array.from({ length: n + 1 }, (_, i) => { const u = from + ((to - from) * i) / n; return ring(f, u, t, up).map(([p, q]): Vec => [(u - 0.5) * f.L, p + y, q]); }) }; };
/** The deck, following the hull's top edge, a little higher along the middle so that water runs off. */
export const deckOf = (f: Form, t: number, y = 0, rise = 5): Solid => ({ k: "loft", rings: Array.from({ length: 25 }, (_, i) => { const u = i / 24, z = sheer(f, u), w = Math.max(...ring(f, u).map((p) => p[0])); return ([[-w, z], [w, z], [w, z + t], [w * 0.55, z + t + rise * 0.7 * Math.min(1, w / 40)], [0, z + t + rise * Math.min(1, w / 40)], [-w * 0.55, z + t + rise * 0.7 * Math.min(1, w / 40)], [-w, z + t]] as V2[]).map(([p, q]): Vec => [(u - 0.5) * f.L, p + y, q]); }) });
/** A rubber or painted strip along both top edges. */
export const strake = (f: Form, z0: number, z1: number, out: number, y = 0): Solid => join(...[1, -1].map((s): Solid => ({ k: "loft", rings: Array.from({ length: 26 }, (_, i) => { const u = i / 25 * 0.995, top = sheer(f, u), w = Math.max(...ring(f, u).map((p) => p[0])); return ([[w - 1.5, top - z0], [w + out, top - z0], [w + out, top - z1], [w - 1.5, top - z1]] as V2[]).map(([p, q]): Vec => [(u - 0.5) * f.L, y + s * p, q]); }) })));
/** Cuts a sealed shape into small floats for the simulator, so that it bobs, leans and rights itself as the real shape would. `cd` is the drag area for each axis, m², shared by volume. */
export function floaters(k: Kit, link: number, sl: Slice[], dx: number, litres: number, cd: Vec, cell: number) {
  for (const s of sl) { const ys = s.line.map((p) => p[0]), zs = s.line.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), z0 = Math.min(...zs), z1 = Math.max(...zs), ny = Math.max(1, Math.round((y1 - y0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), dy = (y1 - y0) / ny, dz = (z1 - z0) / nz;
    const inside = (y: number, z: number) => { let on = false; for (let i = 0, j = s.line.length - 1; i < s.line.length; j = i++) { const [a, c] = s.line[i], [d, e] = s.line[j]; if (c > z !== e > z && y < ((d - a) * (z - c)) / (e - c) + a) on = !on; } return on; };
    const bits: { at: Vec; vol: number; size: number }[] = []; for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) { let n = 0, y = 0, z = 0; for (let p = 0; p < 5; p++) for (let q = 0; q < 5; q++) { const a = y0 + (i + (p + 0.5) / 5) * dy, c = z0 + (j + (q + 0.5) / 5) * dz; if (inside(a, c)) { n++; y += a; z += c; } } if (n) bits.push({ at: [s.x, y / n, z / n], vol: (n / 25) * dy * dz * dx * 1e-6, size: Math.max(6, dz * Math.sqrt(n / 25)) }); }
    // The cells only sample the outline, so they're scaled to add up to its true area.
    const all = bits.reduce((a, x) => a + x.vol, 0), fix = all ? (below(s.line.flat(), z1)[0] * dx * 1e-6) / all : 0; for (const x of bits) k.m.m.hulls.push({ link, at: x.at, litres: x.vol * fix, size: x.size, cda: mul(cd, (x.vol * fix) / litres) }); }
}
// ---- one hull ----
/** What one rebuild tells the next: how heavy it came out and where the electronics box ended up. */
export type Memory = { box: Vec; ballast: number; low: number; cab: number };
/** What stands on deck, and how long the electronics box is. */
type Deck = { tray: boolean; winch: boolean; sun: boolean; /** Length of cabin roof that a camera or a lamp takes, mm. */ brow: number; box: number; /** How long the box really came out last time, once everything was packed in it. */ real: number };
export const deckFor = (k: Kit): Deck => ({ tray: k.has("tray"), winch: k.has("deck-winch"), sun: k.has("solar"), brow: k.has("camera") ? 28 : k.has("lights") ? 18 : 0, box: Number(k.sets.box?.long ?? 190), real: Math.max(Number(k.sets.box?.long ?? 190), (past(k).boat as Memory | undefined)?.box[0] ?? 0) });
/** Room kept behind the box on two hulls for the tray, with a mug's handle, or the winch, mm. */
export const behind = (d: Deck) => (d.tray ? 150 : d.winch ? 113 : 20);
/** On one hull: how long the cabin is, the free length of its roof, and the free length of deck behind it, mm. */
const cabLong = (d: Deck, L: number) => clamp(d.real + 34, 0.32 * L, 0.56 * L), roofRoom = (d: Deck, L: number) => { const l = cabLong(d, L); return d.brow ? Math.min(0.5 * l, 0.56 * l - 3 - d.brow) : 0.5 * l; }, aftRoom = (d: Deck, L: number) => 0.45 * L - cabLong(d, L) / 2 - 12;
/** What the smallest panel needs with a clip at each end, mm. */
const SUN1 = Math.sqrt(5600) * 1.3 + 38.6;
/** Shortest hull with room on deck for the box and for whatever else has to stand on it. */
export const lengthOf = (d: Deck, asked: number, two: boolean): number => { const more = d.box - 190; let L = Math.max(asked, Math.ceil((two ? (d.tray ? (d.winch ? 850 : d.sun ? 850 : 750) : d.winch ? (d.sun ? 750 : 670) : 0) + (d.tray || d.winch ? more * 2.1 : 0) : Math.max((d.box + 34) / 0.56, d.tray ? 560 + more * 1.2 : 0, d.winch ? 590 + more * 1.6 : 0)) / 10) * 10); if (d.sun && !two) while ((d.tray ? roofRoom : aftRoom)(d, L) < SUN1) L += 10; return L; };
/** The biggest solar panel there's deck for, in watts, on a hull this long. On two hulls it lies across the front deck, or on the box's lid when the winch is there. On one it lies behind the cabin, or on its roof when the tray is there. */
export const sunFor = (d: Deck, L: number, two: boolean) => clamp(Math.floor((two ? (d.tray && d.winch ? (d.box - 38.6) / 1.3 : Math.min((0.47 * L + 16 - d.box - behind(d)) / 0.78, (0.306 * L - 38.6) / 1.3)) : Math.max(0, (d.tray ? roofRoom : aftRoom)(d, L) - 38.6) / 1.3) ** 2 / 5600), 1, 40), sunny = (k: Kit, long: number, two: boolean) => { const d = deckFor(k); within(k, "solar", "watts", 1, sunFor(d, lengthOf(d, long, two), two), "That's the biggest panel there's room for on this deck"); };
export const longer = (k: Kit, L: number): void => { const asked = Number(k.sets.body?.long ?? L); if (L > asked) k.log("Hull length", `${L} mm`, `Raised from ${asked} so that everything has room on deck`); };
/** Widest place, across, of a slice at some height. */
export const widthAt = (l: V2[], z: number) => { let w = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; if (p[1] <= z !== q[1] <= z) w = Math.max(w, Math.abs(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]))); }); return w; };
export const upTo = (n: number, list: readonly number[]) => list.find((x) => x >= n) ?? list[list.length - 1];
/** Righting facts and the note that goes with them, once the real weight is known. */
export function tipFacts(k: Kit, all: Slice[], dx: number, kg: number, up: number, why: string, cap = 180) {
  const gz = arms(all, dx, kg, up, 10), from = Math.min(cap, survives(gz)), best = gz.reduce((m, x, i) => (x > gz[m] ? i : m), 0); k.m.fact("tip", from >= 180 ? "Rights itself from upside down," : "Rights itself from a lean of", from, "°", "more"); k.m.fact("arm", `Pushes back hardest at ${best * 10}°, arm`, gz[best], "mm", "more"); k.log("Righting arm", [20, 40, 60, 90, 120, 150].map((a) => `${a}°: ${gz[a / 10].toFixed(0)}`).join(", ") + " mm", `How far sideways the water pushes up from the weight at each lean. Above zero it comes back. ${why}`); return { gz, from };
}
export const DISC = [20, 24, 30, 36, 40, 50, 60, 80, 100];
/** The smallest thruster that gives this push with a quarter in hand, and what it draws. */
export function thrusterFor(push: number, v: number, small = 0): { t: Thruster; n: number; watts: number; volts: number; most: number } | undefined {
  for (const t of THRUSTERS.slice(small)) { const volts = t.id === "thruster-113" ? 22.2 : 11.1, w = spinFor(RING, t.d, push, v), f = feed(t, w.n, w.q), top = spinFor(RING, t.d, push * 1.25, v), g = feed(t, top.n, top.q); if (g.volts > volts * 0.95 || g.amps > t.imax) continue; let most = push; for (let q = push; q < push * 12; q *= 1.05) { const a = spinFor(RING, t.d, q, v), h = feed(t, a.n, a.q); if (h.volts > volts || h.amps > t.imax) break; most = q; } return { t, n: w.n, watts: (f.amps * f.volts) / 0.93, volts, most }; } return undefined;
}
// ---- steering ----
type Helm = { V: number; drag: Drag; cx: number; from: () => number; arm: () => number; high: number; deep: number; tick: (dt: number, want: Sim["want"]) => number; verb?: string };
/** The jobs any surface boat can do. `over` says whether it's meant to come back from right upside down. */
export function trips(k: Kit, over: boolean) {
  k.skill({ id: "tour", name: "Round the buoys", says: "sail round the buoys and back to the jetty" }); k.skill({ id: "goto", name: "Go to", says: "sail to a buoy or the jetty", needs: "spot" }); k.skill({ id: "sprint", name: "Speed test", says: "go flat out in a straight line and time it" }); k.skill({ id: "over", name: over ? "Tip it over" : "Tip it", says: over ? "roll it upside down and let go" : "lean it nearly as far as it can stand and let go" });
}
/** The end of a long straight run over open water, clear of buoys and the bank: the way it already points if that will do. */
function openRun(sim: Sim): Vec {
  const f = sim.place.field, wet = (p: Vec) => !f || (f.h[Math.round((p[1] - f.y0) / f.dx) * f.nx + Math.round((p[0] - f.x0) / f.dx)] ?? 1) < -1;
  for (const far of [70, 50, 35, 20]) for (let i = 0; i < 36; i++) { const a = sim.yaw + (((i + 1) >> 1) * (i % 2 ? 10 : -10)) / 57.3, to: Vec = [sim.at[0] + Math.cos(a) * far, sim.at[1] + Math.sin(a) * far, 0]; if (wet(to) && sim.tall(sim.at, to, 1.6) < 0.05) return to; }
  return [40, 0, 0];
}
export function helm(sim: Sim, o: Helm) {
  let note = "", watts = 0; const roll = () => Math.acos(clamp(sim.w.turn(0)[8], -1, 1));
  function* sail(at: Vec, near: number, says: string) { const end = sim.w.t + 300; for (;;) { const w = sim.toward(at); if (w.far < near || sim.w.t > end) return; sim.want.r = clamp(w.turn * 1.7 - sim.spin[2] * 1.3, -1, 1); sim.want.x = Math.abs(w.turn) > 1 ? 0.6 : clamp(0.35 + w.far * 0.2, 0.4, 1); yield `${says}, ${w.far.toFixed(0)} m to go`; } }
  return {
    said: () => note,
    tick(dt: number, want: Sim["want"]) { const v = sim.going[0], a = Math.abs(v); sim.w.jet(0, roll() < 1.2 ? Math.sign(v) * Math.max(0, o.drag.at(a) - 500 * o.cx * (a + 0.05) * a) : 0); watts += (o.tick(dt, want) - watts) * Math.min(1, dt * 2); },
    hud: (): [string, string][] => [["Speed", km(Math.hypot(sim.going[0], sim.going[1]))], ["Motor", `${Math.round(Math.max(0, watts))} W`], ["Battery", `${Math.round(sim.w.pack(0).soc * 100)}%`], note ? ["Test", note] : ["Lean", `${Math.round(roll() * 57.3)}°`]] as [string, string][],
    skills: {
      *goto(a: { at?: Vec; thing?: string }) { yield* sail(a.at ?? [2, 0, 0], 1.6, `${o.verb ?? "Sailing"} there`); sim.want.x = 0; yield* wait(sim, 1.5, "There"); },
      *tour() { const t0 = sim.w.t; for (const id of ["buoy-1", "buoy-2", "buoy-3", "jetty"]) { const s = sim.place.spots[id]; if (!s) continue; const to = id === "jetty" ? s.at : add(s.at, [0, 1.6, 0] as Vec); yield* sail(to, 1.7, id === "jetty" ? "Heading home" : `To ${s.name}`); } sim.want.x = 0; note = `round in ${Math.round(sim.w.t - t0)} s`; yield* wait(sim, 2, "Home again"); },
      *sprint() { const t0 = sim.w.t, to = openRun(sim), run: number[] = []; let from = 0; for (;;) { const w = sim.toward(to); if (sim.w.t > t0 + 60 || w.far < 5 || (from && sim.w.t > from + 26)) break; sim.want.x = Math.abs(w.turn) > 0.5 ? 0.5 : 1; sim.want.r = clamp(w.turn * 2 - sim.spin[2] * 1.2, -1, 1); if (Math.abs(w.turn) < 0.2) { from ||= sim.w.t; run.push(sim.going[0]); } yield "Flat out"; } const last = run.slice(Math.floor(run.length * 0.4)); note = `${km(last.reduce((p, v) => p + v, 0) / Math.max(1, last.length))} flat out, on average`; sim.want.x = 0; yield* wait(sim, 1.5, note); },
      // Hands roll it steadily, keeping it level end to end and pushing no harder than they have to, then let go.
      *over() { const still = sim.w.t + 12; while (Math.hypot(sim.going[0], sim.going[1]) > 0.25 && sim.w.t < still) yield "Letting it drift to a stop"; const goal = Math.min(165, o.from() * (o.from() < 175 ? 0.85 : 1)) / 57.3, end = sim.w.t + 20, h = (o.high - o.deep) / 1000, most = sim.b.kg * G * (o.arm() * 1.5e-3 + 0.02); let pull = 0, last = sim.w.t, nose = 0; while (roll() < goal && sim.w.t < end) { const T = sim.w.turn(0), side = turned(T, [0, 1, 0]), slow = Math.min(0.6, (goal - roll()) * 1.5 + 0.12) - unturned(T, sim.w.spin(0))[0], dt = sim.w.t - last; last = sim.w.t; pull = clamp(pull + slow * most * dt * 2, -most, most); const N = clamp(pull + slow * most * 1.6, -most, most) / h; sim.w.push(0, [0, 0, o.high / 1000], mul(side, -N)); sim.w.push(0, [0, 0, o.deep / 1000], mul(side, N)); const level = clamp((-T[6] * 2 - (T[6] - nose) / Math.max(1e-3, dt)) * most * 3, -most * 5, most * 5); nose = T[6]; sim.w.push(0, [0.2, 0, 0], [0, 0, level]); sim.w.push(0, [-0.2, 0, 0], [0, 0, -level]); yield "Leaning it over"; } const far = roll() * 57.3, t0 = sim.w.t; while (roll() > 0.2 && sim.w.t < t0 + 12) yield "Letting go"; note = roll() < 0.3 ? `back up from ${far.toFixed(0)}° in ${(sim.w.t - t0).toFixed(1)} s` : `stayed over from ${far.toFixed(0)}°`; yield* wait(sim, 3, note); },
    },
  };
}
const EXTRAS = ["camera", "winch", "gps", "lights", "remote", "solar", "tray"] as const;
export const boat: Recipe = (a, has): Draft => {
  const many = a.extras.length > 3; // A box with two shelves needs this much height to leave the lid room for its screws.
  if (a.way === "submarine") { const blocks: Block[] = [b("case", { long: 190, wide: 84, tall: many || has("solar") ? 80 : 62, of: "petg" }, { id: "box", on: "body", side: "top" }), b("camera", {}, { on: "dome", side: "front" })]; if (has("solar")) blocks.push(b("solar", { watts: 2 }, { on: "float", side: "top" })); if (has("gps")) blocks.push(b("gps", {}, { on: "rim", side: "top" })); return { root: "sub-hull", body: { lamps: has("lights"), basket: has("tray") || has("winch") }, blocks, lives: "outside", plug: false, minutes: 60, done: a.extras.filter((x) => (EXTRAS as readonly string[]).includes(x)) }; }
  const two = a.way === "two hulls", full = has("tray") && has("winch"), long = Number(a.tune?.["body.long"] ?? (two ? 1200 : 900)), blocks: Block[] = [b("case", { long: 190, wide: two ? 120 : many ? 84 : 96, tall: two ? 84 : many ? 80 : 66, of: "asa" }, { id: "box", on: "body", side: "top" }), b("remote", {})];
  const on: Deck = { tray: has("tray"), winch: has("winch"), sun: has("solar"), brow: has("camera") ? 28 : has("lights") ? 18 : 0, box: Number(a.tune?.["box.long"] ?? 190), real: Math.max(220, Number(a.tune?.["box.long"] ?? 0)) }, room = lengthOf(on, long, two), panel = Math.min(sunFor(on, room, two), Math.max(1, Math.round((room / (two ? 1200 : 900)) ** 2 * (two ? 9 : has("tray") ? 1.5 : 7) - (has("tray") && !two ? 0.5 : 0))));
  if (has("camera")) blocks.push(b("camera", {}, { on: two ? "eye" : "front", side: "front", ...(two ? { at: [0, 0] as [number, number] } : { at: [0, has("lights") ? 8 / 11 : 0] as [number, number] }) })); if (has("lights")) blocks.push(b("lights", { tint: "white" }, { on: two ? "lamp" : "front", side: "front", ...(two ? { at: [0, 0] as [number, number] } : { at: [0, has("camera") ? -0.9 : 0] as [number, number] }) })); if (has("tray")) blocks.push(b("tray", {}, { on: "aft", side: "top" })); if (has("winch")) blocks.push(b("deck-winch", {}, { id: "winch", on: has("tray") || !two ? "fore" : "aft", side: "top", at: [0, 0], spin: has("tray") || !two ? 0 : 180 })); if (has("solar")) blocks.push(b("solar", { watts: panel }, { on: two ? (full ? "box" : "sun") : has("tray") ? "roof" : "aft", side: "top", ...(two && !full ? { spin: 90, at: [0, 0] as [number, number] } : {}) })); if (has("gps")) blocks.push(b("gps", {}, { on: "perch", side: "top" }));
  return { root: two ? "twin-hull" : "boat-hull", body: {}, blocks, lives: "outside", plug: false, minutes: 60, done: a.extras.filter((x) => (EXTRAS as readonly string[]).includes(x)) };
};
