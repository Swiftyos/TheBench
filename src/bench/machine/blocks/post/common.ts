// What the others in this folder share.
import { clamp, sub, type Vec } from "../../../sim/engine";
import type { Set } from "../../family";
import type { Sim } from "../../play";
import { bit, metal, part, solar, type Bought } from "../../shelf";
import { ball, both, box, cut, disc, join, plate, put, rect, rod, spin, tube } from "../../solid";
import { STUFF } from "../../stuff";
import { block as b, KINDS, type Block, type Kit } from "../kit";
import type { Draft, Recipe } from "../recipe";
import { DARK, FUSES, G, pole, THINKS } from "../ride";

/** Air at 15 °C, kg/m³. */ export const AIR = 1.225;
export const TAU = Math.PI * 2, GLASS = "#dcebf0", DEG = 180 / Math.PI;
/** The most a rotor can take once the spin it leaves in the air behind it is counted, for blade tips `x` times as fast as the wind. Glauert's sum. */
export function ideal(x: number): number { let sum = 0; const n = 400; for (let i = 0; i < n; i++) { const y = ((i + 0.5) * x) / n; let lo = 0.25, hi = 1 / 3; for (let k = 0; k < 44; k++) { const a = (lo + hi) / 2; if (((1 - a) * (4 * a - 1) ** 2) / (1 - 3 * a) < y * y) lo = a; else hi = a; } const a = (lo + hi) / 2, spun = (1 - 3 * a) / (4 * a - 1); sum += (8 / x ** 2) * spun * (1 - a) * y ** 3 * (x / n); } return sum; }
export type Station = { r: number; c: number; t: number; /** Angle from the plane it turns in, radians. */ set: number };
export type Blade = { n: number; R: number; at: Station[]; tip: number; /** Least drag of its section. Narrow blades have more: the air near them is stickier for their size. */ slip: number };
/** Wing section that's easy to carve or print: lift and drag at the slow speeds small blades run at, all the way round. Nominal, for a cambered section about 14% thick. */
export const section = (a: number, least = 0.03): [number, number] => { const s = Math.sin(a), c = Math.cos(a), k = clamp((Math.abs(a - 0.035) - 0.17) / 0.14, 0, 1), over = k * k * (3 - 2 * k), lift = Math.min(1.32, 5.6 * (a + 0.07)), slip = least + 0.9 * (a - 0.05) ** 2; return [Math.max(-0.9, lift) * (1 - over) + 1.1 * Math.sin(2 * a) * over, slip * (1 - over) + (0.03 + 1.75 * s * s) * over + 0 * c]; };
/** Lift it's designed to work at, and the angle that takes. */ const WORK = 0.085, LIFT = 5.6 * (WORK + 0.07);
/** Best width and twist at each radius for blade tips `tip` times as fast as the wind, allowing for the spin left behind (Schmitz). */
export function carve(R: number, tip: number, n = 3, widest = 1): Blade { return { n, R, tip, slip: 0.027 * Math.sqrt(1e5 / ((tip * 4.5 * 0.11 * R) / 1.5e-5)), at: Array.from({ length: 13 }, (_, i) => { const u = 0.2 + (0.8 * i) / 12, r = u * R, flow = (2 / 3) * Math.atan(1 / (tip * u)), c = ((8 * Math.PI * r) / (n * LIFT)) * (1 - Math.cos(flow)); return { r, c: Math.min(c, widest * R), t: 0.19 - 0.06 * u, set: flow - WORK }; }) }; }
/** Works the blade out strip by strip for one tip speed: share of the wind's power, twist and push, plus the push on each strip. Blade-element momentum theory, with Prandtl's allowance for air slipping round the tips and Glauert's for heavy loading (in Ning's form, which always has an answer). */
export function rotor(b: Blade, x: number): { cp: number; cq: number; ct: number; push: number[] } {
  const { R, n } = b, m = 26, r0 = b.at[0].r, dr = (R - r0) / m; let q = 0, t = 0; const push: number[] = []; if (x < 0.05) x = 0.05;
  for (let i = 0; i < m; i++) {
    const r = r0 + (i + 0.5) * dr, u = ((r - r0) / (R - r0)) * (b.at.length - 1), j = Math.min(b.at.length - 2, Math.floor(u)), f = u - j, c = b.at[j].c * (1 - f) + b.at[j + 1].c * f, set = b.at[j].set * (1 - f) + b.at[j + 1].set * f, xr = (x * r) / R, sol = (n * c) / (TAU * r);
    const at = (p: number) => { const s = Math.sin(p), k_ = Math.cos(p), [l, d] = section(p - set, b.slip), cn = l * k_ + d * s, ct = l * s - d * k_, F = Math.max(1e-4, (2 / Math.PI) * Math.acos(Math.exp((-n * (R - r)) / (2 * r * s)))), k = (sol * cn) / (4 * F * s * s), k2 = (sol * ct) / (4 * F * s * k_); let a = k / (1 + k); if (k > 2 / 3) { const g1 = 2 * F * k - (10 / 9 - F), g2 = Math.max(0, 2 * F * k - F * (4 / 3 - F)), g3 = 2 * F * k - (25 / 9 - 2 * F); a = Math.abs(g3) < 1e-6 ? 1 - 1 / (2 * Math.sqrt(g2)) : (g1 - Math.sqrt(g2)) / g3; } const a2 = k2 / (1 - k2); return { cn, ct, a, a2, s, k_, err: s / (1 - a) - k_ / (xr * (1 + a2)) }; };
    let lo = 1e-4, hi = Math.PI / 2 - 1e-6; const sign = at(lo).err > 0; for (let k = 0; k < 46; k++) { const p = (lo + hi) / 2; if (at(p).err > 0 === sign) lo = p; else hi = p; } const v = at((lo + hi) / 2), w2 = ((1 - v.a) / v.s) ** 2, dT = n * c * v.cn * w2 * dr, dQ = n * c * v.ct * w2 * r * dr; t += dT; q += dQ; push.push(dT / (Math.PI * R * R) / n);
  } const cq = q / (Math.PI * R ** 3), ct = t / (Math.PI * R * R); return { cq, ct, cp: cq * x, push };
}
// ---- sun ----
/** Tilt of the earth toward the sun on a day of the year, radians. Spencer's sum, 1971. */
export const lean = (day: number) => { const g = (TAU * (day - 1)) / 365; return 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g); };
/** Which way the sun is, by sundial time. x is south, y is east, z is up. */
export const sunAt = (day: number, hour: number, lat: number): Vec => { const d = lean(day), h = ((hour - 12) * Math.PI) / 12, p = lat / DEG; return [Math.sin(p) * Math.cos(d) * Math.cos(h) - Math.cos(p) * Math.sin(d), -Math.cos(d) * Math.sin(h), Math.cos(p) * Math.cos(d) * Math.cos(h) + Math.sin(p) * Math.sin(d)]; };
/** How much air the light comes through, against straight up. Kasten and Young, 1989. */
export const airMass = (up: number) => { const e = Math.asin(clamp(up, 0, 1)) * DEG; return 1 / (up + 0.50572 * (e + 6.07995) ** -1.6364); };
/** Direct light on a clear day, W/m², on something that faces the sun. Meinel's fit. */
export const beam = (up: number) => (up <= 0.005 ? 0 : 1353 * 0.7 ** (airMass(up) ** 0.678));
/** Light on a panel facing `n`. `clear` is the share of the direct light that gets through, and cloud turns part of the rest into light from the whole sky. */
export const lit = (sun: Vec, n: Vec, clear = 1) => { if (sun[2] <= 0) return 0; const d = beam(sun[2]), sky = d * sun[2] * (0.1 + 0.42 * (1 - clear)) + d * 0.02, straight = d * clear * Math.max(0, sun[0] * n[0] + sun[1] * n[1] + sun[2] * n[2]); return straight + (sky * (1 + n[2])) / 2 + (0.2 * (d * clear * sun[2] + sky) * (1 - n[2])) / 2; };
// ---- the air as a station feels it ----
export const airs = new WeakMap<Sim, { base: Vec; gust: number }>(), airOf = (s: Sim) => { let a = airs.get(s); if (!a) airs.set(s, (a = { base: [...(s.place.wind ?? [0, 0, 0])] as Vec, gust: s.place.gust ?? 0 })); return a; };
/** Sets how hard it blows, measured 10 m up, without changing where it comes from. */
export const blow = (s: Sim, v: number, gust = v * 0.1) => { const a = airOf(s), n = Math.hypot(a.base[0], a.base[1]); a.base = n > 0.01 ? [(a.base[0] / n) * v, (a.base[1] / n) * v, 0] : [-v, 0, 0]; a.gust = gust; s.w.wind(a.base, gust); };
/** The wind at a height right now, gust included. Near the ground it's slower, over open land. */
export const windAt = (s: Sim, z: number): Vec => { const a = airOf(s), k = s.place.size[0] > 100 ? (Math.max(z, 0.3) / 10) ** 0.15 : 1, p = s.w.poses, n = p.length, g = (i: number) => (n < 8 ? 0 : p[n - i]); return [a.base[0] * k + g(4), a.base[1] * k + g(3), a.base[2] * k + g(2)]; };
const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** Compass bearing of a direction. South is along x and east along y. */
export const bearing_ = (d: Vec) => ((Math.atan2(d[1], -d[0]) * DEG) % 360 + 360) % 360, compass = (deg: number) => POINTS[Math.round(deg / 45) % 8];
// ---- the pole ----
/** The gust everything here has to stand up to, m/s: a storm that comes once in a good many years. */ export const STORM = 30;
export const PUSH = 0.5 * AIR * STORM ** 2;
/** What the gale does to whatever sits on top: push in newtons, weight in kilograms, and how far above the top it acts in millimetres. */
export type Crown = { push: number; kg: number; up: number };
/** How deep a panel's frame is. */ export const rimOf = (watts: number) => (watts < 45 ? 17 : 30);
/** The shelf's solar panel with what the back of a real one has: a deep frame with a lip to clamp, a white back and a junction box. Its glass is at zero and you can't see through it. */
export const panelOf = (w: number, h: number, watts: number): Bought => { const p = solar(w, h, watts), d = rimOf(watts), j = Math.min(110, w * 0.3); return { ...p, size: `${Math.round(w)} × ${Math.round(h)} × ${d} mm`, bits: [...p.bits.map((x) => (x.shine === "glass" ? { ...x, shine: "plain" as const } : x)).filter((x) => x.shine !== "metal"), metal(join(cut(box(w + 4, h + 4, d, [0, 0, 1 - d / 2]), box(w - 2, h - 2, d * 3)), cut(box(w + 4, h + 4, 2, [0, 0, 2 - d]), box(w - 44, h - 44, 9, [0, 0, 2 - d])))), bit(box(w - 1, h - 1, 1.6, [0, 0, -2.2]), "#e8e8e3"), bit(box(j, j * 0.6, d * 0.55, [0, h * 0.3, -3 - d * 0.27], 3), DARK)] }; };
export const ZINC = "#aab1b5", setOf = (k: Kit, x: string) => { const y = k.o.blocks.find((q) => q.kind === x); return y && k.sets[y.id]; };
/** What everything here uses, computer included. `self` is the block asking, which uses `watts`. */
export const uses = (k: Kit, self: string, watts: number) => { let brain = 1, all = watts; for (const x of k.o.blocks.slice(1)) if (x.kind !== self) { const n = KINDS[x.kind].need?.(k.sets[x.id], k); all += n?.watts ?? 0; brain = Math.max(brain, n?.brain ?? 0); } return all + THINKS[brain]; };
/** Asks for a battery that holds `wh`, by working out how long everything here would run on it. `self` is the block asking, which uses `watts`. */
export const bank = (k: Kit, self: string, wh: number, watts: number) => { k.o.minutes = Math.round((wh * 51) / uses(k, self, watts)); };
/** A solar charger wastes about a twentieth of what goes through it. From a panel of more watts than this, a bare board would cook inside a closed box, so one with fins hangs outside it. */ export const HOT = 40;
/** Amps that this many watts put into a battery of this many volts. Filling one takes about a twelfth more volts than it gives back. */
export const fills = (watts: number, volts: number) => watts / (volts * 1.08);
/** The same from the panel, if there is one, on a cold clear day: nine tenths of what's printed on it. */
export const sunFills = (k: Kit, volts: number) => fills(Number((setOf(k, "sun-panel") ?? setOf(k, "sun-tracker"))?.watts ?? 0) * 0.9, volts);
/** As fast as any battery here should be filled, amps: two thirds of its amp-hours, and the biggest holds 30. */ export const FILL = 20;
/** The kit picks the main fuse and the battery's wires by what comes out of it. Here far more can go in, so this is the peak to ask for, in watts, to get a fuse at least a fifth above that. */
export const inward = (amps: number, volts: number) => { const i = FUSES.findIndex((f) => f >= amps * 1.2); return amps > 1.3 ? volts * ((FUSES[i - 1] ?? 0) * 1.3 + 0.1) : 0; };
/** Volts the turbine's generator is wound for at full speed, once its three wires have been turned into two. */ export const WOUND = 48;
/** How thick the panel's cable is, mm. */ export const SUN = 8.4;
/** Outdoor cable along a path, bought by the metre. `more` is what isn't drawn: a loop to spare, or the last bit inside something, mm. Weight and price go by its thickness and are nominal. */
export const cableOf = (type: string, cores: string, d: number, at: Vec[], note: string, more = 200): Bought => { const m = at.reduce((a, p, i) => (i ? a + Math.hypot(...sub(p, at[i - 1])) : a), more) / 1000; return part(type, `Outdoor cable, ${cores}`, m * d * d * 1.5e-3, 0.5 + m * (0.5 + 0.013 * d * d), [bit(join(...at.flatMap((p, i) => [...(i ? [pole(at[i - 1], p, d / 2)] : []), ball(d / 2, p)])), DARK, "rubber")], { size: `${Math.ceil(m * 10) * 100} mm`, note }); };
/** A hole in the underside of the box with a rubber ring in it, for a cable `d` thick. Rain runs off a cable that comes in from below. */
export const grommet = (k: Kit, x: number, y: number, z: number, d: number) => { const t = k.wall, R = d / 2 + 2; k.bore("box", rod(R, t * 6, "z", [x, y, z])); k.m.buy(0, part(`grommet-${Math.round(d)}`, `Rubber grommet for a ${Math.round(d)} mm cable`, 0.002, 0.3, [bit(cut(join(rod(R - 0.1, t + 2, "z", [0, 0, t / 2]), rod(R + 2.5, 1.6, "z", [0, 0, -0.8]), rod(R + 2.5, 1.4, "z", [0, 0, t + 0.7])), rod(d / 2 + 0.1, 60)), DARK, "rubber")], {}), [x, y, z]); };
/** The rubber rings that no step has named yet. */
export const rings = (k: Kit) => { const used = new Set(k.m.m.steps.flatMap((x) => x.items ?? [])); return [...new Set(k.m.m.items.map((i) => i.type))].filter((t) => t.startsWith("grommet-") && !used.has(t)); };
/** How big a charge controller's fins have to be, against one for 300 W. */ export const finned = (watts: number) => clamp(Math.cbrt(watts / 300), 0.7, 1.7);
/** A finned charge controller on a plate of its own under the box, or under the one before it, sized for the watts that go through it. */
export const charger = (k: Kit, watts: number, name: string, amps: number, more = "") => { const note = `Set it for a ${/^lfp/.test(k.battery?.type ?? "") ? "LiFePO4" : "lithium-ion"} battery of ${k.volts.toFixed(1)} V, and to put in ${amps < 10 ? amps.toFixed(1) : Math.floor(amps)} A at most${more}`; const post = k.gear.post as { r: number; low: number }, { r } = post, g = finned(watts), [x, y, z] = [30 * g, 88 * g, 128 * g], n = Math.round(y / 9), at = post.low - 58 - z / 2; post.low = at - z / 2; hanger(k, "Charger bracket", r, y - 10, z, at); k.m.buy(0, part("charger", `${name}, ${Math.ceil(watts / 50) * 50} W`, 0.3 + watts * 0.0016, 25 + watts * 0.09, [metal(join(box(x, y, z, [0, 0, 0], 3), ...[-1, 1].map((w) => cut(box(2.5, 27, 14, [1.25 - x / 2, 0, w * (z / 2 + 4.5)]), ...[-9, 9].map((q) => rod(2.2, 9, "x", [-x / 2, q, w * (z / 2 + 6.5)])))), ...Array.from({ length: n }, (_, i) => box(12, 2.4, z * 0.94, [x / 2 + 5, (i - (n - 1) / 2) * (y / n), 0]))), "#8f979c"), bit(join(...[-1, 1].map((w) => rod(5, 14, "z", [0, w * y * 0.28, -z / 2 - 5]))), DARK, "rubber")], { size: `${[x + 11, y, z].map(Math.round).join(" × ")} mm`, note: `Nominal. ${note}` }), [r + 5.6 + x / 2, 0, at]).mounts = [{ m: 4, flange: 2.5, least: 3, holes: [-1, 1].flatMap((w) => [-9, 9].map((q) => ({ at: [-x / 2, q, w * (z / 2 + 6.5)] as Vec, into: [-1, 0, 0] as Vec }))) }]; };
/** A plate on two U-bolts for something `wide` by `tall`, with its middle at height `z`. The bolts pass above and below what it holds. */
export const hanger = (k: Kit, name: string, r: number, wide: number, tall: number, z: number) => { k.m.made(0, "bracket", name, plate(rect(Math.max(Math.min(wide, 90), r * 2 + 24), tall + 44, 6), 4, [-1, 1].flatMap((y) => [-1, 1].map((w) => disc(3.3, 14, y * (r + 3.2), w * (tall / 2 + 13)))), [r + 1.5, 0, z], [90, 0, 90]), "steel", { color: ZINC }); for (const w of [-1, 1]) k.m.buy(0, uBolt(r), [0, 0, z + w * (tall / 2 + 13)]); };
/** Room kept behind the box's back wall for the heads of the screws that hold it to its bracket. */ export const HEADS = { back: 4.5 };
/** Where three bolts go through a tracker's collar into the pole, in degrees round it. */ export const COLLAR = [30, 150, 270];
export const cap = cut(spin([[11.5, -10], [14, -10], [14, 7], [9, 14], [0, 15.5], [0, 3], [11.5, 3]]), rod(1.55, 20, "z", [0, 0, -1.9])), hall = (what: string) => part("hall", "Hall sensor, A3144", 0.0005, 0.6, [bit(box(4, 3, 1.6), DARK)], { note: `${what}, which feels a magnet go past` }), magnet = (d: number, t: number, note = "Glue it in") => part(`magnet-${d}`, `Neodymium magnet, ${d} × ${t} mm`, d * d * t * 5.9e-6, 0.2, [metal(rod(d / 2, t), "#c9ced1")], { note });
/** A clamp that holds a panel's frame down on a rib of this radius, and the bolt that holds a bracket to a pole of this one. */
export const clip = (rib: number, tall: number) => part("panel-clip", "Panel clamp", 0.03, 1.2, [metal(cut(box(22, 32, tall, [0, 0, rib - 2 + tall / 2], 2), rod(rib + 0.2, 60, "x")))], {}), uBolt = (r: number) => part("u-bolt", `U-bolt, M6, for ${r * 2} mm tube`, 0.05, 1.5, [metal(join(both(put(tube(r + 6.2, r + 0.2, 6), [0, 0, 0]), box(200, 200, 8, [-100, 0, 0])), ...[-1, 1].flatMap((q) => [rod(3, r + 14, "x", [(r + 14) / 2, q * (r + 3.2), 0]), rod(5.2, 5, "x", [r + 8.1, q * (r + 3.2), 0], 6)])))], {});
// ---- wind turbine ----
export type RotorPlan = { R: number; site: number; blade: Blade; best: number; cp: number; at(x: number): { cp: number; ct: number; cq: number }; /** Fastest it's allowed to turn, rad/s. */ top: number; /** Wind that reaches it, and wind that makes it stop. */ full: number; stop: number; /** Twist the generator can hold it back with for each rad/s, once its wires are shorted. */ hold: number; twist: number; rub: number; k: number; gen: { kg: number; d: number; len: number }; bladeKg: number; solid: number; watts(v: number): number; start: number; stress: { run: number; stopped: number }; crown: Crown; volts: number };
export const rotors = new Map<string, RotorPlan>(), PINE = STUFF.pine;
/** Blades, generator and brake for a rotor of this width. */
export function rotorPlan(v: Set): RotorPlan {
  const span = Number(v.span), site = Number(v.site), key = `${span},${site}`, had = rotors.get(key); if (had) return had; const R = span / 2000, area = Math.PI * R * R, full = 11, stop = 14, air = (V: number) => 0.5 * AIR * V * V;
  // Fast tips want slim blades. Too slim and they stick just after starting, while the air is still torn off them. So take the fastest that pulls itself through with the generator already working.
  const xs = Array.from({ length: 57 }, (_, i) => i * 0.25), table = (t: number) => { const b = carve(R, t, 3, 0.2), rows = xs.map((x) => rotor(b, x)), i = rows.reduce((a, r, j) => (r.cp > rows[a].cp ? j : a), 0), k0 = rows[i].cp / xs[i] ** 3; return { rows, i, pulls: rows.every((r, j) => j < 2 || j > i * 0.85 || r.cq > 1.15 * k0 * xs[j] ** 2 + 0.0015) }; }; let tip = 5, got = table(tip); while (!got.pulls && tip > 3) { tip -= 0.25; got = table(tip); } const { rows } = got, best = xs[got.i], top = (best * full) / R;
  // Thicken the wood until it stands both running flat out and stopped in a gale.
  let blade = carve(R, tip, 3, 0.2), stress = { run: 0, stopped: 0 }; for (let grow = 1; ; grow *= 1.08) {
    const base = carve(R, tip, 3, 0.2); blade = { ...base, at: base.at.map((s) => ({ ...s, t: Math.min(0.3, s.t * grow) })) };
    const bend = (load: (r: number, c: number, i: number) => number, dr: number, n: number, r0: number) => { let M = 0; for (let i = 0; i < n; i++) { const r = r0 + (i + 0.5) * dr; M += load(r, chordAt(blade, r), i) * (r - r0); } const s = blade.at[0]; return (14.6 * M) / (s.c * (s.t * s.c) ** 2); }, r0 = blade.at[0].r, n = 26, dr = (R - r0) / n, run = rotor(blade, (top * R) / stop), kgm = (r: number) => 0.66 * chordAt(blade, r) ** 2 * thickAt(blade, r) * PINE.rho;
    stress = { run: bend((r, _, i) => run.push[i] * area * air(stop) + kgm(r) * dr * 2 * top * 3 * r, dr, n, r0), stopped: bend((_, c) => PUSH * 1.5 * c * dr, dr, n, r0) }; if (Math.max(stress.run, stress.stopped) < PINE.ok * 0.8 || grow > 1.6) break;
  }
  const at = (x: number) => { const u = clamp(x, 0, 14) / 0.25, i = Math.min(xs.length - 2, Math.floor(u)), f = u - i, m = (p: "cp" | "ct" | "cq") => rows[i][p] * (1 - f) + rows[i + 1][p] * f; return { cp: m("cp"), ct: m("ct"), cq: m("cq") }; }, cp = at(best).cp, rub = 0.11 * R * R, k = (0.5 * AIR * area * R ** 3 * cp) / best ** 3;
  // The brake has to beat the wind at every speed on the way down, in a gust two metres a second above where it cuts in.
  let hold = 0; for (let x = 1; x <= best * 1.4; x += 0.1) hold = Math.max(hold, (at(x).cq * air(stop + 2) * area * R) / ((x * (stop + 2)) / R)); const twist = (at((top * R) / stop).cp * air(stop) * stop * area) / top; hold = Math.max(hold * 1.4, (twist * twist) / (0.17 * twist * top));
  const watts = (V: number) => { if (V > stop) return 0; const w = Math.min(top, (best * V) / R), m = at((w * R) / V).cp * air(V) * V * area - rub * w, q = m / w; return Math.max(0, (m - (q * q) / hold) * 0.9); }, gen = { kg: twist ** 0.87, d: 105 * Math.cbrt(twist), len: Math.max(26, 34 * Math.cbrt(twist)) }; let bladeKg = 0, flat = 0; for (let i = 0; i < 40; i++) { const r = blade.at[0].r + ((R - blade.at[0].r) * (i + 0.5)) / 40, dr = (R - blade.at[0].r) / 40; bladeKg += 0.66 * chordAt(blade, r) ** 2 * thickAt(blade, r) * dr * PINE.rho; flat += chordAt(blade, r) * dr; }
  const push = Math.max(PUSH * 1.5 * flat * 3, at((top * R) / (stop + 4)).ct * air(stop + 4) * area) + PUSH * 0.7 * ((Math.PI * gen.d ** 2) / 4e6), out: RotorPlan = { R, site, blade, best, cp, at, top, full, stop, hold, twist, rub, k, gen, bladeKg, solid: flat, watts, start: Math.sqrt(rub / (at(0).cq * 0.5 * AIR * area * R)), stress, crown: { push, kg: gen.kg * 1.35 + bladeKg * 3 + 2.4 * R + 0.8, up: gen.d * 0.42 }, volts: watts(full) < 300 ? 13 : watts(full) < 600 ? 26 : 38 }; if (rotors.size > 60) rotors.clear(); rotors.set(key, out); return out;
}
export const along_ = (b: Blade, r: number, p: "c" | "t" | "set") => { const u = clamp(((r - b.at[0].r) / (b.R - b.at[0].r)) * (b.at.length - 1), 0, b.at.length - 1), i = Math.min(b.at.length - 2, Math.floor(u)), f = u - i; return b.at[i][p] * (1 - f) + b.at[i + 1][p] * f; }, chordAt = (b: Blade, r: number) => along_(b, r, "c"), thickAt = (b: Blade, r: number) => along_(b, r, "t");
// ---- solar tracker ----
/** Worm gearboxes by size: what they hold without slipping, in N·m, and their weight. Nominal figures for the common NMRV pattern. A worm this slow can't be turned from the far end, so it holds with the power off. */
const WORMS: [size: number, holds: number, kg: number, price: number][] = [[30, 20, 1.2, 38], [40, 40, 2.3, 48], [50, 75, 3.5, 62], [63, 140, 6.2, 85], [75, 230, 9, 120], [90, 400, 13, 170]];
const DAYS = { summer: 172, spring: 80, winter: 355 }, SKY = { cloudy: 0.4, mixed: 0.62, clear: 0.85 };
/** Leans the panel can reach, degrees from flat. */ export const LEAN = 78, ROLL = 62;
/** Linear actuators: push in newtons, weight with no travel and for each 100 mm of it, price, how thick they're drawn, and amps when stuck. Nominal. Closed, one is 105 mm longer than its travel. */
const RAMS: [push: number, kg: number, per: number, price: number, thick: number, amps: number][] = [[150, 0.25, 0.08, 26, 0.62, 3.2], [1500, 0.7, 0.2, 38, 1, 5], [3000, 1.1, 0.3, 62, 1.15, 7], [6000, 1.7, 0.45, 95, 1.3, 10]];
export type Lift = { /** Height of the panel's axle above the gearbox. */ ear: number; /** How far behind the axle it pushes, and how far below. */ lift: number; drop: number; /** Its lower pin: behind the head's tube, and up it. */ a: number; low: number; rest: number; travel: number; push: number; /** Most force it's asked for, N, and its shortest lever, mm. */ need: number; arm: number; kg: number; price: number; thick: number; amps: number };
/** Lean and length of the ram when the panel leans by `q`. */
export const reachOf = (l: Pick<Lift, "ear" | "lift" | "drop" | "a" | "low">, q: number): [number, number] => { const c = Math.cos(q), n = Math.sin(q), x = l.a - l.lift * c - l.drop * n, z = l.ear + l.lift * n - l.drop * c - l.low; return [Math.atan2(x, z), Math.hypot(x, z)]; };
/** The ram behind the panel: the shortest stock one that takes it from flat to nearly upright, and strong enough to hold it there in a gale. `clear` is how high the axle has to be for the panel's low edge to miss the gearbox. */
export function liftFor(short: number, twist: number, kg: number, clear: (ear: number) => number): Lift {
  const lift = clamp(short * 0.33, 55, 220), drop = Math.max(28, Math.round(short * 0.037)), a = 64; for (const travel of [50, 100, 150, 200, 250, 300, 400]) {
    const rest = travel + 105, tall = Math.sqrt(rest ** 2 - (lift - a) ** 2); if (!(tall > 0)) continue; const ear = clear(36 + drop + tall), l = { ear, lift, drop, a, low: ear - drop - tall }; if (reachOf(l, LEAN / DEG)[1] - rest > travel * 0.97) continue;
    let need = 0, arm = 1e9; for (let q = 0; q <= LEAN; q += 2) { const c = Math.cos(q / DEG), n = Math.sin(q / DEG), [t, far] = reachOf(l, q / DEG), x = -lift * c - drop * n, z = lift * n - drop * c, lever = Math.abs(Math.sin(t) * z - Math.cos(t) * x); arm = Math.min(arm, lever); need = Math.max(need, ((twist + kg * G * 0.035 * n) * 1000) / lever); void far; }
    const m = RAMS.find((r) => r[0] >= need * 1.3) ?? RAMS.at(-1)!; return { ...l, rest, travel, push: m[0], need, arm, kg: m[1] + (m[2] * travel) / 100, price: m[3], thick: m[4], amps: m[5] };
  }
  throw new Error("No ram here is long enough for this panel.");
}
export type TrackPlan = { W: number; short: number; long: number; two: boolean; lat: number; day: number; clear: number; low: number; area: number; crown: Crown; worm: (typeof WORMS)[number]; twist: number; /** Size of the gearbox, and how far out the cage round it goes. */ q: number; round: number; /** Two axes only. */ ram?: Lift; /** Lean of the fixed panel it's measured against. */ fixed: number; year: { fixed: number; tracked: number; own: number } };
/** Which way the panel can face when it does its best to look at the sun. */
export const facing = (sun: Vec, two: boolean, lat: number): Vec => { if (two) { const up = Math.max(Math.asin(clamp(sun[2], 0, 1)) * DEG, 90 - LEAN), a = Math.atan2(sun[1], sun[0]), c = Math.cos(up / DEG); return [c * Math.cos(a), c * Math.sin(a), Math.sin(up / DEG)]; } const p = lat / DEG, x = sun[0] * Math.sin(p) + sun[2] * Math.cos(p), q = clamp(Math.atan2(-sun[1], x), -ROLL / DEG, ROLL / DEG); return [Math.cos(q) * Math.sin(p), -Math.sin(q), Math.cos(q) * Math.cos(p)]; };
const tracks = new Map<string, TrackPlan>();
/** Panel, gearbox and what a year of tracking brings, on a pole `stem` mm in radius. */
export function trackPlan(v: Set, stem = 0): TrackPlan {
  const W = Number(v.watts), lat = Number(v.lat), two = v.axes !== "one", day = DAYS[v.day as keyof typeof DAYS], clear = SKY[v.sky as keyof typeof SKY], key = [W, lat, two, day, clear, stem].join(), had = tracks.get(key); if (had) return had; const a = Math.sqrt(W * 5600), short = a * 0.78, long = a * 1.3, area = (short * long) / 1e6, fixed = lat < 3 ? 0 : Math.min(60, lat * 0.76 + 3.1), f = fixed / DEG;
  const twist = PUSH * area * 0.1 * ((two ? long : short) / 1000), worm = WORMS.find((w) => w[1] >= twist * 1.3) ?? WORMS.at(-1)!, low = two ? (short / 2) * Math.sin(LEAN / DEG) : (long / 2) * Math.sin(lat / DEG) + (short / 2) * Math.sin(ROLL / DEG) * Math.cos(lat / DEG), q = 30 + worm[0] * 0.9, /* the nuts under the cage go round the outside of the pole's collar */ round = Math.max(q * 0.9 + 22, two && stem ? stem + 28.5 : 0);
  // Leaning right over, the panel's back is 27 mm in front of the axle and a fifth further out for every step down. It either ends above the gearbox or passes in front of the cage.
  const kgs = W * 0.055 + 0.1 + area * 5, ram = two ? liftFor(short, (PUSH * area * 0.1 * short) / 1000, kgs, (ear) => (low + 12 > ear - 10 ? Math.max(ear, (round + 8 - 27) / 0.2126 + 10) : ear)) : undefined, t_ = lat / DEG, rise = ram ? q * 0.95 + 20.5 + ram.ear : 70 + (long * 0.27 + 26) * Math.sin(t_) * 0.6 + 100 * Math.cos(t_);
  let e0 = 0, e1 = 0; for (let d = 15; d < 365; d += 30.4) for (let h = 0.1; h < 24; h += 0.2) { const s = sunAt(d, h, lat); if (s[2] <= 0) continue; e0 += lit(s, [Math.sin(f), 0, Math.cos(f)], clear); e1 += lit(s, facing(s, two, lat), clear); }
  const k = (W * 0.86 * 0.2 * 30.4) / 1e6, out: TrackPlan = { W, short, long, two, lat, day, clear, low, area, crown: { push: PUSH * 1.25 * area, kg: kgs + worm[2] + 0.3 + (ram ? ram.kg + 5 * (round / 90) ** 2 + ram.ear * 0.0045 : 1.6 + long * 0.0025 + (long * short * 0.9) / 1e6), up: rise }, worm, twist, q, round, ram, fixed, year: { fixed: e0 * k, tracked: e1 * k, own: ((IDLE * 24 + 0.9) * 365) / 1000 } }; if (tracks.size > 200) tracks.clear(); tracks.set(key, out); return out;
}
/** What its computer and sensors use, watts. */ export const IDLE = 0.46;
/** What goes on the pole for each sort of station. */
export const station: Recipe = (a, has): Draft => {
  const mill = a.way === "wind turbine", sunny = a.way === "solar tracker", plain = !mill && !sunny, some = has("wind") || has("rain") || has("weather"), wind = has("wind") || sunny || (plain && !some), rain = has("rain") || (plain && !some), air = has("weather") || (plain && !some), sun = has("solar") && !sunny, on = (id: string, side?: Block["side"]) => ({ on: id, side });
  const blocks: Block[] = [b("case", { shape: "box", long: 74, wide: 136, tall: 170, of: "asa" }, { id: "box", ...on("mast", "front") })]; if (mill) blocks.push(b("wind-rotor", {}, on("crown"))); if (sunny) blocks.push(b("sun-tracker", {}, on("crown")));
  if (wind) blocks.push(b("wind-cups", {}, on("left"))); if (plain && wind) blocks.push(b("wind-vane", {}, on("right"))); if (rain) blocks.push(b("rain-bucket", {}, on("rain"))); if (air) blocks.push(b("air-shield", {}, on("shade"))); if (sun) blocks.push(b("sun-panel", { watts: has("camera") ? 60 : 20 }, on("sunny")));
  if (has("screen")) blocks.push(b("screen", { inch: 2.8, shows: plain ? "station" : "panel" }, on("box"))); if (has("camera")) blocks.push(b("camera", {}, on("box"))); if (has("lights")) blocks.push(b("lights", {}, on("box")));
  return { root: "post", body: { tall: mill ? 6000 : sunny ? 1300 : 2000 }, blocks, lives: "outside", plug: false, minutes: sun ? 4320 : 10080, done: ["wind", "rain", "weather", "solar", "screen", "camera", "lights"] };
};
