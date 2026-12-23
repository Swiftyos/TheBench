// How long a drink stays hot or cold: heat through each wall, the gap and the lid, and the drink slowly giving in to the room.
import type { Finding } from "../lab/finding";
import { finding } from "../lab/finding";
import { STUFF, type Mat } from "../machine/stuff";

/** W/m·°C, usual book values. */
export const CARRIES: Partial<Record<Mat, number>> & { air: number; foam: number } = { petg: 0.2, pla: 0.16, asa: 0.17, nylon: 0.25, tpu: 0.2, stainless: 16, steel: 50, al: 200, copper: 390, brass: 110, glass: 1, clay: 1.3, pine: 0.12, oak: 0.17, walnut: 0.15, ply: 0.13, bamboo: 0.17, cork: 0.045, felt: 0.04, fleece: 0.035, yarn: 0.04, cotton: 0.05, canvas: 0.06, leather: 0.15, eva: 0.04, lwpla: 0.09, concrete: 1.4, plaster: 0.4, resin: 0.2, acrylic: 0.19, poly: 0.2, cardboard: 0.06, paper: 0.05, card: 0.07, air: 0.026, foam: 0.03 };
/** Heat across a closed air gap, W/m²·°C: through still air, by the air stirring once the gap is wide, and by radiation, which shiny foil on one side nearly stops. */
export function gap(mm: number, tall: number, a: number, b: number, foil: boolean): { all: number; still: number; stir: number; shine: number } {
  const g = mm / 1000, T = (a + b) / 2 + 273.15, dt = Math.max(1, Math.abs(a - b)), nu = 1.5e-5 * (T / 293) ** 1.8, ra = (9.81 * dt * g ** 3) / (T * nu * (nu / 0.71)), move = Math.max(1, 0.42 * ra ** 0.25 * Math.max(1, tall / mm) ** -0.3), still = 0.026 / g, shine = (4 * 5.67e-8 * T ** 3) / (foil ? 1 / 0.05 + 1 / 0.9 - 1 : 1 / 0.9 + 1 / 0.9 - 1); return { all: still * move + shine, still, stir: still * (move - 1), shine };
}
/** Outside, in a room with no wind: the air rising past it, and radiation. */
export const OUT = 9;
/** Layers from the drink outwards: [mm, W/m·°C], or a gap already worked out as W/m²·°C. */
export const through = (layers: ([number, number] | number)[]) => 1 / (1 / 300 + layers.reduce<number>((a, l) => a + (typeof l === "number" ? 1 / l : l[0] / 1000 / l[1]), 0) + 1 / OUT);
/** Hours until something that starts at `from` gets to `to`. `w` is the heat it lets through, W for each °C. */
export const hours = (litres: number, w: number, from: number, to: number, room: number) => ((litres * 4186) / w) * Math.log((from - room) / (to - room)) / 3600;
/** The answer in words, with the curve, beside a plain one-walled bottle. */
export function keeps(o: { litres: number; w: number; plain: number; hot?: boolean; want: number; sums: [string, string][] }): Finding {
  const [from, to, room] = o.hot ? [90, 60, 20] : [4, 10, 25], h = hours(o.litres, o.w, from, to, room), was = hours(o.litres, o.plain, from, to, room), at = (w: number) => Array.from({ length: 49 }, (_, i): [number, number] => { const t = (i / 48) * 12; return [t, room + (from - room) * Math.exp((-t * 3600 * w) / (o.litres * 4186))]; }), say = (x: number) => (x < 1 ? `${Math.round(x * 60)} minutes` : `${x.toFixed(1)} hours`);
  return finding({ id: "keeps", name: o.hot ? "Keeps a drink hot" : "Keeps a drink cold", value: h, limit: o.want, unit: "h", better: "more", says: `Filled at ${from} °C in a ${room} °C room, the drink reaches ${to} °C after ${say(h)}. With one wall it would take ${say(was)}.${o.hot ? "" : " A handful of ice adds about two hours."}`, how: "Heat through each layer in turn, then the drink warming or cooling as it leaks", sums: [...o.sums, ["All of it", `${o.w.toFixed(2)} W for each °C`]], source: "Heat transfer textbook sums; stirring in the gap from MacGregor and Emery", limits: "No sun on it, no wind, and the cap stays on. A bought vacuum flask has nothing in its gap for heat to cross and lasts about ten times longer.", plots: [{ name: "Temperature of the drink", x: "hours", y: "°C", lines: [{ name: "This one", at: at(o.w) }, { name: "One wall", at: at(o.plain) }], marks: [{ y: to, says: o.hot ? "still nicely hot" : "still cold" }] }] });
}
/** Does the outside get cold enough for the air's damp to settle on it? °C of the skin, against the dew point at half damp. */
export const sweats = (w: number, area: number, drink = 4, room = 25) => { const skin = room - ((w / area) * (room - drink)) / OUT; return { skin, wet: skin < 13.9 }; };
export { STUFF };
