// The weather a test is run in. The wind itself is worked out in the engine (`gale.rs`): slower near the ground, and full of swirls and sudden gusts. This says how strong it is, how cold and how high up it is, and how far anything can see.
import type { Sees } from "./eyes";
import type { Pack } from "./model";
import type { Place } from "./place";
import type { Vec } from "../sim/engine";

export type Weather = {
  /** Average wind ten metres up, m/s. It's less lower down. */ wind: number /** Which way it blows towards, degrees round from ahead. Left out, it's the way it usually blows there. */;
  to?: number;
  /** How rough the ground upwind is: the more that stands on it, the more the wind is stirred up. Left out, it's what the place is. */ rough?: Ground_ /** How big its sudden gusts are, m/s, on top of the ordinary ones. */;
  jolt?: number;
  /** °C. */ temp?: number /** Metres above the sea. */;
  high?: number /** mm an hour. */;
  rain?: number /** How far off a dark thing can still be made out in fog, metres. */;
  fog?: number;
};
export type Ground_ = "sea" | "open" | "grass" | "suburb" | "town";
/** Roughness length, m: EN 1991-1-4:2005, table 4.1. */
export const ROUGH: Record<Ground_, number> = { sea: 0.003, open: 0.01, grass: 0.05, suburb: 0.3, town: 1 };
/** Ready-made ones, mildest first. 10.7 and 12 m/s are the most DJI says its small and middling drones may be flown in. */
export const SKIES: Record<string, { name: string; says: string } & Weather> = {
  calm: { name: "Still air", says: "no wind at all", wind: 0 },
  breeze: { name: "Breeze", says: "4 m/s. Leaves keep moving", wind: 4 },
  windy: { name: "Windy", says: "8 m/s. Small trees sway", wind: 8 },
  strong: { name: "Strong wind", says: "12 m/s, the most DJI says most of its drones can take", wind: 12 },
  gusty: { name: "Sudden gusts", says: "6 m/s, with gusts of up to 6 more that come on in about a second", wind: 6, jolt: 6 },
  town: { name: "Between buildings", says: "7 m/s over the roofs, stirred up by them", wind: 7, rough: "town", jolt: 3 },
  rain: { name: "Heavy rain", says: "7 m/s with 25 mm of rain an hour", wind: 7, rain: 25, temp: 9 },
  fog: { name: "Thick fog", says: "nothing to be seen past 30 m", wind: 2, fog: 30, temp: 4 },
  frost: { name: "Hard frost", says: "ten below, with a breeze", wind: 4, temp: -10 },
  peak: { name: "High mountain", says: "3000 m up and just below freezing, with 8 m/s of wind", wind: 8, temp: -4, high: 3000 },
};
export const weatherOf = (w: string | Weather | undefined): Weather | undefined => (typeof w === "string" ? SKIES[w] : w);
/** Says it in a line. */
export const weatherSays = (w: Weather): string => {
  const l = [w.wind ? `${fig(w.wind)} m/s of wind` : "no wind"];
  if (w.jolt) l.push(`sudden gusts of up to ${fig(w.jolt)} m/s more`);
  if (w.temp !== undefined) l.push(`${fig(w.temp)} °C`);
  if (w.high) l.push(`${fig(w.high)} m above the sea`);
  if (w.rain) l.push(`${fig(w.rain)} mm of rain an hour`);
  if (w.fog) l.push(`fog that hides things past ${fig(w.fog)} m`);
  return l.join(", ");
};
const fig = (v: number) => String(Math.round(v * 10) / 10),
  clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Dry air, kg/m³, at this height above the sea in the standard atmosphere, or at this temperature if somebody gave one. */
export const thick = (high = 0, temp?: number) => {
  const t = 288.15 - 0.0065 * clamp(high, -500, 11000);
  return (101325 * (t / 288.15) ** 5.25588) / (287.05 * (temp === undefined ? t : temp + 273.15));
};

/** What the engine needs to know about the air. Indoors there's no wind, whatever it's doing outside. */
export function airIn(w: Weather, p: Place): { wind: Vec; gust: number; rough: number; jolt: number; rho: number } {
  const inside = p.sky === "indoors",
    v = inside ? 0 : clamp(w.wind, 0, 40),
    use = p.wind ?? [-1, 0.6, 0],
    a = w.to === undefined ? Math.atan2(use[1], use[0]) : (w.to * Math.PI) / 180,
    rough = ROUGH[w.rough ?? "grass"];
  // EN 1991-1-4 (4.7): how much it wanders is the wind over the log of the height over the roughness, and that comes out the same at every height.
  return { wind: [v * Math.cos(a), v * Math.sin(a), 0], gust: v / Math.log(10 / rough), rough, jolt: inside ? 0 : (w.jolt ?? 0), rho: thick(w.high, w.temp) };
}
/** A cold battery gives less, and sags more. BAK measured 92%, 89% and 81% of what its 21700 cell holds at 0, -10 and -20 °C. That its resistance doubles for every 20 °C is a guess, because makers don't print it. It starts as cold as the air. */
export const chill = (p: Pack, temp = 20): Pack => {
  const under = Math.max(0, 25 - temp);
  if (p.chem === "nimh" || under <= 5) return p;
  return { ...p, ah: p.ah * (temp >= 0 ? 1 - under * 0.0032 : temp >= -10 ? 0.92 + temp * 0.0033 : Math.max(0.5, 0.887 + (temp + 10) * 0.008)), ohm: p.ohm * 2 ** (Math.min(60, under) / 20) };
};

/** Light lost in rain and fog, for each metre. Fog is measured by how far off a dark thing can just be told from the sky, which is where 95% of the light has gone (Koschmieder). Rain is Carbonneau's 1.076 R^0.67 dB for each kilometre. */
export const dims = (w: Weather) => (w.fog ? 3 / w.fog : 0) + (w.rain ? (1.076 * w.rain ** 0.67) / 4343 : 0);
/** How far something can see in this weather, m. Radar doesn't notice. A laser's light has to get there and back. A camera needs about a quarter of the contrast left to tell how far off a thing is. */
export function reach(s: Sees, radar: boolean, w: Weather | undefined, usual = 20): number {
  const far = s.far ?? usual,
    k = w && !radar ? dims(w) : 0;
  if (!k) return far;
  if (s.kind === "camera") return Math.min(far, Math.log(4) / k);
  let a = 0,
    b = far;
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (m * m * Math.exp(2 * k * m) < far * far) a = m;
    else b = m;
  }
  return a;
}
