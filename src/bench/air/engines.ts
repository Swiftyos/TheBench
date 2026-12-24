// What turns stored energy into push, from a motor the size of a thumb to an airliner's fan: how heavy it is for its power, and what it burns.
// Real engines and motors are the points; anything in between is read off the straight line joining them on a log scale. Makers' figures, rounded, and the weights are as fitted: mount, exhaust, oil and controls too.
import type { Power } from "./mission";
type Curve = [size: number, value: number][];
/** Reads between the points on a log-log scale, and carries the end slope on past them. */
export const read = (c: Curve, x: number): number => { let i = c.findIndex(([s]) => s > x); if (i < 0) i = c.length - 1; if (i < 1) i = 1; const [[a, p], [b, q]] = [c[i - 1], c[i]], f = Math.log(x / a) / Math.log(b / a); return Math.exp(Math.log(p) + f * Math.log(q / p)); };

/** Kilowatts at the shaft to kilograms fitted. */
const KG: Record<Exclude<Power, "jet">, Curve> = {
  battery: [[0.05, 0.022], [0.2, 0.07], [0.7, 0.17], [2.5, 0.62], [5, 1.15], [10, 2.3], [75, 16], [250, 50]], // 2204 and 2212 motors, a 3536, T-Motor U8 and U15 class, EMRAX 228: each with its speed controller
  petrol: [[1, 0.62], [1.9, 0.98], [4.1, 1.85], [8.2, 3.3], [15, 9], [41, 34], [73.5, 72], [134, 150], [183, 205], [260, 285]], // DLE 20, 55 and 111, Limbach 275, the Schiebel S1, Rotax 912, Lycoming IO-360 and O-540
  turboprop: [[200, 115], [650, 180], [1500, 285], [5500, 640]], // RR300, Arriel 2, T700, GE38
};
/** Kilograms of fuel for each kilowatt-hour at the shaft. */
const SFC: Record<"petrol" | "turboprop", Curve> = { petrol: [[1, 0.6], [4, 0.52], [15, 0.44], [48, 0.4], [73.5, 0.285], [134, 0.27]], turboprop: [[200, 0.42], [650, 0.35], [1500, 0.29], [5500, 0.245]] };
/** Total for `n` of them sharing this many kilowatts. */
export const engineKg = (p: Exclude<Power, "jet">, kw: number, n = 1) => n * read(KG[p], Math.max(0.004, kw / n));
export const burn = (p: "petrol" | "turboprop", kw: number, n = 1) => read(SFC[p], Math.min(8000, Math.max(0.6, kw / n)));
/** Kilonewtons each to kilograms fitted, for jets: a JetCat P100, a Williams FJ33, a CF34 and a LEAP. */
const JETS: Curve = [[0.1, 1.6], [0.4, 5], [8.2, 190], [41, 950], [121, 3400], [330, 7600]];
export const jetKg = (kn: number, n = 1) => n * read(JETS, Math.max(0.05, kn / n));
/** Fuel weight burned an hour for each unit of thrust in the cruise. Little turbines are thirsty; big fans aren't, until they go supersonic. */
export const jetBurn = (kn: number, mach: number) => (mach > 1.1 ? 1.195 : read([[0.1, 1.6], [0.4, 1.4], [8.2, 0.72], [41, 0.64], [121, 0.54], [330, 0.52]], Math.max(0.08, kn)));

/** Batteries, by what they hold for their weight and how fast they'll give it: watt-hours a kilogram, and steady hours to empty (its C rating). */
export const CELLS = { "lithium polymer": { whkg: 145, c: 25 }, "21700 cells": { whkg: 218, c: 6 }, "high-energy pouch cells": { whkg: 250, c: 6 }, "semi-solid cells": { whkg: 272, c: 1.6 }, "certified aircraft pack": { whkg: 200, c: 4 } } as const;
export type Cell = keyof typeof CELLS;
/** The share of a pack it's fair to plan on using. */
export const USABLE = 0.8;
/** The lightest kind of pack that holds this much and gives this many watts. */
export function packFor(wh: number, watts: number, crewed: boolean): { cell: Cell; kg: number; wh: number } {
  const list = (Object.keys(CELLS) as Cell[]).filter((c) => (c === "certified aircraft pack") === crewed); return list.map((cell) => { const { whkg, c } = CELLS[cell], hold = Math.max(wh / USABLE, watts / c); return { cell, wh: hold, kg: hold / whkg }; }).sort((a, b) => a.kg - b.kg)[0];
}
/** How much of a battery's power gets to the shaft: the motor and its controller together. */
export const wired = (kw: number) => Math.min(0.92, 0.79 + 0.022 * Math.log(Math.max(0.03, kw) / 0.03));
/** Push for power: what a propeller of this size makes of shaft power at this speed. Momentum theory, less what the blades lose, which is more on little ones. */
export function propWorth(thrust: number, v: number, d: number, n = 1, rho = 1.225): number { const A = (n * Math.PI * d * d) / 4, ideal = 2 / (1 + Math.sqrt(1 + thrust / (0.5 * rho * v * v * A))); return ideal * Math.min(0.9, 0.74 + 0.055 * Math.log(Math.max(0.15, d) / 0.15)); }
