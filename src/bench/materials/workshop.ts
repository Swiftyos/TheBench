// The person's own workshop: the tools they've ticked, and whether they can work a material with them.
import type { Process } from "../machine/stuff";
import { MATERIALS, dollars, type MaterialId } from "./index";
import { START, TOOLS, TOOL_IDS, toolPrice, type ToolId } from "./tools";
import type { Way, WayId } from "./types";
type Store = Pick<Storage, "getItem" | "setItem">;
/** Where the ticks are kept, beside the projects. */
export const SHED = "palware.bench.tools";
/** The list as it was kept: only the tools there are, in the usual order. Undefined if nobody has ticked anything yet, or somebody has edited it into something else. */
export function readTools(text: string | null | undefined): ToolId[] | undefined { try { const raw = JSON.parse(text || "null"); return Array.isArray(raw) ? TOOL_IDS.filter((t) => raw.includes(t)) : undefined; } catch { return undefined; } }
/** The tools they own. Hand tools, a drill and a printer until they say otherwise. */
export function loadTools(store: Pick<Storage, "getItem">): ToolId[] { try { const l = readTools(store.getItem(SHED)); if (l) return l; } catch { /* a private window */ } return [...START]; }
/** False if this browser won't keep it. */
export function storeTools(tools: readonly ToolId[], to: Store): boolean { try { to.setItem(SHED, JSON.stringify(TOOL_IDS.filter((t) => tools.includes(t)))); return true; } catch { return false; } }
export const flip = (tools: readonly ToolId[], id: ToolId): ToolId[] => (tools.includes(id) ? tools.filter((t) => t !== id) : [...tools, id]);
/** What a tool costs, in dollars. */
export const toolCost = (id: ToolId) => dollars(toolPrice(id), "GBP");

/** The ways of working that count as each of the Bench's processes, the usual one first. */
export const WAYS_OF: Readonly<Record<Process, readonly WayId[]>> = { print: ["print"], cut: ["knife", "curve", "saw", "laser", "hotwire", "plotter", "route", "plasma", "waterjet"], saw: ["saw", "curve"], turn: ["turn"], weld: ["weld", "braze", "solder", "hotair"], sew: ["sew", "stitch"], fold: ["fold", "bend", "heatbend"], knit: ["knit"], cast: ["cast"], shape: ["shape", "cast", "bake", "fire"], cook: [] };
const VERB: Partial<Record<Process | WayId, string>> = { print: "print", cut: "cut", saw: "saw", turn: "turn", weld: "weld", sew: "sew", fold: "fold", knit: "knit", cast: "pour", shape: "shape", cook: "cook" };
/** Who does it if they can't. */
const WHO: Partial<Record<Process | WayId, (g: string) => string>> = { print: () => "an online print service", turn: () => "a machine shop", weld: () => "a welder or fabricator", sew: (g) => (g === "leather" ? "a saddler or upholsterer" : "a tailor or upholsterer"), knit: () => "a knitter", cast: (g) => (g === "clay" ? "a pottery studio" : "a casting service"), shape: (g) => (g === "clay" ? "a pottery studio" : "a maker space"), fire: () => "a pottery studio", cut: (g) => ({ timber: "a timber yard", board: "a timber yard that cuts to size", stone: "a glass or stone shop", metal: "a laser or waterjet cutting service", softmetal: "a laser or waterjet cutting service", cloth: "a tailor" })[g] ?? "a laser cutting service", saw: (g) => (g === "metal" || g === "softmetal" ? "a metal shop that cuts to size" : "a timber yard") };
/** The most it's worth spending on a tool for one job before sending it out, in dollars. */
export const WORTH = 190;
export type Can = { can: "yes" | "buy" | "send" | "no"; /** One plain line. */ why: string; way?: Way; /** Their own tools it takes. */ with: ToolId[]; /** What they'd have to buy or borrow. */ get: ToolId[]; /** What that costs, in dollars. */ cost: number };
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`), low = (t: string) => (/^[A-Z][a-z ]/.test(t) && !/^(Allen|Stanley|Dremel|Philips)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t), many = (t: string) => /s$/.test(t), a = (t: string) => (many(t) ? t : `${/^[aeiou]|^FFP/.test(t) ? "an" : "a"} ${t}`), about = (v: number) => `$${v >= 100 ? Math.round(v / 10) * 10 : Math.round(v)}`;
/** Larger or specialised tools that can do the job of one on the Bench's core list. */
const COVERS: Partial<Record<ToolId, readonly ToolId[]>> = {
  migwelder: ["welder"], tigwelder: ["welder"], laserwelder: ["welder"],
  chopsaw: ["hacksaw"], plasmacutter: ["snips"], metalbandsaw: ["hacksaw"], metalbandsawswivel: ["hacksaw"], metalshear: ["snips"],
  benchgrinder: ["grinder"], beltgrinder: ["grinder"],
  benchdrillheavy: ["drillpress"], floordrill: ["drillpress"],
  mill16: ["mill"], cncmill: ["mill"],
  metallathe: ["lathe"], woodlathepro: ["woodlathe"],
  bandsawpro: ["bandsaw"], planerthicknesser: ["planer"], drumsander: ["sander"], scrollsaw: ["copingsaw", "jigsaw"],
  shaperorigin: ["cncrouter"],
  dustextractor: ["vacuum"], compressor90: ["compressor"],
  curingoven: ["oven"], reflowoven: ["oven"],
  co2laser80: ["co2laser"],
  lockstitchmachine: ["sewingmachine"], walkingfootmachine: ["heavysewing", "sewingmachine"],
  industrialvacuumpump: ["vacuumpump"],
};
const covers = (tool: ToolId, options: readonly ToolId[]) => options.includes(tool) || (COVERS[tool]?.some((id) => options.includes(id)) ?? false);
/** What it would take to do one way with these tools: which of theirs, and the cheapest they lack. */
export function takes(w: Way, tools: readonly ToolId[]): { with: ToolId[]; get: ToolId[]; cost: number } { const mine: ToolId[] = [], get: ToolId[] = []; for (const any of w.need) { const have = tools.find((t) => covers(t, any)) ?? any.find((t) => get.includes(t)); if (have) { if (!get.includes(have)) mine.push(have); } else get.push([...any].sort((x, y) => toolCost(x) - toolCost(y))[0]); } return { with: [...new Set(mine)], get: [...new Set(get)], cost: get.reduce((s, t) => s + toolCost(t), 0) }; }
/** Hand tools that do a machine's job: what a way says when it's about them, and what it says when it's about the machine. */
const BYHAND: Partial<Record<ToolId, [RegExp, RegExp]>> = { hacksaw: [/hacksaw/i, /band ?saw|chop saw/i], copingsaw: [/coping|fret/i, /band ?saw|jigsaw/i], handsaw: [/panel saw|hand ?saw/i, /table saw|circular|mitre saw|band ?saw/i] };
/** The hand tool they'd use, when the settings are for a machine that does the same job faster. */
export const byHand = (w: Way, picked: readonly ToolId[]): ToolId | undefined => picked.find((t) => { const x = BYHAND[t]; return !!x && !x[0].test(w.with) && x[1].test(w.with); });
/** The saws' own pages say they cut curves in wood, boards and plastic, so that counts for all of those, whether or not the material's page says so. */
const CURVE: Way = { way: "curve", with: "Coping saw, or a jigsaw with a narrow blade", need: [["copingsaw", "jigsaw", "bandsaw"]], from: TOOLS.copingsaw.from, also: [TOOLS.jigsaw.from] };
/** Can they make a part of it that way, with these tools? "yes", "buy" (or borrow) something first, "send" it out, or "no": nobody works it like that. */
export function canMake(id: MaterialId, process: Process | WayId, tools: readonly ToolId[]): Can {
  const m = MATERIALS[id], order = m.ways.find((w) => w.way === "order"), wanted = (WAYS_OF as Record<string, readonly WayId[]>)[process] ?? [process as WayId], verb = VERB[process] ?? (process === "curve" || process === "knife" ? "cut" : "make"), name = low(m.name.split(",")[0]), who = (WHO[process] ?? WHO.cut!)(m.in), own = m.ways.filter((w) => wanted.includes(w.way)), ways = !own.length && process === "curve" && ["timber", "board", "plastic"].includes(m.in) ? [CURVE] : own;
  if (!ways.length) return order && process === m.how ? { can: "send", why: `Have it made. ${order.with}.`, way: order, with: [], get: [], cost: 0 } : { can: "no", why: VERB[process] ? `Nobody ${verb}s ${name} at home.` : `Nobody works ${name} that way at home.`, with: [], get: [], cost: 0 };
  const list = ways.map((way) => ({ way, ...takes(way, tools) })).sort((x, y) => Number(!!x.way.away) - Number(!!y.way.away) || x.cost - y.cost || x.with.length - y.with.length || wanted.indexOf(x.way.way) - wanted.indexOf(y.way.way)), best = list[0], names = (l: ToolId[]) => and(l.map((t) => a(low(TOOLS[t].name))));
  if (best.way.away) return { can: "send", why: `Send it to ${who}.${best.way.way === "plasma" ? "" : ` ${best.way.with}.`}`, ...best };
  if (!best.get.length) return { can: "yes", why: best.with.length ? `You can ${verb} it with ${names(best.with)}.` : `Nothing special: ${low(best.way.with)}.`, ...best };
  return best.cost <= WORTH ? { can: "buy", why: `You'd need ${names(best.get)}, about ${about(best.cost)}. Or borrow ${best.get.length > 1 || many(TOOLS[best.get[0]].name) ? "them" : "one"}.`, ...best } : { can: "send", why: `Send it to ${who}. Doing it yourself takes ${names(best.get)}, about ${about(best.cost)}.`, ...best };
}
