// A design that was drawn, the way the bench keeps it: the drawing itself, the numbers somebody changed in it, and what they changed about single pieces. Everything else follows from those.
import type { Set, Slot } from "../machine/family";
import type { Vec } from "../sim/engine";
import type { Idea, Where } from "../things/any/way";
import { OF, type Of } from "../things/pieces";
import { type Knob } from "./read";
import { draw, type Drawn, type Placed } from "./shape";

/** What somebody changed about one kind of piece. */
export type Over = { of?: Of; color?: string; out?: true };
export type Drawing = { prog: string; /** Numbers in it that aren't what the drawing says any more. */ set?: Record<string, number>; /** By the piece's own number. */ over?: Record<string, Over> };
type Drew = Idea & { draw: Drawing };
export const isDrawn = (i: Idea): i is Drew => !!i.draw;

const last = new Map<string, Drawn>();
/** The pieces as they are now, with everything somebody changed. */
export function drawnOf(i: Drew): Drawn {
  const { prog, set = {}, over = {} } = i.draw, load = i.bears, was = draw(prog, set), key = `${was.key}\n${JSON.stringify([over, load ?? 0])}`, had = last.get(key); if (had) return had;
  const biggest = [...was.holds].sort((a, b) => b.kg - a.kg)[0], pieces = was.pieces.flatMap((p): Placed[] => { const o = over[p.id]; if (!o) return [p]; if (o.out) return []; const { stuff, ...rest } = p; return [{ ...rest, ...(stuff && !o.of ? { stuff } : {}), ...(o.of && p.of !== "bought" ? { of: o.of } : {}), ...(o.color ? { color: o.color } : {}) }]; });
  const out: Drawn = { ...was, key, pieces: pieces.length ? pieces : was.pieces, holds: load ? [{ kg: load.kg, says: load.says, ...(biggest?.on ? { on: biggest.on } : {}) }] : [] }; if (last.size > 40) last.clear(); last.set(key, out); return out;
}
/** Roughly how much stuff is in a piece: enough to tell what most of it is made of. */
const bulk = (p: Placed) => p.size[0] * p.size[1] * p.size[2];
/** What most of it is made of. */
export function mainly(d: Drawn): Of { const by = new Map<Of, number>(); for (const p of d.pieces) if (p.of !== "bought" && !["soil", "sand", "water", "plants", "electronics"].includes(p.of)) by.set(p.of, (by.get(p.of) ?? 0) + bulk(p)); return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "printed plastic"; }
/** How far it reaches: front to back, left to right, up. */
export function reach(d: Drawn): Vec { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of d.pieces) { const r = Math.hypot(...p.size) / 2, turned = p.turn.some(Boolean); for (let k = 0; k < 3; k++) { const h = turned ? r : p.size[k] / 2; lo[k] = Math.min(lo[k], p.at[k] - h); hi[k] = Math.max(hi[k], p.at[k] + h); } } return lo.map((v, k) => Math.max(1, Math.round(hi[k] - v))) as Vec; }

const PLACES: Record<string, Where> = { desk: "desk", table: "desk", bench: "desk", shelf: "desk", floor: "floor", ground: "outside", wall: "wall", hung: "hung", hanging: "hung", ceiling: "hung", hand: "hand", held: "hand", body: "body", worn: "body", outside: "outside", outdoors: "outside", garden: "outside", water: "water" };
/** A new design from a drawing. */
export function ideaFrom(prog: string, o: { ask?: string; name?: string; thing: string; works?: string; shows?: string; set?: Record<string, number>; over?: Record<string, Over>; size?: Vec } & Partial<Pick<Idea, "hot" | "out" | "wet" | "food" | "child">>): Drew {
  const d = draw(prog, o.set ?? {}), load = [...d.holds].sort((a, b) => b.kg - a.kg)[0], { ask = o.thing, name, thing, works = "", shows, set, over, size, ...rest } = o;
  return { name: name || thing.charAt(0).toUpperCase() + thing.slice(1), ask, thing, works, ...(shows ? { shows } : {}), way: "case", of: mainly(d), W: size ?? reach(d), where: PLACES[d.where ?? ""] ?? "desk", parts: [], ...(load ? { bears: { kg: load.kg, says: load.says, guess: true } } : {}), ...rest, draw: { prog, ...(set && Object.keys(set).length ? { set } : {}), ...(over && Object.keys(over).length ? { over } : {}) } };
}

// ---- the numbers in it, as settings ----
const COUNT = /\bhow many\b|\bnumber of\b/i, ANGLE = /\bdegrees?\b|\bangle\b/i, nice = (v: number) => (v < 3 ? 0.1 : v < 12 ? 0.5 : v < 100 ? 1 : v < 1000 ? 5 : 10), near = (v: number, s: number) => Math.round(Math.round(v / s) * s * 1000) / 1000, Up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** What people shorten in a drawing, written out. */
const LONG: Record<string, string> = { h: "height", w: "width", l: "length", t: "thickness", len: "length", ht: "height", thk: "thickness", dia: "diameter", diam: "diameter", rad: "radius", deg: "angle", num: "number", qty: "number", ang: "angle", pos: "position", th: "thickness", hgt: "height", wid: "width", cnt: "number" }, round_ = (says: string) => /\bdiameter|\bacross|\bround|\bthick|\bhow (?:big|wide)\b/i.test(says);
/** `seat_h` is the seat height, and `wheel_d` how far a wheel is across, or how deep something is. */
function titled(name: string, says: string): string { const w = name.replace(/_+/g, " ").replace(/([a-z])([A-Z0-9])/g, "$1 $2").toLowerCase().trim().split(/\s+/), end = w.at(-1)!, to = end === "d" ? (/\bdeep|\bdepth/i.test(says) || !round_(says) ? "depth" : "diameter") : end === "r" ? "radius" : end === "z" ? "height" : end === "x" || end === "y" ? "position" : LONG[end]; if (to && (w.length > 1 || end.length > 1)) w[w.length - 1] = to; else if (to && w.length === 1) return Up(to); return Up(w.join(" ")); }
const HOW: Record<string, string> = { wide: "width", long: "length", high: "height", tall: "height", deep: "depth", thick: "thickness", big: "size", large: "size" }, one = (w: string) => w.replace(/ves$/, "f").replace(/ies$/, "y").replace(/([^s])s$/, "$1");
/** "How wide the base is" makes "Base width", "how many shelves there are" makes "Shelves", and "how high it is" is the height. Nothing when it's said some other way. */
function spoken(says: string, v: number): string | null {
  const m = says.match(/^how (wide|long|high|tall|deep|thick|big|large|many) (?:(?:the|each|every|one|a|an) )?(.+?) (?:is|are|there (?:is|are)|it has|has|have)\b/i); if (!m) return null; const how = m[1].toLowerCase(), what = m[2].toLowerCase().split(/ (?:of|in|on|at|for|between|under|round) /)[0].trim(); if (what.split(" ").length > 3) return null;
  if (how === "many") return Up(what); if (v < 3 && how !== "thick") return null; return Up(what === "it" ? HOW[how] : `${what.split(" ").map((w, i, l) => (i === l.length - 1 ? one(w) : w)).join(" ")} ${HOW[how]}`);
}
/** The setting's own name, so it never gets mixed up with the ones every design has. */
export const slotId = (k: string) => `s-${k}`;
/** The numbers worth changing: the ones with a word of explanation, in the order they were written. */
export const sizesOf = (d: Drawn): Knob[] => d.knobs.filter((k) => k.says && k.value > 0);
/** One setting for each number in it. */
export function slotsOf(prog: string): Slot[] {
  const used = new Set<string>();
  return sizesOf(draw(prog)).slice(0, 14).map((k): Slot => {
    const id = slotId(k.name), say = spoken(k.says, k.value), name = say && !used.has(say) ? say : titled(k.name, k.says), says = k.says.replace(/\s*\(?\b(in )?(mm|millimet(re|er)s)\)?\s*$/i, ""), v = k.value, r = k.range; used.add(name);
    /* Whoever drew it said how far it goes. It always reaches what was drawn, and its steps are counted from there. */ if (r) { const count = COUNT.test(k.says), s = r.step ?? (count || ANGLE.test(k.says) ? 1 : v < 1 ? 0.01 : nice(v)), lo = Math.min(r.lo, v), hi = Math.max(r.hi, v), tidy = (x: number) => Math.round(x * 1000) / 1000, from = tidy(v - Math.floor((v - lo) / s + 1e-9) * s); return { id, name, says, ...(count || v < 1 ? {} : { unit: ANGLE.test(k.says) ? "°" : "mm" }), min: from, max: tidy(from + Math.floor((hi - from) / s + 1e-9) * s), step: s, usual: v }; }
    if (COUNT.test(k.says) || (Number.isInteger(v) && v < 13 && /\bcount|\bnum|\bn_|s$/.test(k.name) && !/wall|thick|gap/.test(k.name))) return { id, name, says, min: 1, max: Math.max(8, Math.round(v * 2)), step: 1, usual: Math.round(v) };
    if (ANGLE.test(k.says)) return { id, name, says, unit: "°", min: 0, max: Math.min(180, Math.max(45, near(v * 2, 5))), step: 1, usual: v };
    if (v < 1) return { id, name, says, min: near(v * 0.4, 0.01), max: Math.min(3, near(v * 2.5, 0.01)), step: 0.01, usual: v };
    /* The steps are counted from what was drawn, so a board of 163 stays 163. */ const s = nice(v), from = Math.round((v - Math.floor((v * 0.7) / s) * s) * 1000) / 1000; return { id, name, says, unit: "mm", min: from, max: Math.round((from + Math.round((v * 3 - from) / s) * s) * 1000) / 1000, step: s, usual: v };
  });
}
/** The drawing with a set of choices filled in. Only what's different from the drawing is kept. */
export function drawnWith(i: Drew, v: Set): Drew {
  const plain = draw(i.draw.prog), set: Record<string, number> = { ...i.draw.set }; for (const k of sizesOf(plain)) { const to = v[slotId(k.name)]; if (typeof to !== "number" || !Number.isFinite(to)) continue; const slot = slotsOf(i.draw.prog).find((s) => s.id === slotId(k.name)); if (Math.abs(to - k.value) < 1e-9 || (slot && to === slot.usual && set[k.name] === undefined)) delete set[k.name]; else set[k.name] = to; }
  const of = String(v.of) in OF ? (v.of as Of) : i.of, over: Record<string, Over> = { ...i.draw.over }; if (of !== i.of) for (const p of draw(i.draw.prog, set).pieces) if (p.of === i.of && !over[p.id]?.of) over[p.id] = { ...over[p.id], of };
  const kg = typeof v.load === "number" ? v.load : undefined; return { ...i, of, ...(kg === undefined || !i.bears ? {} : { bears: { ...i.bears, kg, ...(kg === i.bears.kg ? {} : { guess: undefined }) } }), draw: { prog: i.draw.prog, ...(Object.keys(set).length ? { set } : {}), ...(Object.keys(over).length ? { over } : {}) } };
}
