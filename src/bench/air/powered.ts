// What drives a study and what it rolls on, for a flight simulator with engines and wheels of its own. The Bench's own simulator only pushes and pulls on it.
import { skinAt } from "../machine/families/wings";
import type { Vec } from "../sim/engine";
import { burn, jetBurn } from "./engines";
import { air, G } from "./mission";
import { type Disc, type Shape, swell } from "./shape";

export type Wheel = { /** Where its middle is, mm. */ at: Vec; r: number; wide: number /** How many there are on that leg. */; n: number; steer: boolean };
/** A propeller or a rotor. `tip` is how fast its tips go, m/s, and `kw` and `push` (newtons) are the most it gets and gives. */
export type Spinner = Disc & { tip: number; kw: number; push: number /** How far it would screw forward in one turn, m. */; pitch: number };
export type Powered = {
  kind: "petrol" | "turboprop" | "jet" | "battery";
  /** How many engines, and what each one gives: kilowatts, or kilonewtons with nothing burning in its tailpipe and how much more that adds. */
  n: number;
  kw: number;
  kn: number;
  burner: number;
  /** Air that goes round the engine for each part that goes through it. */
  round: number;
  /** Fuel burnt: kg for each kilowatt-hour, or for a jet, kg an hour for each kg of push, standing still and then in the cruise. */
  burns: [number, number];
  /** Where each jet is, m, and how wide. */
  jets: { at: Vec; d: number }[];
  spinners: Spinner[];
  wheels: Wheel[];
  /** Kilograms aboard, and its middle, mm. */
  fuel: number;
  fuelAt: Vec;
  /** Watt-hours, for one that runs on a battery. */
  wh: number;
  /** Where the pilot's eyes are, mm. */
  seat: Vec;
  /** The body's middle, mm, and its length, width and height, m. */
  body?: { at: Vec; size: Vec };
  /** Mach number it cruises at, hardest it may be pulled, slowest it flies with its flaps up, m/s, and how much its flaps add to its lift. */
  mach: number;
  pull: number;
  clean: number;
  flaps: number;
  layout: string;
};

export function poweredBy(h: Shape, wheels: Wheel[]): Powered {
  const { s, m } = h,
    kind = s.power,
    keen = !!s.layout.keen,
    glider = s.layout.id === "lifting-body",
    n = glider ? 0 : kind === "battery" ? h.discs.length : s.engines,
    up = h.discs.filter((d) => d.use === "lift" || d.use === "both"),
    along = h.discs.filter((d) => d.use === "push"),
    mach = s.v / air(m.height).a,
    each = (s.kn ?? 0) / Math.max(1, n),
    // The push a fast jet has is with its tailpipe lit. Without that it has about 0.62 of it, as an F110 does.
    dry = keen ? 0.62 : 1,
    // A supersonic airliner lights its own to take off, for a fifth more.
    lit = s.layout.id === "delta" ? 0.2 : 0,
    tanks = h.loads.filter((x) => x.goes === "fuel"),
    fuel = tanks.reduce((a, x) => a + x.kg, 0),
    nose = (h.nose ?? 0) * 1000,
    [long, wide] = s.body.map((x) => x * 1000),
    big = kind === "jet" && !keen && m.people > 12,
    air0 = h.air;
  return {
    kind,
    n,
    kw: s.kw.fitted / Math.max(1, s.engines),
    kn: each * dry,
    burner: each * (1 - dry + lit),
    round: keen || s.layout.id === "delta" ? 0.5 : each > 60 ? 9 : 4,
    burns: kind === "jet" ? [0.62 * jetBurn(each, mach), jetBurn(each, mach)] : kind === "battery" ? [0, 0] : [burn(kind, s.kw.fitted, s.engines), burn(kind, s.kw.fitted, s.engines)],
    jets: kind === "jet" && !glider ? h.pods.map((p) => ({ at: p.at, d: p.d })) : [],
    spinners: h.discs.map((d) => {
      const lifts = d.use !== "push",
        tip = lifts ? (s.rotors?.tip ?? 200) * (d.use === "tail" ? 0.95 : 1) : Math.sqrt(Math.max(140 ** 2, Math.min(270, 230 + s.v * 0.3) ** 2 - s.v ** 2)),
        share = lifts ? up.length : along.length,
        kw = d.use === "tail" ? s.kw.hover * 0.12 : lifts ? (Math.max(s.kw.hover * 1.25, up.length < 3 ? s.kw.fitted : 0) || s.kw.fitted) / share : (up.length ? Math.max(s.kw.cruise, s.kw.climb) * 1.1 : s.kw.fitted) / Math.max(1, share),
        push = d.use === "tail" ? h.kg * G * 0.08 : lifts ? (h.kg * G * 1.5) / share : (s.kw.fitted * 1000 * 0.5) / Math.max(12, s.stall) / Math.max(1, share);
      return { ...d, tip, kw, push, pitch: lifts ? 0 : (s.v / (tip / (Math.PI * d.d))) * 1.12 };
    }),
    wheels,
    fuel: kind === "battery" ? 0 : fuel,
    fuelAt: tanks.length ? ([0, 1, 2].map((k) => (tanks.reduce((a, x) => a + x.kg * x.at[k], 0) / Math.max(1e-9, fuel)) * 1000) as Vec) : [h.com[0] * 1000, h.com[1] * 1000, h.com[2] * 1000],
    wh: s.store.wh ?? 0,
    seat:
      h.body.length > 1
        ? [nose - long * (big ? 0.055 : keen ? 0.24 : kind === "jet" || m.people > 12 ? 0.13 : 0.3), big ? -wide * 0.14 : 0, wide * (big ? 0.12 : 0.22)]
        : /* under the glass, a hand's breadth below its highest point */ h.cowl
          ? [h.cowl.top, m.people > 1 ? h.cowl.half * -0.4 : 0, skinAt(h.surfaces[0], h.cowl.top, 0) + swell(h.cowl, h.cowl.top, m.people > 1 ? h.cowl.half * 0.4 : 0) - 150]
          : [h.surfaces[0].lead[0] - h.surfaces[0].chord[0] * 0.12, 0, (h.surfaces[0].thick ?? 0.1) * h.surfaces[0].chord[0] * 0.5],
    ...(h.body.length > 1 ? { body: { at: [nose - long / 2, 0, 0] as Vec, size: [s.body[0], s.body[1], s.body[1]] as Vec } } : {}),
    mach,
    pull: h.pull,
    clean: air0 && s.wing ? Math.sqrt((2 * h.kg * G) / (1.225 * air0.S * Math.max(0.5, air0.clmax - (h.flyer?.flaps ?? 0)))) : 0,
    flaps: h.flyer?.flaps ?? 0,
    layout: s.layout.id,
  };
}
