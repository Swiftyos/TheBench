// How whole things are put together. A small model names the parts of something and says which of these ways it goes together. The way knows what a foot, a post or a door is for, works out sizes from what each has to do, and puts them exactly where they go. Nothing here knows a single product.
import type { Drawing } from "../../draw/idea";
import type { Vec } from "../../sim/engine";
import { STUFF } from "../../machine/stuff";
import { STOCK } from "../parts";
import { OF, type Given, type Held, type Load, type Motion, type Of, type Piece, type Seat, type Setting, type Shape, type Side } from "../pieces";
import type { Named } from "../words";
import type { Rule } from "../electric-rules";

/** The ways there are, and the line a model picks each by. */
export const WAYS = {
  stand: "a foot, a post and something at the top: a lamp, a stool, a coat stand, a trophy, a tripod, a traffic light",
  case: "a box with things in it: a chest, a birdhouse, a clock, a speaker, a camera, an alarm, a cabinet, a case for electronics",
  table: "legs under a flat top, or a frame that carries something heavy: a table, a bench, a bed, a workbench, a chair",
  panel: "one flat board with things on its face: a sign, a picture, a rack of hooks, a board game, a wall shelf, a worktop",
  holder: "keeps one other thing in its place when you put it down: a phone stand, a bottle rack, a bookend, a tool holder",
  vessel: "a round container: a bottle, a cup, a bowl, a vase, a barrel, a jar with something in it, a plant pot",
  tool: "held in the hand, with an end that does the work: a hammer, a spoon, a sword, a brush, a clipper",
  vehicle: "goes along on wheels, water or air: a car, a cart, a boat, a sledge, a plane, a robot on wheels",
  spinner: "its main part turns on an axle: a windmill, a fan, gears, a lathe, a turntable, a coil winder",
  lever: "an arm that swings or tips on a pivot: a catapult, a seesaw, a crane, a robot arm, scales, a pendulum",
  tube: "long and round, or pipes and hoses: a telescope, a flute, a blowpipe, a rocket, a cannon, a water gun",
  hanging: "hangs in the air from a cord or a hook: a wind chime, a mobile, a string of flags, a bird feeder, a lantern",
  worn: "goes on a person: a mask, a hat, a dress, a costume of anything, armour, a bracelet, a buckle, shoes, a bag",
  figure: "looks like a person, an animal or a monster: a doll, a puppet, a statue, a soft toy, a robot that walks or stands",
  shelter: "big enough to get into or under: a shed, a tent, a greenhouse, a booth, a play house",
  net: "threads, loops or rings joined together: knitting, a rug, a knot, lace, chainmail, a wreath, a web",
  track: "something else runs along it or down it: a marble run, a slide, a toy railway, a launcher for toy cars",
  scene: "a small place to look at: a model town, a fortress, a landscape, a nativity, a diorama",
  jig: "for the workshop, holds or guides work while it is cut, glued, drilled or heated: a clamp, a saw guide, a kiln, a press",
  sheet: "cut or folded from something flat and thin: a card, a stencil, a paper or tape flower, a paper circuit, a flag, a coaster, a badge",
} as const;
export type WayId = keyof typeof WAYS;
export type Where = "desk" | "floor" | "wall" | "hung" | "outside" | "hand" | "body" | "water";
/** What it's for holding, and how big one of them is: front to back, left to right, up. */
export type Holds = { name: string; size: Vec; kg: number; n: number; round?: boolean };
/** A design made from scratch, as it's kept: only what somebody has said. Everything else is worked out from this, every time. `W` is the size of the whole thing: front to back, left to right, up, in millimetres. */
export type Idea = {
  name: string; ask: string; thing: string; works: string; /** What it's in the shape of, or has a picture of: a snowflake, a claw. */ shows?: string; way: WayId; of: Of; W: Vec; where: Where; parts: Named[]; holds?: Holds; /** Who or what weighs on it. */ bears?: { kg: number; says: string; /** Never comes off. */ always?: boolean; /** Nobody has said, so it's the usual. */ guess?: boolean };
  /** The numbers of theirs that went into it, as they said them. Only kept until the design has been held to the rest. */ heard?: string[];
  /** It was drawn: the drawing says what it's made of and where everything goes, and `parts` stays empty. */ draw?: Drawing;
  /** The hottest thing in it or on it, °C. */ hot?: number; /** Stays out in the rain. */ out?: boolean; /** Holds water, or stands in it. */ wet?: boolean; /** Food or drink touches it. */ food?: boolean; /** For small children. */ child?: boolean; /** It needs a circuit to do its job. */ electric?: boolean; /** The next number nobody has had yet. */ next?: number; /** What it notices, and what it does about it. */ rules?: Rule[];
};
/** One job in a way of putting things together. `says` finishes "Is the stitch band …?" for parts whose name nobody knows. */
export type Role = { id: string; says: string; words: RegExp; /** These have it wrong. */ not?: RegExp };
export type Way = { id: WayId; roles: Role[]; set(t: Table): void };
/** A piece nobody named that it can't do without. */
export type Extra = { name: string; shape: Shape; of?: Of; does: string; why: string; size?: Vec; role?: string; n?: number; on?: Piece; side?: Side; moves?: Piece["moves"]; form?: Piece["form"]; held?: Piece["held"]; kg?: number; color?: string; own?: boolean };

const G = 9.81, clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v)), DEG = 180 / Math.PI;
export const matOf = (of: Of) => STUFF[OF[of] ?? "pine"];
/** The next thickness up that shops sell, or the number itself, tidied, for what you print, cast or mould. */
export function stockUp(of: Of, t: number): number { const list = OF[of] ? STOCK[OF[of]!] : undefined; return list ? (list.find((x) => x >= t - 0.05) ?? Math.ceil(t)) : of === "printed plastic" ? Math.ceil(t * 5) / 5 : Math.ceil(t); }
/** How thick a round bar has to be so that this much force across it (N) bends it by no more than a share of its length, at half of what its material takes. Held at one end, or both. */
export function barFor(of: Of, long: number, push: number, o: { share?: number; both?: boolean; pipe?: boolean; least?: number } = {}): number {
  const m = matOf(of), L = long / 1000, k = o.pipe ? 0.6 : 1, I = (push * L ** 3) / ((o.both ? 48 : 3) * m.e * L * (o.share ?? 0.02)), stiff = ((64 * I) / (Math.PI * k)) ** 0.25, M = (push * L) / (o.both ? 4 : 1), strong = ((64 * M) / (Math.PI * m.ok * k)) ** (1 / 3); return Math.max(stiff * 1000, strong * 1000, o.least ?? 3);
}
/** How thick a board has to be to carry this many kilograms spread along it, sagging by no more than a share of the gap it crosses. */
export function boardFor(of: Of, span: number, deep: number, kg: number, share = 1 / 250): number {
  const m = matOf(of), L = span / 1000, b = Math.max(1, deep) / 1000, w = (kg * G) / Math.max(L, 1e-3), I = (5 * w * L ** 4) / (384 * m.e * L * share), stiff = ((12 * I) / b) ** (1 / 3), strong = Math.sqrt((6 * ((w * L * L) / 8)) / (b * (m.ok / 2))); return stockUp(of, Math.max(stiff, strong) * 1000);
}
/** How wide something has to be underneath so a push at the top doesn't send it over: `push` N at `high` mm, for something weighing `kg` with its weight at `mid` mm. Never less than leaning 12°. */
export const footFor = (kg: number, high: number, push: number, mid: number) => 2 * Math.max((push * high) / (Math.max(kg, 0.02) * G), mid * Math.tan(12 / DEG));
/** Roughly what a piece weighs, kg. Hollow things are mostly air. */
export function weigh(p: Piece, z: Vec = p.size): number { if (p.kg !== undefined) return p.kg; const v = z[0] * z[1] * z[2] * 1e-9, hollow = ["box", "tray", "cup", "bowl", "dome", "tube", "funnel"].includes(p.shape) ? 0.12 : ["rod", "disc", "wheel", "cone"].includes(p.shape) ? 0.7 : p.shape === "ball" ? 0.52 : 1; return p.shape === "bought" ? v * 700 : matOf(p.of).rho * v * hollow * (p.of === "printed plastic" && hollow > 0.5 ? 0.35 : 1); }
/** The size something of this shape usually has, for how wide it is, lying or standing the way it mostly does. */
export function natural(shape: Shape, wide: number, of: Of): Vec {
  const w = wide, flat = stockUp(of, clamp(w * 0.035, of === "printed plastic" ? 2 : 3, 30)); switch (shape) {
    case "ball": return [w, w, w]; case "dome": return [w, w, w * 0.7]; case "cone": case "funnel": return [w, w, w * 0.8]; case "bowl": return [w, w, w * 0.3]; case "cup": return [w, w, w * 1.1]; case "disc": case "board": return [w, w, flat]; case "sheet": return [w, w, 1]; case "ring": return [w, w, Math.max(4, w * 0.08)]; case "tray": return [w * 0.7, w, w * 0.18]; case "box": return [w * 0.7, w, w * 0.7]; case "block": return [w * 0.6, w, w * 0.4]; case "frame": return [flat, w, w]; case "cushion": return [w, w, w * 0.22]; case "wheel": return [w * 0.14, w, w]; case "roof": return [w * 0.8, w, w * 0.4]; case "wedge": return [w, w * 0.6, w * 0.4]; case "arch": return [w * 0.25, w, w * 0.7]; case "handle": return [w * 0.3, w * 0.2, w]; case "rod": case "tube": return [w, w, w * 8]; default: return [w, w, w];
  }
}

const UNDER = new Set<Side>(["underneath", "hanging below"]), bulk = (p: Piece) => p.size[0] * p.size[1] * p.size[2];
/** The table everything is laid out on. A way asks it for the pieces by the job they do, and puts them where they go. */
export class Table {
  /** Pieces that `add` has handed out already. */ private readonly taken = new Set<Piece>();
  readonly seats = new Map<number, Seat[]>(); readonly motions: Motion[] = []; readonly said: string[] = []; load?: Load; held?: Held;
  constructor(readonly idea: Idea, readonly pieces: Piece[], private readonly again: Map<number, Vec> = new Map()) {}
  /** Front to back, left to right, up: the whole thing. */
  get W(): Vec { return this.idea.W; }
  /** What most of it is made of. */
  get of(): Of { return this.idea.of; }

  // ---- finding pieces ----
  /** Every piece with one of these jobs, in the order they were named. */
  all(...roles: string[]): Piece[] { return this.pieces.filter((p) => p.n > 0 && roles.includes(p.role ?? "")); }
  /** Every piece whose name matches and that hasn't got a place yet. */
  named(re: RegExp): Piece[] { return this.pieces.filter((p) => p.n > 0 && !this.placed(p) && re.test(p.name)); }
  /** What it's on, and what's on it. The model is right about this nearly every time. */
  host(p: Piece): Piece | undefined { return p.on >= 0 ? this.pieces[p.on] : undefined; }
  on(p: Piece): Piece[] { const i = this.pieces.indexOf(p); return this.pieces.filter((q) => q.n > 0 && q.on === i); }
  /** What was said about it, word for word. The dictionary may have moved it since. */
  word(p: Piece): Named | undefined { return this.idea.parts.find((n, i) => (n.id ?? `p${i + 1}`) === p.id); }
  /** Straight above it, and straight below it. What has a job comes first, then what most stands on, then the biggest. "Legs under the seat" and "a seat on the legs" come to the same. */
  above(p: Piece): Piece[] { const h = this.host(p); return [...(h && UNDER.has(p.side) ? [h] : []), ...this.on(p).filter((q) => q.side === "top")].filter((q) => q.shape !== "hole" && q.shape !== "slot" && q.shape !== "cord").sort((a, b) => Number(!!b.role) - Number(!!a.role) || this.tower(b) - this.tower(a) || bulk(b) - bulk(a)); }
  /** How many things stand one on another from this one up. */
  private tower(p: Piece, seen = new Set<Piece>()): number { if (seen.has(p)) return 0; seen.add(p); return 1 + Math.max(0, ...this.on(p).filter((q) => q.side === "top").map((q) => this.tower(q, seen))); }
  below(p: Piece): Piece[] { const h = this.host(p); return [...(h && (p.side === "top" || p.side === "inside") ? [h] : []), ...this.on(p).filter((q) => UNDER.has(q.side))]; }
  /** Everything that stands one on another, from the floor up. Of two on the same thing the first in `above` counts. */
  pile(): Piece[] { let p: Piece | undefined = this.pieces.find((q) => q.n > 0); const seen = new Set<Piece>(); while (p && !seen.has(p) && this.below(p).length) { seen.add(p); p = this.below(p)[0]; } const list: Piece[] = []; while (p && !list.includes(p)) { list.push(p); p = this.above(p).find((q) => !list.includes(q)); } return list; }
  /** The first with this job. If nobody named one and it can't do without, it's put in, and says why. */
  one(role: string): Piece | undefined; one(role: string, make: Omit<Extra, "role">): Piece;
  one(role: string, make?: Omit<Extra, "role">): Piece | undefined { return this.all(role)[0] ?? (make ? this.add({ ...make, role }) : undefined); }
  /** Puts in a piece nobody named. Its number comes from its name, so it's the same one next time. */
  add(x: Extra): Piece {
    // Somebody named it, or changed one the bench had put in: that one's used, with whatever they settled about it.
    const had = this.pieces.find((p) => p.n > 0 && !this.taken.has(p) && !this.placed(p) && p.name.toLowerCase() === x.name.toLowerCase());
    if (had) { const w = this.word(had); this.taken.add(had); if (!w?.shape) had.shape = x.shape; if (!w?.of) had.of = x.of ?? this.of; had.n = w?.count ?? x.n ?? 1; had.does ||= x.does; had.on = x.on ? this.pieces.indexOf(x.on) : had.on; had.side = x.side ?? had.side; for (const k of ["role", "form", "held", "kg", "own"] as const) if (x[k] !== undefined) Object.assign(had, { [k]: x[k] }); had.color ??= x.color; return had; }
    let name = x.name; for (let i = 2; this.pieces.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) name = `${x.name} ${i}`;
    const p: Piece = { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, does: x.does, n: x.n ?? 1, shape: x.shape, of: x.of ?? this.of, size: x.size ?? natural(x.shape, 20, x.of ?? this.of), on: x.on ? this.pieces.indexOf(x.on) : 0, side: x.side ?? "top", spot: "middle", moves: x.moves ?? "fixed", added: x.why, guess: true, ...(x.role ? { role: x.role } : {}), ...(x.form ? { form: x.form } : {}), ...(x.held ? { held: x.held } : {}), ...(x.kg === undefined ? {} : { kg: x.kg }), ...(x.color ? { color: x.color } : {}), ...(x.own ? { own: true } : {}) }; this.taken.add(p); this.pieces.push(p); this.say(`${name}: put in, ${x.why}`); return p;
  }
  /** Leaves one out. Whatever was on it goes on what it was on. */
  drop(p: Piece, why: string) { const i = this.pieces.indexOf(p), to = p.on >= 0 ? p.on : this.pieces.findIndex((q) => q !== p && q.n > 0); for (const q of this.pieces) if (q.on === i) q.on = to; p.n = 0; this.seats.delete(i); this.say(`${p.name}: left out, ${why}`); }

  // ---- sizes ----
  /** The size you'd like it to be. Anything somebody has settled stays as they said, and so does whatever grew to fit what goes in it. */
  fit(p: Piece, like: Vec = natural(p.shape, Math.max(p.size[0], p.size[1]), p.of)): Vec { const more = this.again.get(this.pieces.indexOf(p)); return like.map((v, a) => p.given?.[a] ?? Math.max(p.guess ? v : p.size[a], more?.[a] ?? 0)) as Vec; }
  /** As it is now. */
  size(p: Piece): Vec { return this.fit(p, p.size); }
  /** Another shape, or another material, for a piece whose name misled the dictionary. */
  turnInto(p: Piece, shape: Shape, of?: Of) { p.shape = shape; if (of) p.of = of; }

  // ---- places. The middle of the floor under it is 0, 0, 0 ----
  /** Puts a piece where it goes. With more places than one there are that many of it. */
  put(p: Piece, ...seats: Seat[]): Seat[] {
    const i = this.pieces.indexOf(p), list = seats.map((s): Seat => { const z = s.size ?? this.size(p); /* A short fat post is a disc, or it would come out lying down. */ return { ...s, size: z, ...((p.shape === "rod" || p.shape === "tube") && !s.as && !s.tip && z[2] < 1.02 * Math.max(z[0], z[1]) && Math.abs(z[0] - z[1]) < 1 ? { as: p.shape === "rod" ? ("disc" as const) : ("ring" as const) } : {}) }; }); this.seats.set(i, [...(this.seats.get(i) ?? []), ...list]); p.n = this.seats.get(i)!.length; p.size = list[0].size!; return list;
  }
  placed(p: Piece): boolean { return this.seats.has(this.pieces.indexOf(p)); }
  /** Where the first of them is. */
  at(p: Piece): Seat | undefined { return this.seats.get(this.pieces.indexOf(p))?.[0]; }
  /** A bar from here to there, at any slant. `thick` is front to back and side to side as if it stood up. */
  bar(p: Piece, a: Vec, b: Vec, thick: number | [number, number], o: Partial<Seat> = {}): Seat[] {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), [x, y] = Array.isArray(thick) ? thick : [thick, thick], tip = Math.acos(clamp(d[2] / L, -1, 1)) * DEG, turn = Math.hypot(d[0], d[1]) < 1e-6 ? 0 : Math.atan2(d[1], d[0]) * DEG; return this.put(p, { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size: [x, y, L], ...(tip > 0.01 ? { tip, turn } : {}), ...o });
  }
  /** Spread evenly round an upright middle, each facing out: hooks on a post, petals, spokes. `r` is out to the inside of each, `z` the height of its middle. With a `tip` each stands with its foot at `r` and `z` and leans out by that many degrees: petals, leaves, branches. */
  round(p: Piece, r: number, z: number, o: { n?: number; from?: number; at?: Vec } & Partial<Omit<Seat, "at">> = {}): Seat[] {
    const { n = p.n, from = 0, at: c = [0, 0, 0], ...more } = o, s = more.size ?? this.size(p); return this.put(p, ...Array.from({ length: n }, (_, i): Seat => { const a = from + (360 * i) / n, lean = (more.tip ?? 0) / DEG, R = r + (more.tip ? (s[2] / 2) * Math.sin(lean) : s[0] / 2), up = more.tip ? (s[2] / 2) * Math.cos(lean) : 0, q = a / DEG; return { at: [c[0] + R * Math.cos(q), c[1] + R * Math.sin(q), z + up], turn: a, way: [1, 0, 0], ...more, size: s }; }));
  }

  // ---- what it does ----
  /** Lets a piece open, turn or slide, taking all that's on it along. */
  move(p: Piece, m: Omit<Motion, "id" | "p"> & { id?: string }): string { const id = m.id ?? `${p.id}${m.k === undefined ? "" : `-${m.k + 1}`}`; this.motions.push({ ...m, id, p }); return id; }
  /** What it has to carry, and on what. */
  bear(l: Load) { this.load = l; }
  /** What keeps it up, when it doesn't stand by itself. */
  hold(by: Held) { this.held = by; }
  /** Something it worked out or changed that somebody would want to know. */
  say(text: string) { if (!this.said.includes(text)) this.said.push(text); }
  done(): Setting { return { pieces: this.pieces, seats: this.seats, motions: this.motions, said: this.said, ...(this.load ? { bears: this.load } : {}), ...(this.held ? { held: this.held } : {}) }; }
}
export type { Given, Held, Load, Motion, Named, Of, Piece, Seat, Shape, Side, Vec };
