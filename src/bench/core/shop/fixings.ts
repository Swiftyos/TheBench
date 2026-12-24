// Screws, bolts, nuts and washers as shops sell them: their sizes, what turns them, what they weigh and cost, and each one ready to draw.
// Every piece is drawn along its own way: z goes in, and nought is where its head, or its near face, lies on the work.
import type { ToolId } from "../../materials/tools";
import { cone, cut, join, rod, tube, type Solid } from "../../machine/solid";
import { cross, unit, type Mat, type Vec } from "../../sim/engine";
import type { Piece, Workshop } from "../types";
import { REACH } from "./facts";

export type Size = "M2" | "M2.5" | "M3" | "M4" | "M5" | "M6" | "M8" | "M10";
export type Metric = { d: number; pitch: number; /** What's left of a thread to pull on, mm². */ area: number; /** Socket head: across, high, and its hex key. */ cap: readonly [number, number, number]; /** Round head with a cross slot: across, high, and the driver's number. */ pan: readonly [number, number, number]; /** Six-sided head: across its flats, and high. */ hex: readonly [number, number]; nut: readonly [number, number]; /** A nut with a plastic ring that stops it shaking loose. */ lock: readonly [number, number]; /** Hole, across, thick. */ washer: readonly [number, number, number]; wide: readonly [number, number, number]; /** Holes it goes through: close, and easy. */ close: number; easy: number; long: readonly number[]; /** $ for the shortest, and for each 10 mm more. */ price: readonly [number, number]; nutPrice: number; washerPrice: number; widePrice: number };
/** Sizes from DIN 912, 7985, 933, 934, 985, 125 and 9021, holes from ISO 273, thread areas from ISO 898-1.
 * What one costs is what it comes to in a pack, and shops sell the pack. Two were looked up in December 2026, and only in a search's summary: fifty M6 × 20 mm for £7.19 (https://www.toolstation.com/brands/apex?page=2) and two hundred 4 × 35 mm wood screws for £5.39 (https://www.screwfix.com/p/turbogold-pz-double-countersunk-multipurpose-screws-4mm-x-35mm-200-pack/11135). The rest are guesses that go with those. */
export const METRIC: Readonly<Record<Size, Metric>> = {
  M2: { d: 2, pitch: 0.4, area: 2.07, cap: [3.8, 2, 1.5], pan: [4, 1.6, 0], hex: [4, 1.4], nut: [4, 1.6], lock: [4, 2.8], washer: [2.2, 5, 0.3], wide: [2.2, 6, 0.8], close: 2.2, easy: 2.4, long: [4, 5, 6, 8, 10, 12, 16, 20], price: [0.06, 0.02], nutPrice: 0.02, washerPrice: 0.02, widePrice: 0.03 },
  "M2.5": { d: 2.5, pitch: 0.45, area: 3.39, cap: [4.5, 2.5, 2], pan: [5, 2, 1], hex: [5, 1.7], nut: [5, 2], lock: [5, 3.8], washer: [2.7, 6, 0.5], wide: [2.7, 8, 0.8], close: 2.7, easy: 2.9, long: [5, 6, 8, 10, 12, 16, 20, 25], price: [0.06, 0.02], nutPrice: 0.02, washerPrice: 0.02, widePrice: 0.03 },
  M3: { d: 3, pitch: 0.5, area: 5.03, cap: [5.5, 3, 2.5], pan: [6, 2.4, 1], hex: [5.5, 2], nut: [5.5, 2.4], lock: [5.5, 4], washer: [3.2, 7, 0.5], wide: [3.2, 9, 0.8], close: 3.2, easy: 3.4, long: [5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 45, 50], price: [0.07, 0.02], nutPrice: 0.02, washerPrice: 0.02, widePrice: 0.03 },
  M4: { d: 4, pitch: 0.7, area: 8.78, cap: [7, 4, 3], pan: [8, 3.1, 2], hex: [7, 2.8], nut: [7, 3.2], lock: [7, 5], washer: [4.3, 9, 0.8], wide: [4.3, 12, 1], close: 4.3, easy: 4.5, long: [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60], price: [0.08, 0.02], nutPrice: 0.02, washerPrice: 0.02, widePrice: 0.04 },
  M5: { d: 5, pitch: 0.8, area: 14.2, cap: [8.5, 5, 4], pan: [10, 3.8, 2], hex: [8, 3.5], nut: [8, 4.7], lock: [8, 5], washer: [5.3, 10, 1], wide: [5.3, 15, 1.2], close: 5.3, easy: 5.5, long: [8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80], price: [0.1, 0.03], nutPrice: 0.03, washerPrice: 0.02, widePrice: 0.05 },
  M6: { d: 6, pitch: 1, area: 20.1, cap: [10, 6, 5], pan: [12, 4.6, 3], hex: [10, 4], nut: [10, 5.2], lock: [10, 6], washer: [6.4, 12, 1.6], wide: [6.4, 18, 1.6], close: 6.4, easy: 6.6, long: [10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100], price: [0.14, 0.04], nutPrice: 0.04, washerPrice: 0.03, widePrice: 0.07 },
  M8: { d: 8, pitch: 1.25, area: 36.6, cap: [13, 8, 6], pan: [16, 6, 4], hex: [13, 5.3], nut: [13, 6.8], lock: [13, 8], washer: [8.4, 17, 1.6], wide: [8.4, 24, 2], close: 8.4, easy: 9, long: [16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120], price: [0.2, 0.05], nutPrice: 0.06, washerPrice: 0.04, widePrice: 0.1 },
  M10: { d: 10, pitch: 1.5, area: 58, cap: [16, 10, 8], pan: [20, 7.5, 4], hex: [17, 6.4], nut: [16, 8.4], lock: [17, 10], washer: [10.5, 21, 2], wide: [10.5, 30, 2.5], close: 10.5, easy: 11, long: [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120], price: [0.35, 0.09], nutPrice: 0.1, washerPrice: 0.05, widePrice: 0.2 },
};
export const SIZES = Object.keys(METRIC) as Size[];
export type Wood = { d: number; head: readonly [number, number]; root: number; pitch: number; /** The cross driver's number. */ cross: number; soft: number; hard: number; clear: number; long: readonly number[]; price: number };
/** Sunk-head wood screws, DIN 7505. The holes to drill are in FIXINGS.screwpilot, materials/joins.ts. */
export const WOODSCREWS: readonly Wood[] = [
  { d: 3, head: [6, 1.8], root: 1.8, pitch: 1.35, cross: 1, soft: 2, hard: 2.5, clear: 3.5, long: [12, 16, 20, 25, 30, 35, 40], price: 0.03 },
  { d: 3.5, head: [7, 2.1], root: 2.1, pitch: 1.6, cross: 2, soft: 2.5, hard: 3, clear: 4, long: [12, 16, 20, 25, 30, 35, 40, 50], price: 0.03 },
  { d: 4, head: [8, 2.5], root: 2.4, pitch: 1.8, cross: 2, soft: 2.5, hard: 3, clear: 4.5, long: [16, 20, 25, 30, 35, 40, 45, 50, 60, 70], price: 0.03 },
  { d: 5, head: [10, 3], root: 3, pitch: 2.2, cross: 2, soft: 3.5, hard: 4, clear: 5.5, long: [25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100], price: 0.06 },
];

// ---- what turns them ----
const sizes = (shop: Workshop, tool: ToolId, v: number) => shop.tools.includes(tool) && (REACH[tool] ?? []).some((r) => r[1] === "sizes" && (r[2] as readonly number[]).includes(v));
export type Turn = { head: "cap" | "pan" | "hex"; tool: ToolId; /** The key, the driver's number or the spanner, mm. */ size: number };
/** The head this workshop can do up, or nothing. */
export const turner = (shop: Workshop, s: Size): Turn | null => { const m = METRIC[s]; return sizes(shop, "hexkeys", m.cap[2]) ? { head: "cap", tool: "hexkeys", size: m.cap[2] } : sizes(shop, "screwdrivers", m.pan[2]) ? { head: "pan", tool: "screwdrivers", size: m.pan[2] } : sizes(shop, "spanners", m.hex[0]) ? { head: "hex", tool: "spanners", size: m.hex[0] } : null; };
/** What stops the nut turning: a spanner that fits, or pliers on a small one. It has to fit the plain nut and the lock nut, since either may be on there, and an M10 lock nut is a size wider. A set has one spanner of each size, so if that's on the bolt's head already, it can't be on its nut too. `alone`: there's no head, only plain nuts. */
export const holder = (shop: Workshop, s: Size, alone = false): ToolId | null => { const m = METRIC[s], t = alone ? null : turner(shop, s), fits = (tool: ToolId) => (alone ? [m.nut[0]] : [m.nut[0], m.lock[0]]).every((flats) => sizes(shop, tool, flats) && !(t?.tool === tool && t.size === flats)); return fits("spanners") ? "spanners" : fits("pliers") ? "pliers" : null; };
/** What drives a wood screw: a driver by hand, or the drill with a bit in it. */
export const driver = (shop: Workshop, w: Wood): ToolId | null => (sizes(shop, "screwdrivers", w.cross) ? "screwdrivers" : shop.tools.includes("drill") ? "drill" : null);

// ---- the pieces ----
const STEEL = 7.85e-6, ZINC = "#b9bec5", BLACK = "#3b3f45", BRASS = "#c9a44c";
type Loose = Omit<Piece, "pose">;
const bought = (id: string, name: string, s: Solid, c: string, mm3: number, price: number, size: string): Loose => ({ id, name, bits: [{ s, c, shine: "metal" }], kg: mm3 * STEEL, price: Math.round(price * 100) / 100, how: "buy", look: "steel", size, search: name });
/** Foam tape by its maker's own rule: 85 kPa for a push that comes and goes, 1.7 kPa for a weight that hangs there, and up to 93 °C for days on end. It says not to use it on wood or chipboard that isn't sealed first (materials/joins.ts). 3M, B23F and G23F data sheet, https://multimedia.3m.com/mws/media/411785O/3m-vhb-structural-glazing-tapes-b23f-and-g23f-technical-data-sheet.pdf */
export const TAPE = { day: 0.085, long: 0.0017, hot: 93 };
/** Five-minute epoxy is for up to 49 °C, says the maker of one (LOCTITE 5 Minute Instant Mix, 2025, https://datasheets.tdx.henkel.com/LOCTITE-Instant-Mix-5-Minute-Epoxy-en_US.pdf). Others go higher, but nobody here knows which one gets bought. */
export const EPOXY = { hot: 49 };
const hexagon = (flats: number, high: number, at: Vec): Solid => rod(flats / Math.sqrt(3), high, "z", at, 6);
export function bolt(s: Size, long: number, head: Turn["head"] = "cap"): Loose {
  const m = METRIC[s], r = m.d / 2, [w, h] = m[head], top = head === "hex" ? hexagon(w, h, [0, 0, -h / 2]) : head === "cap" ? cut(rod(w / 2, h, "z", [0, 0, -h / 2], 24), hexagon(m.cap[2], h * 0.6, [0, 0, -h * 0.75])) : cone(w * 0.36, w / 2, h, "z", [0, 0, -h / 2], 24);
  const mm3 = m.area * long + (head === "hex" ? 0.866 * w * w * h : ((Math.PI / 4) * w * w * h * (head === "pan" ? 0.75 : 0.9))), what = head === "cap" ? "socket head bolt" : head === "pan" ? "cross-head machine screw" : "hex bolt";
  return bought(`${s.toLowerCase().replace(".", "_")}x${long}-${head}`, `${s} × ${long} mm ${what}`, join(top, rod(r * 0.95, long, "z", [0, 0, long / 2], 16)), head === "cap" ? BLACK : ZINC, mm3, m.price[0] + ((long - m.long[0]) / 10) * m.price[1], `${s} × ${long} mm`);
}
export const nut = (s: Size, kind: "nut" | "lock" = "nut"): Loose => { const m = METRIC[s], [w, h] = m[kind]; return bought(`${s.toLowerCase().replace(".", "_")}-${kind}`, kind === "lock" ? `${s} lock nut` : `${s} nut`, cut(hexagon(w, h, [0, 0, h / 2]), rod(m.d / 2, h + 1, "z", [0, 0, h / 2], 16)), ZINC, (0.866 * w * w - (Math.PI / 4) * m.d * m.d) * h, m.nutPrice * (kind === "lock" ? 1.5 : 1), s); };
export const washer = (s: Size, kind: "washer" | "wide" = "washer"): Loose => { const m = METRIC[s], [i, o, t] = m[kind]; return bought(`${s.toLowerCase().replace(".", "_")}-${kind}`, kind === "wide" ? `${s} wide washer, ${o} mm across` : `${s} washer`, tube(o / 2, i / 2, t, "z", [0, 0, t / 2], 24), ZINC, (Math.PI / 4) * (o * o - i * i) * t, kind === "wide" ? m.widePrice : m.washerPrice, `${s}, ${i} × ${o} × ${t} mm`); };
export const woodscrew = (w: Wood, long: number): Loose => bought(`wood-${String(w.d).replace(".", "_")}x${long}`, `${w.d} × ${long} mm wood screw, sunk head`, join(cone(w.head[0] / 2, w.d / 2, w.head[1], "z", [0, 0, w.head[1] / 2], 20), rod(w.d * 0.44, long - w.head[1], "z", [0, 0, (long + w.head[1]) / 2], 12)), BRASS, (Math.PI / 4) * ((w.d * 0.8) ** 2 * long + 0.4 * w.head[0] ** 2 * w.head[1]), w.price * (0.6 + long / 100), `${w.d} × ${long} mm`);

/** The turn that lays z along `way` and y along `up`. */
export const facing = (way: Vec, up?: Vec): Mat => { const z = unit(way), y0 = up ?? (Math.abs(z[2]) < 0.9 ? ([0, 0, 1] as Vec) : ([1, 0, 0] as Vec)), x = unit(cross(y0, z)), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
