// What a print is like inside: how many walls it has, how thick a skin they make, and how full the middle is. Its weight, its strength and the print plan all ask here, so they can't disagree.
import type { Item } from "./model";
import { STUFF, type Stuff } from "./stuff";

export type Lay = "bottom" | "top" | "front" | "side" | "ends" | "long" | "bow" | "wide" | "face" | "back" | "flat" | "mouth" | "other";
/** What a design's own note says about printing a part. It has the last word. */
export type Asked = { walls?: number; fill?: number; lay?: Lay };
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"], SAID: [RegExp, Lay][] = [[/flat (face|side)/, "flat"], [/upside down|on its top(?! edge)/, "top"], [/on its (flat )?(bottom|base)\b|floor down|right way up/, "bottom"], [/on its front\b/, "front"], [/on its side\b/, "side"], [/\bbow up|nose up/, "bow"], [/in rings/, "long"], [/on its face\b|face down/, "face"], [/on its back\b(?! edge)/, "back"], [/\bflat\b/, "wide"], [/\bmouth|open (end|side)|\b(hole|rim|opening) down\b/, "mouth"], [/standing|on end\b/, "ends"], [/on its \w+/, "other"]];
export const LAYS = (say: string) => SAID.some(([r]) => r.test(say.toLowerCase()));
export function asked(note = ""): Asked {
  const say = note.toLowerCase(), w = /\b(one|two|three|four|five|six|seven|eight|\d+) walls?\b/.exec(say)?.[1], f = /\b(no|\d+%) infill\b/.exec(say)?.[1], print = say.split(/(?<=\.)\s+/).filter((q) => /\bprint|\b(hole|rim|opening) down\b/.test(q)).join(" ");
  return { walls: w ? (COUNT.includes(w) ? COUNT.indexOf(w) : Number(w)) : /\bvase\b/.test(say) ? 1 : undefined, fill: f ? (f === "no" ? 0 : parseInt(f) / 100) : /\bwalls, solid\b|print it solid/.test(say) ? 1 : undefined, lay: SAID.find(([r]) => r.test(print))?.[1] };
}

/** One line of a 0.4 mm nozzle. */
export const LINE = 0.4;
/** Legs a bit longer are still legs, so sizes aren't part of the name a kind of part goes by. A design made from scratch numbers its pieces, p1, p2, and there every number is a piece of its own. */
export const stem = (type: string) => /^p\d+(?=-|$)/.exec(type)?.[0] ?? (type.replace(/[-_]?\d.*$/, "") || type);
/** The same for a left one and a right one, which are drawn as mirror images and work just as hard. */
export const pairOf = (type: string) => stem(type).replace(/-[a-dlr]$/, "");
/** How strongly each kind of printed part is made: how many walls, and how full the middle is, 0 to 1. It overrules what the part's own note says. */
export type Prints = Record<string, [walls: number, fill: number]>;
const WALLS = /\b(?:one|two|three|four|five|six|seven|eight|\d+) walls?\b(?: thick\b)?/i, FULL = /\b(?:no|\d+%) infill\b/i, NEXT = /^(?:,| and|, and| with)? $/;
/** The same note with other walls and filling in it. */
export function reprint(note: string | undefined, walls: number, fill: number): string {
  const how = fill >= 0.995 ? `${walled(walls)}, solid` : `${walled(walls)} and ${filled(fill)}`, say = note ?? "", w = WALLS.exec(say), f = FULL.exec(say); if (!w && !f) return `${say}${!say ? "" : /[.!?]$/.test(say) ? " " : ". "}Print it with ${how}.`; if (!w || !f) { const at = (w ?? f)!; return say.slice(0, at.index) + how + say.slice(at.index + at[0].length); }
  const [p, q] = w.index < f.index ? [w, f] : [f, w], gap = say.slice(p.index + p[0].length, q.index), end = say.slice(q.index + q[0].length); return say.slice(0, p.index) + how + (NEXT.test(gap) ? "" : gap.replace(/(?:,| and| with)\s*$/, "")) + end;
}
export type Inside = { walls: number; /** Of the skin all round, mm. */ skin: number; /** How full the middle is, 0 to 1. */ fill: number };
/** The design's own words come first, then the part's number, then what suits the plastic. */
export function insideOf(item: Pick<Item, "mat" | "fill" | "note">): Inside {
  const { walls, fill } = asked(item.note), m: Partial<Stuff> = item.mat ? STUFF[item.mat] : {}, skin = m.skin ?? 3 * LINE;
  return { walls: walls ?? Math.max(1, Math.round(skin / LINE)), skin: walls === undefined ? skin : walls * LINE, fill: fill ?? item.fill ?? m.fill ?? 0.2 };
}
/** How much of a print this size is plastic, in the units its volume came in: a skin round a part-empty middle. */
export const plasticIn = (x: Inside, volume: number, area: number) => { const skin = Math.min(volume, area * x.skin); return skin + (volume - skin) * x.fill; };
/** How stiff and strong a part-empty middle is, next to solid plastic: the square of how full it is. Tests of prints pulled apart come out at this on average. */
export const coreOf = (fill: number) => fill * fill;
export const filled = (fill: number) => (fill >= 0.995 ? "solid" : fill ? `${Math.round(fill * 100)}% infill` : "no infill"), walled = (n: number) => (n === 1 ? "1 wall" : `${n} walls`);
/** "3 walls and 35% infill" */
export const madeWith = (x: Inside) => (x.fill >= 0.995 ? "solid" : `${walled(x.walls)} and ${filled(x.fill)}`);
