// How far it reaches. Three ways of getting there, each a sum with known limits: through clear air, along the ground, and through a building.
import { C0 } from "./sums";
export type Place = "clear" | "ground" | "town" | "indoors";
export const PLACES: Record<Place, { name: string; /** As it ends a sentence. */ way: string; tells: string }> = { clear: { name: "Clear air", way: "through clear air", tells: "Nothing in the way, as between a hilltop and a balloon" }, ground: { name: "Open ground", way: "over open ground", tells: "Both ends near flat ground, where a second wave bounces off it and mostly cancels the first" }, town: { name: "Streets and trees", way: "through streets and trees", tells: "Things in the way most of the time" }, indoors: { name: "Inside a building", way: "indoors", tells: "Walls and floors" } };
/** Decibels lost on the way. Heights are metres above ground. */
export function lost(place: Place, metres: number, hz: number, high: [number, number] = [1.5, 1.5]): number {
  const d = Math.max(metres, 0.1), free = 20 * Math.log10((4 * Math.PI * d * hz) / C0); if (place === "clear") return free; const flat = 40 * Math.log10(d) - 20 * Math.log10(high[0] * high[1]); if (place === "ground") return Math.max(free, flat);
  // Past ten metres it falls faster: 3.3 powers of distance among houses, and 3.0 with a little for each wall indoors (ITU-R P.1238 for offices).
  if (place === "indoors") return 20 * Math.log10(hz / 1e6) + (hz < 1.2e9 ? 33 : 30) * Math.log10(Math.max(d, 1)) - 28; return Math.max(flat, free + (d > 10 ? 13 * Math.log10(d / 10) : 0) + 8);
}
export type Link = { /** What's sent towards the other end, dBm. */ eirp: number; /** The other end's antenna, dBi, and the weakest it can read, dBm. */ other: number; faintest: number; hz: number; high?: [number, number]; /** Metres it was asked to go. */ aim?: number; /** Decibels kept in hand for luck: 10 is ordinary, 20 is dependable. */ spare?: number };
export const strength = (l: Link, place: Place, metres: number) => l.eirp + l.other - lost(place, metres, l.hz, l.high);
/** Metres it reaches with that much in hand, and never past where the ground gets in the way. */
export function reach(l: Link, place: Place): number { const least = l.faintest + (l.spare ?? 10); let lo = 0.1, hi = 5e6; if (strength(l, place, lo) < least) return 0; for (let i = 0; i < 60; i++) { const m = Math.sqrt(lo * hi); if (strength(l, place, m) >= least) lo = m; else hi = m; } return Math.min(lo, edge(place, l.high, l.aim)); }
/** Metres to where the ground hides one end from the other, with the air bending waves a little round it. */
export const horizon = (high: [number, number]) => 4120 * (Math.sqrt(Math.max(high[0], 0.1)) + Math.sqrt(Math.max(high[1], 0.1)));
/** Metres before the ground gets in the way. Indoors it stops at 300 m, which is as big as buildings get. Clear air is up to something high, so it goes as far as a weather balloon 30 km up can be seen. Asked to go further than that, it must be on its way to something in space, and nothing hides it. */
export const edge = (place: Place, high: [number, number] = [1.5, 1.5], aim = 0): number => { if (place === "indoors") return Math.max(300, aim); if (place !== "clear") return horizon(high); const far = horizon([high[0], 30000]); return aim > far ? Infinity : far; };
/** Metres up that both ends need to be to see each other that far apart. */
export const tallFor = (metres: number) => Math.ceil((metres / 8240) ** 2 * 2) / 2;
/** EIRP for so many metres. */
export const wanted = (l: Omit<Link, "eirp">, place: Place, metres: number) => l.faintest + (l.spare ?? 10) - l.other + lost(place, metres, l.hz, l.high);
