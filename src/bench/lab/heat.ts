// Heat in a closed box: what the air inside settles at, what slots and a fan carry off, and how much hotter each board is than the air round it.
// The quick sums here pick the cooling while a machine is being put together. The study then works the same box out properly, in little cubes.
import type { Vec } from "../sim/engine";

/** Watts a square metre of a closed plastic box lets through for each degree, air on both sides counted. Box makers publish 3.5 for plastic and 5.5 for painted steel. */
export const THROUGH = 3.5;
/** From a small warm board to the air round it, W/m² per degree: its own draught and its glow together, then with a fan stirring the box. A bare Raspberry Pi Zero 2 W taking 2.9 W levels off near 63 °C in a room, which makes it 13. */
export const STILL = 13, BLOWN = 30;
/** From the outside of the box to the room, W/m² per degree. */
export const OUT = 10;
/** The film of slow air inside the walls, so that a 2.4 mm plastic wall comes to THROUGH. */
export const FILM = 1 / (1 / THROUGH - 1 / OUT - 0.0024 / 0.2);
/** How much skin each shape has, next to the plain box round it. */
export const SKIN: Record<string, number> = { box: 1, drum: Math.PI / 4, pod: 0.8, torso: 0.8 };
/** Pressure lost getting through each row of slots, in velocity heads, for gaps a few millimetres wide. */
const LOSS = 1.7;
/** Air that a low row and a high row of slots draw through by themselves, litres a second. `mm2` is the open area of each row, `high` the height between them, `rise` how much warmer it is inside on average. */
export const draught = (mm2: number, high: number, rise: number) => mm2 * 1e-3 * Math.sqrt((2 * 9.81 * (high / 1000) * Math.max(0, rise)) / ((298 + rise) * 2 * LOSS));
/** Watts per degree that much air carries. Drawn up by itself it leaves 1.3 times as warm as the average inside. Stirred by a fan it leaves at the average. */
export const carries = (litres: number, blown = false) => litres * 1.16 * (blown ? 1 : 1.3);

export type Case = { size: Vec; skin?: number; /** What the wall alone holds back, m²·°C/W. */ wall?: number; slots?: { mm2: number; high: number }; /** Litres a second a fan pulls through. */ fan?: number };
export type Warm = { w: number; /** Skin it loses heat from, m². */ area: number; max: number };
/** Skin of the box, m². */
export const skinOf = ({ size: [L, W, H], skin = 1 }: Case) => (2 * (L * W + W * H + L * H) * skin) / 1e6;
/** Watts per degree through the walls. */
export const walls = (c: Case) => skinOf(c) / (1 / OUT + 1 / FILM + (c.wall ?? 0.012));
/** How much warmer than the room the air inside settles, and how much of that heat the moving air takes, in W per degree. */
export function airIn(c: Case, watts: number): { rise: number; airs: number; litres: number } {
  const g = walls(c); if (c.fan) { const airs = carries(c.fan, true); return { rise: watts / (g + airs), airs, litres: c.fan }; }
  let rise = watts / g, litres = 0; if (c.slots) for (let i = 0; i < 30; i++) { litres = draught(c.slots.mm2, c.slots.high, rise); rise = (rise + watts / (g + carries(litres))) / 2; } return { rise, airs: carries(litres), litres };
}
/** Skin of a board or a pack, m². */
export const areaOf = ([a, b, c]: Vec) => (2 * (a * b + b * c + a * c)) / 1e6;
/** How warm each thing inside settles, °C. */
export const settled = (c: Case, parts: Warm[], room = 25) => { const { rise } = airIn(c, parts.reduce((a, p) => a + p.w, 0)), film = c.fan ? BLOWN : STILL; return parts.map((p) => room + rise + p.w / (film * p.area)); };
/** What a fan this wide really moves through slots and round boards: about half of what its label says. Litres a second, nominal. */
export const FAN = { 30: 0.9, 40: 1.6 } as const;

/** What boards waste as heat. `through` is the power that passes along them, `amps` what each motor coil carries. */
export const wastes = (type: string, through: number, amps = 1): number =>
  /^(buck|reg|feed)/.test(type) ? through * 0.1 + 0.1 : /^tmc/.test(type) ? amps * amps + 0.4 /* two coils through two switches of 0.17 Ω each, more once they're warm and switching: 1.4 W at 1 A */ : /^tb6612/.test(type) ? through * 0.04 : /^(bts7960|g2|hub)/.test(type) ? through * 0.02 + 0.1 : /^mppt/.test(type) ? through * 0.05 : /^mosfet-30a/.test(type) ? through * through * 0.005 /* here it's amps */ : /^mosfet-48/.test(type) ? 2.5 : /^(pico|bus-adapter|pca9685)/.test(type) ? 0.12 : 0;
