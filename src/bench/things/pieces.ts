// Anything at all, written as a list of pieces: what each one is, how big, and which side of which other piece it goes on. A model writes the list, and this makes sense of it before anything is drawn.
import type { Exact } from "../draw/build";
import type { Vec } from "../sim/engine";
import { STUFF, type Mat } from "../machine/stuff";
import type { Stuck } from "./any/stuck";
import type { Bitty } from "./forms";
import { STOCK } from "./parts";
import type { Thing } from "./thing";
import type { Machine } from "../machine/model";
import type { Bought } from "../machine/shelf";
import type { Solid } from "../machine/solid";
import type { Laid } from "./lay";
import type { Resting } from "./rest";

/** What a model may ask for. The words after each one go to the model too. */
export const SHAPES = {
  board: "flat and rectangular", block: "solid and rectangular", box: "hollow, closed all round", tray: "a box with no top", frame: "a flat rectangle with an open middle", rod: "a solid round bar, pin or axle", tube: "a hollow round pipe", disc: "flat and round", ring: "round with a big hole", wheel: "round and turns on an axle", ball: "", dome: "half a ball, hollow, open side down", bowl: "wide and hollow, open at the top", cup: "tall and hollow, open at the top", cone: "pointed at the top", funnel: "a hollow cone, open at both ends", wedge: "a ramp", roof: "two slopes meeting at a ridge", arch: "", handle: "a D-shaped grip", hook: "", sheet: "thin cloth, paper or film", cord: "rope, string, wire or chain", cushion: "stuffed and soft", spring: "", hole: "a round hole cut into what it's on", slot: "a rectangular opening cut into what it's on", bought: "something bought ready made",
} as const;
export type Shape = keyof typeof SHAPES;
/** What it's made of, in the words people use, and which row of the material table that is. The last few fill things rather than hold them up. */
export const OF = {
  wood: "pine", plywood: "ply", hardwood: "oak", bamboo: "bamboo", cork: "cork", cardboard: "cardboard", card: "card", paper: "paper", "papier-mâché": "mache", steel: "steel", aluminium: "al", copper: "copper", brass: "brass", "PVC pipe": "pvc", "printed plastic": "pla", "clear plastic": "acrylic", glass: "glass", mirror: "glass", clay: "clay", concrete: "concrete", stone: "stone", plaster: "plaster", cloth: "canvas", felt: "felt", leather: "leather", rubber: "rubber", foam: "eva", rope: "rope", wax: "wax", soil: null, sand: null, water: null, plants: null, electronics: null,
} as const satisfies Record<string, Mat | null>;
export type Of = keyof typeof OF;
/** Things poured or planted in: kilograms a cubic metre, colour, dollars a kilogram. */
export const FILL: Partial<Record<Of, { rho: number; color: string; cost: number; name: string }>> = { soil: { rho: 1100, color: "#4a3626", cost: 0.4, name: "Potting soil" }, sand: { rho: 1600, color: "#d8c294", cost: 0.3, name: "Sand" }, water: { rho: 1000, color: "#9cc7d8", cost: 0, name: "Water" }, plants: { rho: 250, color: "#5d8a4a", cost: 12, name: "Plants" } };
export const SIDES = ["ground", "top", "underneath", "left", "right", "front", "back", "left and right", "front and back", "all four sides", "inside", "through", "around", "hanging below", "between"] as const;
export type Side = (typeof SIDES)[number];
export const SPOTS = ["middle", "corners", "in a row", "in a ring", "near the top", "near the bottom", "near the front", "near the back", "near the left", "near the right"] as const;
export type Spot = (typeof SPOTS)[number];
export const MOVES = ["fixed", "hinged", "turns", "slides", "lifts off", "loose"] as const;
export type Moves = (typeof MOVES)[number];
/** As a model writes it. Millimetres as it sits: wide is left to right, deep is front to back, tall is up. */
export type Said = { name: string; does?: string; count?: number; shape: Shape; of: Of; wide: number; deep: number; tall: number; on?: string; side?: Side; spot?: Spot; moves?: Moves; color?: string; /** Its own number, for good. */ id?: string; /** These sizes are only the dictionary's guess. */ guess?: boolean; /** Sizes somebody settled, front to back, left to right, up. Nothing changes those. */ given?: Given; /** Its job in the way the whole thing is put together, once that's been asked. */ role?: string; /** The words on it: "27", "Welcome". */ says?: string; /** How big it usually is, from somebody who knows such things. */ like?: Vec; /** The catalogue id of a real part this piece is, when it is one bought from the catalogue. */ part?: string };
/** Sizes somebody settled, front to back, left to right, up; null where nobody has. */
export type Given = [number | null, number | null, number | null];
/** One kind of piece, made sense of. `size` runs front to back, left to right, up, like everything else here. */
export type Piece = { id: string; name: string; does: string; n: number; shape: Shape; of: Of; size: Vec; /** The very word for what it's made of, when that says more: "oak", "denim". */ stuff?: string; /** How much of it is in one, in cubic mm, and its whole surface, in square mm, when it was drawn exactly. */ mm3?: number; mm2?: number; /** Which piece it goes on, by place in the list. */ on: number; side: Side; spot: Spot; moves: Moves; /** Only on the left one of a pair, or the right one. */ only?: 1 | -1; /** A pair that sits either side of the middle. */ apart?: "y" | "x"; /** A colour, or the design's own "main" or "accent". */ color?: string; /** Its size is only the dictionary's guess, so the way it goes together may change it. */ guess?: boolean; /** Sizes somebody settled. Nothing changes those. */ given?: Given;
  /** Its job in the way the whole thing is put together. */ role?: string; /** The words on it. */ says?: string; /** How big it usually is, front to back, left to right, up. */ like?: Vec; /** Already theirs, or somebody wearing it: drawn and weighed, never bought or made. */ own?: boolean; /** What it weighs, when that isn't its size times its material. Kilograms. */ kg?: number; /** The catalogue id of the real part this piece is, when it is bought from the catalogue. */ part?: string; /** Put in by the bench, and why. */ added?: string;
  /** Its own shape, drawn round the middle of its box, when one of the plain ones won't do. */ form?: (z: Vec, /** Which copy: a left arm isn't a right one. */ k: number) => Bitty[]; /** Soft and cut to fit, so nothing is cut out of it where it meets what it's on. */ soft?: boolean; /** Drawn already cut to clear the others that say so, so none of them is cut again where they meet. */ fitted?: boolean; /** What only this piece knows about making it: its pattern, its cloth by the metre, its steps, a check. Called once. */ more?: (k: Thing) => void; /** How it's held, when the way it's put together knows better than the rules for joints. */ held?: { fix: string; how: string }; /** The very thing to buy, drawn round the middle of its box, for each copy. `hole` is what's cut for it in what it's on. */ buy?: (k: number) => Bought & { hole?: Solid } };
/** Exactly where one copy of a piece goes: its middle, in millimetres. */
export type Seat = { at: Vec; /** Its size there, if this copy isn't the usual one. */ size?: Vec; /** Degrees about straight up, after leaning. */ turn?: number; /** Degrees its top leans over towards the front. */ tip?: number; /** Degrees its top leans over to the right, before that. */ roll?: number; by?: "socket" | "through" | "around" | "pocket" | "in" | "hung" | "fill"; /** Which way it sticks out. */ way?: Vec; /** What it's held by. Whatever it touches, if this isn't said. */ on?: Piece[]; as?: Shape | "leaf" };
/** Something that opens, turns or slides. Everything on it goes along. Degrees or millimetres, from how it's drawn. */
export type Motion = { id: string; p: Piece; /** Which copy, when there are several. */ k?: number; joint: "hinge" | "slide"; at: Vec; axis: Vec; lo: number; hi: number; /** What somebody does: "Open the lid". */ says: string; /** Rides on this other one. */ on?: string; /** Stays where it's left: a stiff hinge, a tight bolt, a catch. */ stays?: boolean; /** Moved by that one: this much for each of its degrees or millimetres, or, when it isn't even, where it is for each place of that one. */ by?: { id: string; ratio: number } | { id: string; table: [number, number][] } };
export type Load = { kg: number; /** "a person", "15 books". */ says: string; on?: Piece; /** Stays there for good. */ always?: boolean };
/** What the way it's put together has settled. */
export type Setting = { pieces: Piece[]; seats: Map<number, Seat[]>; motions: Motion[]; bears?: Load; /** What keeps it up, when it doesn't stand by itself. */ held?: Held; said: string[] };
/** On a wall, hung up, set in the ground, in somebody's hand, or worn. */
export type Held = "wall" | "hung" | "ground" | "hand" | "body";
export type Whole = { /** What pieces are stuck on with, by their number, where somebody settled that. */ stuck?: Record<string, Stuck>; /** How far each copy is moved from where it would have gone, by the piece's number. */ shift?: Record<string, Vec[]>; /** Every piece already has its exact shape and place, from a drawing. */ exact?: Exact; /** Puts in what goes in last, once everything else has its place: electronics. */ fit?: (l: Laid) => void; /** Finishes it off, in place of the plain ending. */ finish?: (k: Thing, how: Resting) => Machine; /** Puts the main pieces where they go. Asked again when something turned out too small for what goes in it. */ set?: (again: Map<number, Vec>) => Setting; pieces: Piece[]; /** Glue, paint and the like, for the shopping list. */ also: string[]; /** Hammers and scissors. */ tools: string[]; /** What had to be put right, in words. */ fixed: string[] };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), int = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? v : or);
export const ROUND = new Set<Shape>(["rod", "tube", "disc", "ring", "wheel", "hole", "cord", "spring"]), UP = new Set<Shape>(["dome", "bowl", "cup", "cone", "funnel"]), HOLLOW = new Set<Shape>(["box", "tray", "tube", "bowl", "cup", "dome", "funnel"]), SHEETS = new Set<Shape>(["board", "sheet", "disc"]), AWAY = new Set<Shape>(["hole", "slot"]);
/** Bought, not made, however it was put. */
const SMALL = /^(?:wood(?:en)? |super ?|hot |pva |white |strong |clear |spray |double-sided |two-part |food-safe )*(?:glue|screws?|nails?|bolts?|nuts?|washers?|paint|varnish|lacquer|tape|sandpaper|solder|epoxy|adhesive|stain|finish|hardware|fasteners?|thread|staples|zip ties?|cable ties?|brads?|sealant|stitch(?:ing|es)|seams?)\b/i;
/** For making it with, not part of it. */
const TOOL = /\b(?:scissors|hammer|mallet|ruler|(?:craft|utility|stanley|exacto|x-acto) knife|bone folder|pliers|screwdriver|hacksaw|hand ?saw|jigsaw|drill bit|drill press|needles?|paint ?brush|soldering iron|glue gun|tweezers|chisel|lathe|sewing machine|cutting mat|hole punch|awl|kiln|oven|craft pencil|heat gun)$/i;
/** The odd one out of three sizes is the way a round thing points. A flat one points along its thickness. */
export function axisOf(shape: Shape, s: Vec): 0 | 1 | 2 {
  if (UP.has(shape) || shape === "ball") return 2; const by = [0, 1, 2].sort((a, b) => s[a] - s[b]); if (shape === "disc" || shape === "wheel" || shape === "ring") return by[0] as 0 | 1 | 2;
  if (shape === "cord" || shape === "spring" || shape === "rod") return by[2] as 0 | 1 | 2; return (Math.abs(s[by[1]] - s[by[0]]) / s[by[1]] <= Math.abs(s[by[2]] - s[by[1]]) / s[by[2]] ? by[2] : by[0]) as 0 | 1 | 2;
}
/** Which of the three is its thickness. */
export const thin = (s: Vec) => s.indexOf(Math.min(...s)) as 0 | 1 | 2;
/** How thick the wall of a hollow thing is, for its material and size. */
export function wallOf(of: Of, s: Vec): number {
  const m = OF[of], big = Math.max(...s), small = Math.min(...s), cap = (t: number) => Math.min(t, small * 0.3); if (!m) return cap(2); const stock = STOCK[m];
  const want = m === "pla" ? clamp(big * 0.012, 1.6, 3.2) : m === "ply" ? clamp(big * 0.022, 3, 18) : m === "pine" ? clamp(big * 0.03, 12, 27) : m === "oak" ? clamp(big * 0.028, 10, 25) : m === "bamboo" ? clamp(big * 0.05, 2, 6) : m === "cardboard" ? clamp(big * 0.012, 3, 7) : m === "card" ? 0.6 : m === "paper" ? 0.4 : m === "mache" ? 4 : m === "steel" || m === "copper" || m === "brass" ? clamp(big * 0.004, 0.8, 3) : m === "al" ? clamp(big * 0.006, 1, 4) : m === "pvc" ? clamp(small * 0.08, 1.8, 5) : m === "acrylic" ? clamp(big * 0.012, 3, 8) : m === "glass" ? clamp(big * 0.012, 3, 8) : m === "clay" ? clamp(big * 0.04, 5, 14) : m === "concrete" || m === "stone" ? clamp(big * 0.1, 20, 60) : m === "plaster" ? clamp(big * 0.05, 6, 20) : m === "canvas" ? 1.2 : m === "felt" ? 3 : m === "leather" ? 2.4 : m === "eva" ? 6 : 3;
  return cap(stock ? (stock.find((t) => t >= want - 0.01) ?? stock.at(-1)!) : Math.round(want * 10) / 10);
}
const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !/^(the|a|an|of|and|with|for|to)$/.test(w));
/** The piece a name means. Exact first, then the one sharing the most words. */
function found(list: { name: string }[], name: string): number { const t = words(name).join(" "); if (!t) return -1; let i = list.findIndex((p) => words(p.name).join(" ") === t); if (i >= 0) return i; const w = words(name).map((x) => x.replace(/s$/, "")); let best = -1, most = 0; list.forEach((p, k) => { const v = words(p.name).map((x) => x.replace(/s$/, "")), hit = w.filter((x) => v.includes(x)).length / Math.max(w.length, v.length); if (hit > most) { most = hit; best = k; } }); return most >= 0.34 ? best : -1; }

/** Turns what a model wrote into a list that hangs together: real sizes, pairs as pairs, everything on something that's already there. */
export function tidy(said: Said[]): Whole {
  const fixed: string[] = [], also: string[] = [], tools: string[] = [], raw = said.filter((p) => p && typeof p.name === "string" && p.name.trim()).map((p) => ({ ...p, name: p.name.trim().replace(/\s+/g, " ").replace(/^(?:the|an?) /i, "").slice(0, 48) }));
  const kept = raw.filter((p, i) => { if (p.part) return true; if (i && SMALL.test(p.name) && (p.shape !== "cord" || /stitch|seam|sewing/i.test(p.name)) && /* Pins for string art and nails for keys are what you see, not what holds it together. */ !(/^(?:nails?|pins?|brads?)$/i.test(p.name) && (p.count ?? 1) > 5 && (p.side === "front" || p.side === "top"))) { also.push(p.name); return false; } if (i && TOOL.test(p.name) && !raw.some((q) => q !== p && (q.on ?? "").toLowerCase() === p.name.toLowerCase())) { tools.push(p.name); return false; } return p.shape in SHAPES; }); if (!kept.length) return { pieces: [], also, tools, fixed };
  // "Left foot" and "right foot" are one kind of piece, made twice.
  type Work = Said & { key: number; only?: 1 | -1; apart?: "y" | "x" }; let list: Work[] = kept.map((p, key) => ({ ...p, key })); const into = new Map<string, { name: string; only?: 1 | -1 }>(), bare = (n: string) => n.replace(/\b(left|right)(?:-hand)?\b ?/i, "").trim(), low = (n: string) => n.toLowerCase();
  for (const a of [...list]) {
    if (!/\bleft\b/i.test(a.name) || !list.includes(a)) continue; const rest = bare(a.name), b = list.find((x) => x !== a && low(x.name) === low(a.name).replace(/\bleft\b/, "right")); if (!rest || !b || b.shape !== a.shape) continue;
    const big = [a, b].map((x) => x.wide * x.deep * x.tall); if (Math.max(...big) > 1.6 * Math.min(...big)) continue; const pa = low(a.on ?? ""), pb = low(b.on ?? ""), each = pa !== pb && pa.replace(/\bleft\b/, "right") === pb, apart = !each && (a.side ?? "top") === (b.side ?? "top") ? ("y" as const) : undefined;
    const side: Side = (a.side === "left" && b.side === "right") || (a.side === "right" && b.side === "left") ? "left and right" : (a.side ?? "top"), one: Work = { ...a, name: rest, ...(each ? { on: bare(a.on ?? "") } : {}), count: (a.count ?? 1) + (b.count ?? 1), side, apart, spot: apart && /left|right/.test(a.spot ?? "") ? "middle" : a.spot, does: (a.does ?? "").replace(/\b(left|right) /gi, "") }; list = list.filter((x) => x !== b).map((x) => (x === a ? one : x)); into.set(low(a.name), { name: rest, only: 1 }); into.set(low(b.name), { name: rest, only: -1 });
  }
  // One of each name, so "on" always means one thing.
  const seen = new Map<string, number>(); for (const p of list) { const n = (seen.get(low(p.name)) ?? 0) + 1; seen.set(low(p.name), n); if (n > 1) p.name = `${p.name} ${n}`; }
  const at = list.map((p, i) => { if (!i) return -1; const want = low(p.on ?? ""), pair = into.get(want); const hit = found(list, pair?.name ?? want); if (pair && hit >= 0 && (/\b(left|right)\b/i.test(p.name) || p.wide <= 1.3 * list[hit].wide)) p.only = pair.only; return hit === i || hit < 0 ? (p.side === "ground" ? -1 : 0) : hit; });
  // Whatever something sits on has to come before it. Going round in a circle, it goes on the main piece.
  const order: number[] = [], state = new Array(list.length).fill(0), visit = (i: number, from: number[]) => { if (state[i] === 2) return; if (state[i] === 1) { const k = from.at(-1)!; at[k] = k ? 0 : -1; fixed.push(`${list[k].name}: put on the ${list[0].name}, because it was on something that sits on it`); return; } state[i] = 1; if (at[i] >= 0) visit(at[i], [...from, i]); state[i] = 2; order.push(i); }; list.forEach((_, i) => visit(i, []));
  const place = new Map(order.map((i, k) => [i, k])); let next = Math.max(0, ...list.map((p) => Number(/^p(\d+)$/.exec(p.id ?? "")?.[1] ?? 0))); const free = () => ++next;
  const pieces = order.map((i, k): Piece => {
    const p = list[i], shape = p.shape; let of: Of = p.of in OF ? p.of : "wood", s: Vec = [int(p.deep, 50), int(p.wide, 50), int(p.tall, 50)].map((v) => clamp(v, 0.5, 6000)) as Vec, side: Side = SIDES.includes(p.side as Side) ? p.side! : "top", n = clamp(Math.round(int(p.count, 1)), 1, 40);
    if (ROUND.has(shape)) { const a = axisOf(shape, s), [u, v] = [0, 1, 2].filter((x) => x !== a), d = shape === "hole" ? Math.min(s[u], s[v]) : Math.abs(s[u] - s[v]) < 0.35 * Math.max(s[u], s[v]) ? (s[u] + s[v]) / 2 : Math.max(s[u], s[v]) > 3 * Math.min(s[u], s[v]) && shape !== "disc" && shape !== "ring" && shape !== "wheel" ? Math.min(s[u], s[v]) : Math.max(s[u], s[v]); s = [...s]; s[u] = s[v] = d; }
    if (UP.has(shape)) { const d = (s[0] + s[1]) / 2; s = [d, d, s[2]]; }
    if (shape === "ball" && Math.max(...s) < 1.25 * Math.min(...s)) { const d = (s[0] + s[1] + s[2]) / 3; s = [d, d, d]; }
    if (shape === "rod" || shape === "tube") { const a = axisOf(shape, s), flat = /\b(horizontal|lying|sideways)\b/i.test(`${p.name} ${p.does ?? ""}`), up = /\b(vertical|upright|standing)\b/i.test(`${p.name} ${p.does ?? ""}`); if (flat && a === 2 && s[2] > 1.2 * s[0]) s = /left|right/.test(`${side} ${p.spot}`) ? [s[0], s[2], s[1]] : [s[2], s[1], s[0]]; else if (up && !flat && a !== 2 && s[a] > 1.2 * s[2]) { const L = s[a], d = s[2]; s = [d, d, L]; } }
    // Boards come in the thicknesses shops sell, and thin wood is plywood.
    if (of === "wood" && SHEETS.has(shape) && Math.min(...s) < 9) of = "plywood";
    const m = OF[of], a = thin(s); if (m && SHEETS.has(shape)) { const stock = STOCK[m], t = s[a], room = [...s].sort((x, y) => x - y)[1]; if (stock && t < 60) s[a] = Math.min(room, stock.reduce((x, y) => (Math.abs(y - t) < Math.abs(x - t) || (y >= t && x < t) ? y : x))); else if (m === "card") s[a] = Math.min(t, 0.6); else if (m === "paper") s[a] = Math.min(t, 0.4); else if (m === "glass") s[a] = clamp(t, 2, 10); else if (m === "steel") s[a] = clamp(t, 0.8, 12); else if (m === "pla") s[a] = Math.max(t, 1.6); else if (m === "canvas") s[a] = clamp(t, 0.8, 3); }
    if (m === "clay" || m === "concrete" || m === "plaster" || m === "stone") s[a] = Math.max(s[a], m === "clay" || m === "plaster" ? 5 : 20);
    if ((side === "left and right" || side === "front and back") && n === 1) n = 2; if (side === "all four sides" && n < 4 && !HOLLOW.has(shape) && shape !== "frame") n = 4; if (at[i] < 0 && k === 0) side = "ground"; else if (side === "ground" && k > 0 && at[i] >= 0) side = "ground";
    return { id: p.id ?? `p${free()}`, name: p.name, does: (p.does ?? "").trim(), n, shape, of, size: s, on: at[i] < 0 ? -1 : place.get(at[i])!, side, spot: SPOTS.includes(p.spot as Spot) ? p.spot! : "middle", moves: MOVES.includes(p.moves as Moves) ? p.moves! : "fixed", ...(p.only ? { only: p.only } : {}), ...(p.apart ? { apart: p.apart } : {}), ...(p.color ? { color: p.color } : {}), ...(p.guess ? { guess: true } : {}), ...(p.given ? { given: p.given } : {}), ...(p.role ? { role: p.role } : {}), ...(p.says ? { says: p.says } : {}), ...(p.like ? { like: p.like } : {}), ...(p.part ? { part: p.part } : {}) };
  });
  // A hole's name says so even when its shape doesn't.
  for (const p of pieces) if (!AWAY.has(p.shape) && p.on >= 0 && /\b(hole|cut-?out|opening|slit|window hole|notch|vent)s?$/i.test(p.name) && /^(tube|disc|rod|ring|board|block|sheet|frame)$/.test(p.shape) && (p.side === "through" || p.side === "inside" || p.side === "front" || p.side === "top" || p.side === "back")) { p.shape = ROUND.has(p.shape) ? "hole" : "slot"; }
  return { pieces, also, tools, fixed };
}
export { STUFF };
