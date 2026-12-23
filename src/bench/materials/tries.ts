// Tries real materials on one piece: what's asked of it, what rules a material out, how thick it has to be, how it's made with their tools, and what's in it. choose.ts weighs up what's left.
import type { Shape } from "../things/pieces";
import { PIPES, SQUARE, WORK, biggest, bodyOf, comesAs, comesIn, got, hard, upTo, type Body, type Form } from "./forms";
import { IDS, MATERIALS, isSoft, left, rows, type GroupId, type Material, type MaterialId } from "./index";
import { JOBS, nameOf, named, type Job } from "./jobs";
import { inBench } from "./pick";
import type { ToolId } from "./tools";
import { job } from "./usual";
import { canMake, type Can } from "./workshop";

/** One piece, as a designer would put it. Anything left out is read from the words. */
export type Piece = {
  /** A few words. If it has a name, put that first: "shelf: holds the books up". */ does: string; shape: Shape;
  /** mm as it sits: left to right, front to back, up. */ size: readonly [wide: number, deep: number, tall: number];
  /** Kilograms it has to carry, and whether they ever come off. */ load?: number; always?: boolean;
  wet?: boolean; /** The hottest it gets, °C. */ hot?: number; food?: boolean; outside?: boolean; seeThrough?: boolean; soft?: boolean;
  /** What they own. */ tools: readonly ToolId[]; /** The most that what's in it may cost, in dollars. */ budget?: number;
  /** What other pieces of the same thing are made of already. */ beside?: readonly MaterialId[]; /** Only what the Bench can draw and test today. */ bench?: boolean;
};

// ---- everything asked of it, in one place ----
export type Ask = Body & { p: Piece; jobs: ReadonlySet<Job>; /** What the words say it's made of. */ said: ReturnType<typeof named>; /** What things of this name are usually made of. */ usual: readonly MaterialId[]; /** Kilograms, and whether somebody gave them. */ F: number; given: boolean; always: boolean; pull: boolean; arm: boolean; /** Held up all over, so nothing bends it. */ rests: boolean; /** °C, if it matters. */ hot?: number; wet: boolean; food: boolean; outside: boolean; clear: boolean; soft?: boolean };
/** Our own weights, in kilograms: somebody on it, and the push of a hand on a piece that holds something, on any other, and on one that's only looked at. */
const PERSON = 100, HOLD = 5, PUSH = 2, TOUCH = 0.5, HOTDRINK = 95;
const COMESOFF = /\b(handles?|levers?|lifts?|seats?|steps?|stands? on|sits? (on|in)|swings?|push(es|ed)?|pulls?|wheels?|clamps?|catch(es)?|cranks?|knobs?|now and then)\b/, SHELL = /\b(shells?|housings?|cas(e|ing)s?|covers?|hoods?|canopy|shroud|skins?|hollow|enclosures?|shades?|hats?)\b/;
const OUTDOORS = /\b(outdoors?|outside(?! (of|edge|diameter|shape|face|wall|layer|curve))|weather ?-?proof|patio|balcony|in the (rain|sun|snow)|keeps the (rain|weather) (off|out))\b|\bgarden (tables?|bench(es)?|seats?|gates?|fences?|chairs?|sheds?)\b/;
export function read(p: Piece): Ask {
  const t = p.does.toLowerCase().replace(/[’]/g, "'"), name = nameOf(t), jobs = new Set((Object.keys(JOBS) as Job[]).filter((j) => JOBS[j][0].test(t))), has = (...l: Job[]) => l.some((j) => jobs.has(j)), drop = (...l: Job[]) => l.forEach((j) => jobs.delete(j)), b = bodyOf(p.shape, p.size, SHELL.test(name) || (["cone", "ball"].includes(p.shape) && has("glows", "worn", "clear"))), small = b.T <= 60;
  // A word can mean two things, and the shape or its neighbours say which.
  if (has("candle") && !/\b(stoves?|grates?|coals?|charcoal|forges?|barbecues?|furnaces?|chimneys?)\b/.test(t)) drop("fire"); if (p.seeThrough === false) drop("clear"); if (has("seals") && !["ring", "sheet", "cushion", "cord", "disc"].includes(p.shape)) drop("seals"); if (has("heavy")) drop("light", "flies"); if (has("cuts") && !/\b(blades?|kni(fe|ves)|cutters?|edge|shears|axe)$/.test(name)) drop("cuts");
  if (has("folds") && b.T > 5 && !/\b(folds?|folding|folded|cut-and-fold|origami|nets?|creases?)\b/.test(t)) drop("folds"); if (has("animals") && has("looks", "worn") && !has("holds")) drop("animals"); if (has("glows") && !["sheet", "dome", "cone", "tube", "box", "board", "disc", "ball", "cup", "bowl", "funnel", "frame"].includes(p.shape)) drop("glows"); if (has("magnet") && /\bholds? the magnets?\b/.test(t)) drop("magnet"); if (has("spreads")) drop("keeps");
  const given = p.load !== undefined && p.load > 0, limp = ["thin", "line", "strap", "soft", "coil"].includes(b.kind), F = given ? p.load! : has("person") ? PERSON : limp ? 0 : has("flies", "looks", "folds", "glows", "worn") ? TOUCH : has("holds", "clamps", "hits", "arm") ? HOLD : PUSH, pads = ["disc", "ring", "wheel", "board", "block", "sheet"].includes(p.shape);
  const soft = p.soft ?? (b.kind === "soft" || (small && pads && (has("cushions", "seals") || (has("grips") && !/\bhandle\b/.test(t)))) ? true : undefined), known = job(name), outside = p.outside ?? OUTDOORS.test(t), hot = p.hot ?? (b.kind === "vessel" && /\b(coffee|tea(?! ?lights?)|soup|hot (water|drinks?|chocolate))\b/.test(t) ? HOTDRINK : undefined);
  return { ...b, p, jobs, said: named(t), usual: known && name.endsWith(known.said) ? known.ids : [], F, given, always: p.always ?? (given && !COMESOFF.test(t)), pull: ["line", "strap", "thin"].includes(b.kind) || (has("pulls") && ["flat", "long"].includes(b.kind) && !b.lies), arm: has("arm") && b.lies && !has("pulls"), rests: has("grounded") && b.lies && b.kind === "flat", hot, wet: !!p.wet, food: !!p.food, outside, clear: p.seeThrough ?? has("clear"), soft };
}
/** How the words were read, and what was assumed, in plain sentences. */
export function tookFor(a: Ask): string[] {
  const j = (k: Job) => a.jobs.has(k), l: string[] = [...a.jobs].filter((k) => k !== "holds" || a.jobs.size === 1).map((k) => JOBS[k][1]); if (!a.jobs.size && !a.given && !a.wet && !a.food && !a.clear && !a.outside && a.soft === undefined) l.push("The words don't say what it has to do, so it goes by price, strength and how easy it is to make.");
  if (a.p.outside === undefined && a.outside) l.push("It stays outside."); if (a.p.hot === undefined && a.hot) l.push(`Hot drinks go in it, so it has to stand ${a.hot} °C.`); if (a.p.soft === undefined && a.soft && a.kind !== "soft") l.push("It has to be soft to do that."); if (a.given) l.push(`${Number(a.F.toPrecision(3))} kg ${a.always ? "stays on it for good" : "comes and goes"}.`); else if (j("person")) l.push(`No load was given, so it's tested with a person of ${PERSON} kg.`); else if (a.F >= PUSH && !a.rests) l.push(`No load was given, so it's tested with a push of ${a.F} kg.`); return l;
}

// ---- what each material is like ----
const BURNS: ReadonlySet<GroupId> = new Set(["timber", "board", "cloth", "leather", "paper", "foam", "rubber", "print", "plastic", "cast", "fibre"]);
export const isMetal = (m: Material) => m.in === "metal" || m.in === "softmetal";
const melts = (m: Material) => Math.max(0, ...(m.num.turns ?? []).filter((r) => r[4] === "melts").map((r) => r[0]));
/** Stands in a wood fire: brick made for it, or bare steel. The coatings on tinplate and galvanised steel give off fumes. */
const fireproof = (m: Material) => (m.hot?.[0] ?? 0) >= 1000 || ((melts(m) >= 1300 || m.id === "boxsteel") && !/tinplate|galv|springsteel|pianowire/.test(m.id));
/** The hottest it can be. Some steels take far more when there's no weight on them. */
export const hottest = (m: Material, loaded: boolean) => (loaded ? (m.hot?.[0] ?? 0) : Math.max(m.hot?.[0] ?? 0, ...rows(m, "hot").filter((r) => /^Carrying no weight/.test(r[3] ?? "")).map((r) => r[0])));
/** What water does to it. Paper and plaster go to mush, wood and bare steel need a finish, and most else doesn't care. */
export function water(m: Material): "yes" | "care" | "no" {
  if (m.in === "paper" || m.rule === "plaster" || ["mdf", "chip"].includes(m.rule) || ["airclay", "soap", "foamcard", "sofafoam", "felt", "leather", "chromeleather", "laserply", "melamine", "hardboard", "sheeted", "insulbrick", "mirror"].includes(m.id)) return "no";
  if (m.in === "timber" || m.in === "board") return ["marineply", "larch", "cedar", "softwood", "oak"].includes(m.id) ? "yes" : "care"; if (isMetal(m)) return m.outdoors[0] === "yes" ? "yes" : "care"; return ["earthenware", "brick", "resinstd", "resinflex", "rope", "cottoncord", "cotton", "canvas", "denim", "linen", "jersey", "yarn", "nylon", "pa", "lwpla", "wadding"].includes(m.id) ? "care" : "yes";
}
/** Stuff for one job only, and when that job is on. Nobody makes a box out of soap, or a bracket out of elastic. */
const candle = (a: Ask) => /\bcandles?$/.test(nameOf(a.p.does.toLowerCase())), ONLY: Partial<Record<MaterialId, (a: Ask) => boolean>> = {
  wax: candle, soywax: candle, beeswax: candle, soap: () => false, lowmelt: () => false, mirror: (a) => /\b(mirror|reflect)/i.test(a.p.does), springsteel: (a) => a.kind === "coil" || a.jobs.has("springs") || a.jobs.has("cuts"), pianowire: (a) => a.kind === "coil" || a.jobs.has("springs") || (a.kind === "long" && a.T <= 7), shockcord: (a) => a.kind === "coil" || a.jobs.has("springs") || /\b(stretch|elastic|bungee)/i.test(a.p.does),
  insulbrick: (a) => a.jobs.has("fire") || (a.hot ?? 0) > 300, firebrick: (a) => a.jobs.has("fire") || (a.hot ?? 0) > 300, brick: (a) => a.L >= 200 && a.T >= 60, yarn: (a) => a.jobs.has("worn") || a.soft === true, wadding: (a) => a.kind === "soft", latex: (a) => a.soft === true, titanium: (a) => a.F >= 50 || a.jobs.has("light"), airclay: (a) => a.jobs.has("looks"), ovenclay: (a) => a.jobs.has("looks") && a.L <= 100,
};
/** What rules a material out, whatever its thickness. The words finish "it ...". */
export function bar(a: Ask, m: Material): string | null {
  const j = (k: Job) => a.jobs.has(k), hot = a.hot, only = ONLY[m.id], stiff = ["flat", "long", "lump", "walls", "vessel", "bent"].includes(a.kind); if (a.p.bench && !inBench(m.id)) return "isn't one the Bench can draw yet"; if (only && !only(a) && !a.said?.ids.includes(m.id)) return "isn't for this sort of job";
  if (a.clear && !m.clear) return "isn't clear"; if (a.food && m.food[0] === "no") return "isn't safe with food"; if (a.outside && (m.outdoors[0] === "no" || m.outdoors[0] === "short")) return "doesn't last outside"; if (a.wet && water(m) === "no") return "is ruined by water"; if (a.p.soft === false && isSoft(m)) return "is soft";
  if (hot !== undefined && hot > Math.max(25, hottest(m, a.given)) + (m.hot ? 0 : 15)) return `can't take ${Math.round(hot)} °C`; if (hot !== undefined && hot > 25 && a.given && !left(m.id, hot)) return `has no strength left at ${Math.round(hot)} °C`; if (j("fire") && !fireproof(m)) return isMetal(m) ? "doesn't stand a fire" : BURNS.has(m.in) ? "burns" : "cracks in a fire"; if (a.given && a.always && m.rule === "plaprint" && (hot ?? 20) > 25) return "gives way under a load that stays, once it's warm";
  if (j("candle") && !/\b(wicks?|candles?)$/.test(nameOf(a.p.does.toLowerCase())) && (BURNS.has(m.in) || ((m.hot?.[0] ?? 0) < 100 && !["clay", "stone"].includes(m.in)))) return "isn't safe by a flame"; if (j("conducts") && !m.conducts) return "doesn't carry electricity"; if (j("blocks") && m.conducts) return "carries electricity"; if (j("magnet") && !m.magnetic) return "won't hold a magnet"; if (j("cuts") && !isMetal(m) && !(j("food") && m.in === "print")) return "won't hold an edge"; if ((j("animals") || j("chewed")) && m.id === "softwood") return "is treated against rot";
  if (a.soft && !isSoft(m) && m.rule !== "squash" && !["wadding", "cork", "eppblock"].includes(m.id)) return "isn't soft"; if (!a.soft && stiff && (isSoft(m) || m.rule === "squash") && !((j("worn") || j("folds") || j("glows")) && a.kind !== "long") && !(a.kind === "bent" && m.rule === "rope")) return "is too soft for this";
  if ((j("liquid") || a.wet) && ["cup", "bowl", "box", "tray", "tube", "funnel"].includes(a.shape) && ["walls", "vessel"].includes(a.kind) && !a.soft && (["timber", "board", "paper", "foam"].includes(m.in) || ["earthenware", "cotton", "canvas", "linen"].includes(m.id)) && !(m.in === "timber" && a.shape === "bowl")) return "lets water through"; return null;
}

// ---- what the load does to it ----
/** Stress in MPa, how far it gives and may give in mm, and how near a slender one is to bowing, where 1 is as near as we let it. */
type Felt = { mpa: number; sag: number | null; most: number; bow: number };
function felt(a: Ask, m: Material, form: Form, t: number, kg: number): Felt {
  const F = a.F * 9.81, own = kg * 9.81, N = F + own, E = (m.e?.[0] ?? 0) * 1000, hold = a.given || a.jobs.has("person"), give = (v: number) => (E ? v / E : null), slab = (w: number, h: number) => (w * h ** 3) / 12, plain = (area: number): Felt => ({ mpa: N / Math.max(area, 1e-6), sag: null, most: Infinity, bow: 0 }), none: Felt = { mpa: 0, sag: null, most: Infinity, bow: 0 };
  // A shelf that carries a real load may sag a 300th of its length. One that only gets leaned on may give a 50th.
  const beam = (n: number, L: number, I: number, c: number, mid: boolean): Felt => ({ mpa: (n * L * c) / ((mid ? 4 : 8) * I), sag: give(((mid ? 8 : 5) * n * L ** 3) / (384 * I)), most: hold ? L / 300 : L / 50, bow: 0 });
  const sticks = (n: number, L: number, I: number, c: number): Felt => ({ mpa: (n * L * c) / I, sag: give((n * L ** 3) / (3 * I)), most: hold ? L / 100 : L / 25, bow: 0 }), post = (area: number, I: number, L: number): Felt => ({ ...plain(area), bow: E ? (3 * N * L ** 2) / (Math.PI ** 2 * E * I) : 0 });
  const [x, y, up] = a.size; switch (a.kind) {
    case "line": return plain(0.785 * t * t); case "strap": return plain(a.W * t); case "thin": return a.F ? plain(a.W * t) : none; case "coil": return none; case "soft": return plain(a.L * a.W * a.share); case "lump": return plain(a.L * a.W * a.share * 0.25); case "vessel": return plain(Math.PI * Math.max(x, y) * t * 0.5);
    case "bent": { const M = a.shape === "hook" ? F * 0.6 * a.W : (F * a.L) / 8, h = a.shape === "hook" ? 0.22 * a.L : 0.4 * a.W; return form === "line" ? plain(0.785 * t * t) : { ...none, mpa: form === "bar" ? (32 * M) / (Math.PI * t ** 3) : (6 * M) / (t * h * h) }; }
    case "walls": { const s = Math.min(x, y), w = Math.max(x, y); return form === "roll" ? plain(2 * (x + y) * t) : beam(N, s, slab(w, t), t / 2, !a.given); }
    case "flat": { if (a.soft) return plain(a.L * a.W * a.share); if (a.rests) return plain(a.L * a.W * a.share * 0.25); const w = a.W * (a.shape === "frame" || a.shape === "ring" ? 0.3 : a.shape === "disc" || a.shape === "wheel" ? 0.7 : 1), wide = Math.max(x, y); if (a.pull) return plain(w * t); if (a.lies) return a.arm ? sticks(F + own / 2, a.L, slab(w, t), t / 2) : beam(N, a.L, slab(w, t), t / 2, !a.given);
      return !hold ? beam(F, Math.min(up, wide), slab(Math.max(up, wide), t), t / 2, true) : wide > 2 * up ? beam(N, wide, slab(t, up), up / 2, false) : post(t * wide, slab(wide, t), up); }
    default: { const { w, h, wall, square } = section(a, m, form, t), inner = (v: number) => (wall ? Math.max(0, v - 2 * wall) : 0), area = square ? w * h - inner(w) * inner(h) : 0.785 * (h * h - inner(h) ** 2), I = square ? slab(w, h) - slab(inner(w), inner(h)) : (Math.PI * (h ** 4 - inner(h) ** 4)) / 64, least = square && !wall ? slab(Math.max(w, h), Math.min(w, h)) : I;
      return a.pull ? plain(area) : !a.lies ? post(area, least, a.L) : a.arm ? sticks(F + own / 2, a.L, I, h / 2) : beam(F + 0.6 * own, a.L, I, h / 2, true); }
  }
}
/** The cut end of something long: how wide, how high as it lies, and its wall if it's hollow. */
function section(a: Ask, m: Material, form: Form, t: number): { w: number; h: number; wall: number; square: boolean } {
  const wall = form === "tube" ? (PIPES[m.id]?.find(([d]) => d === t)?.[1] ?? 0) : m.id === "extrusion" ? 1.8 : 0, up = a.size[2]; if (form === "bar" || form === "tube") return { w: t, h: t, wall, square: SQUARE.has(m.id) || (!wall && !a.round) };
  return a.lies && !a.round ? { w: Math.abs(up - a.T) < 0.11 ? a.W : a.T, h: up, wall, square: true } : { w: a.W, h: a.T, wall, square: !a.round };
}
/** How much stuff is in it, in cubic mm, with walls, a sheet or a bar this thick. */
function bulk(a: Ask, m: Material, form: Form, t: number): number {
  const [x, y, z] = a.size, d = Math.max(x, y), bars = form === "bar" || form === "line"; switch (a.kind) {
    case "flat": return a.L * a.W * t * a.share; case "thin": case "strap": return a.L * a.W * t; case "line": return 0.785 * t * t * a.L; case "coil": return 0.785 * t * t * Math.PI * Math.max(1, a.W - t) * Math.max(3, a.L / (3 * t)); case "bent": return bars ? 0.785 * t * t * 1.7 * a.L : 0.3 * a.L * a.W * t; case "walls": return a.shape === "roof" ? 2 * d * Math.hypot(Math.min(x, y) / 2, z) * t : (2 * (x + y) * z + x * y * (a.shape === "tray" ? 1 : 2)) * t;
    case "vessel": return (a.shape === "tube" ? Math.PI * a.W * (a.L > a.W * 1.01 ? a.L : a.T) : a.shape === "cup" ? Math.PI * d * z + 0.785 * d * d : 0.575 * Math.PI * d * Math.hypot(d / 2, z)) * t; case "long": { const { w, h, wall, square } = section(a, m, form, t), i = (v: number) => (wall ? Math.max(0, v - 2 * wall) : 0); return (square ? 1 : 0.785) * (w * h - i(w) * i(h)) * a.L; } default: return a.L * a.W * a.T * a.share;
  }
}

// ---- one material, tried ----
export type Try = { id: MaterialId; m: Material; form: Form; thick: number; kg: number; cost: number | null; used: number | null; sag: number | null; can: Can; /** How much trouble it is. 1 is a lot. */ work: number; /** How thick it was drawn, or would be. */ target: number };
/** The thicknesses worth trying, how many layers each takes, and the one to be nearest to. */
function sizes(a: Ask, m: Material, form: Form): { list: { t: number; layers: number }[]; target: number } {
  const stock = comesIn(m, form), most = stock[stock.length - 1] ?? 0, one = (l: readonly number[]) => l.map((t) => ({ t, layers: 1 })), near = (at: number, lo: number, hi: number) => one(stock.filter((t) => t >= at * lo && t <= at * hi)), stiff = Math.min(1, (9 / (m.e?.[0] ?? 9)) ** (1 / 3)), free = form === "print" || form === "pour" || form === "clay" || form === "brick", whole = (max: number) => { const n = Math.ceil(a.T / (most * 1.08)); return n > max ? [] : [{ t: a.T, layers: n }]; };
  switch (a.kind) {
    case "lump": case "long": case "soft": return { target: a.T, list: form === "bar" || form === "tube" ? near(a.T, 0.6, 1.7) : form === "clay" && a.T > 60 ? [] : free ? one([a.T]) : whole(form === "plank" ? 2 : a.kind === "soft" || form === "block" ? 4 : 6) }; case "line": return { target: a.T, list: near(a.T, 0.5, 2.6) }; case "strap": case "thin": { const l = near(a.T, 0, 3); return { target: a.T, list: l.length ? l : one(stock.slice(0, 1)) }; }
    case "coil": return { target: a.W / 10, list: form === "print" ? one([Math.max(1.6, a.W / 6)]) : near(a.W / 10, 0.4, 2.2) }; case "bent": return form === "plank" || free ? { target: a.T, list: form === "plank" ? whole(1) : one([a.T]) } : { target: Math.max(2, a.T * (form === "bar" ? 0.4 : 0.35 + 0.65 * stiff)), list: near(a.T, 0.1, 1.3) };
    case "walls": case "vessel": { const wall = form === "print" ? Math.min(3.2, Math.max(1.6, 0.012 * a.L)) : form === "roll" ? 0.5 : Math.min(18, Math.max(2.4, 0.02 * a.L)) * (isMetal(m) ? stiff * 0.5 : stiff); return { target: wall, list: one(stock.filter((t) => t <= Math.max(0.3 * a.T, stock[0]))) }; }
    default: { const target = a.soft || a.rests ? a.T : Math.max(0.3, a.T * stiff); return { target, list: a.T > most * 1.3 && !free ? whole(a.soft || form === "block" ? 4 : 3) : one(stock.filter((t) => t <= Math.max(2.2 * a.T, 2.2 * target) && (!a.soft || t >= 0.6 * a.T))) }; }
  }
}
const rank = (c: Can) => ({ yes: 0, buy: 1, send: 2, no: 3 })[c.can], WASTE: Partial<Record<Form, number>> = { sheet: 1.35, plank: 1.35, roll: 1.35, block: 1.3, strap: 1.2, pour: 1.15, clay: 1.15, brick: 1.15 };
/** Tries one material one way: a thickness that holds, how it's made and what's in it. If it won't do, says why. */
function attempt(a: Ask, m: Material, form: Form): Try | string {
  const how = got(m, a, form); if (!how) return "can't be made into this shape at home"; const [long, wide] = biggest(m, form), face = [...a.size].sort((x, y) => y - x);
  if (form === "print" ? !(a.L <= long && a.W <= wide && a.T <= (wide < 200 ? 75 : wide)) && !(wide > 200 && a.L <= 300 && a.W <= 40) : a.kind !== "line" && face[0] > long * 1.05) return form === "print" ? "is too big for a printer" : "isn't sold that long"; const joined = ["sheet", "plank", "roll"].includes(form) && a.kind !== "long" && a.kind !== "lump" && face[1] > wide * 1.05; if (joined && form !== "plank") return "isn't sold that wide";
  const { list, target } = sizes(a, m, form); if (!list.length) return "doesn't come this thick"; const lim = a.given && a.always ? m.limit.long : m.limit.day, keep = left(m.id, a.hot ?? 20) * (a.jobs.has("person") && form === "print" ? 0.5 : 1) * (form === "plank" && a.kind === "bent" ? 0.2 : 1), firm = !["thin", "line", "strap", "soft", "coil"].includes(a.kind); let best: { v: Try; off: number } | null = null, why = "isn't strong enough at this size";
  for (const { t, layers } of list) {
    const each = t / layers, can = how[0].filter((w) => each <= upTo(w, m, a) * 1.02).map((w) => canMake(m.id, w, a.p.tools)).filter((c) => c.can !== "no" && c.way).sort((p, q) => rank(p) - rank(q) || (p.can === "buy" ? p.cost - q.cost : 0) || (WORK[p.way!.way] ?? 0.3) - (WORK[q.way!.way] ?? 0.3))[0]; if (!can) { why = "can't be cut to this shape at home"; continue; }
    // A print that isn't thin is mostly walls and air, unless there's a real load to hold.
    const hold = a.given || a.jobs.has("person"), solid = form !== "print" || hold || t < 3 ? 1 : 0.2 + 0.8 * Math.min(1, 2.4 / t), kg = bulk(a, m, form, t) * 1e-9 * m.rho[0] * solid, f = felt(a, m, form, t, kg), used = lim === null ? null : f.mpa === 0 ? 0 : lim * keep > 0 ? Math.max(f.mpa / (lim * keep), f.bow) : Infinity;
    if (used === null ? hold && firm : used > 1) { why = used === null ? "has no strength in print to go by" : f.bow > 1 ? "is so slender it would bow" : "isn't strong enough at this size"; continue; } if (f.sag !== null && f.sag > f.most) { why = "sags too far at this size"; continue; } if (firm && hold && f.sag === null && f.most < Infinity) { why = "has no stiffness in print to go by"; continue; }
    const off = Math.abs(Math.log(t / target)); if (best && best.off <= off) continue; const way = can.way!, price = m.cost?.[0], fussy = form === "print" ? (/hardened|ruby/.test(way.with) ? 0.12 : 0) + (/(?:^|\D)(?:40|60|80) mm\/s/.test(way.set?.speed ?? "") ? 0.12 : 0) + (m.id === "pla" ? 0 : 0.03) + 0.25 * Math.log10(1 + kg * 10) : 0, fired = m.rule === "fired" && form !== "brick" && canMake(m.id, "fire", a.p.tools).can !== "yes" ? 0.6 : 0;
    const work = how[1] + (WORK[way.way] ?? 0.3) + (["saw", "curve", "route", "bend", "turn", "knife"].includes(way.way) ? hard(m) : hard(m) ? 0.1 : 0) + fussy + fired + (joined ? 0.2 : 0) + (layers - 1) * 0.07 + (can.can === "yes" ? 0 : can.can === "buy" ? 0.5 + can.cost / 350 : 1.1);
    best = { off, v: { id: m.id, m, form, thick: Math.round(t * 100) / 100, kg, cost: price === undefined ? null : price * kg * (WASTE[form] ?? 1.1) * (way.way === "turn" && form === "plank" ? 2 : 1), used, sag: f.sag, can, target, work } };
  }
  return best ? best.v : why;
}
/** Which of two reasons says more. That it sags is news. That glass doesn't come as a cup isn't. */
const TELLS = ["strong", "sags", "bow", "strength", "stiffness", "that", "printer", "thick", "cut", "shape"], worth = (t: string) => { const i = TELLS.findIndex((w) => t.includes(w)); return i < 0 ? TELLS.length : i; };
/** Every material that would do, in its best form, and why each of the others won't. */
export function tryAll(a: Ask): { list: Try[]; not: Map<MaterialId, string> } {
  const list: Try[] = [], not = new Map<MaterialId, string>(), price = (t: Try) => t.work + 0.65 * Math.log10(2 + (t.cost ?? 60)); for (const id of IDS) {
    const m = MATERIALS[id], no = bar(a, m); if (no) { not.set(id, no); continue; } const all = comesAs(m).map((f) => attempt(a, m, f)), good = all.filter((x): x is Try => typeof x !== "string").sort((x, y) => price(x) - price(y))[0]; if (!good) { not.set(id, all.filter((x): x is string => typeof x === "string").sort((x, y) => worth(x) - worth(y))[0] ?? "isn't sold as a sheet or a bar"); continue; }
    if (a.p.budget !== undefined && !(good.cost !== null && good.cost <= a.p.budget)) { not.set(id, good.cost === null ? "has no price in print" : "costs too much"); continue; } list.push(good);
  } return { list, not };
}
