// Parts for drones of every size, from a palm-sized one to a cargo lifter: motors, arm power units, batteries, cameras and what they carry.
// Numbers marked † come from a maker's or seller's page, read in December 2026. The rest are typical for that size of part, so check yours.
import type { Vec } from "../sim/engine";
import { bit, board, metal, part, propeller, seeing, type Bought, type Brushless } from "./shelf";
import { ball, box, cone, cut, disc, hull, join, plate, put, rod, tube, type Solid } from "./solid";

const K = "#1b1c1e", S = "#c9ccce", GREY = "#4a4d50", GLASS = "#16233f", TAN = "#e9e4d4";

// ---- motors for slow, quiet propellers ----
/** The racing motors on the main shelf spin fast. These are wound for bigger propellers turning slowly, which is where long flights come from. */
export const CALM: Brushless[] = [
  { id: "1204", name: "1204 motor, 5500 KV", kv: 5500, ohm: 0.2, i0: 0.35, imax: 7, g: 5.2, d: 15.5, h: 11, cells: [2, 2], prop: [2.5, 3.2], price: 13, hole: 9 },
  { id: "1404c", name: "1404 motor, 3800 KV", kv: 3800, ohm: 0.16, i0: 0.6, imax: 12, g: 9.5, d: 18.5, h: 13.5, cells: [4, 4], prop: [2.5, 3.5], price: 15, hole: 9 },
  { id: "1503", name: "1503 motor, 2000 KV", kv: 2000, ohm: 0.3, i0: 0.2, imax: 6, g: 6.2, d: 18.6, h: 10.5, cells: [2, 2], prop: [5.5, 6.5], price: 14, hole: 12 },
  { id: "2206", name: "2206 motor, 900 KV", kv: 900, ohm: 0.14, i0: 0.35, imax: 14, g: 25, d: 27.5, h: 16, cells: [4, 4], prop: [8, 9.5], price: 22, hole: 16 },
  { id: "2810", name: "2810 motor, 700 KV", kv: 700, ohm: 0.1, i0: 0.4, imax: 20, g: 41, d: 33.5, h: 19, cells: [4, 4], prop: [10, 12], price: 30, hole: 19 },
];

// ---- arm power units: motor, speed controller and folding propeller, sold as one piece that clamps on the end of a tube ----
export type Unit = { id: string; name: string; inches: number; pitch: number; kv: number; ohm: number; i0: number; imax: number; /** Grams, with its propeller. */ g: number; blade: number; /** Outside of the arm it clamps to, mm. */ tube: number; cells: number; d: number; h: number; /** Kilograms its maker says to hang on each one, and the most it can pull. */ rated: number; most: number; price: number };
export const UNITS: Unit[] = [
  { id: "x4", name: "16 inch arm power unit", inches: 16, pitch: 5.5, kv: 330, ohm: 0.09, i0: 0.7, imax: 25, g: 268, blade: 32, tube: 25, cells: 6, d: 45, h: 30, rated: 1.5, most: 3.3, price: 145 }, // † the motor is T-Motor's MN4014, 171 g. The mount, controller and propeller are typical
  { id: "x6", name: "24 inch arm power unit", inches: 24, pitch: 8, kv: 150, ohm: 0.045, i0: 0.8, imax: 60, g: 748, blade: 110, tube: 30, cells: 12, d: 72, h: 34, rated: 6, most: 12, price: 190 }, // † Hobbywing X6 Plus G2: weight, tube, load and cells
  { id: "x9", name: "34 inch arm power unit", inches: 34, pitch: 11, kv: 110, ohm: 0.03, i0: 1.2, imax: 120, g: 1524, blade: 278, tube: 40, cells: 12, d: 104, h: 42, rated: 11, most: 22, price: 290 }, // † Hobbywing X9
  { id: "x9l", name: "43 inch arm power unit", inches: 43, pitch: 14, kv: 85, ohm: 0.028, i0: 1.3, imax: 120, g: 1852, blade: 420, tube: 45, cells: 14, d: 112, h: 44, rated: 14, most: 28, price: 340 }, // † Hobbywing X9 Plus G2L: weight, tube, load and cells
  { id: "x11", name: "48 inch arm power unit", inches: 48, pitch: 17.5, kv: 60, ohm: 0.022, i0: 1.6, imax: 150, g: 2800, blade: 520, tube: 50, cells: 18, d: 124, h: 48, rated: 22, most: 44, price: 480 }, // † Hobbywing X11 Max
  { id: "x13", name: "56 inch arm power unit", inches: 56, pitch: 20, kv: 45, ohm: 0.018, i0: 2, imax: 200, g: 4185, blade: 800, tube: 50, cells: 18, d: 148, h: 56, rated: 27, most: 60, price: 650 }, // † Hobbywing X13 G2
  { id: "x15", name: "63 inch arm power unit", inches: 63, pitch: 24, kv: 45, ohm: 0.012, i0: 2.4, imax: 300, g: 5908, blade: 1100, tube: 60, cells: 18, d: 168, h: 62, rated: 37.5, most: 72, price: 880 }, // † Hobbywing X15
];
/** The clamp and motor of one, with the tube running out along +x and ending under the motor. The middle of the tube is at z = 0. `flip` hangs it underneath, for the lower one of a pair. */
export const unit = (u: Unit, flip = false): Bought => { const r = u.tube / 2, R = u.d / 2, s = flip ? -1 : 1, top = r + 5, at = (z: number): Vec => [0, 0, s * z]; return part("motor-" + u.id + (flip ? "-under" : ""), `${u.name}${flip ? ", lower" : ""}`, (u.g - u.blade) / 1000, u.price * 0.82, [
  bit(cut(join(rod(R * 0.82, 5, "z", at(r + 2.5)), box(R * 1.5, u.tube + 10, r + 5, [-R * 0.55, 0, (s * (r + 5)) / 2], 4)), rod(r + 0.2, R * 5, "x")), GREY, "metal"), metal(rod(R * 0.94, u.h * 0.3, "z", at(top + u.h * 0.15)), "#9a7a4a"), metal(cut(rod(R, u.h * 0.7, "z", at(top + u.h * 0.65)), ...[0, 60, 120, 180, 240, 300].map((a) => rod(R * 0.13, 8, "z", [R * 0.6 * Math.cos((a * Math.PI) / 180), R * 0.6 * Math.sin((a * Math.PI) / 180), s * (top + u.h)]))), K)],
  { size: `⌀${u.d} × ${u.h} mm motor, for a ${u.tube} mm tube`, search: `${u.inches} inch integrated propulsion system ${u.cells}S`, note: "Motor, speed controller and folding propeller come as one unit. Buy half of them turning each way", fix: "its own clamp on the tube" }); };
/** How far the propeller sits above the middle of the tube. */
export const unitTop = (u: Pick<Unit, "tube" | "h">) => u.tube / 2 + 5 + u.h + 6;
/** Its folding propeller, already counted in the unit's price and weight as sold. */
export const unitProp = (u: Unit, dir: number, color: string): Bought => ({ ...propeller(u.inches * 0.0254, u.pitch * 0.0254, 2, dir, color, true), kg: u.blade / 1000, price: u.price * 0.18, search: `${u.inches} inch folding propeller`, note: "Folds. It comes with the arm power unit" });
/** A thin folding propeller for a small camera drone: about half the weight of a racing one. */
export const foldProp = (d: number, pitch: number, blades: number, dir: number, color: string): Bought => { const p = propeller(d, pitch, blades, dir, color, true); return { ...p, kg: p.kg * (blades === 2 ? 0.42 : 0.8) }; };

// ---- batteries ----
export type Chem = "pouch" | "round" | "solid" | "farm";
/** What each kind holds and gives: watt-hours a kilogram, amps for each amp-hour for a few seconds and all day, and its resistance (ohms times amp-hours, a cell). */
export const CHEMS: Record<Chem, { name: string; whkg: number; burst: number; steady: number; ohm: number; volts: number; usd: number }> = {
  pouch: { name: "high-energy pouch pack", whkg: 250, burst: 10, steady: 6, ohm: 0.018, volts: 3.65, usd: 2.6 }, // † a small camera drone's pack holds 248 to 287
  round: { name: "21700 cell pack", whkg: 218, burst: 8.9, steady: 6, ohm: 0.045, volts: 3.6, usd: 1.1 },
  solid: { name: "semi-solid pack", whkg: 272, burst: 3.5, steady: 1.5, ohm: 0.03, volts: 3.7, usd: 1.43 }, // † Tattu Neo Compact 12S 26 Ah
  farm: { name: "fast-charging smart pack", whkg: 160, burst: 32, steady: 14, ohm: 0.012, volts: 3.7, usd: 0.5 }, // † weight between Tattu's 14S 22 Ah (177) and DJI's 14S 41 Ah (145). Its amps are worked back from DJI's T100, which hovers and climbs with 177 kg in the air on one 41 Ah pack
};
/** Sizes they're sold in, amp-hours. */
const SIZES: Record<Chem, (cells: number) => number[]> = { pouch: (c) => (c <= 2 ? [1.3, 1.6, 1.85, 2.15, 2.45, 2.8, 3.1, 3.85, 4.7] : [1.5, 2.15, 3, 3.6, 4.3, 5.2, 6.7, 8]), round: () => [4.8, 9.6, 14.4, 19.2, 24, 28.8, 33.6, 38.4], solid: () => [16, 22, 26, 30, 33], farm: () => [12, 16, 22, 30, 41] };
export type Pack = { chem: Chem; cells: number; /** Of one pack. */ ah: number; count: number; kg: number; wh: number; burst: number; steady: number; ohm: number };
/** Every battery worth trying at this voltage, lightest first. */
export const packs = (cells: number, chems: Chem[], most = 1): Pack[] => chems.flatMap((chem) => SIZES[chem](cells).flatMap((ah) => Array.from({ length: most }, (_, i): Pack => { const c = CHEMS[chem], n = i + 1, wh = cells * c.volts * ah * n; return { chem, cells, ah, count: n, wh, kg: wh / c.whkg, burst: ah * n * c.burst, steady: ah * n * c.steady, ohm: (cells * c.ohm) / (ah * n) + 0.003 }; }))).sort((a, b) => a.kg - b.kg);
const r1 = (v: number) => Math.round(v * 10) / 10;
export function packPart(p: Pack, tint: string): Bought {
  const c = CHEMS[p.chem], g = (p.kg / p.count) * 1000, name = `${p.cells}S ${p.ah < 12 ? `${Math.round(p.ah * 1000)} mAh` : `${r1(p.ah)} Ah`} ${c.name}`, price = 12 + (p.wh / p.count) * c.usd, type = `lipo-${p.chem}-${p.cells}s${Math.round(p.ah * 1000)}`; let size: Vec;
  if (p.chem === "round") { const n = p.cells * Math.round(p.ah / 4.8), ends = n <= 6 ? 1 : n <= 24 ? 2 : 3, per = Math.ceil(n / ends), high = per <= 6 ? 2 : per <= 12 ? 3 : 4; size = [ends * 71 + 6, r1(Math.ceil(per / high) * 21.8 + 6), r1(high * 21.8 + 5)]; }
  else { const v = (g / (p.chem === "pouch" ? 2.15 : p.chem === "farm" ? 1.75 : 1.9)) * 1000, shape = p.chem === "pouch" ? [1.95, 1, p.cells <= 2 ? 0.5 : 0.72] : p.chem === "solid" ? [2.33, 1.58, 1] : [1.62, 1, 1.5], k = Math.cbrt(v / (shape[0] * shape[1] * shape[2])); size = shape.map((x) => r1(x * k)) as Vec; }
  const [l, w, h] = size, r = Math.min(8, h * 0.18); return part(type, name, g / 1000, price, [bit(box(l, w, h, [0, 0, 0], r), tint), bit(box(l * 0.34, w * 1.004, h * 0.4, [l * 0.12, 0, 0]), TAN), ...(p.chem === "farm" ? [bit(hull(box(l * 0.5, 14, 8, [0, 0, h / 2 + 3], 3), box(l * 0.36, 14, 4, [0, 0, h / 2 + 18], 2)), K)] : [])], { size: `${size.map(Math.round).join(" × ")} mm`, search: `${p.cells}S ${Math.round(p.ah * 1000)}mAh ${p.chem === "solid" ? "semi solid state " : p.chem === "farm" ? "agricultural drone smart " : p.chem === "round" ? "21700 li-ion " : "high voltage camera drone "}battery`,
    note: p.chem === "pouch" ? "Sold as spares for camera drones this size. Some only wake for their own drone, so check before you buy" : p.chem === "round" ? "Buy it ready made. Don't solder bare cells" : "Charge it on its own charger, outdoors or in a fireproof room, with somebody there" });
}

// ---- cameras ----
export type Eye = { name: string; says: string; g: number; watts: number; /** Across the turning part, mm. */ ball: number; axes: 1 | 2 | 3; price: number; lenses: number; /** You can't buy one this light by itself. */ rare?: boolean };
/** By what they're for. Weights are typical for the class: gimbal, camera and damping, without the radio link. */
export const EYES: Record<string, Eye> = {
  "cam-half": { name: "1/2-inch camera on a tilting mount, 4K at 60", says: "a small 1/2-inch camera, 4K", g: 12, watts: 2.5, ball: 20, axes: 1, price: 95, lenses: 1 },
  "cam-wide": { name: "First-person camera, 1/1.3-inch, 155° wide, 4K at 60", says: "a wide first-person camera, 4K at 60, for goggles", g: 30, watts: 6, ball: 27, axes: 1, price: 230, lenses: 1 },
  "cam-round": { name: "Two back-to-back 1/1.1-inch cameras, 8K all round", says: "two cameras back to back that see everything, 8K", g: 72, watts: 9, ball: 42, axes: 1, price: 420, lenses: 2 },
  "cam-three": { name: "1/1.3-inch 48 MP camera on a 3-axis gimbal", says: "a 1/1.3-inch 48 MP camera, held still on three axes", g: 36, watts: 4, ball: 32, axes: 3, price: 260, lenses: 1, rare: true },
  "cam-inch": { name: "1-inch 50 MP camera on a 3-axis gimbal", says: "a 1-inch 50 MP camera, held still on three axes", g: 44, watts: 5, ball: 38, axes: 3, price: 480, lenses: 1, rare: true },
  "cam-twin": { name: "1-inch and 70 mm twin camera on a 3-axis gimbal", says: "a 1-inch wide camera and a 70 mm one side by side", g: 105, watts: 7, ball: 50, axes: 3, price: 750, lenses: 2, rare: true },
  "cam-trio": { name: "4/3 100 MP, 70 mm and 168 mm cameras on a 3-axis gimbal", says: "a 4/3 100 MP camera with 70 and 168 mm ones beside it", g: 180, watts: 9, ball: 62, axes: 3, price: 1500, lenses: 3, rare: true },
  "cam-map": { name: "4/3 survey camera with a mechanical shutter, 3-axis gimbal", says: "a survey camera with a mechanical shutter, for maps", g: 210, watts: 9, ball: 64, axes: 3, price: 1700, lenses: 3 },
  "cam-heat": { name: "Thermal, wide and zoom cameras with a laser rangefinder, 3-axis gimbal", says: "a thermal camera with zoom and a laser rangefinder", g: 240, watts: 12, ball: 68, axes: 3, price: 3200, lenses: 4 },
  "cam-cine": { name: "Full-frame 8K cinema camera with a changeable lens, 3-axis gimbal", says: "a full-frame 8K cinema camera with changeable lenses", g: 760, watts: 28, ball: 112, axes: 3, price: 6500, lenses: 1 },
};
/** How much each takes in, across and up and down, degrees, where it isn't the usual 24 mm view. A very wide one is drawn straight-edged, which can only go so far. */
const SEES: Record<string, [number, number]> = { "cam-half": [82, 52], "cam-wide": [118, 86], "cam-round": [120, 90] };
/** Its turning part is centred on the origin and looks along +x. `back` is how far behind that its mounting face is. */
export const eyeBack = (e: Eye) => e.ball * 0.5 + (e.axes === 3 ? e.ball * 0.22 + 7 : 5);
export function eyePart(id: string, up = false): Bought {
  const e = EYES[id], b = e.ball, r = b / 2, back = eyeBack(e), look = (n: number, i: number): [number, number, number] => (n === 1 ? [0, 0, r * 0.52] : n === 2 ? [0, (i ? -1 : 1) * r * 0.42, r * 0.36] : n === 3 ? [[0, r * 0.42, r * 0.38], [r * 0.4, -r * 0.45, r * 0.26], [-r * 0.4, -r * 0.45, r * 0.26]][i] as [number, number, number] : [i & 1 ? r * 0.38 : -r * 0.38, i & 2 ? r * 0.38 : -r * 0.38, r * 0.27]);
  const glass = Array.from({ length: e.lenses }, (_, i) => look(e.lenses, i)), round = id === "cam-round", cine = id === "cam-cine", head: Solid = round ? box(b * 0.5, b, b * 0.8, [0, 0, 0], 6) : cine ? box(b * 0.8, b * 0.78, b * 0.72, [-b * 0.05, 0, 0], 8) : box(b * 0.86, b * 0.96, b * 0.86, [0, 0, 0], b * 0.22), front = round ? b * 0.25 : cine ? b * 0.35 : b * 0.43;
  const lens = round ? [1, -1].map((s): Solid => ({ k: "ball", r: r * 0.5, at: [s * front, 0, 0], squash: [0.55, 1, 1] })) : glass.map(([z, y, q]) => rod(q, cine ? b * 0.4 : 2, "x", [front + (cine ? b * 0.18 : 0.6), y, z])), pane = round ? [] : glass.map(([z, y, q]) => rod(q * 0.72, 1, "x", [front + (cine ? b * 0.38 : 1.6) + 0.4, y, z]));
  // A three-axis gimbal is a cage round the camera and a stalk to the mount. A tilting one is a fork.
  const arm: Solid = e.axes === 3 ? join(box(b * 0.24, b * 0.16, b * 0.3, [0, r + b * 0.07, 0], 2), box(back - 3 + b * 0.12, b * 0.12, b * 0.2, [-(back - 3 - b * 0.12) / 2, r + b * 0.09, 0], 1.5), box(b * 0.16, r + b * 0.15, b * 0.24, [-back + 3 + b * 0.08, (r + b * 0.15) / 2, 0], 1.5), rod(b * 0.17, 7, "x", [-back + 4, 0, 0])) : join(...[1, -1].map((s) => box(back + 2, 2.2, r * 0.7, [-back / 2 + 1, s * (r + 1.3), 0], 0.8)), box(2.4, b + 4.8, r * 0.8, [-back + 1.4, 0, 0]));
  const s: Solid[] = [head, ...lens]; void up; const [z0, y0] = glass[0], sees = SEES[id] ?? [74, 53], three = e.axes === 3; return seeing(part(id, e.name, e.g / 1000, e.price, [bit(join(...s), K), bit(arm, GREY, "metal"), ...(pane.length ? [bit(join(...pane), GLASS, "glass")] : []), bit(box(1.6, b * 0.62, b * 0.62, [-back + 0.8, 0, 0], 3), GREY)], { size: `${Math.round(b)} mm across`, search: e.name.replace(/,.*/, ""), note: e.rare ? "Drone makers build these for themselves. This is the weight of that class, so the nearest you can buy will be heavier" : "Weight typical for the class. Check the one you buy", fix: "four small screws through its rubber dampers" }), ...sees, round ? [front + r * 0.3, 0, 0] : [front + (cine ? b * 0.38 : 1.6) + 1.2, y0, z0], round ? {} : { gimbal: { tilt: three ? [-90, 35] : [-90, 30], pan: three ? [-30, 30] : [0, 0], level: three, head: [0, 2], arm: three ? [1] : [], back: three ? back - 4 : 0 } });
}

// ---- radio, brains and eyes for not hitting things ----
export const AIR = {
  /** Flight controller and four speed controllers on one small board. */
  aio: (amps: number) => board(`fc-aio-${amps}`, `Flight controller with four ${amps} A speed controllers on one board`, [33, 33, 6], amps > 15 ? 11 : amps > 12 ? 7 : 5.5, amps > 15 ? 70 : 52, { tint: "#23221f", chips: [[0, 0, 9, 9, 1.2], [-9, 9, 6, 6, 1], [9, -9, 6, 6, 1]] }),
  gps: () => part("gps-mini", "Small GPS and compass, 18 mm", 0.005, 18, [bit(box(18, 18, 4, [0, 0, 0], 1), "#1f7a4d"), bit(box(15.5, 15.5, 3, [0, 0, 3.4], 1), TAN)], { size: "18 × 18 × 9 mm" }),
  link: (big: boolean) => board(big ? "video-link-long" : "video-link", big ? "Long-range digital video link, two aerials" : "Digital video link", big ? [46, 30, 8] : [28, 25, 5], big ? 26 : 5.5, big ? 190 : 85, { tint: "#2b2d30", chips: [[0, 0, big ? 20 : 14, big ? 20 : 14, 1.5, S]] }),
  /** The autopilot for anything big: three sensors of each kind, so one can fail. */
  pilot: () => part("fc-cube", "Flight controller with three of every sensor", 0.073, 330, [bit(box(94, 44, 17, [0, 0, 0], 3), K), bit(box(38, 38, 20, [6, 0, 18], 3), "#c93a2b")], { size: "94 × 44 × 37 mm" }),
  power: (volts: number, amps: number) => part(`power-${amps}`, `Power board for ${volts} V and ${amps} A, with a current sensor and a 5 V and 12 V supply`, 0.09 + amps * 0.0006, 60 + amps * 0.25, [bit(box(90, 70, 6, [0, 0, 0], 3), "#1f7a4d"), metal(box(60, 46, 14, [0, 0, 9], 2), "#2a2c2f")], { size: "90 × 70 × 22 mm" }),
  eyes: () => seeing(part("range-dot", "Small laser range sensor, 4 m", 0.0009, 12, [bit(box(1.6, 13, 18), "#23221f"), bit(box(1.2, 4.9, 2.5, [1.3, 0, 0]), GLASS, "glass")], { size: "18 × 13 mm" }), 45, 45, [2, 0, 0], { kind: "range", far: 4 }),
  hub: () => board("sense-hub", "Small board that gathers the range sensors", [21, 17.5, 1.2], 1.2, 6, { tint: "#23221f", chips: [[0, 0, 7, 7, 1]] }),
  /** Looks straight ahead, 8 m. */
  ahead: () => seeing(part("lidar-ahead", "Forward laser range finder, 8 m", 0.005, 25, [bit(box(13, 35, 21, [0, 0, 0], 1), K), bit(join(...[1, -1].map((s) => rod(6, 1.4, "x", [6.8, s * 9, 0]))), GLASS, "glass")], { size: "35 × 21 × 13 mm" }), 4, 4, [7.6, 0, 0], { kind: "range", far: 8 }),
  dome: () => seeing(part("lidar-round", "All-round 3D laser scanner, 40 m", 0.265, 750, [bit(rod(32.5, 30, "z", [0, 0, 15]), GREY, "metal"), bit(hull(rod(31, 6, "z", [0, 0, 33]), ball(14, [0, 0, 46])), "#101a2c", "glass")], { size: "65 × 65 × 60 mm" }), 360, 0, [0, 0, 44], { kind: "scan", far: 40 }),
  radar: () => seeing(part("radar", "Radar, 60 m, sees wires and works in dust and spray", 0.21, 380, [bit(box(26, 150, 62, [0, 0, 0], 8), K), bit(box(2, 130, 46, [13.6, 0, 0], 4), GREY)], { size: "150 × 62 × 26 mm" }), 80, 0, [15, 0, 0], { kind: "scan", far: 60 }),
  view: () => seeing(part("cam-pair", "Pair of cameras for judging distance", 0.018, 90, [bit(box(14, 72, 16, [0, 0, 0], 3), K), bit(join(...[1, -1].map((s) => rod(5, 1.6, "x", [7.6, s * 28, 0]))), GLASS, "glass")], { size: "72 × 16 × 14 mm" }), 90, 65, [8.6, 28, 0]),
  chute: (kg: number) => part(`parachute-${Math.ceil(kg / 10) * 10}`, `Parachute with its own trigger, for up to ${Math.ceil(kg / 10) * 10} kg`, 0.12 + kg * 0.014, 350 + kg * 11, [bit(rod(24 + Math.sqrt(kg) * 4.2, 60 + kg * 0.7, "z", [0, 0, (60 + kg * 0.7) / 2]), "#ff501d"), bit(rod(25 + Math.sqrt(kg) * 4.2, 5, "z", [0, 0, 60 + kg * 0.7]), K)], { size: `⌀${Math.round(48 + Math.sqrt(kg) * 8.4)} × ${Math.round(65 + kg * 0.7)} mm`, note: "It has to be the sort that fires by itself when the drone falls" }),
};

// ---- tube frames ----
/** The screws in an arm's clamps: their size, the radius of their hole and how far out from the middle of the tube they go. */
export const clampOf = (d: number) => { const [m, r] = d <= 30 ? [3, 1.7] : d <= 50 ? [4, 2.25] : [5, 2.75]; return { m, r, out: d / 2 + r + 1.8, w: d + r * 4 + 7.2, h: Math.max(d + 10, 40), l: Math.max(14, Math.round(d * 0.5)) }; };
/** Holds a tube between two plates, its middle at the origin and the tube along x. */
export const tubeClamp = (d: number): Bought => { const { m, r, out, w, h, l } = clampOf(d); return part(`arm-clamp-${d}`, `Clamp for a ${d} mm tube, aluminium`, (w * h - (Math.PI * d * d) / 4) * l * 2.7e-6 * 0.7, 6 + d * 0.22, [metal(cut(box(l, w, h, [0, 0, 0], 2), rod(d / 2 + 0.15, l + 4, "x"), ...[1, -1].flatMap((s) => [rod(r, h + 4, "z", [0, s * out, 0]), box(l + 2, w / 2 - d / 2, 1.2, [0, s * (d / 2 + (w / 2 - d / 2) / 2 + 0.1), 0])])), "#2a2c2f")], { size: `${l} × ${Math.round(w)} × ${h} mm`, fix: `two long M${m} screws through both plates` }); };
/** Where a leg meets the plate above it. The flange's top is at z = 0 and the leg goes down and outwards along y, `lean` degrees off straight. */
export const legSocket = (d: number, lean: number): Bought => { const l = d * 1.5, r = d / 2; return part(`leg-socket-${d}`, `Leg socket for a ${d} mm tube, aluminium`, 0.012 + d * d * 6e-5, 9 + d * 0.3, [metal(cut(join(box(d + 20, d + 20, 4, [0, 0, -2], 1.5), put(rod(r + 2.5, l, "z", [0, 0, -l / 2 - 1.5]), [0, 0, 0], [lean, 0, 0])), put(rod(r + 0.15, l * 3, "z", [0, 0, -l * 1.5 - 5]), [0, 0, 0], [lean, 0, 0]), box(d * 4, d * 4, 40, [0, 0, 20]), ...[1, -1].flatMap((a) => [1, -1].map((b) => rod(2.25, 40, "z", [a * (r + 5.5), b * (r + 5.5), 0])))), "#2a2c2f")], { size: `for ⌀${d} mm`, fix: "four M4 screws, and a cross screw through the leg" }); };
/** Holds a tube along y beside an upright one. The upright is on the origin and the other is `gap` in front of it. Its two jaws turn on each other, so the upright can lean `lean` degrees along y, as a splayed leg does. */
export const crossClamp = (d: number, d2: number, gap: number, lean = 0): Bought => { const back = -d / 2 - 5, mid = (gap + d / 2 - d2 / 2) / 2, front = gap + d2 / 2 + 5, jaw = (a: number, z: number) => box(z - a, d + 10, d2 + 10, [(a + z) / 2, 0, 0], 3); return part(`cross-clamp-${d}-${d2}`, `Cross clamp, ${d} mm to ${d2} mm tube`, 0.03 + d * 0.0012, 9, [bit(join(put(cut(jaw(back, mid), rod(d / 2 + 0.15, 90, "z")), [0, 0, 0], [lean, 0, 0]), rod(8, 2, "x", [mid, 0, 0]), cut(jaw(mid, front), rod(d2 / 2 + 0.15, 90, "y", [gap, 0, 0]))), K)], { size: `⌀${d} and ⌀${d2} mm`, note: "The kind whose two jaws turn on each other, so it can follow a leaning leg" }); };
/** A carbon tube, along x. */
export const carbonTube = (use: string, name: string, d: number, wall: number, len: number): Bought => { const kg = (Math.PI / 4) * (d * d - (d - wall * 2) ** 2) * len * 1.55e-6; return part(`carbon-${use}-${d}x${wall}`, `${name}, ${d} mm carbon tube with a ${wall} mm wall`, kg, 6 + (len / 1000) * (d * 1.6 + wall * 9), [bit(tube(d / 2, d / 2 - wall, len, "x"), "#1d1e20", "carbon")], { size: `⌀${d} × ${wall} mm wall, ${Math.round(len)} mm long`, search: `${d} mm × ${d - wall * 2} mm carbon fibre tube, wrapped`, fix: "saw it wet, with a mask on" }); };
/** Steps a fat arm down to the tube its power unit clamps on. The arm ends at x = 0 and the stub runs on for `out`. */
export const armEnd = (od: number, wall: number, d: number, out: number): Bought => { const into = od * 1.1, r = od / 2 - wall - 0.1; return part(`carbon-end-${od}-${d}`, `Arm end, ${od} mm down to ${d} mm`, (Math.PI * (r * r - (d / 2) ** 2) * into * 0.2 + Math.PI * ((d / 2) ** 2 - (d / 2 - 2) ** 2) * (into + out)) * 2.7e-6, 12 + od * 0.3, [metal(cut(join(rod(r, into, "x", [-into / 2, 0, 0]), rod(od / 2, 5, "x", [2.6, 0, 0]), rod(d / 2, out + into, "x", [(out - into) / 2, 0, 0])), rod(d / 2 - 2, 999, "x")), "#2a2c2f")], { size: `${od} to ${d} mm, ${Math.round(into + out)} mm long`, fix: "epoxy, and two cross screws" }); };
export const skidPad = (d: number): Bought => part(`pad-skid-${d}`, "Rubber foam sleeve for a landing skid", 0.004 + d * 0.0003, 2, [bit(tube(d / 2 + 5, d / 2, d * 2.4, "x"), "#23221f", "rubber")], { size: `for ⌀${d} mm, ${Math.round(d * 2.4)} mm long` });
/** The hinge halfway along a folding arm. The tube runs through along x. */
export const foldJoint = (d: number): Bought => { const l = d * 1.9, w = d + 12; return part(`fold-joint-${d}`, `Folding joint for a ${d} mm arm, aluminium, with a screw collar`, (Math.PI / 4) * (w * w - d * d) * l * 2.7e-6 * 0.62, 28 + d * 0.8, [metal(cut(join(rod(w / 2, l * 0.42, "x", [-l * 0.29, 0, 0]), rod(w / 2, l * 0.42, "x", [l * 0.29, 0, 0])), rod(d / 2 + 0.15, l * 2, "x")), "#2a2c2f"), bit(cut(rod(w / 2 + 2.5, l * 0.3, "x", [0, 0, 0], 20), rod(d / 2 + 0.15, l * 2, "x")), "#c93a2b", "metal")], { size: `for ⌀${d} mm`, fix: "epoxy and two cross screws in each half" }); };
/** Where one tube meets another at a right angle: the main one along x through the middle, the other up from it. */
export const teeJoint = (d: number, d2: number): Bought => part(`tee-${d}-${d2}`, `T-joint, ${d} mm to ${d2} mm tube`, 0.006 + d * d2 * 1.1e-5 * 2, 5, [bit(cut(join(rod(d / 2 + 3, d * 1.9, "x"), rod(d2 / 2 + 3, d2 * 1.5, "z", [0, 0, d / 2 + d2 * 0.75])), rod(d / 2 + 0.15, d * 4, "x"), rod(d2 / 2 + 0.15, d2 * 3, "z", [0, 0, d / 2 + 1 + d2 * 1.5])), K)], { size: `⌀${d} and ⌀${d2} mm`, fix: "a cross screw in each arm" });

// ---- things it carries ----
/** A moulded tank or hopper on four feet that bolt up to a plate. Its filler is high on one side, clear of the battery. The feet's tops are at z = h/2 + 8. */
export const tank = (litres: number, size: Vec, dry = false): Bought => { const [l, w, h] = size, wall = 2.2, feet = [1, -1].flatMap((a) => [1, -1].map((b): [number, number] => [a * l * 0.3, b * w * 0.28])), neck = Math.min(46, h * 0.17); return part(dry ? "hopper" : "tank", `${Math.round(litres)} litre ${dry ? "hopper" : "spray tank"} with a side filler and a level sensor`, 0.35 + litres * 0.036, 45 + litres * 2.2, [bit(cut(join(box(l, w, h, [0, 0, 0], Math.min(l, w) * 0.14), ...feet.map(([x, y]) => rod(13, 10, "z", [x, y, h / 2 + 3]))), box(l - wall * 2, w - wall * 2, h - wall * 2, [0, 0, 0], Math.min(l, w) * 0.13), ...feet.map(([x, y]) => rod(2.75, 9, "z", [x, y, h / 2 + 5]))), dry ? "#3a3d40" : TAN), bit(rod(neck, 13, "y", [l * 0.22, w / 2 + 6.6, h / 2 - neck - Math.min(l, w) * 0.15]), "#2f9e62")], { size: `${size.map(Math.round).join(" × ")} mm`, fix: "four M5 bolts through the lower plate" }); };
export const tankFeet = ([l, w]: Vec): [number, number][] => [1, -1].flatMap((a) => [1, -1].map((b): [number, number] => [a * l * 0.3, b * w * 0.28]));
export const pump = (lpm: number): Bought => part(`pump-${Math.round(lpm)}`, `Spray pump with flow meter, ${Math.round(lpm)} litres a minute`, 0.25 + lpm * 0.055, 60 + lpm * 9, [bit(box(70, 52, 46, [0, 0, 0], 5), K), metal(rod(20, 44, "x", [54, 0, 0]))], { size: "120 × 52 × 46 mm" });
/** A spinning disc that throws even droplets, hung under a motor. Its top is at z = 0. */
export const nozzle = (): Bought => part("nozzle-disc", "Spinning-disc spray nozzle with its motor", 0.19, 75, [bit(rod(17, 62, "z", [0, 0, -31]), K), bit(cone(44, 18, 14, "z", [0, 0, -68]), "#2f9e62")], { size: "⌀88 × 75 mm" });
export const spreader = (kg: number): Bought => part("spreader", "Spreading disc with its gate and motors", 1.4 + kg * 0.028, 260 + kg * 3, [bit(hull(box(150, 150, 20, [0, 0, -10], 12), rod(48, 10, "z", [0, 0, -72])), K), bit(rod(110, 26, "z", [0, 0, -94]), "#2f9e62")], { size: "⌀220 × 110 mm" });
export const winch = (kg: number): Bought => part(`winch-${Math.round(kg)}`, `Cargo winch, 20 m of line, up to ${Math.round(kg)} kg, with a release hook`, 0.9 + kg * 0.042, 220 + kg * 7, [bit(box(170, 130, 110, [0, 0, -55], 10), GREY, "metal"), bit(rod(46, 100, "y", [0, 0, -60]), "#c9a24a", "metal")], { size: "170 × 130 × 110 mm" });
/** Holds a load by a loop and lets go when it's told. Its top is at z = 0. */
export const release = (kg: number): Bought => part("release-hook", `Release hook, up to ${Math.ceil(kg)} kg`, 0.11 + kg * 0.006, 45 + kg * 4, [bit(box(64, 44, 34, [0, 0, -17], 4), GREY, "metal"), metal(join(box(8, 14, 22, [-9, 0, -44]), box(8, 14, 22, [9, 0, -44])), "#c93a2b")], { size: "64 × 44 × 55 mm" });
/** Four latches on a frame, for a box that drops off. */
export const latches = ([l, w]: Vec): Bought => { const L = Math.min(l, 320), W = Math.min(w, 300) - 30; return part("box-latch", "Latch frame for a cargo box", 0.35 + (L + W) * 0.0009, 120, [metal(join(...[1, -1].flatMap((s) => [box(L, 22, 14, [0, s * W / 2, -7]), box(22, W, 14, [s * (L / 2 - 11), 0, -7])])), "#2a2c2f")], { size: `${Math.round(L)} × ${Math.round(W + 22)} × 14 mm` }); };
export const cargoBox = (kg: number, size: Vec): Bought => { const [l, w, h] = size; return part("cargo-box", `Cargo box, ${Math.round((l * w * h) / 1e6)} litres, foam core`, 0.4 + kg * 0.04, 90 + kg * 3, [bit(cut(box(l, w, h, [0, 0, 0], 10), box(l - 24, w - 24, h - 24, [0, 0, 0], 4)), "#d8dadb"), bit(box(l * 0.5, 2, h * 0.2, [0, w / 2 + 1, 0]), "#c93a2b")], { size: `${size.map(Math.round).join(" × ")} mm` }); };
/** Two batteries side by side, bought and swapped as a pair. */
export const packBlock = (p: Pack, tint: string): Bought => { const one = packPart(p, tint); if (p.count < 2) return one; const size = one.bits[0].s.k === "box" ? one.bits[0].s.size : [100, 100, 100], w = (size as Vec)[1] + 4; return { ...one, type: one.type + "x2", name: `Two ${one.name}s, side by side`, kg: one.kg * 2, price: one.price * 2, bits: one.bits.flatMap((b) => [1, -1].map((k) => ({ ...b, s: put(b.s, [0, (k * w) / 2, 0]) }))) }; };
/** A quick-release plate that sensors slide into. */
export const mountRail = (): Bought => part("quick-mount", "Quick-release sensor mount with power and data", 0.16, 140, [metal(box(90, 70, 9, [0, 0, -4.5], 4), "#2a2c2f"), bit(rod(27, 12, "z", [0, 0, -14.9]), K), metal(box(60, 8, 5, [0, 34, -10]), "#c93a2b")], { size: "90 × 70 × 21 mm" });
export { cone, cut, disc, plate, put, tube, K, S, GREY, GLASS, TAN };
