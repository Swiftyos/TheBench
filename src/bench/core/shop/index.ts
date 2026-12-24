// What somebody's own workshop can do, and what shops sell it. The ticked tools are always handed in: nothing here falls back to a usual set. Where no ticked tool will do, it says which one would.
import { MATERIALS } from "../../materials";
import { MAINS, left, nuOf, type MaterialId } from "../../materials/main";
import { limits } from "../../materials/rules";
import { TOOLS, TOOL_IDS, type ToolId } from "../../materials/tools";
import { WORTH, toolCost } from "../../materials/workshop";
import { isNo, type Cost, type Cut, type Drill, type No, type Num, type Printer, type Stock, type Workshop, type Would } from "../types";
import { MAKES_NOTHING, REACH, type Family, type Key, type Row } from "./facts";
import { STOCK, WEIGHTS, type Weight } from "./stock";
export { MAKES_NOTHING, PAGES, REACH, type Family, type Key, type Row } from "./facts";
export { STOCK, WEIGHTS, section, type Weight } from "./stock";

// ---- finding a row ----
const SAME: Partial<Record<MaterialId, Family>> = { ply: "ply", marineply: "ply", softply: "ply", laserply: "ply", bambooboard: "ply", osb: "ply", chipboard: "mdf", mdf: "mdf", mdfmr: "mdf", melamine: "mdf", hardboard: "mdf", al: "aluminium", extrusion: "aluminium", al5083: "aluminium", al1050: "aluminium", al7075: "aluminium", steel: "steel", boxsteel: "steel", galv: "steel", stainless: "steel", stainless316: "steel", springsteel: "steel", silversteel: "steel", pianowire: "steel", tinplate: "steel", acrylic: "acrylic", acrylicx: "acrylic", pla: "pla", lwpla: "pla", placf: "pla", petg: "petg", petgcf: "petg", resinstd: "resin", resintough: "resin", resinflex: "resin" };
/** The family a material's rows are kept under, or nothing if no tool here has a row about it. */
export function family(stuff: MaterialId): Family | undefined { const m = MAINS[stuff]; if (SAME[stuff]) return SAME[stuff]; if (m.in === "timber") return m.rho[0] < 550 && stuff !== "tulipwood" ? "softwood" : "hardwood"; return m.in === "paper" ? "card" : m.in === "foam" ? "foam" : m.in === "cloth" || m.in === "leather" ? "cloth" : m.in === "print" ? "printed" : undefined; }
/** The facts never change, so each look-up is only ever done once. */
const once = <A extends (string | undefined)[], T extends object>(f: (...a: A) => T) => { type Had = Map<string | undefined, Had | T>; const all: Had = new Map(); return (...a: A): T => { let had = all; for (let i = 0; i < a.length - 1; i++) { let next = had.get(a[i]) as Had | undefined; if (!next) had.set(a[i], (next = new Map())); had = next; } const last = a[a.length - 1], was = had.get(last) as T | undefined; if (was) return was; const v = f(...a); had.set(last, v); return v; }; };
/** A material, or a family of them. */
type Of = MaterialId | Family | undefined;
const kin = (of: Of): Family | undefined => (of !== undefined && of in MAINS ? family(of as MaterialId) : (of as Family | undefined));
/** The rows about this, the closest there are: the stuff itself, then its family, then any. */
const about = once((tool: ToolId, key: Key, of: Of): readonly Row[] => { const l = (REACH[tool] ?? []).filter((r) => r[1] === key); for (const x of [of, kin(of), "any"]) { const own = l.filter((r) => r[0] === x); if (own.length) return own; } return []; });
/** The row measured nearest to this size. */
const near = (l: readonly Row[], at?: number): Row | undefined => (l.length < 2 || at === undefined ? l[0] : [...l].sort((a, b) => Math.abs(Math.log((a[5] ?? at) / at)) - Math.abs(Math.log((b[5] ?? at) / at)))[0]);
/** One number about a tool, or nothing if nobody has written it down. */
export const reach = (tool: ToolId, key: Key, of: Of, at?: number): number | undefined => { const r = near(about(tool, key, of), at); return r && typeof r[2] === "number" ? r[2] : undefined; };
const sureOf = (tool: ToolId, key: Key, of: Of, at?: number): Num["sure"] => near(about(tool, key, of), at)?.[3] ?? "usual";
/** The same for somebody's own machine: a number they've given comes first, by the names in facts.ts: `bed_x` for a printer, `thick` for everything a saw already works, or `thick:ply` for one stuff. It can't make a machine work a stuff that it doesn't. */
const own = (shop: Workshop, tool: ToolId, key: Key, of: Of, at?: number): number | undefined => { const usual = reach(tool, key, of, at), mine = shop.mine?.[tool]; if (!mine || (key === "thick" && !usual)) return usual; return mine[`${key}:${of}`] ?? mine[`${key}:${kin(of)}`] ?? mine[key] ?? usual; };

const PROPER = /^(Allen|Stanley|Dremel|Philips)/, name = (t: ToolId) => { const n = TOOLS[t].name; return /^[A-Z][a-z ]/.test(n) && !PROPER.test(n) ? n[0].toLowerCase() + n.slice(1) : n; }, an = (t: ToolId) => { const n = name(t); return /s$/.test(n) ? n : `${/^[aeiou]|^FFP/i.test(n) ? "an" : "a"} ${n}`; }, big = (s: string) => s[0].toUpperCase() + s.slice(1), mm = (v: number) => String(Math.round(v * 10) / 10);
/** "an 8 mm hole", "a 10 mm hole". */
export const sized = (d: number, what = "hole") => `${/^(8\d?|11|18)(\.|$)/.test(mm(d)) ? "an" : "a"} ${mm(d)} mm ${what}`;
/** A material's name inside a sentence, without its grade: "laser plywood", "PETG", "mild steel". */
export const called = (s: MaterialId) => MAINS[s].name.split(",")[0].replace(/ (S\d+|\d{3,4}(-\w+)?)$/, "").replace(/^Stainless$/, "Stainless steel").replace(/^[A-Z][a-z]/, (x) => x.toLowerCase());
/** What to buy. `tools` is all of it, when it takes two at once. */
export type Buy = Would & { tools?: ToolId[] };
type Cure = Pick<No, "buy" | "would">;
/** A no that only works out what would put it right when somebody asks, because trying one tool after another takes a while. */
export const sorry = (no: string, cure: () => Cure): No => { let had: Cure | undefined; const get = () => (had ??= cure()); return { no, get buy() { return get().buy; }, get would() { return get().would; } }; };
/** Tools they haven't got that would do it, the cheapest first. The one to buy is no dearer than they'd spend. */
export const lacking = (shop: Workshop, can: (t: ToolId) => boolean): Cure => ({ ...gets(shop, TOOL_IDS.filter((t) => !shop.tools.includes(t) && can(t)).map((t) => [t])) });
function gets(shop: Workshop, any: ToolId[][]): Cure {
  const l = any.map((t) => ({ t, cost: t.reduce((s, x) => s + Math.round(toolCost(x)), 0) })).sort((a, b) => a.cost - b.cost), most = shop.spend ?? WORTH, ok = l.filter((x) => x.cost <= most && x.t.length === 1);
  const would: Buy[] = [...l.slice(0, 2).map(({ t, cost }) => ({ do: "tool" as const, says: `${big(t.map(an).join(" and "))} would do it, about $${cost}.`, tool: t[0], cost, ...(t.length > 1 ? { tools: t } : {}) })), ...(shop.send ? [{ do: "send" as const, says: "Send it out to be made." }] : [])]; return { ...(ok.length ? { buy: ok[0].t[0] } : {}), ...(would.length ? { would } : {}) };
}
/** Whatever turns a screw or a nut. */
export const TURNERS = TOOL_IDS.filter((t) => t === "drill" || (REACH[t] ?? []).some((r) => r[1] === "sizes"));
/** Which tools would do it, each really tried with what they have already: every one there is by itself, and then, out of `two`, any pair. A bolt takes something on its head and something on its nut. */
export function adding(shop: Workshop, works: (s: Workshop) => boolean, one: readonly ToolId[] = TOOL_IDS, two: readonly ToolId[] = TURNERS): Cure { const lack = (l: readonly ToolId[]) => l.filter((t) => !shop.tools.includes(t)), has = (...t: ToolId[]) => works({ ...shop, tools: [...shop.tools, ...t] }), alone = lack(one).filter((t) => has(t)), rest = lack(two); return gets(shop, alone.length ? alone.map((t) => [t]) : rest.flatMap((a, i) => rest.slice(i + 1).filter((b) => has(a, b)).map((b) => [a, b]))); }

// ---- cutting ----
/** Which way each tool's line may go. A knife follows a curve in card, but scores and snaps thin wood and plastic along a rule. */
const LINE: Partial<Record<ToolId, Cut["line"]>> = { mitresaw: "across", handsaw: "straight", hacksaw: "straight", circularsaw: "straight", tablesaw: "straight", grinder: "straight", craftknife: "straight", copingsaw: "any", jigsaw: "any", bandsaw: "any", diodelaser: "any", co2laser: "any", cncrouter: "any", router: "any", snips: "any", scissors: "any", hotwire: "any", vinylcutter: "any" };
const lineOf = (t: ToolId, f: Family | undefined): Cut["line"] | undefined => (t === "craftknife" && (f === "card" || f === "foam" || f === "cloth") ? "any" : LINE[t]), FREE = { across: 0, straight: 1, any: 2 } as const, LONGEST = 2440;
/** What one tool does to this stuff this thick, or nothing if it can't. */
function cutWith(tool: ToolId, stuff: MaterialId, t: number, shop: Workshop): Cut | null {
  const line = lineOf(tool, family(stuff)), most = own(shop, tool, "thick", stuff), thin = reach(tool, "thin", stuff) ?? 0; if (!line || !family(stuff) || !most || t > most + 0.05 || t < thin - 0.05) return null;
  const at = near(about(tool, "speed", stuff), t), n = (k: Key, or: number) => own(shop, tool, k, stuff, t) ?? or, bx = own(shop, tool, "bed_x", stuff), by = own(shop, tool, "bed_y", stuff), wide = own(shop, tool, "wide", stuff), throat = own(shop, tool, "throat", stuff), webRow = near(about(tool, "web", stuff), t);
  // Twice as thick takes twice as long: the rows for one tool all give about the same mm² a minute. A narrow strip of sheet cut by a laser has to be as wide as the sheet is thick.
  const speed = shop.mine?.[tool]?.speed ?? (at ? (at[2] as number) * (at[5] ? Math.min(1, at[5] / t) : 1) : 100), web = shop.mine?.[tool]?.web ?? (webRow ? (webRow[2] as number) * (webRow[5] ? Math.max(1, t / webRow[5]) : 1) : 5);
  // What fits: a machine's bed, or how far in from an edge a saw's frame lets it go. From both edges, where the line is free to come from either side.
  const bed: Cut["bed"] = tool === "bandsaw" ? [LONGEST, 2 * throat!] : bx && by ? [bx, by] : wide ? [LONGEST, wide] : throat ? [LONGEST, line === "any" ? 2 * throat : throat] : undefined;
  return { tool, line, most, kerf: n("kerf", 1), web, corner: line === "any" ? n("radius", 5) : 0, off: n("off", 1), ...(bed ? { bed } : {}), speed, ready: n("setup", 5), sure: sureOf(tool, "thick", stuff) };
}
/** Every way to cut this stuff this thick, the freest line first and then the truest. `line` asks for at least that much freedom. */
export function cuts(shop: Workshop, stuff: MaterialId, t: number, line: Cut["line"] = "across"): Cut[] | No {
  const f = family(stuff), fits = (c: Cut | null): c is Cut => !!c && FREE[c.line] >= FREE[line], all = [...new Set(shop.tools)].map((x) => cutWith(x, stuff, t, shop)), l = all.filter(fits).sort((a, b) => FREE[b.line] - FREE[a.line] || a.off - b.off || b.speed - a.speed); if (l.length) return l;
  const thick = shop.tools.map((x) => ({ x, m: own(shop, x, "thick", stuff) ?? 0, l: lineOf(x, f) })).filter((x) => x.m > 0 && x.m < t && x.l && FREE[x.l] >= FREE[line]).sort((a, b) => b.m - a.m)[0], what = `${mm(t)} mm ${called(stuff)}`;
  return sorry(thick ? `Your ${name(thick.x)} cuts ${called(stuff)} up to ${mm(thick.m)} mm thick, and this is ${mm(t)}.` : line === "any" ? `None of the tools you've ticked cuts a curve in ${what}.` : `None of the tools you've ticked cuts ${what}.`, () => lacking(shop, (x) => fits(cutWith(x, stuff, t, shop))));
}

// ---- drilling ----
const SOLID = new Set<Family | undefined>(["softwood", "hardwood", "ply", "mdf", "acrylic", "steel", "aluminium", "pla", "petg", "printed", "resin"]), WOOD = ["softwood", "hardwood", "ply", "mdf"];
/** The bits in the usual set: twist drills, and flat ones for wood. */
const BITS: (tool: ToolId, f: Family | undefined) => readonly number[] = once((tool: ToolId, f: Family | undefined): readonly number[] => { const any = (REACH[tool] ?? []).filter((r) => r[1] === "bits" && (r[0] === "any" || (r[0] === "softwood" && WOOD.includes(f ?? "")))).flatMap((r) => r[2] as readonly number[]); return [...new Set(any.length ? any : BITS("drill", f))].sort((a, b) => a - b); });
/** How deep each bit's flutes go, thinnest first. */
const flutes = once((): readonly (readonly [bit: number, deep: number])[] => about("drill", "hole_deep", undefined).map((r) => [r[5]!, r[2] as number] as const).sort((a, b) => a[0] - b[0]));
/** What one tool drills with one bit, or nothing if it can't. */
function drillWith(tool: ToolId, stuff: MaterialId, bit: number, deep: number, shop: Workshop): Drill | null {
  const f = family(stuff); if ((tool !== "drill" && tool !== "drillpress") || !SOLID.has(f) || !BITS(tool, f).includes(bit) || bit > (own(shop, tool, "hole_most", stuff) ?? 0)) return null;
  // How deep a bit goes: its flutes, in a straight line between the sizes there are rows for. A flat bit for wood goes 120 mm whatever its size.
  const rows = flutes(), i = rows.findIndex(([x]) => x >= bit), far = bit > 10 && WOOD.includes(f ?? "") ? reach("drill", "hole_deep", "softwood")! : i < 0 ? rows.at(-1)![1] : i === 0 ? (rows[0][1] * bit) / rows[0][0] : rows[i - 1][1] + ((rows[i][1] - rows[i - 1][1]) * (bit - rows[i - 1][0])) / (rows[i][0] - rows[i - 1][0]);
  if (deep > far + 0.5 || (tool === "drillpress" && deep > (own(shop, tool, "hole_deep", f) ?? 50))) return null;
  const like = about(tool, "hole_off", f).length ? f : WOOD.includes(f ?? "") ? "softwood" : undefined, off = own(shop, tool, "hole_off", like, bit) ?? 0.2, s = near(about(tool, "speed", f), bit)?.[2] as number | undefined;
  return { tool, d: bit, over: off, place: own(shop, tool, "place", f) ?? 1, lean: own(shop, tool, "square", f) ?? 5, minutes: (own(shop, tool, "setup", f) ?? 1) + (s ?? 20) / 60 };
}
const drillsWith = (tool: ToolId, stuff: MaterialId, d: number, deep: number, shop: Workshop): Drill | null => { const bit = BITS(tool, family(stuff)).find((b) => b >= d - 0.051); return bit && bit <= d * 1.12 + 0.5 ? drillWith(tool, stuff, bit, deep, shop) : null; };
/** A round hole this wide and deep: the bit that does it, the smallest that isn't too small, and how far out it may be. */
export function drills(shop: Workshop, stuff: MaterialId, d: number, deep: number): Drill | No {
  const l = [...new Set(shop.tools)].map((t) => drillsWith(t, stuff, d, deep, shop)).filter((x): x is Drill => !!x).sort((a, b) => a.place - b.place); if (l.length) return l[0];
  const have = shop.tools.some((t) => t === "drill" || t === "drillpress"), able = (x: number) => shop.tools.some((t) => !!drillsWith(t, stuff, d, x, shop)); let far = Math.floor(Math.min(deep, 130)); while (far > 2 && !able(far)) far--; const short = far > 2 && far < deep;
  return sorry(short ? `The deepest your bits drill ${sized(d)} in ${called(stuff)} is ${far} mm, and this is ${mm(deep)}.` : have ? `None of your drill bits makes ${sized(d)} in ${called(stuff)}.` : `There's no drill among the tools you've ticked, so nothing can make ${sized(d)} in ${called(stuff)}.`, () => { const l = lacking(shop, (t) => !!drillsWith(t, stuff, d, deep, shop)); return short ? { ...l, would: [{ do: "port", says: `${far} mm deep would do.` }, ...(l.would ?? [])] } : l; });
}
/** A tight hole for a pin this thick, to tap it into: the biggest bit whose hole still comes out smaller than the pin, but by no more than 0.7 mm. */
export function snug(shop: Workshop, stuff: MaterialId, d: number, deep: number): Drill | No {
  const f = family(stuff), l = [...new Set(shop.tools)].flatMap((t) => BITS(t, f).map((b) => drillWith(t, stuff, b, deep, shop))).filter((x): x is Drill => !!x && x.d + x.over <= d - 0.05 && x.d + x.over >= d - 0.7).sort((a, b) => b.d + b.over - a.d - a.over || a.place - b.place);
  return l[0] ?? sorry(`None of your drill bits makes a tight hole for ${sized(d, "pin")} in ${called(stuff)}.`, () => lacking(shop, (t) => BITS(t, f).some((b) => ((x) => !!x && x.d + x.over <= d - 0.05 && x.d + x.over >= d - 0.7)(drillWith(t, stuff, b, deep, shop)))));
}

// ---- printing ----
const PRINTS: Partial<Record<ToolId, readonly MaterialId[]>> = { printer: ["pla", "petg", "tpu"], closedprinter: ["pla", "petg", "tpu", "abs", "asa"], resinprinter: ["resinstd", "resintough", "resinflex"] };
function printWith(tool: ToolId, stuff: MaterialId, shop: Workshop): Printer | null {
  if (!PRINTS[tool]?.includes(stuff)) return null; const f = family(stuff), from: ToolId = tool === "closedprinter" ? "printer" : tool, n = (k: Key, or: number) => own(shop, tool, k, f) ?? reach(from, k, f) ?? or, mine = shop.mine?.[tool];
  return { tool, bed: [n("bed_x", 200), n("bed_y", 200), n("bed_z", 200)], nozzle: n("nozzle", 0.4), wall: n("wall", 1.2), lean: n("overhang", 45), bridge: n("bridge", 10), hole: -(mine?.hole_off ?? reach(from, "hole_off", from === "resinprinter" ? f : undefined) ?? -0.3), off: n("off", 0.2), rate: (n("speed", 16) * MAINS[stuff].rho[0]) / 1000, ready: n("setup", 10) };
}
export function prints(shop: Workshop, stuff: MaterialId): Printer | No {
  const l = [...new Set(shop.tools)].map((t) => printWith(t, stuff, shop)).filter((x): x is Printer => !!x); if (l.length) return l[0];
  return sorry(`None of the tools you've ticked prints ${called(stuff)}.`, () => lacking(shop, (t) => !!printWith(t, stuff, shop)));
}

// ---- buying ----
/** Whether these tools can cut this piece of stock to length, or print it. A sheet has to go on the machine whole, or be cut down first by something that can take it. */
const cutable = (shop: Workshop, s: Stock): boolean => {
  if (s.form === "spool") return !isNo(prints(shop, s.stuff)); const c = cuts(shop, s.stuff, s.form === "tube" ? 2 * s.t : s.form === "angle" ? Math.max(3, s.t) : Math.min(s.w, s.t), s.form === "sheet" ? "straight" : "across"); if (isNo(c)) return false;
  const goes = (bed: readonly [number, number], l: number, w: number) => bed[0] >= Math.min(l, LONGEST) - 0.05 && bed[1] >= w - 0.05; return c.some((x) => !x.bed || goes(x.bed, s.long, s.w) || (s.form === "sheet" && goes(x.bed, s.w, s.long)));
};
const ORDER = ["strip", "board", "sheet", "dowel", "rod", "thread", "tube", "angle", "spool"];
/** What shops sell that this workshop can cut to length, by kind and then the thinnest first. */
export const stock = (shop: Workshop, o: { form?: Stock["form"] | readonly Stock["form"][]; stuff?: MaterialId } = {}): Stock[] => { const forms = o.form === undefined ? null : ([] as Stock["form"][]).concat(o.form as Stock["form"]); return STOCK.filter((s) => (!forms || forms.includes(s.form)) && (!o.stuff || s.stuff === o.stuff) && cutable(shop, s)).sort((a, b) => ORDER.indexOf(a.form) - ORDER.indexOf(b.form) || a.t - b.t || a.w - b.w || a.long - b.long); };
/** Steel plates and discs to stack for weight. One without a hole needs one drilled, so it takes a drill that goes through steel. */
export const weights = (shop: Workshop, hole = 0): Weight[] => WEIGHTS.filter((w) => w.hole >= hole || !isNo(drills(shop, "steel", Math.max(hole, 3), w.t)));

// ---- what it may carry ----
export type Bears = { /** MPa it may be worked at. Nought: it mustn't be used there at all. */ ok: number; /** GPa, and kg/m³. */ e: number; nu: number; rho: number };
/** Pulled across the grain, MPa, that 95 pieces in 100 beat, and how stiff it is that way, GPa. EN 338, as in materials/woods.ts. */
const GRAIN: Record<"softwood" | "hardwood", readonly [pulled: number, e: number]> = { softwood: [0.4, 0.23], hardwood: [0.6, 0.73] };
/** How much of its strength warmth leaves. For wood the library has the dry row of the Wood Handbook's table (1999, table 6-9): 0.8 up to 52 °C and 0.7 up to 65. Wood that's damp as well keeps 0.7 and 0.5. */
export const warmth = (stuff: MaterialId, o: { wet?: boolean; warm?: number } = {}): number => { const dry = left(stuff, o.warm ?? 23), m = MAINS[stuff].in; return o.wet && (m === "timber" || (m === "board" && stuff !== "cork")) ? Math.max(0, dry >= 0.8 ? 1.5 * dry - 0.5 : 2 * dry - 0.9) : dry; };
/** The stress this stuff may be worked at. `long` for a load that stays on, `across` the grain of wood or the layers of a print, `warm` in °C. */
export function bears(stuff: MaterialId, o: { long?: boolean; across?: boolean; wet?: boolean; warm?: number } = {}): Bears {
  const m = MAINS[stuff], lim = limits(m), along = (o.long ? lim.long : lim.day) ?? 0, f = family(stuff), wood = m.in === "timber", e0 = m.e?.[0] ?? 0, heat = warmth(stuff, o), says = { nu: nuOf(m), rho: m.rho[0] };
  // The same share of what it takes as along the grain: about 0.41, or 0.34 for a load that stays on.
  let ok = along, e = e0; if (o.across) { if (wood) { const g = GRAIN[f === "hardwood" ? "hardwood" : "softwood"]; ok = g[0] * (o.long ? 0.342 : 0.41); e = g[1]; } else if (m.in === "print") ok = along * (m.across ?? 0.5); else if (stuff === "laserply") { ok = (along * 10.6) / 24; e = 1.37; } }
  // Boards with an indoor glue fall apart in the wet, so they may carry nothing there. Damp wood keeps 0.65 of 0.8 of its strength: Eurocode 5, table 3.1, a wet place against a dry one.
  if (o.wet && m.in === "board" && MATERIALS[stuff].outdoors[0] === "no") return { ok: 0, e, ...says }; if (o.wet && (wood || m.in === "board")) ok *= 0.65 / 0.8; return { ok: ok * heat, e, ...says };
}

// ---- what it costs ----
/** A machine working by itself, $ a minute: wear and electricity, 60 cents an hour. Our own figure. */
export const MACHINE = 0.01;
export const cost = (c: Omit<Cost, "total">, shop: Workshop, gram: number): Cost => ({ ...c, total: c.buy + (c.hands * shop.hour) / 60 + c.machine * MACHINE + c.kg * 1000 * gram });

// ---- all at once ----
export type Able = { /** Pieces of wood sawn to length and drilled. */ stick: true | No; /** Straight-sided pieces of sheet. */ rectangle: true | No; /** Sheet cut along any line, true enough for holes and slots. */ outline: true | No; print: true | No; rod: true | No; drill: true | No };
/** Which kinds of part this workshop can make. A way's own `can` asks this. */
export function able(shop: Workshop): Able {
  const yes = (x: unknown): true | No => (isNo(x) ? x : true), fine = (t: ToolId) => (["ply", "acrylic", "mdf"] as const).some((s) => { const c = cutWith(t, s, 3, shop); return !!c && c.line === "any" && c.off <= 0.3 && c.corner <= 2; });
  const sheet = ([["softply", 5], ["laserply", 4], ["mdf", 3], ["acrylic", 3]] as const).map(([s, t]) => cuts(shop, s, t, "straight"));
  return { stick: yes(cuts(shop, "pine", 18)), rectangle: yes(sheet.find((x) => !isNo(x)) ?? sheet[0]), outline: shop.tools.some(fine) ? true : { no: "None of the tools you've ticked cuts any line you like in sheet, close enough for holes and slots.", ...lacking(shop, fine) }, print: yes(prints(shop, "petg")), rod: yes(cuts(shop, "steel", 8)), drill: yes(drills(shop, "pine", 5, 18)) };
}
/** What a ticked tool is for here: true if it has rows, or why nothing asks for it. */
export const does = (t: ToolId): true | string => (REACH[t] ? true : MAKES_NOTHING[t] ?? `Nobody has written down what ${an(t)} can do.`);
