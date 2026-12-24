// What an entry in the library holds. A number is a row: the value, what kind of number it is, the page it came from, and what exactly was measured.
import type { SourceId } from "./sources";
import type { ToolId } from "./tools";
import type { HazardId } from "./safety";
/** Where a number comes from, best first. Nothing is ever filled in without saying so. */
export const KINDS = { l: "the least the standard or maker promises", m: "typical, from the maker's sheet", p: "measured, in a published test", b: "typical, from a handbook", s: "printed by a shop", w: "worked out from the others", n: "no source: set by us so the sums can run" } as const;
export type Kind = keyof typeof KINDS;
/** Value, kind, page, what was measured. Some rows add a fifth thing: a strip's width or a rope's thickness in mm, how many times it was bent, the hardness scale, or what happens at that heat. "far" marks a row that measures the same thing as the main one and still differs by more than a tenth. */
export type Num = readonly [v: number, kind: Kind, from: SourceId | "", of?: string, extra?: string | number];
/** Each property's plain name, its unit, and what it tells you. */
export const PROPS = {
  rho: ["Density", "kg/m³", "How heavy a cubic metre is. Water is 1000."],
  e: ["Stiffness", "GPa", "How hard it is to stretch or bend. Steel is 210, pine about 10, rubber 0.004."],
  eAcross: ["Stiffness across", "GPa", "The same, across the grain or the layers."],
  slant: ["Stiffness on the slant", "GPa", "Woven cloth pulled at 45° to its threads, which is where it gives most."],
  nu: ["Sideways squeeze", "", "How much thinner it gets for each bit it's stretched. Poisson's ratio."],
  gives: ["Starts to give", "MPa", "Past this it stays bent when you let go."],
  pulled: ["Breaks when pulled", "MPa", "1 MPa is about 10 kg hanging on each square centimetre."],
  pulledAcross: ["Pulled across", "MPa", "The same, across the grain or the layers."],
  bent: ["Breaks when bent", "MPa", "The stress at the skin of a bar as it snaps."],
  bentAcross: ["Bent across", "MPa", "The same, across the grain."],
  squeezed: ["Breaks when squeezed", "MPa", "For foam and rubber, the load that squashes it by the amount given."],
  squeezedAcross: ["Squeezed across", "MPa", "The same, across the grain."],
  tires: ["Tires at", "MPa", "What it can take over and over, for the number of times given."],
  stretch: ["Stretch before it breaks", "%", "A lot means it bends and warns you. A little means it snaps."],
  tough: ["Takes a knock", "", "The energy it soaks up before it cracks. Compare only rows with the same test."],
  hard: ["Hardness", "", "How well it stands dents and scratches. Compare only rows with the same scale."],
  hot: ["Hottest it can work", "°C", "Keep it under this while it's carrying a load."],
  turns: ["What heat does", "°C", "Where it softens, melts, chars or burns."],
  carries: ["Carries heat", "W/m·K", "Copper is nearly 400, wood about 0.12, foam 0.03."],
  holds: ["Holds heat", "J/kg·K", "The energy that warms a kilo by one degree. Water is 4186."],
  grows: ["Grows with heat", "µm/m·K", "Thousandths of a millimetre for each metre and each degree."],
  drinks: ["Takes up water", "%", "How much heavier it gets when it's soaked."],
  shrinks: ["Shrinks", "%", "How much smaller it ends up once it has set, dried or been fired."],
  weight: ["Weight of a square metre", "g/m²", "How cloth and paper are sold."],
  thick: ["Thickness", "mm", ""],
  strip: ["A strip breaks at", "N", "The pull that breaks a strip of the width given. 10 N is about a kilo."],
  laser: ["Sends back laser light", "%", "How much of a distance sensor's near-infrared light comes back. Matt white is 100. Something shiny can beat that when it's hit square on, and sends back almost nothing at a slant."],
  through: ["Lets laser light through", "%", "A distance sensor sees through it to whatever is behind."],
  echo: ["Soaks up a sonar's sound", "%", "At 40 kHz. The rest bounces off."],
  eps: ["Slows radio", "", "Permittivity, near 24 GHz. The further it is from 1, the better a radar sees it."],
  sigma: ["Soaks up radio", "S/m", "Conductivity at 24 GHz. A metal sends back everything."],
  glow: ["Gives off heat as light", "", "Emissivity, 0 to 1. A heat camera reads something near 1 rightly. Near 0 it shows whatever is mirrored in it."],
  breaks: ["Breaks at", "N", "The pull that breaks it, new and with no knot unless it says so. 10 N is about a kilo."],
} as const satisfies Record<string, readonly [string, string, string]>;
export type Prop = keyof typeof PROPS;
/** The ways to work something at home. */
export const WAYS = {
  print: "Print", cure: "Wash and cure", saw: "Saw", curve: "Saw a curve", knife: "Cut by hand", laser: "Laser", route: "Route or mill", plotter: "Cutting machine", hotwire: "Hot wire", plasma: "Plasma", waterjet: "Waterjet", drill: "Drill", tap: "Cut a thread", punch: "Punch", turn: "Turn on a lathe",
  bend: "Bend cold", heatbend: "Bend with heat", steam: "Steam and bend", vacuum: "Vacuum form", fold: "Fold", shape: "Shape by hand", cast: "Pour", fire: "Fire", bake: "Bake",
  sew: "Sew by machine", stitch: "Sew by hand", knit: "Knit", iron: "Iron", wash: "Wash", glue: "Glue", screw: "Screw or nail", rivet: "Rivet", solder: "Solder", braze: "Silver solder", weld: "Weld", hotair: "Weld with hot air", anneal: "Soften or relieve", harden: "Harden", sand: "Sand and smooth", paint: "Paint", lay: "Lay", knot: "Tie", splice: "Splice", end: "Finish an end", order: "Have it made", tip: "Good to know",
} as const;
export type WayId = keyof typeof WAYS;
/** One way to work a material: what you need, the settings, and how it goes wrong. `need` lists the tools it takes; inside each list any one will do. */
export type Way = { way: WayId; name?: string; with: string; need: readonly (readonly ToolId[])[]; away?: true; set?: Readonly<Record<string, string>>; exact?: string; small?: string; bend?: string; wrong?: string; from: SourceId | ""; /** Where the figures come from that the first page doesn't print. */ also?: readonly SourceId[] };
export type Cur = "GBP" | "EUR" | "USD" | "CAD" | "DKK";
/** One size a shop sells: its shape, its size, the thicknesses in mm, and what one real piece cost. */
export type Size = { form: string; size: string; t?: readonly number[]; price?: number; cur?: Cur; buys?: string; noTax?: true; shop?: string; from: SourceId | ""; month?: string; /** The very piece the price buys, in mm: long, wide, thick (0 where the page doesn't say), and a tube's wall. */ mm?: readonly number[]; /** How many pieces the price buys, if not one. */ n?: number; /** What the pack weighs, if it's sold by weight. */ kg?: number; /** A hide's size in square metres. */ m2?: number };
export type Outdoors = "yes" | "treated" | "short" | "no";
export type Food = "yes" | "care" | "no";
/** Whether a cut edge comes apart. "little" is cloth whose coating holds it together. */
export type Frays = "yes" | "little" | "no";
/** Everything about a material but the main numbers, which are in main.ts. */
export type More = {
  what: string; grade: string; standard: string; uk?: string; eu?: string; us?: string; words: string;
  /** Where on its page each main number is printed. */ seen: Readonly<Record<string, string>>;
  num: Readonly<Partial<Record<Prop, readonly Num[]>>>;
  outdoors: readonly [Outdoors, string]; food: readonly [Food, string]; /** Only for what's woven, knitted, felted or cut from a hide. */ frays?: readonly [Frays, string, SourceId | ""]; conducts?: true; clear?: true; magnetic?: true; facts: readonly SourceId[];
  sizes: readonly Size[]; ways: readonly Way[]; joins: readonly string[]; wont: readonly string[]; finish: readonly string[];
  danger: readonly string[]; never: readonly string[]; hazards: readonly HazardId[]; gaps: readonly Prop[]; /** What to do if it goes wrong: first aid, and the page that says so. */ urgent?: readonly (readonly [string, SourceId])[]; /** The small print. {key} stands for a page in sources.ts, here and in the lists above. */ small?: string;
};
