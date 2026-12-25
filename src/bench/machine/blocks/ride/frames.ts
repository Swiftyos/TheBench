// Tube frames, motors, and the roads they're for.
import { add, clamp, len, mul, sub, unit, wrapAngle, type Engine, type Frame, type Vec } from "../../../sim/engine";
import type { Item } from "../../model";
import { thing, tree, type Place } from "../../place";
import { bit, metal, part, type Bought } from "../../shelf";
import { ball, box, cut, hull, join, plate, put, rod, type Solid, type V2 } from "../../solid";
import { STUFF, type Mat } from "../../stuff";
import type { Kit } from "../kit";
import { stands } from "../../../lab/tips";
import { G, DARK, TAU, KMH, line } from "./common";

/** What's joined to what, as pin and net. */ export type Pins = [string, string][];
 type Drawn = Kit["m"]["m"]["comps"][number];
type Pen = { /** A part by the words on it. */ find(has: RegExp): Drawn | undefined; /** Says what it really is, and what goes to it. */ set(c: Drawn | undefined, value: string, pins: Pins): void; add(letter: string, kind: string, value: string, pins: Pins): void; net(c: Drawn | undefined, pin: string): string };
/** The kit draws every board from a few words, so it can't show what's on the far side of one: the motor on a controller, the panel on a charger, the computer's end of a USB lead. Once it has drawn them, this puts that in, with whatever else a machine knows about its own parts. */
export const rewire = (k: Kit, fix: (pen: Pen) => void = () => {}) => { k.last.push(() => {
  const all = k.m.m.comps, brain = all.find((c) => c.kind === "MCU"), net = (c: Drawn | undefined, pin: string) => c?.pins.find((p) => p.name === pin)?.net ?? "", pinned = (pins: Pins) => pins.map(([name, net_], i) => ({ no: String(i + 1), name, net: net_ })), pen: Pen = { find: (has) => all.find((c) => has.test(c.value)), set: (c, value, pins) => { if (c) Object.assign(c, { value, part: value, pins: pinned(pins) }); }, add: (letter, kind_, value, pins) => { k.m.comp(letter, kind_, value, pins); }, net }; if (!brain) return; fix(pen);
  for (const c of [...all]) {
    if (c.kind === "M3") c.value = c.part = c.value.replace(/([\d.]+ A) flat out$/, "held to $1"); // the program stops its throttle there, however hard it's asked
    if (/BTS7960/.test(c.value)) for (const p of c.pins) p.name = p.name === "PWMA" ? "RPWM" : p.name === "IN1A" ? "LPWM" : p.name; // it turns the motor one way for a pulse on one, the other way for a pulse on the other
    for (const p of c.pins) if (p.net === "USB" && c !== brain) { p.net = `USB_${c.value.split(",")[0].toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`; brain.pins.push({ no: String(brain.pins.length + 1), name: `USB:${c.value.split(",")[0]}`, net: p.net }); }
    // A small panel's wires carry little. A big one's need saying, because whoever sizes the wires doesn't know that power comes in there.
    if (net(c, "PV+")) { const sheet = k.o.blocks.find((x) => /^(solar|sun-panel|sun-tracker)$/.test(x.kind)), W = Number((sheet && k.sets[sheet.id]?.watts) ?? 0), pins: Pins = [["BAT+", all.some((x) => x.kind === "F") ? "VFUSE" : "VBAT"], ["BAT-", "GND"]]; if (W > 40) pen.set(c, `solar charger, MPPT, fed by the ${W} W panel`, pins); else { pen.set(c, c.value, [...pins, ["PV+", "VPV"], ["PV-", "GND"]]); pen.add("G", "module", `${W} W solar panel`, [["PV+", "VPV"], ["PV-", "GND"]]); } }
  }
  if (/Zero/.test(brain.value) && brain.pins.filter((p) => /^USB/.test(p.name)).length > 1 && !k.m.m.extras.some((x) => /USB hub/.test(x.name))) k.m.extra("Small USB hub", 1, 5, `The ${brain.value} has one USB socket, and ${brain.pins.filter((p) => /^USB/.test(p.name)).length} things plug into it`);
}); };
/** A bolt along x that clamps something `wide` millimetres across, with its head on the low side. */
export const bolt = (d: number, wide: number, type?: string) => { const long = Math.ceil((wide + d * 1.1) / 5) * 5; return part(type ?? `bolt-m${d}-${long}`, `M${d} × ${long} bolt and locknut`, d * d * (long + d * 4) * 6.4e-6, 0.15 + d * 0.03, [metal(join(rod(d / 2, long, "x", [(long - wide) / 2, 0, 0]), rod(d * 0.9, d * 0.65, "x", [-wide / 2 - d * 0.325, 0, 0], 6), rod(d * 0.9, d * 0.9, "x", [wide / 2 + d * 0.45, 0, 0], 6)))], {}); };
/** Puts more on a part once it's known where it has to go: a tab on a frame, a foot on a motor. */
export const weld = (i: Item, ...s: Solid[]): Item => { const [x, ...rest] = i.bits; if (s.length) i.bits = [{ ...x, s: join(x.s, ...s) }, ...rest]; return i; };
/** A flat piece with soft edges, `t` thick, reaching `a` along u and `b` along v from its middle. */
export const slab = (c: Vec, u: Vec, v: Vec, a: number, b: number, t: number): Solid => hull(...[1, -1].flatMap((p) => [1, -1].map((q) => ball(t / 2, add(c, add(mul(u, p * (a - t / 2)), mul(v, q * (b - t / 2))))))));
// ---- tube frames ----
export type Tube = [od: number, wall: number];
/** Tubes welded between named points. `bars` third entry picks the size group; "stiff" is something bolted on that hardly bends, such as a wheel. */
export type Rig = { at: Record<string, Vec>; bars: [string, string, (number | "stiff")?][]; hold: Record<string, number>; kg: Record<string, number>; cases: { name: string; g: Vec; push?: [string, Vec][]; /** Turning forces, N·m. */ twist?: [string, Vec][] }[] };
const frameOf = (r: Rig, size: Tube[], mat: Mat, pieces = 1): Frame => { const names = Object.keys(r.at), n = (x: string) => { const i = names.indexOf(x); if (i < 0) throw new Error(`No point called ${x} in the frame`); return i; }, m = STUFF[mat]; return { nodes: names.map((k) => ({ at: mul(r.at[k], 1e-3), held: r.hold[k] ?? 0, kg: r.kg[k] ?? 0 })), members: r.bars.map(([a, z, g = 0]) => { const s = g === "stiff" ? [60, 12] : size[g], d = unit(sub(r.at[z], r.at[a])), e = g === "stiff" ? 205e9 : m.e; return { a: n(a), b: n(z), kind: "tube", size: [s[0] / 1000, Math.min(s[1], s[0] / 2 - 0.1) / 1000], e, g: e / 2.6, rho: g === "stiff" ? 1 : m.rho, up: Math.abs(d[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], pieces }; }), cases: r.cases.map((c) => ({ felt: mul(c.g, G), loads: [...(c.push ?? []).map(([at, force]) => ({ node: n(at), force })), ...(c.twist ?? []).map(([at, twist]) => ({ node: n(at), force: [0, 0, 0] as Vec, twist }))] })) }; };
export type Sized = { size: Tube[]; each: { stress: number; move: number; worst: string; buckle: number; frame: Frame; ok: number[] }[]; stress: number; worst: string };
/** Round tubes shops stock, weakest first. */
export const TUBES: Tube[] = [[12, 1.5], [16, 1.5], [20, 1.5], [20, 2], [25, 2], [28, 2], [30, 2], [32, 2], [32, 2.5], [35, 2.5], [38, 2.5], [42.4, 2.6], [42, 3], [48, 3], [60, 3], [60, 5], [76, 5], [89, 5], [114, 6]];
const modulus = ([D, t]: Tube) => (Math.PI * (D ** 4 - (D - 2 * t) ** 4)) / (32 * D), sums = new Map<string, Sized>();
/** Lightest stock tube for each group that carries every load without passing the material's working limit, sagging too far or buckling. The same frame held different ways counts as several rigs. */
export function sizeRig(e: Engine, rigs: Rig[], o: { mat: Mat; from?: number[]; sag?: number[]; list?: Tube[]; hold?: number }): Sized {
  const key = JSON.stringify([rigs, o]), had = sums.get(key); if (had) return had; const list = o.list ?? TUBES, limit = STUFF[o.mat].ok * (o.hold ?? 1), groups = Math.max(...rigs[0].bars.map((x) => (typeof x[2] === "number" ? x[2] : 0))) + 1, at = Array.from({ length: groups }, (_, g) => o.from?.[g] ?? 0);
  const look = (size: Tube[], pieces: number) => { const over = new Array(groups).fill(0), each = rigs.map((r) => { const frame = frameOf(r, size, o.mat, pieces), a = e.frame(frame), names = Object.keys(r.at), real = names.map((k) => r.bars.some((q) => q[2] !== "stiff" && (q[0] === k || q[1] === k))); let stress = 0, move = 0, worst = "", buckle = 1e9; a.cases.forEach((c, i) => { a.members.forEach((m, j) => { const g = r.bars[m.from][2] ?? 0; if (g === "stiff") return; over[g] = Math.max(over[g], c.stress[j] / limit); if (c.stress[j] > stress) { stress = c.stress[j]; worst = r.cases[i].name; } }); for (let n = 0; n < a.nodes.length; n++) if (pieces > 1 || real[n]) move = Math.max(move, Math.hypot(c.move[n * 6], c.move[n * 6 + 1], c.move[n * 6 + 2]) * 1000); if (c.buckle > 0) buckle = Math.min(buckle, stands(frame, c.buckle)); }); return { stress, move, worst, buckle, frame, ok: r.bars.map((q) => (q[2] === "stiff" ? 1e12 : limit)) }; }); return { over, each }; };
  let out!: Sized; for (let n = 0, cuts = 1; n < 60; n++) {
    const size = at.map((i) => list[i]), { over, each } = look(size, cuts), top = [...each].sort((x, y) => y.stress - x.stress)[0]; out = { size, each, stress: top.stress, worst: top.worst }; let grew = false;
    over.forEach((q, g) => { if (q <= 1 || at[g] >= list.length - 1) return; const want = modulus(size[g]) * q ** 0.85; at[g]++; while (at[g] < list.length - 1 && modulus(list[at[g]]) < want) at[g]++; grew = true; }); if (grew) continue;
    if (each.some((x, i) => x.move > (o.sag?.[i] ?? 1e9) || x.buckle < 2)) { const g = over.map((q, i) => [at[i] < list.length - 1 ? q : -1, i]).sort((x, y) => y[0] - x[0])[0]; if (g[0] >= 0) { at[g[1]]++; continue; } } if (cuts > 1) break; cuts = 3; // and once more with every tube in three, which shows the sag between its ends
  } if (sums.size > 400) sums.clear(); sums.set(key, out); return out;
}
/** Hollow tubes along these lines, with rounded joints. */
export const pipes = (runs: { pts: Vec[]; r: number; t: number }[]): Solid => { const go = (inside: boolean) => runs.flatMap(({ pts, r, t }) => { const q = inside ? r - t : r; return [...pts.map((p): Solid => ({ k: "ball", r: q, at: p, n: inside ? 8 : 12 })), ...pts.slice(1).map((p, i) => line(pts[i], p, q))]; }); return cut(join(...go(false)), join(...go(true))); };
/** Takes the corners off a path so a tube can be bent along it. */
export const smooth = (pts: Vec[], r: number, n = 4): Vec[] => pts.flatMap((p, i) => { if (!i || i === pts.length - 1) return [p]; const a = sub(pts[i - 1], p), c = sub(pts[i + 1], p), q = Math.min(r, len(a) * 0.48, len(c) * 0.48), s = add(p, mul(unit(a), q)), e = add(p, mul(unit(c), q)); return Array.from({ length: n + 1 }, (_, j): Vec => { const t = j / n; return add(add(mul(s, (1 - t) ** 2), mul(p, 2 * t * (1 - t))), mul(e, t * t)); }); });
export const rigShape = (r: Rig, size: Tube[]): Solid => pipes(r.bars.filter((x) => x[2] !== "stiff").map(([a, z, g = 0]) => ({ pts: [r.at[a], r.at[z]], r: size[g as number][0] / 2, t: size[g as number][1] })));
/** One line per tube to cut, longest first. */
export const cutList = (r: Rig, size: Tube[]): string => { const by = new Map<string, number>(); for (const [a, z, g = 0] of r.bars) if (g !== "stiff") { const k = `${Math.round(len(sub(r.at[z], r.at[a])))} mm of ${size[g][0]} × ${size[g][1]}`; by.set(k, (by.get(k) ?? 0) + 1); } return [...by].sort((x, y) => parseInt(y[0]) - parseInt(x[0])).map(([k, n]) => `${n} × ${k}`).join(", "); };
/** Hands the frame to the strength lab. */
export const rigTest = (k: Kit, id: string, name: string, says: string, r: Rig, s: Sized, n = 0, sag?: number) => k.m.test({ kind: "frame", id, name, says, frame: s.each[n].frame, ok: s.each[n].ok, sag, cases: r.cases.map((c) => c.name) });
// ---- motors ----
/** A motor as its controller sees it. `amps` is what the controller allows it. */
export type Spin = { id: string; name: string; watts: number; kt: number; ohm: number; amps: number; /** Amps it can carry all day. */ hold: number; /** Watts lost in its iron at its rated speed. */ iron: number; fast: number; /** Most the controller takes from the battery. */ draw: number; kg: number; d: number; len: number; price: number };
/** What it can really push at the wheel right now, and what that takes from the battery. A negative push slows it and gives some back. */
export function give(m: Spin, ratio: number, want: number, w: number, volts: number, eff = 0.95): { push: number; amps: number; heat: number } {
  const wm = w * ratio, back = m.kt * wm, k = m.kt * ratio * eff, core = (m.iron * Math.min(1.5, Math.abs(wm) / m.fast)) / volts; if (Math.abs(want) < 1e-6) return { push: 0, amps: 0.1, heat: 0 };
  if (want * w >= -1e-6 || Math.abs(w) < 0.3) { const e = Math.abs(back), i = clamp(Math.abs(want) / k, 0, Math.max(0, Math.min(m.amps, (volts - e) / m.ohm, (Math.sqrt(e * e + 4 * m.ohm * Math.max(0, m.draw - core - 0.1) * volts) - e) / (2 * m.ohm)))); return { push: Math.sign(want) * i * k, amps: (i * (e + i * m.ohm)) / volts + core + 0.1, heat: i }; }
  const i = clamp((Math.abs(want) * eff) / (m.kt * ratio), 0, Math.min(m.amps * 0.5, Math.abs(back) / m.ohm)); return { push: (Math.sign(want) * i * m.kt * ratio) / eff, amps: -Math.max(0, i * (Math.abs(back) - i * m.ohm)) / volts + core + 0.1, heat: i };
}
/** Everything the road sums need. `legs` is watts the rider adds. */
export type Car = { kg: number; crr: number; cda: number; r: number; ratio: number; motor: Spin; n: number; volts: number; limit: number; legs?: number };
export const drag = (c: Car, v: number, slope = 0) => c.kg * G * (c.crr * Math.cos(Math.atan(slope)) + Math.sin(Math.atan(slope))) + 0.6125 * c.cda * v * v;
const shove = (c: Car, v: number) => (c.n * give(c.motor, c.ratio, 1e4, v / c.r, c.volts).push) / c.r + (c.legs ?? 0) / Math.max(1.4, v);
export const topOf = (c: Car, slope = 0) => { let lo = 0, hi = c.limit; if (shove(c, hi) >= drag(c, hi, slope)) return hi; for (let i = 0; i < 40; i++) { const v = (lo + hi) / 2; if (shove(c, v) >= drag(c, v, slope)) lo = v; else hi = v; } return lo; };
/** Steepest road it holds 6 km/h on. */
export const climbOf = (c: Car) => { let s = 0; while (s < 0.6 && topOf(c, s + 0.005) >= 1.66) s += 0.005; return s; };
/** Battery watts to hold a speed. */
export const thirst = (c: Car, v: number, slope = 0) => { const f = drag(c, v, slope) - (c.legs ?? 0) / Math.max(1.4, v), g = give(c.motor, c.ratio, (Math.max(0, f) * c.r) / c.n, v / c.r, c.volts); return Math.max(0, g.amps) * c.volts * c.n; };
/** Seconds to reach a speed from rest. */
export const sprint = (c: Car, to: number, grip = 9) => { let v = 0.1, t = 0; while (v < to && t < 60) { v += Math.min(grip, (shove(c, v) - drag(c, v)) / c.kg) * 0.02; t += 0.02; } return t; };
/** `foot` is where the threaded holes in its foot are, either side of its middle, if it has one to stand on. */
export const motorShape = (m: Spin, foot?: V2): Bought => { const holes = foot ? [1, -1].flatMap((p) => [1, -1].map((q) => rod(4.05, 30, "z", [p * foot[0], q * foot[1], -m.d * 0.52]))) : [], bored = (s: Solid) => (holes.length ? cut(s, ...holes) : s); return part("motor-" + m.id, m.name, m.kg, m.price, [bit(bored(join(rod(m.d / 2, m.len * 0.8, "y"), ...Array.from({ length: 12 }, (_, i) => put(box(m.d * 1.04, m.len * 0.76, 3), [0, 0, 0], [0, i * 15, 0])), ...(foot ? [box(foot[0] * 2 + 24, foot[1] * 2 + 26, m.d * 0.18, [0, 0, -m.d * 0.43], 4)] : []))), DARK, "metal"), metal(bored(join(rod(m.d * 0.46, m.len, "y"), rod(Math.min(m.d * 0.13, 8), m.len * 0.3, "y", [0, m.len * 0.62, 0]))))], { size: `⌀${m.d} × ${m.len} mm`, note: "Price, weight and winding numbers are nominal for this size" }); };
// ---- roads ----
/** The hilly road: level, then a climb that gets steeper, a top, and down again. Metres. */
const RISE: [number, number][] = [[-1000, 0], [130, 0], [170, 0.05], [290, 0.05], [330, 0.09], [430, 0.09], [470, 0], [560, 0], [600, -0.06], [780, -0.06], [820, 0], [1000, 0]];
export const slopeAt = (x: number) => { for (let i = 1; i < RISE.length; i++) if (x < RISE[i][0]) { const [a, p] = RISE[i - 1], [c, q] = RISE[i], t = clamp((x - a) / (c - a), 0, 1); return p + (q - p) * t * t * (3 - 2 * t); } return 0; };
/** Gives the hill its shape if nobody else has. */
export function hilly(p: Place) { if (p.id !== "hill" || p.field) return; const dx = 4, nx = 501, ny = 16, h: number[] = [], up: number[] = [0]; for (let i = 1; i < nx; i++) up.push(up[i - 1] + slopeAt(-1000 + (i - 0.5) * dx) * dx); for (let j = 0; j < ny; j++) h.push(...up); p.field = { x0: -1000, y0: -30, dx, nx, ny, h };
  // Verges, a white line and trees, so that you can see how fast you're going.
  const z = (x: number) => { const u = (x + 1000) / dx, i = Math.floor(u); return (up[i] + (up[i + 1] - up[i]) * (u - i)) * 1000; }, xs = Array.from({ length: 134 }, (_, i) => -80 + i * 8), side: V2[] = [...xs.map((x): V2 => [x * 1000, -9000]), ...xs.slice().reverse().map((x): V2 => [x * 1000, z(x) + 15])];
  p.things.push(thing("verge", "the verge", [0, 0, 0], [bit(plate(side, 25800, [], [0, -4200, 0], [90, 0, 0]), "#8fa76c", "cloth"), bit(plate(side, 25800, [], [0, 30000, 0], [90, 0, 0]), "#8fa76c", "cloth"), bit(join(...Array.from({ length: 112 }, (_, i) => box(3200, 130, 8, [-70000 + i * 9000, 1900, z(-70 + i * 9) + 4], 0))), "#f6f3e6")], [], { as: "turf" }), ...Array.from({ length: 34 }, (_, i) => { const x = -40 + i * 29 + ((i * 13) % 11), y = (i % 2 ? 1 : -1) * (9 + ((i * 7) % 12)); return { ...tree("tree-" + i, [x, y, z(x) / 1000], 5 + ((i * 5) % 4)), hits: [] }; })); }
/** Middle of the kart track: the same curve the barriers follow. */
export const LAP = Array.from({ length: 240 }, (_, i): Vec => { const a = (i * TAU) / 240; return [26 * Math.cos(a) * (1 + 0.18 * Math.cos(2 * a)), 15 * Math.sin(a) * (1 + 0.12 * Math.sin(3 * a)), 0]; }), LAPLONG = LAP.reduce((a, p, i) => a + len(sub(LAP[(i + 1) % 240], p)), 0);
const bendAt = (i: number) => { const p = LAP[(i + 236) % 240], q = LAP[i % 240], r = LAP[(i + 4) % 240], a = sub(q, p), c = sub(r, q); return wrapAngle(Math.atan2(c[1], c[0]) - Math.atan2(a[1], a[0])) / ((len(a) + len(c)) / 2); };
/** How fast to take each bit of the track: as quick as the tyres allow round the bend, braking in time for it. */
export const pace = (top: number, side: number, slow: number) => { const v = LAP.map((_, i) => Math.min(top, Math.sqrt(side / Math.max(1e-4, Math.abs(bendAt(i)))))); for (let n = 0; n < 480; n++) { const i = 239 - (n % 240), j = (i + 1) % 240; v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * slow * len(sub(LAP[j], LAP[i])))); } return v; };
/** One lap of the track on the driver's own plan: how long, how many watts from the battery on average, and how hard the motor's windings work (rms amps). */
export const SIDE = 0.74 * G, SLOW = 3;
 export const lapOf = (c: Car) => { const plan = pace(c.limit, SIDE, SLOW), per = LAPLONG / 240; let v = 1, j = 0, t = 0, heat = 0; for (let n = 0; n < 480; n++) { const to = plan[(n + 1) % 240], a = clamp((to * to - v * v) / (2 * per), -SLOW, (shove(c, v) - drag(c, v)) / c.kg), next = Math.sqrt(Math.max(0.5, v * v + 2 * a * per)), g = give(c.motor, c.ratio, (Math.max(0, a * c.kg + drag(c, v)) * c.r) / c.n, v / c.r, c.volts), dt = (2 * per) / (v + next); if (n >= 240) { j += g.amps * c.volts * c.n * dt; heat += g.heat ** 2 * dt; t += dt; } v = next; } return { secs: t, watts: j / t, amps: Math.sqrt(heat / t) }; };
/** What every ride keeps an eye on while it runs. */
export type Trip = { wh: number; far: number; watts: number; note: [string, string][] };
export const km = (v: number) => `${Math.round(v * KMH)} km/h`;
/** Fuses the kit has to pick from, amps. */ export const FUSES = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100];
