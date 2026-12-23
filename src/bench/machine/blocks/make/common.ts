// What the others in this folder share.
import { clamp, type Vec, type Frame } from "../../../sim/engine";
import { settle, type Set, type Slot, type Value } from "../../family";
import { wait, type Job, type Sim, type Specks } from "../../play";
import { bit, metal, part, type Bought } from "../../shelf";
import { box, cone, cut, join, plate, put, rod, slot, type Axis, type V2 } from "../../solid";
import { wastes } from "../../../lab/heat";
import { after } from "../charge";
import type { Extra } from "../interview";
import { block as b, KINDS, type Block, type Kit, type Side } from "../kit";
import { mindOf } from "../parts";
import type { Answers, Recipe } from "../recipe";

export const DARK = "#23221f", BLACK = "#1b1c1e", G = 9.80665;
// ---- sums every machine here shares ----
/** Steppers, smallest first: holding torque in N·m, amps, millihenries. The 40 mm NEMA 17 is from the RepRap wiki's table and the 76 mm NEMA 23 from a seller's sheet; the other two are nominal. */
export const STEPPERS = [{ n: 17, len: 40, torque: 0.4, amps: 1.68, mh: 3.2 }, { n: 17, len: 48, torque: 0.59, amps: 2, mh: 3 }, { n: 23, len: 56, torque: 1.26, amps: 2.8, mh: 2.5 }, { n: 23, len: 76, torque: 1.9, amps: 2.8, mh: 5.4 }] as const;
export type Step = (typeof STEPPERS)[number];
/** Most the silent driver on the shelf gives each coil, so a big motor runs below its rating. */
export const DRIVER = 2;
/** Turns a second where a stepper starts to weaken: every full step the current has to swing from one way to the other, and the coil resists. */
export const corner = (m: Step, volts = 24) => volts / (2 * Math.min(DRIVER, m.amps) * (m.mh / 1000) * 200);
/** Torque to count on at so many turns a second. Half is kept back, because a stepper that slips doesn't know it has. */
export const pull = (m: Step, rev: number, volts = 24) => 0.5 * m.torque * Math.min(1, DRIVER / m.amps) * Math.min(1, corner(m, volts) / Math.max(1e-6, rev));
/** Peak amps to set a stepper's driver to. `share` is how much of `pull` the job really takes. Under a third of its rating it starts to cog. */
export const coil = (m: Step, share: number) => Math.min(DRIVER, Math.ceil(Math.max(m.amps * 0.35, Math.min(DRIVER, m.amps) * Math.min(1, share)) * 10) / 10);
/** Tells the box how warm its drivers will run, and the builder what to set them to. The kit counts them all as warm as the average, so the last look inside gives each one its own. */
export function coils(k: Kit, set: Record<string, number>) {
  k.gear.coils = { ...(k.gear.coils as object | undefined), ...set }; const l = Object.entries(set), same = l.every((x) => x[1] === l[0][1]), says = same ? `${l.length > 1 ? "All of them" : l[0][0]} at ${l[0][1]} A` : l.map(([n, a]) => `${n} ${a} A`).join(", ");
  k.log("Motor current", says[0].toUpperCase() + says.slice(1), "Enough for the job with half its push kept back. More than that only makes heat"); k.step("Set the motor currents", `With the power on and no motor plugged in, turn the small screw on each driver until its VREF pin reads: ${l.map(([n, a]) => `${n} ${a} V`).join(", ")}. On most of these boards that's one volt for each amp. Check yours. Never unplug a motor while the power is on.`, ["tmc2209"], 72);
  after(k, (b) => { const t = b.m.tests.find((x) => x.id === "heat"), all = Object.values(k.gear.coils as Record<string, number>); let n = 0; if (t?.kind === "warm") for (const w of t.watts) if (/^TMC/.test(w.name)) w.w = wastes("tmc", 0, all[n++ % all.length] / Math.SQRT2); });
}
/** A 20-tooth GT2 pulley moves its belt 40 mm a turn. */
export const PULLEY = 40 / (2 * Math.PI);
/** Newtons at the belt. */
export const tug = (m: Step, speed: number) => (pull(m, speed / 40) / PULLEY) * 1000;
/** Newtons along a screw that moves `lead` mm a turn. A greased trapezoid screw passes on about a third of the work. */
export const shove = (m: Step, speed: number, lead: number, good = 0.35) => (2 * Math.PI * good * pull(m, speed / lead) * 1000) / lead;
/** Spring of a belt axis, N/m: the motor's magnets in line with the belt's own stretch (nominal: 10 kN of pull would double its length). */
export const give = (m: Step, long: number) => 1 / ((PULLEY / 1000) ** 2 / (50 * m.torque * Math.min(1, DRIVER / m.amps)) + long / 1000 / 4 / 1e4);
/** Extrusion as the solver sees it: a thin box as stiff as the real slotted section, and as heavy. Nominal, from makers' tables. */
export const beam = (a: number, z: number, w: number, tall: number, up: Vec = [0, 0, 1], pieces = 4): Frame["members"][number] => { const t = w === 20 ? 1.7 : 2.6, solid = (w === 20 ? 0.49 : 1.55) * (tall / w) * 0.95, skin = (2 * (w + tall) * t - 4 * t * t) * 1e-6; return { a, b: z, kind: "boxed", size: [w / 1000, tall / 1000, t / 1000], e: 69e9, g: 26e9, rho: solid / skin, up, pieces }; };
export type Ride = { path: Vec[]; at: number[]; total: number; long: number };
/** A path turned into a timetable: full speed on the straights, slower into corners, never asking for more than `a`. Corners by GRBL's junction deviation: `slack` is how far the corner may be cut. */
export function ride(path: Vec[], v: number, a: number, slack = 0.02): Ride {
  const n = path.length, d = path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]) : 0)), top = path.map((p, i) => {
    if (!i || i === n - 1) return 0; const u = path[i - 1], w = path[i + 1], cos = -((p[0] - u[0]) * (w[0] - p[0]) + (p[1] - u[1]) * (w[1] - p[1]) + (p[2] - u[2]) * (w[2] - p[2])) / (d[i] * d[i + 1] || 1); if (cos > 0.99999) return 0; const s = Math.sqrt((1 - Math.max(-1, cos)) / 2); if (s > 0.99999) return v;
    // Round a curve drawn as short lines it's the pull toward the middle that counts.
    return Math.min(v, Math.sqrt((a * slack * s) / (1 - s)), Math.sqrt((a * Math.min(d[i], d[i + 1]) * s) / (2 * Math.sqrt(1 - s * s))));
  });
  for (let i = 1; i < n; i++) top[i] = Math.min(top[i], Math.sqrt(top[i - 1] ** 2 + 2 * a * d[i])); for (let i = n - 2; i >= 0; i--) top[i] = Math.min(top[i], Math.sqrt(top[i + 1] ** 2 + 2 * a * d[i + 1]));
  const at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + (top[i] + top[i - 1] > 1e-6 ? (2 * d[i]) / (top[i] + top[i - 1]) : 2 * Math.sqrt(d[i] / a))); return { path, at, total: at[n - 1], long: d.reduce((x, y) => x + y, 0) };
}
/** Lines cut into pieces no longer than `most`, so speeding up and slowing down have somewhere to happen. */
export const fine = (path: Vec[], most: number): Vec[] => path.flatMap((p, i): Vec[] => { if (!i) return [p]; const q = path[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / most)); return Array.from({ length: n }, (_, j): Vec => [0, 1, 2].map((c) => q[c] + ((p[c] - q[c]) * (j + 1)) / n) as Vec); });
/** Rides a timetable: gives the place and the speed every tick until it's done. */
export function* follow(s: Sim, r: Ride, to: (p: Vec, v: Vec, i: number) => void, says?: () => string): Job {
  const step = s.b.m.play.dt * s.b.m.play.every; let i = 1; if (r.path.length < 2) return;
  for (let t = step; t < r.total + step; t += step) { while (i < r.at.length - 1 && r.at[i] < t) i++; const f = clamp((t - r.at[i - 1]) / Math.max(1e-9, r.at[i] - r.at[i - 1]), 0, 1), p = r.path[i - 1], q = r.path[i], dt = Math.max(1e-9, r.at[i] - r.at[i - 1]); to([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f], t >= r.total ? [0, 0, 0] : [(q[0] - p[0]) / dt, (q[1] - p[1]) / dt, (q[2] - p[2]) / dt], i); yield says?.(); }
}
/** Drives a set of slides to a place in millimetres, asking a touch ahead so the lag of the motors cancels out. */
export function slides(s: Sim, names: string[]) { const lag = names.map((n) => { const d = s.b.m.drives[s.motor(n)]; return d.kd / d.kp + s.b.m.play.dt; }); return (p: number[], v: number[] = [0, 0, 0]) => names.forEach((n, i) => s.drive(n, (p[i] + v[i] * lag[i]) / 1000)); }
/** How far something ran off the line it was following, sideways only: being a little late along the line leaves no mark. */
export const offLine = () => { let sum = 0, n = 0; const o = { worst: 0, usual: 0, add(e: Vec, v: Vec) { const l = Math.hypot(...v); if (l < 1e-6) return; const along = (e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) / l, d = Math.sqrt(Math.max(0, e[0] ** 2 + e[1] ** 2 + e[2] ** 2 - along ** 2)); o.worst = Math.max(o.worst, d); sum += d * d; o.usual = Math.sqrt(sum / ++n); } }; return o; };
/** Marks left behind, such as plastic, ink or a groove, on something that may itself be moving: `ride` carries them along with whatever they're stuck to. */
export function laid(s: Sim, most: number, color: string, size: number) {
  const k: Specks = { at: new Float32Array(most * 3), on: new Uint8Array(most), color, size, changed: 1 }, at = new Float32Array(most * 3); let o: Vec = [0, 0, 0]; s.specks.push(k);
  const l = { n: 0, add(p: Vec) { if (l.n >= most) return; const i = l.n * 3; at.set(p, i); for (let c = 0; c < 3; c++) k.at[i + c] = p[c] + o[c]; k.on[l.n++] = 1; k.changed++; }, wipe() { k.on.fill(0); l.n = 0; k.changed++; },
    ride(to: Vec) { if (Math.abs(to[0] - o[0]) + Math.abs(to[1] - o[1]) + Math.abs(to[2] - o[2]) < 1e-5) return; o = to; for (let i = 0; i < l.n * 3; i++) k.at[i] = at[i] + o[i % 3]; k.changed++; } }; return l;
}
// ---- letters drawn with one line, on a grid 4 wide and 6 tall ----
const PEN: Record<string, string> = { A: "002640 1232", B: "0006364534334000 0333", C: "4130100105163645", D: "0006264541200000", E: "40000646 0333", F: "000646 0333", G: "4536160501103041432333", H: "0006 4046 0343", I: "1030 2026 1636", J: "0110304146", K: "0006 460340", L: "060040", M: "0006234640", N: "00064046", O: "1001051636454130 3010", P: "000636453403", Q: "100105163645413010 2240", R: "000636453403 2340", S: "4536160504133342413010 1001", T: "0646 2620", U: "060110304146", V: "062046", W: "0610233046", X: "0046 0640", Y: "062346 2320", Z: "06460040", "0": "100105163645413010 1135", "1": "152620 1030", "2": "05163645430040", "3": "0516364534234241301001", "4": "30360242", "5": "46060333424130100", "6": "4536160501103041423303", "7": "064620", "8": "1304051636453313020110304142 4233", "9": "0110304145361605041343", "-": "1333", ".": "2021", "!": "2622 2120", "'": "2624", "&": "4014152635341301102042", "+": "1333 2422", "/": "0046", ":": "2122 2425" };
/** A word as strokes, starting at 0, 0. Returns them with how wide the word came out. */
export function letters(word: string, high: number): { strokes: V2[][]; wide: number } { const u = high / 6, strokes: V2[][] = []; let x = 0; for (const c of word.toUpperCase()) { const g = PEN[c]; if (g) for (const s of g.split(" ")) { const l: V2[] = []; for (let i = 0; i + 1 < s.length; i += 2) l.push([x + Number(s[i]) * u, Number(s[i + 1]) * u]); if (l.length > 1) strokes.push(l); } x += (c === " " ? 3.4 : 5.6) * u; } return { strokes, wide: Math.max(0, x - 1.6 * u) }; }
// ---- parts every machine here shares ----
/** Pressing the button starts the main job, as it would on the real thing. Set up last, so it wins over the plain button. */
export const starts = (k: Kit, job: string) => { k.later.push(() => k.act((s) => ({ skills: { *press(a) { const m = mindOf(s); m.mood = "alert"; yield* wait(s, 0.35, "Button pressed"); yield* s.brain.skills![job](a); m.mood = "calm"; } } }))); };
/** Every sort of part on one moving piece that a step talks about, whatever sizes they came out, so the picture lights all of them up. */
export const lit = (k: Kit, on: string, like = /./): string[] => { const l = k.m.m.links.findIndex((x) => x.name === on); return [...new Set(k.m.m.items.filter((i) => i.link === l && like.test(i.type)).map((i) => i.type))]; };
/** Bolt heads where they'd be, bought as a bag. */
export const bolts = (k: Kit, link: number, where: string, at: [Vec, Axis][], d = 5, what = "cap bolts with T-nuts", long = d * 2) => k.m.buy(link, part(`bolts-${where}`, `M${d} ${what}`, at.length * d * d * 0.00018, at.length * 0.18, [metal(join(...at.map(([p, a]) => rod(d * 0.85, d * 0.8, a, p, 12))), "#3a3b3e")], { size: `M${d} × ${long} mm`, count: at.length }));
/** Rubber feet, each with a hole through it and its screw's head sunk in from below. */
export const feet = (k: Kit, at: [number, number][], r = 15, h = 12) => { for (const [x, y] of at) k.m.buy(0, part(`foot-${r * 2}`, `Rubber foot with a hole for a screw, ${r * 2} mm`, 0.012 * (r / 15) ** 2, 0.8, [bit(cut(join(cone(r * 0.86, r, h * 0.7, "z", [0, 0, h * 0.35]), rod(r * 0.9, h * 0.3, "z", [0, 0, h * 0.85])), rod(2.8, 40, "z"), rod(5, 2 * (h - 5), "z")), BLACK, "rubber")], { mounts: [{ m: 5, flange: 5, holes: [{ at: [0, 0, h], into: [0, 0, 1] }] }] }), [x, y, 0]); };
/** A closed belt between two pulleys, drawn in x and z with its width along y. */
export const loop = (len: number, r: number, wide: number, name: string, tint = BLACK, thick = 1.4): Bought => part(`belt-${wide}-${Math.round(len)}`, name, len * 2 * wide * 1.3e-6 * thick, 2 + len * 0.004, [bit(put(plate(slot([-len / 2, 0], [len / 2, 0], r + thick / 2), wide, [slot([-len / 2, 0], [len / 2, 0], r - thick / 2)], [0, 0, -wide / 2]), [0, 0, 0], [90, 0, 0]), tint, "rubber")], { size: `${Math.round(len * 2 + 2 * Math.PI * r)} mm round` });
/** The free end of a belt: the same teeth, on two little bearings that run on an M5 bolt. */
export const idler = (axis: Axis): Bought => ({ ...pulley(axis), type: "idler-gt2-20", name: "GT2 idler, 20 teeth, 5 mm bore, on ball bearings", price: 2, fix: "the bolt it runs on" });
export const pulley = (axis: Axis, r = 6.4, w = 9): Bought => part(`pulley-${Math.round(r * 2)}`, "GT2 pulley, 20 teeth, for a 6 mm belt", 0.006, 1.2, [metal(join(rod(r, w, axis), ...[-1, 1].map((s) => rod(r + 1.8, 1.2, axis, ([0, 0, 0] as Vec).map((_, i) => (i === "xyz".indexOf(axis) ? (s * w) / 2 : 0)) as Vec))), "#b9bdc0")]);
/** Which supplies to buy: 280 W is about as big as a sealed desktop supply gets, so a hungrier machine has two. */
export const supplies = (volts: number, watts: number) => { const size = [30, 60, 120, 220, 280].find((w) => w * 0.85 >= watts) ?? 280, n = Math.max(1, Math.ceil(watts / (size * 0.85))); return { size, n, name: `${volts} V ${(size / volts).toFixed(1)} A plug-in supply, ${size} W, sealed and approved`, price: Math.round(8 + size * 0.24) }; };
/** How the wiring names one of those. */
const plugged = (s: ReturnType<typeof supplies>, volts: number) => `${volts} V ${(s.size / volts).toFixed(1)} A supply, bought and approved`;
/** Puts one on the shopping list, and the same one in the wiring, where the kit had only guessed. */
export function feeds(k: Kit, volts: number, watts: number, why = "feeds everything. The mains side stays inside a sealed case") { const s = supplies(volts, watts); k.m.extra(s.name, 1, s.price, why); after(k, (b) => { const x = b.m.comps.find((c) => c.ref === "X1"); if (x) x.value = x.part = plugged(s, volts); }); }
/** One heavy load on a supply of its own. Gives back the name of the wire that comes out of it. */
export function second(k: Kit, volts: number, watts: number, why: string, net: string) { const s = supplies(volts, watts); k.m.extra(s.name, 1, s.price, why); after(k, () => k.m.comp("X", "module", plugged(s, volts), [["+", net], ["-", "GND"]])); }
/** Which face of the electronics box each extra looks best on. Anything not listed means nothing on a machine that stays on a bench. */
const FACES: Partial<Record<Extra, Side>> = { screen: "front", face: "front", buttons: "front", dial: "front", speaker: "front", music: "front", microphone: "front", motion: "front", card: "front", code: "front", gamepad: "front", keys: "front", camera: "front", lights: "front", weather: "right", clock: "back", remote: "back", memory: "back", ai: "back", computer: "back", keyboard: "top", handle: "top", solar: "top", scale: "top", pump: "back", gps: "top" };
/** The extras somebody asked for, each given a place on the electronics box. `own` lists the ones a machine builds in itself or wants somewhere special. */
export function extrasOn(a: Answers, own: Partial<Record<Extra, Partial<Block> | null | "has">> = {}, on = "case"): Block[] {
  const has = (x: Extra) => a.extras.includes(x), out: Block[] = [], left: string[] = [];
  for (const x of a.extras) { const side = FACES[x], mine = own[x], kindOf = x === "face" ? "screen" : x === "music" ? "speaker" : x; if (mine === "has" || out.some((y) => y.kind === kindOf)) continue; if (mine === null || (!side && !mine) || !KINDS[kindOf]) { left.push(NOUN[x] ?? x); continue; } out.push(b(kindOf, x === "screen" ? { inch: 3.5, shows: has("ai") || has("computer") ? "chat" : "panel" } : x === "face" ? { inch: 2.4, shows: "face" } : {}, { on, side, ...mine })); }
  return left.length ? [...out, b("unfit", { what: left.join(", ").replace(/, ([^,]*)$/, " and $1"), n: left.length }, { on })] : out;
}
const NOUN: Partial<Record<Extra, string>> = { map: "map laser", bump: "bumper", line: "line sensor", grip: "gripper", keys: "keypad", solar: "solar panel", wind: "wind gauge", rain: "rain gauge", code: "code lock", card: "card reader", gps: "GPS", rail: "clothes rail" };
/** What a machine that's plugged in and stays on a bench has no use for. */
export const BENCHED: Partial<Record<Extra, null>> = { solar: null, gps: null, handle: null, pump: null, remote: null, scale: null, keyboard: null };
/** A machine's settings with the person's own numbers already in, so a recipe can size the rest round them. */
export const tuned = (a: Answers, id: string, slots: Slot[], set: Set = {}): Set => settle({ slots }, { ...set, ...Object.fromEntries(Object.entries(a.tune ?? {}).filter(([k]) => k.startsWith(id + ".")).map(([k, v]): [string, Value] => [k.slice(id.length + 1), v])) });
export const num = (v: Set, id: string) => Number(v[id]);
// ---- 3D printer ----
/** What each plastic wants: bed and nozzle in °C, kg a litre, and working temperature for the parts nearby. */
const MELTS = { pla: { name: "PLA", bed: 60, nozzle: 210, rho: 1.24 }, petg: { name: "PETG", bed: 80, nozzle: 240, rho: 1.27 }, abs: { name: "ABS", bed: 105, nozzle: 250, rho: 1.04 } } as const;
export const SEALED = 280 * 0.85, /** Watts a printer takes besides its bed. */ REST = 85, ZIG = 4, BRACE = 74; // mm: the wall whose zigzags shake the frame hardest, and how far below the top the braces start
export const PRINTER: Slot[] = [{ id: "bed", name: "Bed", unit: "mm", says: "side of the square it can print on", min: 120, max: 400, step: 10, usual: 220 }, { id: "high", name: "Print height", unit: "mm", says: "tallest thing it can print", min: 100, max: 450, step: 10, usual: 220 }, { id: "speed", name: "Print speed", unit: "mm/s", says: "how fast the head goes while it prints", min: 30, max: 300, step: 10, usual: 100 }, { id: "layer", name: "Layer", unit: "mm", says: "height of one layer. Thin is smooth, thick is quick", min: 0.08, max: 0.32, step: 0.04, usual: 0.2 }, { id: "melts", name: "Prints in", says: "the plastic it has to melt", pick: { pla: "PLA, stiff and easy", petg: "PETG, tougher", abs: "ABS, for hot places" }, usual: "petg" }];
/** Every number the printer's shape hangs on. */
export function printerSums(v: Set, cap = 1e9) {
  const B = num(v, "bed"), H = num(v, "high"), melt = MELTS[v.melts as keyof typeof MELTS], P = B + 15, wide = 0.45, ask = num(v, "speed"), layer = num(v, "layer"), hot = wide * layer * ask > 11 ? 24 : 11, speed = Math.min(ask, hot / (wide * layer), cap), two = B > 260;
  // Bed: heater plate, carrier and steel sheet, plus something printed on it.
  const plateKg = (P / 1000) ** 2 * (0.003 * 2700 + 0.0012 * 7850), bedKg = plateKg + (P / 1000) ** 2 * 0.004 * 2700 * 0.45 + 0.054 * (two ? 4 : 2) + 0.35, heat = plateKg * 780, warm = melt.bed - 20, loss = 9 * 1.3 * (P / 1000) ** 2 * warm, takes = (w: number) => (w > loss ? (-((heat * warm) / loss) * Math.log(1 - loss / w)) / 60 : 1e9), /* One supply for everything if the bed still warms up in ten minutes on what the rest leaves it. If not, the bed gets one to itself. */ apart = takes(SEALED - REST) > 10, watts = Math.min(apart ? SEALED : SEALED - REST, (heat * warm) / 300 + loss), mins = takes(watts);
  const a = Math.max(1500, speed ** 2 / 8), bedM = STEPPERS.slice(0, 2).find((m) => tug(m, speed) > bedKg * (a / 1000) + 3) ?? STEPPERS[1], swing = ((give(bedM, B + 145) * 5e-5) / bedKg) * 1000, accel = Math.min(a, swing, ((tug(bedM, speed) - 3) / bedKg) * 1000); // the bed hangs on its belt like a weight on a spring, and may stretch it a twentieth of a millimetre
  const yb = B / 2 + 58, xf = B + 30, xr = -Math.max(B / 2 + 95, 182), xu = -95, xb = -46, z0 = 87.2, zb = 48, zt = z0 + H + 88;
  return { B, H, P, melt, ask, layer, wide, hot, speed, two, bedKg, warm, watts, loss, mins, apart, accel, soft: accel === swing, bedM, yb, xf, xr, xu, xb, z0, zb, zt };
}
/** Motor, belt and load as one spring, rung as little as a real belt rings. The engine's own step adds some of the damping, so only the rest is asked for. */
export function axisDrive(m: Step, long: number, kg: number, speed: number) { const kp = give(m, long), kd = Math.max(5, 2 * 0.12 * Math.sqrt(kp * kg) - kp * 0.001); return { mode: "angle" as const, kp, kd, max: tug(m, speed), top: (corner(m) * 40 * 4) / 1000 }; }
/** On the workbench if it fits, which is 900 mm deep, and on the floor if it doesn't. Returns where it stands, in metres. */
export const stand = (k: Kit, wide: number): V2 => { const y = Math.max(wide, k.has("housing") ? 2 * (k.gear.box as Walls).y : 0), home: V2 = y > 880 ? [-1.2, -1.9] : [0, 0]; if (y > 880) { k.places = ["flat"]; k.log("Where it stands", "The floor, or a bench of its own", `It's ${Math.round(y)} mm deep and an ordinary workbench is 900`); } k.start = () => ({ at: [home[0], home[1], 0], held: true }); return home; };
/** A small camera looking back at the work: on a post at the front corner or, since a door would swing into that, on an arm from the corner of the enclosure. */
export function mast(k: Kit, at: [number, number], from: number, to: number) {
  const g = k.has("housing") ? (k.gear.box as Walls) : null, z = to + 16, [x, y] = g ? [g.x[1] - 14, at[1]] : at, /* the camera's box is screwed to this */ shell = box(6, 40, 62, [5, 0, z - 3], 2), far = g ? g.y - 20 - y : 0;
  k.m.made(0, g ? "camera-arm" : "camera-post", g ? "Camera arm" : "Camera post", g ? join(shell, box(14, far - 19, 26, [4, (far + 19) / 2, z], 0), box(18, 4, 64, [4, far - 2, z], 0)) : join(rod(6, z - 30 - from, "z", [4, 0, (from + z - 30) / 2]), shell, box(24, 24, 5, [0, 0, from + 2.5], 5)), "petg", { at: [x, y, 0], color: k.o.color, fill: 0.5 }); if (g) bolts(k, 0, "camera", [-22, 22].map((d): [Vec, Axis] => [[x + 4, y + far - 6, z + d], "y"]));
  k.step("Put the camera up", `Screw the ${g ? "arm to the corner of the enclosure" : "post to its corner"} and the camera's box to that, looking back at the work. Lead its ribbon down to the electronics box and keep it clear of anything that moves.`, [...(g ? ["camera-arm", "bolts-camera"] : ["camera-post"]), "camera-box", "cam-pi"], 53);
  k.faces.eye = { link: 0, at: [x + 5, y, z], size: [6, 40, 62] };
}
// ---- milling machine ----
/** Force on one tooth, N for each mm of depth, against chip thickness in mm. MDF is measured (Goli and others, Materials 2018); aluminium is Kienzle's law with a nominal 700 N/mm²; acrylic is nominal. */
export const CUTS = {
  wood: { name: "wood", of: "pine board", color: "#e3c08c", groove: "#80542a", thick: 18, rho: 480, cutter: 3.175, teeth: 2, ap: 1.5, chip: 0.06, sag: 0.1, tooth: (h: number) => 31.44 * h + 3.36 },
  plastic: { name: "plastic", of: "acrylic sheet", color: "#f4f6f4", groove: "#8b9a9c", thick: 8, rho: 1190, cutter: 3.175, teeth: 1, ap: 1, chip: 0.08, sag: 0.08, tooth: (h: number) => 90 * h + 3 },
  aluminium: { name: "aluminium", of: "aluminium plate", color: "#cfd3d5", groove: "#5d6265", thick: 6, rho: 2700, cutter: 3.175, teeth: 1, ap: 0.4, chip: 0.025, sag: 0.07, tooth: (h: number) => 700 * h ** 0.75 },
} as const;
/** A full-width slot: average push sideways and back along the cut, the peak on a tooth, and the power. Chip thickness is the feed per tooth times the sine of the angle turned, and the teeth share the half turn they spend in the work. Feed in mm/min, speed in turns a minute. */
export function cutting(c: { cutter: number; teeth: number; ap: number; tooth(h: number): number }, feed: number, rpm: number) {
  const fz = feed / (rpm * c.teeth), n = 60; let side = 0, all = 0; for (let i = 0; i < n; i++) { const a = ((i + 0.5) * Math.PI) / n, f = c.tooth(fz * Math.sin(a)); side += (f * Math.sin(a) * Math.PI) / n; all += (f * Math.PI) / n; }
  const share = (c.teeth * c.ap) / (2 * Math.PI); return { fz, side: share * side, back: 0.4 * share * side, peak: c.ap * c.tooth(fz), watts: (share * all * Math.PI * c.cutter * rpm) / 60 / 1000 };
}
export const SPIN = 12000, SCREWS = [{ id: "t8", name: "T8 lead screw, 8 mm a turn", lead: 8, good: 0.35, root: 6.2 }, { id: "ball", name: "16 mm ball screw, 5 mm a turn", lead: 5, good: 0.9, root: 13.5 }] as const;
export const MILL: Slot[] = [{ id: "long", name: "Cuts, length", unit: "mm", says: "front to back", min: 150, max: 1000, step: 10, usual: 400 }, { id: "wide", name: "Cuts, width", unit: "mm", says: "left to right", min: 150, max: 800, step: 10, usual: 300 }, { id: "deep", name: "Height", unit: "mm", says: "how far the tool goes up and down", min: 40, max: 120, step: 5, usual: 70 }, { id: "feed", name: "Cutting speed", unit: "mm/min", says: "how fast the tool moves through the work", min: 100, max: 3000, step: 50, usual: 1200 }, { id: "cuts", name: "Cuts", says: "the hardest thing it has to cut", pick: { wood: "wood and MDF", plastic: "plastic", aluminium: "aluminium" }, usual: "wood" }];
export function millSums(v: Set, rpm = SPIN, teeth?: number) {
  const L = num(v, "long"), W = num(v, "wide"), D = num(v, "deep"), stuff = CUTS[v.cuts as keyof typeof CUTS], c = { ...stuff, teeth: teeth ?? stuff.teeth }, feed = Math.min(num(v, "feed"), c.chip * c.teeth * rpm), cut = cutting(c, feed, rpm), design = Math.max(40, 3 * cut.peak), need = design + 25, xf = L / 2 + 45, xr = -(L / 2 + 160);
  // The smallest motor and screw that push hard enough. Aluminium starts with ball screws, because slack in a plain nut lets the cutter grab.
  const ways = SCREWS.flatMap((s) => STEPPERS.map((m) => ({ s, m }))).filter((x) => (x.s.id === "ball" ? x.m.n === 23 : true) && (v.cuts === "aluminium" ? x.s.id === "ball" : true)), long = xf - xr, quick = (s: (typeof SCREWS)[number]) => Math.min(50, (0.7 * ((0.8 * 18.9 * s.root) / long ** 2) * 1e7 * s.lead) / 60), pick = ways.find((x) => shove(x.m, quick(x.s), x.s.lead, x.s.good) > need) ?? ways.at(-1)!, /* the spindle has to pass the nut blocks at the ends of the bridge with 2 mm to spare, and a ball nut is fat */ yb = W / 2 + (pick.s.id === "ball" ? 50 : 42);
  return { L, W, D, c, rpm, feed, cut, design, need, yb, xf, xr, long, ...pick, rapid: quick(pick.s), ca: Math.max(118, D + 41), bed: 73 };
}
// ---- pen plotter ----
export const PAPER = { A5: [148, 210], A4: [210, 297], A3: [297, 420] } as const;
export const PLOTTER: Slot[] = [{ id: "paper", name: "Paper", says: "biggest sheet it can draw on", pick: { A5: "A5, a postcard or two", A4: "A4, an ordinary sheet", A3: "A3, a small poster" }, usual: "A4" }, { id: "speed", name: "Drawing speed", unit: "mm/s", says: "how fast the pen moves on the paper", min: 20, max: 250, step: 10, usual: 100 }];
// ---- a box round it ----
/** Where the walls go: the back and front, half the width, the height, and the straps that hold the machine. `low` is the top of the electronics box and `half` is half its width: it sticks out under the door. */
export type Walls = { x: [number, number]; y: number; z: number; low: number; half: number; why: string; tie: { y: number; /** How high the slot is that they bolt into. */ z: number; x: [number, number] } };
export const bedmachine: Recipe = (a, has) => {
  const front = ["screen", "buttons", "dial", "gamepad"].some((x) => has(x as Extra)), feedIn = (o: Partial<Block>, sockets: number, switches: number, heavy = "none") => b("inlet", { switches, sockets, heavy }, { on: "case", side: "right", ...o }), boxed = has("enclosure") ? [b("housing", {}, { on: "body" })] : [];
  if (a.way === "mill") {
    const v = tuned(a, "body", MILL, /\balu|metal|brass|\bpcb/i.test(a.ask) ? { cuts: "aluminium" } : /acrylic|plastic/i.test(a.ask) ? { cuts: "plastic" } : {}), p = millSums(v);
    return { root: "mill", body: v, plug: true, lives: "inside", done: a.extras, blocks: [b("case", { shape: "box", long: 76, wide: Math.round(2 * p.yb + 64), tall: 84 }, { on: "body", side: "front" }), b("stop", {}, { on: "case", side: "front", ...(a.extras.filter((x) => FACES[x] === "front" && x !== "camera" && x !== "lights").length > 3 ? {} : { at: [has("gamepad") ? -0.5 : -0.92, 0] as [number, number] }) }), feedIn({}, 2, 0, "spindle"), b("casefan", {}, { on: "case", side: "left" }), ...(front ? [] : [b("buttons", { n: 2 }, { on: "case", side: "front", at: [0.9, 0] })]), ...extrasOn(a, { ...BENCHED, enclosure: "has", gamepad: { at: [0, 0] }, camera: { on: "eye", side: "back" }, lights: { on: "beam", side: "front" } }), ...boxed] };
  }
  if (a.way === "plotter") {
    const v = tuned(a, "plotter", PLOTTER, { paper: /\ba3\b|poster/i.test(a.ask) ? "A3" : /\ba5\b|postcard/i.test(a.ask) ? "A5" : "A4" }), [S, T] = PAPER[v.paper as keyof typeof PAPER], keys = has("keyboard") ? 108 : 0, panel = has("screen") || has("face") ? 74 : 0, strip = keys + panel, L = S + 134 + strip, show = { side: "top", at: [0.7, -(L / 2 - keys - 48) / (L / 2 - 33)] } as Partial<Block>;
    return { body: { shape: "box", long: L, wide: Math.max(T + 112, keys ? 282 : 0), tall: 46, of: "ply" }, plug: true, lives: "inside", done: a.extras, blocks: [b("plotter", v, { on: "body" }), feedIn({ on: "body", side: "back", at: [0.8, 0] }, 1, 0), ...(front || has("face") ? [] : [b("buttons", { n: 2 }, { on: "body", side: "front", at: [0.86, 0] })]), ...extrasOn(a, { camera: { on: "eye", side: "back" }, ...BENCHED, gamepad: null, lights: { on: "bridge", side: "bottom", spin: 90 }, screen: show, face: show, keyboard: { side: "top", at: [0, -(L / 2 - 60) / (L / 2 - 47)] }, enclosure: null }, "body")] };
  }
  const v = tuned(a, "body", PRINTER, /\babs\b/i.test(a.ask) ? { melts: "abs" } : {}), p = printerSums(v), Wc = 2 * p.yb + 20, /* a Linux board for the camera adds 3 W to a shut box, and mustn't pass 75 °C */ warm = (["camera", "ai", "computer"] as Extra[]).some(has);
  return { root: "printer", body: v, plug: true, lives: "inside", done: a.extras, blocks: [b("case", { shape: "box", long: warm ? 76 : 64, wide: Wc, tall: 84 }, { on: "body", side: "front" }), feedIn({}, p.apart ? 2 : 1, 2, "bed"), ...(warm ? [b("casefan", {}, { on: "case", side: "left" })] : []), ...(front ? [] : [b("dial", {}, { on: "case", side: "front", at: [(Wc / 2 - 78) / ((Wc - 28) / 2), 0] }), b("buttons", { n: 2 }, { on: "case", side: "front", at: [(Wc / 2 - 34) / ((Wc - 40) / 2), 0] })]), ...extrasOn(a, { ...BENCHED, gamepad: null, enclosure: "has", camera: { on: "eye", side: "back" }, lights: { on: "bar", side: "front" } }), ...boxed] };
};
