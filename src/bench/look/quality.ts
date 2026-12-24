// How much work goes into the picture. There are four ready-made levels, and "automatic" picks one for the graphics chip it finds and steps down if that turns out to be too much. Any part of a level can be changed by hand.

export type Quality = {
  /** Most dots drawn, millions. A sharper screen than that is drawn a little softer. */ dots: number;
  /** How many times each edge is looked at to smooth it. */ smooth: number;
  /** Width of the picture that shadows are read from. */ shadow: number;
  /** Looks taken at each spot to see how shut in and how shaded it is, against the usual. */ shade: number;
  /** How much grass and how many trees, against the usual. */ plants: number;
  /** Bright light spills over its edges. */ glow: boolean;
  /** Shafts of sunlight past whatever's in front of the sun. */ rays: boolean;
  /** Dust, spray and rain in the air, against the usual. */ bits: number;
  /** Lamps on the machine light what's round it. */ lamps: boolean;
  /** Pictures a second in the small window. */ small: number;
};
export type Level = "low" | "medium" | "high" | "ultra";
export const LEVELS: Record<Level, Quality> = {
  low: { dots: 1.3, smooth: 0, shadow: 1024, shade: 0.45, plants: 0.25, glow: false, rays: false, bits: 0.35, lamps: false, small: 6 },
  medium: { dots: 2.4, smooth: 2, shadow: 2048, shade: 0.7, plants: 0.55, glow: true, rays: false, bits: 0.7, lamps: true, small: 10 },
  high: { dots: 4.4, smooth: 4, shadow: 2048, shade: 1, plants: 1, glow: true, rays: true, bits: 1, lamps: true, small: 13 },
  ultra: { dots: 8.3, smooth: 4, shadow: 4096, shade: 1.5, plants: 1.7, glow: true, rays: true, bits: 1.8, lamps: true, small: 24 },
};
export const ORDER: Level[] = ["low", "medium", "high", "ultra"];
/** What each part is called on the settings page, and the choices it has. */
export const PARTS: { id: keyof Quality; name: string; says: string; list: [number | boolean, string][] }[] = [
  {
    id: "dots",
    name: "Sharpness",
    says: "how many dots are drawn",
    list: [
      [1.3, "Soft"],
      [2.4, "Medium"],
      [4.4, "Sharp"],
      [8.3, "Sharpest"],
    ],
  },
  {
    id: "smooth",
    name: "Smooth edges",
    says: "no staircases along slanting lines",
    list: [
      [0, "Off"],
      [2, "Some"],
      [4, "Full"],
    ],
  },
  {
    id: "shadow",
    name: "Shadows",
    says: "how fine their edges are",
    list: [
      [1024, "Rough"],
      [2048, "Fine"],
      [4096, "Finest"],
    ],
  },
  {
    id: "shade",
    name: "Soft shade",
    says: "in corners, and at the edge of shadows",
    list: [
      [0.45, "Rough"],
      [0.7, "Medium"],
      [1, "Smooth"],
      [1.5, "Smoothest"],
    ],
  },
  {
    id: "plants",
    name: "Grass and trees",
    says: "how thickly they grow",
    list: [
      [0.25, "Thin"],
      [0.55, "Medium"],
      [1, "Thick"],
      [1.7, "Lush"],
    ],
  },
  {
    id: "bits",
    name: "Dust, spray and rain",
    says: "how much is in the air",
    list: [
      [0.35, "Little"],
      [0.7, "Some"],
      [1, "Plenty"],
      [1.8, "Most"],
    ],
  },
  {
    id: "glow",
    name: "Glow",
    says: "bright light spills over its edges",
    list: [
      [false, "Off"],
      [true, "On"],
    ],
  },
  {
    id: "rays",
    name: "Sunbeams",
    says: "shafts of light past what's in front of the sun",
    list: [
      [false, "Off"],
      [true, "On"],
    ],
  },
  {
    id: "lamps",
    name: "Working lamps",
    says: "the machine's lights light the ground",
    list: [
      [false, "Off"],
      [true, "On"],
    ],
  },
  {
    id: "small",
    name: "Small picture",
    says: "how often what it sees is redrawn",
    list: [
      [6, "6 a second"],
      [10, "10 a second"],
      [13, "13 a second"],
      [24, "24 a second"],
    ],
  },
];

/** What a browser will say about the machine it's on. */
export type Rig = { /** What the graphics chip calls itself, if it says. */ chip: string /** Processor cores. */; cores: number /** A phone or a tablet. */; touch: boolean };
/** The level to start at. A chip nobody here has heard of starts in the middle, and the timing sorts it out. */
export function guess(r: Rig): Level {
  const c = r.chip.toLowerCase();
  // No graphics chip at all: the processor is drawing it.
  if (/swiftshader|llvmpipe|software|basic render/.test(c)) return "low";
  if (r.touch) return /apple/.test(c) ? "medium" : "low";
  const apple = /apple m(\d+)\s*(pro|max|ultra)?/.exec(c);
  if (apple) return apple[2] === "max" || apple[2] === "ultra" ? "ultra" : "high";
  if (/rtx|radeon rx [6-9]\d{3}|radeon pro w|arc\s?(\(tm\)\s*)?[ab]\d{3}/.test(c)) return "ultra";
  if (/gtx|radeon rx|radeon pro|quadro/.test(c)) return "high";
  if (/uhd|hd graphics|iris|radeon|vega|mali|adreno/.test(c)) return /iris xe|iris\(r\) xe/.test(c) ? "medium" : "low";
  // Safari and Firefox often only say "Apple GPU", or nothing.
  return r.cores >= 8 ? "high" : "medium";
}

/** What somebody has chosen: a level or automatic, and any parts set by hand. */
export type Choice = { level: Level | "auto"; own: Partial<Quality> };
type Shelf = Pick<Storage, "getItem" | "setItem">;
const SHELF = "bench.graphics";
export function loadChoice(from: Shelf): Choice {
  try {
    const x = JSON.parse(from.getItem(SHELF) ?? "{}") as Partial<Choice> | null;
    const own = Object.fromEntries(PARTS.flatMap((p) => (p.list.some(([v]) => v === x?.own?.[p.id]) ? [[p.id, x?.own?.[p.id]]] : [])));
    return { level: ORDER.includes(x?.level as Level) ? (x?.level as Level) : "auto", own };
  } catch {
    return { level: "auto", own: {} };
  }
}

/** Below this many pictures a second for this many seconds, automatic steps down one level. */
export const SLOW = 40;
const PATIENCE = 2.5;
/** Holds the choice, and works out what to draw with. */
export class Graphics {
  private ears = new Set<() => void>();
  choice: Choice;
  /** What automatic has settled on. */ auto: Level = "high";
  chip = "";
  /** Pictures a second, smoothed. */ fps = 0;
  private slow = 0;
  private seen = 0;
  private made?: Quality;
  constructor(private shelf?: Shelf) {
    this.choice = shelf ? loadChoice(shelf) : { level: "auto", own: {} };
  }
  /** Tells it what it's running on. */
  meet(r: Rig) {
    if (this.chip) return;
    this.chip = r.chip || "a graphics chip that doesn't give its name";
    this.auto = guess(r);
    this.tell();
  }
  get level(): Level {
    return this.choice.level === "auto" ? this.auto : this.choice.level;
  }
  /** The same object until something changes, so it can be compared. */
  get now(): Quality {
    return (this.made ??= { ...LEVELS[this.level], ...this.choice.own });
  }
  choose(level: Choice["level"]) {
    this.keep({ level, own: {} });
  }
  set<K extends keyof Quality>(id: K, v: Quality[K]) {
    const own = { ...this.choice.own, [id]: v };
    if (LEVELS[this.level][id] === v) delete own[id];
    this.keep({ ...this.choice, own });
  }
  private keep(c: Choice) {
    this.choice = c;
    this.slow = this.seen = 0;
    try {
      this.shelf?.setItem(SHELF, JSON.stringify(c));
    } catch {
      /* It lasts until the page is closed. */
    }
    this.tell();
  }
  /** Called after every picture with the seconds since the last. A single long one, such as when the window comes back, says nothing. */
  tick(dt: number) {
    if (dt <= 0 || dt > 0.25) return;
    this.fps += (1 / dt - this.fps) * (this.fps ? Math.min(1, dt * 1.5) : 1);
    this.seen += dt;
    // The first few seconds go on getting things ready.
    if (this.choice.level !== "auto" || this.seen < 3) return;
    this.slow = this.fps < SLOW ? this.slow + dt : 0;
    const i = ORDER.indexOf(this.auto);
    if (this.slow > PATIENCE && i > 0) {
      this.auto = ORDER[i - 1];
      this.slow = this.seen = 0;
      this.tell();
    }
  }
  hear = (f: () => void) => {
    this.ears.add(f);
    return () => {
      this.ears.delete(f);
    };
  };
  private tell() {
    this.made = undefined;
    for (const f of this.ears) f();
  }
}
/** The one the whole app shares. */
export const graphics = new Graphics(typeof localStorage === "undefined" ? undefined : localStorage);
/** What a picture's own drawing surface says about the chip behind it. */
export function rigOf(gl: WebGL2RenderingContext | WebGLRenderingContext): Rig {
  const x = gl.getExtension("WEBGL_debug_renderer_info");
  const chip = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
  // "ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)" is really just "Apple M2 Max".
  const plain = /Renderer: ([^,)]+)/.exec(chip)?.[1] ?? /ANGLE \([^,]+, ([^,]+?)( Direct3D.*)?(,|\))/.exec(chip)?.[1] ?? chip;
  return { chip: plain.replace(/\((R|TM)\)/gi, "").trim(), cores: navigator.hardwareConcurrency || 4, touch: matchMedia("(pointer: coarse)").matches };
}
