// What each kind of sensor makes of what's in front of it. The sums are done in the engine (`senses.rs`). This says how good each sensor is, what everything in the place is made of, and how bright it is.
// A distance sensor isn't a tape measure. A laser goes through a window, slides off a mirror and is drowned by the sun. A pair of cameras can't see clean glass either. Radar sees both, but wood only faintly.
import { SENSED, MIRRORS, OUTSIDE, senseOf } from "../materials/sensed";
import type { Back, Vec } from "../sim/engine";
import type { Eye } from "./eyes";
import type { Place, Thing } from "./place";
import type { Sim } from "./play";
import { dims } from "./weather";

/** `far` metres is how far it sees a surface that sends back `of` of what hits it, faced squarely. `lamp` is how bright daylight has to be, thousands of lux, to be as much noise as the sensor's own light off something white. `sun` is the brightest its maker vouches for, thousands of lux. */
type Spec = { by: "laser" | "radar" | "pair" | "heat" | "picture"; far: number; of: number; lamp?: number; sun?: number; from: string };
/** ST's own table for the VL53L5CX, DS13754: 3.5 m off white card in the dark, and 1.1 m at 5000 lux. The `lamp` is what makes those two agree. */
const ST = { by: "laser", of: 0.88, lamp: 0.0436 } as const;
const SPECS: Record<string, Spec> = {
  "range-dot": { ...ST, far: 3.5, from: "ST DS13754, VL53L5CX" },
  "range-eye": { ...ST, far: 3.5, from: "ST DS13754, VL53L5CX" },
  vl53l5cx: { ...ST, far: 3.5, from: "ST DS13754, VL53L5CX" },
  vl53l0x: { ...ST, far: 2, from: "ST DS11555, 2 m off white card indoors. Sunlight taken to trouble it as it does the VL53L5CX" },
  ld19: { by: "laser", far: 12, of: 0.7, sun: 30, from: "LDROBOT LD19 datasheet: 12 m off something that sends back 70%, in up to 30,000 lux" },
  "infrared-front": { by: "laser", far: 8, of: 0.1, sun: 1, from: "DJI Flip specs: 8 m off anything that sends back over 10%. It doesn't say in how much light" },
  // Benewake's TFmini Plus sees 12 m off 90% and 4 m off 10%, in up to 70,000 lux. That's just what the sums here give. The ones below are the same sort with a different reach.
  "lidar-ahead": { by: "laser", far: 8, of: 0.9, sun: 70, from: "taken to be like Benewake's TFmini Plus" },
  "lidar-up": { by: "laser", far: 25, of: 0.9, sun: 70, from: "taken to be like Benewake's TFmini Plus" },
  "lidar-front": { by: "laser", far: 25, of: 0.9, sun: 70, from: "taken to be like Benewake's TFmini Plus" },
  "lidar-round": { by: "laser", far: 40, of: 0.1, sun: 100, from: "Livox Mid-360: 40 m off something that sends back 10%, in 100,000 lux" },
};
/** The share of its power a radar gets back off a big concrete wall, from ITU-R P.2040-4. Radar makers rarely say what their range is measured on, so it's taken to be this. */ const CONCRETE = 0.155;
/** How good an eye is. One we have no page for is taken to be the ordinary sort for its kind. */
export function specOf(e: Eye): Spec {
  const t = e.item.type,
    far = e.sees.far ?? 20;
  if (SPECS[t]) return SPECS[t];
  if (/radar/.test(t)) return { by: "radar", far, of: CONCRETE, from: "its range is taken to be off a concrete wall" };
  if (t === "cam-heat") return { by: "heat", far: 200, of: 1, from: "reads heat by each surface's own emissivity" };
  if (e.sees.kind === "camera") return e.sees.far ? { by: "pair", far, of: 1, from: "sees anything with a pattern to it, but not clean glass" } : { by: "picture", far, of: 1, from: "an ordinary picture" };
  return { ...ST, far, from: "taken to be like ST's VL53L5CX, with a longer reach" };
}

/** Below this many thousand lux a pair of cameras can't find its way. DJI says its vision sensors need more than 15 lux: dji.com/mini-4-pro/specs. */
const BLIND = 0.015;
/** How bright it is, thousands of lux: a summer noon, just after sunset, under a full moon (a quarter of a lux), and a lit room. Rain and thick fog leave about a tenth of the sun. */
export const brightness = (p: Place): number => (p.sky === "indoors" ? 0.3 : p.sky === "dusk" ? 0.4 : p.sky === "night" ? 0.00025 : p.fog || p.rain ? 10 : 100);
const FLOOR: Record<Place["ground"], string> = { boards: "oak", grass: "grass", tarmac: "asphalt", bench: "beech", carpet: "carpet", concrete: "concrete", tiles: "tile", earth: "soil", sand: "sand" };
const LOOKS: Record<string, string> = { turf: "grass", water: "water", fence: "pine", wall: "plaster", tarmac: "asphalt", brick: "brick", shed: "pine", stone: "concrete", flowers: "leaves" },
  SHINES: Record<string, string> = { wood: "pine", glass: "glass", clear: "glass", metal: "steel", cloth: "cotton", rubber: "rubber" };
/** What a thing is made of where it's hit: what it says, or what it plainly looks like. Nothing at all when that can't be told, such as something painted. */
export function madeOf(t: Thing, hit = 0): string | undefined {
  const m = Array.isArray(t.mat) ? t.mat[hit] : t.mat;
  if (m) return m;
  if (t.as === "tree") return hit ? "leaves" : undefined;
  return (t.as && LOOKS[t.as]) || SHINES[t.bits[0]?.shine ?? ""];
}
const nameOf = (id: string) => OUTSIDE[id]?.name ?? id,
  CLEAR = new Set(["glass", "toughglass", "acrylic", "acrylicx", "poly", "mirror", "water"]);

type Skin = number[];
const UNKNOWN: Skin = [NaN, 0, NaN, NaN, NaN, NaN, 293.15, 1];
/** One surface as the engine wants it: laser, clear, echo, eps, sigma, glow, temperature and how matt. */
function skinOf(id: string | undefined, by: Spec["by"], temp: number): Skin {
  if (by === "pair") {
    const c = !!id && CLEAR.has(id);
    return [c ? 0 : 1, c && id !== "mirror" && id !== "water" ? 0.9 : 0, NaN, NaN, NaN, NaN, temp, 1];
  }
  if (!id || !(id in SENSED || id in OUTSIDE)) return [...UNKNOWN.slice(0, 6), temp, 1];
  // A page may say how it does square on, over 100 for something shiny.
  return [senseOf(id, "laser") / 100, senseOf(id, "through") / 100, 1 - senseOf(id, "echo") / 100, senseOf(id, "eps"), senseOf(id, "sigma"), senseOf(id, "glow"), temp, MIRRORS.has(id) ? 0 : 1];
}
/** Something a sensor did or didn't see, in words. */
export type Note = { eye: string; missed: string[]; unknown: string[] };

export class Senses {
  private made: (string | undefined)[];
  private names: string[];
  private warm: (number | undefined)[];
  private skins = new Map<Spec["by"], number[]>();
  private specs = new Map<Eye, Spec>();
  private told = new Map<Eye, { missed: Set<string>; unknown: Set<string> }>();
  readonly klx: number;
  private temp: number;
  constructor(private s: Sim) {
    const p = s.place,
      own = new Array<undefined>(s.own).fill(undefined);
    this.klx = brightness(p);
    this.temp = 273.15 + (s.o.weather?.temp ?? 20);
    this.made = [FLOOR[p.ground], ...own, ...p.things.flatMap((t) => t.hits.map((_, i) => madeOf(t, i)))];
    this.warm = [undefined, ...own, ...p.things.flatMap((t) => t.hits.map(() => t.warm))];
    this.names = ["the ground", ...own.map(() => "itself"), ...p.things.flatMap((t) => t.hits.map(() => t.name))];
  }
  spec(e: Eye): Spec {
    let x = this.specs.get(e);
    if (!x) this.specs.set(e, (x = specOf(e)));
    return x;
  }
  private skin(by: Spec["by"]) {
    let l = this.skins.get(by);
    if (!l) this.skins.set(by, (l = this.made.flatMap((id, i) => skinOf(id, by, this.warm[i] === undefined ? this.temp : 273.15 + this.warm[i]!))));
    return l;
  }
  /** Light lost to rain or fog for each metre. */ private get fog() {
    const w = this.s.o.weather;
    return w && this.s.place.sky !== "indoors" ? dims(w) : 0;
  }
  /** Whether there's too little light for it to see by. A laser and radar bring their own. */ dark(e: Eye) {
    return this.spec(e).by === "pair" && this.klx < BLIND;
  }
  /** What it gets back along each ray, no further than `far` metres. Something nobody has published a figure for counts as seen, and is noted down. */
  look(e: Eye, from: Vec, dirs: Vec[], far: number): Back[] {
    const c = this.spec(e),
      { w } = this.s;
    if (this.dark(e)) return dirs.map(() => ({ d: Infinity, hit: -2, strong: 0, lost: true, unsure: false, past: -2 }));
    const l = this.skin(c.by),
      skip = e.item.link;
    const back = c.by === "radar" ? w.sense("radar", from, dirs, l, [c.far, c.of, 24], skip) : w.sense("laser", from, dirs, l, c.by === "laser" ? [c.far, c.of, c.lamp ?? 0, this.fog, this.klx] : /* Cameras: anything they can make out at all is seen as far as they reach. */ [far, 0.01, 0, 0, 0], skip);
    let t = this.told.get(e);
    if (!t) this.told.set(e, (t = { missed: new Set(), unknown: new Set() }));
    const own = this.s.own;
    return back.map((b) => {
      if (b.unsure && (b.hit >= own || b.hit === -1)) {
        const id = this.made[b.hit + 1];
        t!.unknown.add(id ? nameOf(id) : this.names[b.hit + 1]);
      }
      if (b.past >= own) t!.missed.add(this.names[b.past + 1]);
      return b.d <= far ? b : { ...b, d: Infinity };
    });
  }
  /** How far it sees an ordinary dull surface here, m: the 17% grey card that sensor makers use. What it has to go on when it decides how fast is safe. */
  reach(e: Eye, far: number): number {
    const c = this.spec(e);
    if (c.by !== "laser") return far;
    const strong = (d: number) => ((0.17 / c.of) * (c.far / d) ** 2 * Math.exp(-2 * this.fog * d)) / (c.lamp ? Math.sqrt(1 + (0.17 * this.klx) / c.lamp) : 1);
    let a = 0.01,
      b = far;
    if (strong(b) >= 1) return b;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (strong(m) >= 1) a = m;
      else b = m;
    }
    return a;
  }
  /** The temperature a heat camera shows along each ray, °C. Not a number where nobody prints how the surface glows. */
  heat(e: Eye, from: Vec, dirs: Vec[]): number[] {
    const w = this.s.o.weather;
    return this.s.w.warmth(from, dirs, this.skin("heat"), [this.spec(e).far, this.temp, w?.rain || w?.fog ? 1 : 0], e.item.link).map((t) => t - 273.15);
  }
  /** What it has missed, and what's only taken to be seen, so far. */
  notes(e: Eye): Note {
    const t = this.told.get(e);
    return { eye: e.name, missed: [...(t?.missed ?? [])], unknown: [...(t?.unknown ?? [])] };
  }
  /** The same in a sentence or two, or nothing when there's nothing to say. */
  says(e: Eye): string {
    const { missed, unknown } = this.notes(e),
      c = this.spec(e),
      and = (l: string[]) => (l.length > 3 ? `${l.slice(0, 3).join(", ")} and more` : l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0]),
      out: string[] = [];
    if (this.dark(e)) return "It's too dark for it to see anything, so it can't keep clear of things.";
    if (c.sun && this.klx > c.sun) out.push("Its maker doesn't say how well it does in sun as bright as this.");
    if (missed.length) out.push(`It gets too little back from ${and(missed)}.`);
    if (unknown.length) out.push(`Not known how well it sees ${and(unknown)}, so it's shown as seen.`);
    return out.join(" ");
  }
}
