// Where somebody's words go: nowhere, a chip, the studio, or a small box of modules. The page and the tests both ask here, so what gets scored is what people see.
import { PART } from "../catalogue";
import { danger, type Draft } from "../design";
import { called, headOf, heard, lead, nearest, ONLY_NAMED, said, type Extra, type Question, type SortId } from "../machine/blocks/interview";
import type { Spec } from "../spec";
import { askWhat, likely, readWhat, words as stems, type What } from "../things/ask";
import { THINGS } from "../things";
import { ELECTRIC } from "../things/recipes/electric";
import type { Recipe } from "../things/thing";
import { saidChip } from "./chips";

export type Route = { to: "no"; says: string } | { to: "chip" } | { to: "studio"; /** What the model said it is, so the studio needn't ask again. */ what?: Record<string, unknown> } | { to: "box"; spec: Spec };
type Asks = { ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; /** Designs a box of modules: `design` in `design.ts`. */ box(words: string, signal?: AbortSignal): Promise<Draft>; signal?: AbortSignal };
/** What their own words settle, with no model to ask. `alone` goes on without one. */
export const plainly = (words: string, alone = false): Route | null => { const no = danger(words); return no ? { to: "no", says: no } : saidChip(words) ? { to: "chip" } : said(words).sort || alone ? { to: "studio" } : null; };
/** Most things have no circuit in them, so what it is gets settled first. A box that senses and does things is the simplest answer, but only for electronics that no recipe clearly matches, and only when it covers the whole of what was asked. */
export async function route(words: string, { ask, box, signal }: Asks): Promise<Route> {
  const plain = plainly(words); if (plain) return plain; const a = await ask(askWhat(words), signal).catch(() => null), w = a && readWhat(a), studio: Route = { to: "studio", ...(w ? { what: a! } : {}) };
  /* Watering plants takes a pump and a damp sensor, which the small box has, whatever the model calls it. */ const small = w && (w.how === "gadget" || (w.how === "machine" && /\bwater(?:s|er|ing)?\b|irrigat|\bpumps?\b/i.test(words) && PART.soil.words.test(words)));
  if (signal?.aborted || (w && (!small || likely(words, w).some((x) => x.t.how.includes("gadget") && x.score > 5)))) return studio;
  const d = await box(words, signal); return d.reach === "no" && d.by === "rules" ? { to: "no", says: d.note ?? "The Bench won't make that." } : d.spec && d.reach === "whole" ? { to: "box", spec: d.spec } : studio;
}

/** The names in a recipe's name, each as its words. "Desk or science toy" is a toy, not a desk. */
const titles = (t: Pick<Recipe, "id" | "name">) => { const parts = t.name.split(/,? (?:and|or) |, /).map(stems); return [stems(t.id), ...parts.filter((p, i) => !(p.length === 1 && (parts[i + 1]?.length ?? 0) > 1))]; };
/** What a recipe's own description says it makes, thing by thing: "cushion, bean bag chair or pincushion". What follows a verb isn't made: "turns a lamp, fan or telly on". */
const made = new Map<string, string[][]>(), makes = (t: Pick<Recipe, "id" | "what">) => { let l = made.get(t.id); if (!l) made.set(t.id, (l = t.what.split(/[:;]/).filter((x) => !/^\s*[a-z]+s (?:an?|the|your|things|water)\b/.test(x)).flatMap((x) => x.split(",")).map((x) => x.split(/\b(?:for|with|that|to|on|in|from|by|at|which|while|made|cut)\b/)[0]).flatMap((x) => x.split(/\b(?:or|and)\b/)).filter((x) => !/\bof\b/.test(x)).map(stems).filter((x) => x.length))); return l; };
/** One word says little when several recipes list it in passing, as they do "car" and "ball". It has to be that very word, too: a summer dress isn't a dressing. */
const rare = (w: string, t: Pick<Recipe, "what">, thing: string) => THINGS.filter((r) => makes(r).some((x) => x.length === 1 && x[0] === w)).length < 2 && plains(thing).some((x) => stems(x)[0] === w && plains(t.what).includes(x)), plains = (x: string) => (x.toLowerCase().match(/[a-z]+/g) ?? []).map((y) => y.replace(/(ss|x|ch|sh)es$/, "$1").replace(/([^s])s$/, "$1"));
/** How well a recipe goes by a name: 3 when it's the recipe's own ("a tool box" is a box), 2 when the last two words are among its other names ("gift box") or its description lists that very thing ("pincushion"), 1 when only the last one is, which often means a loose relation. A name in two words needs both: a sourdough starter isn't a fire starter. */
export function goesBy(t: Pick<Recipe, "id" | "name" | "like" | "what">, thing: string): 0 | 1 | 2 | 3 {
  const head = headOf(thing); if (!head) return 0; const like = stems(t.like), said = stems(thing), at = said.lastIndexOf(head), mine = titles(t).filter((p) => p.at(-1) === head); if (mine.some((p) => p.length === 1 || said.includes(p.at(-2)!))) return 3;
  return (at > 0 && ` ${like.join(" ")} `.includes(` ${said[at - 1]} ${head} `)) || (mine.length && said.length === 1) || makes(t).some((x) => x.at(-1) === head && x.every((y) => said.includes(y)) && (x.length > 1 || rare(head, t, thing))) ? 2 : mine.length || like.includes(head) ? 1 : 0;
}
/** A recipe or a machine, and how well it goes by the name they used, 3 being its very own. */
export type Near = { sort: SortId; way: string; says: string; score: number; own: number };
/** Made of something no machine is, whatever it's called: a crocheted octopus isn't a robot with six legs. */
export const SOFT = ["sewn", "yarn", "paper", "food", "mix", "costume", "photo", "skill"];
/** Signs that it does something by itself, whatever anybody called it: a loo seat that puts itself down isn't just a seat. The second lot also turn up in things made to hold a gadget, such as a battery box. */
const ALIVE = /\b(?:it|him|her|them)self\b|\bautomat|\bmotori[sz]ed\b|\bby remote\b|\b(?:solar|battery|mains|motor|electrically)[- ]?(?:powered|driven)\b|\bon solar\b|\bon a (?:charge|battery)\b/, WIRED = /\b(?:electr(?:ic|ical|onic|onics)|motors?|smart|digital|remote|solar|bluetooth|wi-?fi|tells?|warns?|alerts?|reminds?|measures?|detects?|senses?|beeps?|counts|lets me know)\b/;
/** Named for what it measures or warns about, so there's a sensor in it even when the model pictures a float on a stick. A gauge for marking wood or checking a gap is a hand tool. */
const SENSES = /(?<!\b(?:marking|mortise|feeler|wire|sheet|depth|angle|thickness|height|drill|screw|rail|baby|computer|studio) )\b(?:gauge|sensor|monitor|detector|alarm|meter|logger|indicator|thermometer|barometer|hygrometer)s?$/;
/** Parts nothing has unless there's a wire in it. A tray, a door or a shelf says nothing either way. */
export const LIVELY: Extra[] = ["scale", "camera", "map", "screen", "face", "lights", "speaker", "music", "microphone", "buttons", "keys", "dial", "gamepad", "ai", "weather", "motion", "clock", "remote", "gps"];
/** One shared word that says what the thing is scores about 12 to 18, and a loose one about 10. So under FLOOR there's no real evidence, at PLAIN there are several words in common, and at HEAVY it's a machine even if the model saw no motor. Set on 256 asks whose right answers were written down first. */
const FLOOR = 12, /** Enough to be offered when the word that says what it is is one the recipe uses for itself. */ LOOSE = 8, PLAIN = 28, STURDY = 20, HEAVY = 30;
/** Their own words say there's a circuit in it, so a recipe that may have none can't be settled on by its name: a Simon game on an Arduino isn't a board game. */
const CIRCUIT = /\b(?:arduino|raspberry pi|esp32|micro ?:?bit|microcontrollers?|leds?|circuits?|solder\w*|transistors?|555 timer)\b/;
/** It has lights in it, even if it's sewn. "A light jacket" hasn't. */
const GLOW = /\bleds?\b|\blight(?:s|ed)?[- ]up\b|\bglow|\bel[- ]wire\b|\bfairy lights?\b|\bneopixels?\b|\billuminat|\bflashing\b/;
/** Rare words count for more, and words get rarer as recipes are added. This keeps a score worth the same however long the list gets. */
const level = () => Math.log(31) / Math.log(1 + THINGS.length);
/** Anything called a robot is one, whatever else it's like. A robot keyring isn't called one: it's called a keyring. Only the start counts: later sentences wander, and cables for a robot aren't one. */
const BOT = /(?<!chat[- ]?)bots?\b|\brobo|droid|\brovers?\b/, /** Said last, these are the thing, and the robot is only what it's for. */ FOR_BOT = /\b(?:cables?|habitats?|arenas?|tracks?|chargers?|controllers?|remotes?|batter(?:y|ies)|parts|wheels?|chassis|boards?|stands?|cases?|covers?|costumes?|buttons?|motors?|sensors?|cakes?|books?|posters?|games?)$/;
export const isBot = (ask: string, thing = "") => [thing, lead(ask)].some((x) => { const t = x.toLowerCase().split(/[,;(]|\b(?:for|with|on|to|of|in|at|from|using|that|which|who)\b/)[0].trim(); return BOT.test(t) && !ONLY_NAMED.test(t) && !FOR_BOT.test(t); });
/** What they asked for in so many words that a recipe has nowhere to put. A recipe's own words for itself and its choices say what it can have. */
const texts = new Map<string, Extra[]>();
export function lacks(t: Recipe, ask: string): Extra[] {
  if (!texts.has(t.id)) texts.set(t.id, heard(`${t.name}. ${t.what}. ${t.slots.map((x) => `${x.name}. ${x.says}. ${"pick" in x ? Object.values(x.pick).join(". ") : ""}`).join(". ")}`)); const has = texts.get(t.id)!; return heard(ask).filter((x) => LIVELY.includes(x) && !has.includes(x));
}
/** Crafts that say what it is wherever they turn up: a crocheted coaster is crochet before it's a coaster. */
const CRAFT: [RegExp, string][] = [[/\bcrochet|\bknit|\bamigurumi/, "yarn"], [/\borigami\b/, "origami"]];
export type Weighed = { /** It has a motor or electronics in it. */ motor: boolean; recipes: Near[]; machines: Near[]; /** Settled: one thing plainly goes by that name, or shares far more with it than anything else does. */ sure?: Near };
/** Weighs every recipe and every machine against somebody's words and what the thing was called. The small model names things well and sorts them badly, so this is better evidence than its own pick. */
export function weigh(ask: string, w0: What): Weighed {
  // In "telephone and router cabinet" the last word says what it is. In "a table and chairs" and "a dog and its ball" the first does.
  const rest = w0.thing.split(/ (?:and|&) /).slice(1).at(-1), trade = /\bdrones?[- ]in[- ]an?[- ]box\b/i.test(w0.thing) ? { ...w0, thing: "drone dock" } /* that's what the trade calls a dock with its drone */ : w0, w = rest && / /.test(rest) && !/^(?:an?|the|its?|his|her|their|my|two|three|four|six|some|matching|a pair)\b/i.test(rest) ? { ...w0, thing: rest } : trade;
  const soft = SOFT.includes(w.how), t = ask.toLowerCase(), first = `${lead(ask)} ${w.thing}`.toLowerCase(), /* "Machine" would match every part that's machined. What's left over says what the machine does, so it's weaker evidence: a washing machine isn't a hand-washing station. */ name = w.thing.replace(/\bmachines?\b/gi, " ").trim() || w.thing;
  const k = level(), craft = CRAFT.find(([re]) => re.test(`${lead(ask)} ${w.thing}`.toLowerCase()))?.[1], /* The person's own noun counts as much as the model's: it called a desk tidy a "tidy desk". */ mine = lead(ask).slice(0, 48), own = (t: Recipe) => (t.id === craft ? 3 : Math.max(goesBy(t, w.thing), goesBy(t, mine))), all = likely(ask, { ...w, thing: name }, 99).map(({ t, score }) => ({ sort: "thing" as SortId, way: t.id, says: t.what, score: score * k * (name !== w.thing && own(t) < 2 ? 0.75 : 1), own: own(t) as number, powered: t.how.some((h) => h === "gadget" || h === "machine"), live: ELECTRIC.includes(t), only: ELECTRIC.includes(t) || t.how.every((h) => h === "gadget" || h === "machine"), short: lacks(t, ask).length > 0 })), motor = !soft && (["gadget", "machine"].includes(w.how) || isBot(ask, w.thing) || SENSES.test(w.thing.toLowerCase().split(/[,;(]|\b(?:for|with|on|in|that|which)\b/)[0].trim()) || (ALIVE.test(`${t} ${w.thing.toLowerCase()}`) && !ONLY_NAMED.test(t)) || /* Only the first sentence says what it is. Later ones wander: "people are talking about it" isn't a thing that talks. */ ((WIRED.test(first) || heard(first).some((x) => LIVELY.includes(x))) && !all.some((x) => x.own === 3)));
  const machines: Near[] = soft ? [] : nearest(ask, w.thing, w.works, motor).map((g) => ({ ...g, says: called(g.sort, g.way), own: g.own ? 3 : 0 }));
  // A lamp recipe with no dial loses to the electronic box that can have one, because what they asked for comes first.
  const boxed = motor && machines.some((g) => g.sort === "device" && (g.own || g.score >= FLOOR)), said = motor && !["gadget", "machine"].includes(w.how) && !isBot(ask, w.thing), /* A plain umbrella isn't the one with lights in it, and a tote bag isn't a light-up one unless they say so. It may still be offered: a baseball lamp probably lights up. */ plain = !heard(ask).some((x) => LIVELY.includes(x)) && all.some((x) => !x.only && x.own >= 2), best = (live: boolean) => Math.max(0, ...all.filter((x) => x.live === live).map((x) => x.score)), /* A card that lights up is still a card. */ glows = !motor && GLOW.test(first) && best(true) >= Math.max(LOOSE, 0.6 * best(false)), recipes = all.filter((x) => (!motor ? !x.only || x.own === 3 || (glows && x.live) : (said && !x.powered) || (x.powered && !isBot(ask, w.thing) && !(x.short && boxed))) && (x.score >= FLOOR || x.own >= 2 || (x.score >= LOOSE && ((x.own === 1 && name === w.thing) || (glows && x.live))))).sort((a, b) => b.score - a.score).map(({ powered, live, short: _s, only, ...x }) => ({ ...x, own: (motor ? !powered || (!live && CIRCUIT.test(t)) : (only && plain) || (glows && !live)) ? Math.min(1, x.own) : x.own }));
  return { motor, recipes, machines, ...pick(recipes, machines, motor || w.how === "furniture") };
}
function pick(recipes: Near[], machines: Near[], works: boolean): { sure?: Near } {
  // The best that goes by the name. Among recipes a name in two words, such as "gift box", beats a bare one that scores far less.
  const named = recipes.filter((x) => x.own >= 2).sort((a, b) => (b.own - a.own) * 6 + b.score - a.score), r = named[0] && (!named[1] || named[0].score >= 1.25 * named[1].score || (named[0].own > named[1].own && named[1].score < 1.5 * named[0].score)) ? named[0] : undefined, [a, z] = recipes, top = machines[0], owner = machines.find((g) => g.own), other = machines.find((g) => g.sort !== top.sort);
  const m = owner && (owner.sort === top.sort || owner.score >= 0.6 * top.score) ? (owner.sort === top.sort ? { ...top, own: 3 } : owner) : undefined;
  if (r && m) return r.score >= 1.5 * m.score ? { sure: r } : m.score >= 1.5 * r.score ? { sure: m } : {};
  if (m && !named.length && !(a && a.score >= PLAIN && a.score >= 1.5 * m.score)) return { sure: m }; if (r && r.score >= 0.9 * (top?.score ?? 0)) return { sure: r }; if (named.length) return {};
  // Nothing goes by the name, so it takes a lot in common, and well ahead of the rest. A rain barrel gauge shares two words with a rain barrel, but the word that says what it is belongs to something else.
  if (a && (a.own || !recipes.some((x) => x.own)) && a.score >= PLAIN && a.score >= 1.25 * (z?.score ?? 0) && a.score >= 1.25 * (top?.score ?? 0)) return { sure: a };
  return top && ((works && top.score >= STURDY && top.score >= 1.25 * (a?.score ?? 0)) || (top.score >= HEAVY && top.score >= 1.5 * (a?.score ?? 0))) && top.score >= 1.2 * (other?.score ?? 0) ? { sure: top } : {};
}
/** Things with no motor in them that go by the name, though it was called a machine. A small model asked how a wooden ring is made says "machine", because it's carved with a drill press. Nothing is settled by this: of 205 asks it called a gadget or a machine, three would have changed and none for the better, so they're only offered. */
export const stills = (ask: string, w: What): Near[] => { const t = `${ask} ${w.thing}`.toLowerCase(); return !["gadget", "machine"].includes(w.how) || isBot(ask, w.thing) || [ALIVE, WIRED, CIRCUIT, GLOW].some((re) => re.test(t)) || heard(ask).some((x) => LIVELY.includes(x)) ? [] : weigh(ask, { ...w, how: "rigid" }).recipes.filter((x) => x.own >= 2); };
/** Can the Bench make that very thing? Asked as a shop would, because "which of these is it?" got a yes to nearly everything: of 46 asks for things with no motor, this wording got 39 right and that one 23. */
export const OTHER = "other";
export const askShop = (ask: string, w: What, list: { id: string; what: string }[]): Question => ({ id: "shop", messages: [{ role: "user", content: `A shop makes these to order:\n${list.map((t) => `- ${t.id}: ${t.what}`).join("\n")}\n\nA customer asks for: "${ask}"\nThey mean: ${w.thing}. ${w.works}\n\nCan the shop make that very thing? Pick the line it belongs on. If it isn't on any of them, pick ${OTHER}. A shop that makes guitar stands can't make a guitar.\n- ${OTHER}: something the shop doesn't make\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 110 }, pick: { type: "string", enum: [...list.map((t) => t.id), OTHER] } } } });
/** What somebody's words point to when there's no model to ask what they mean, best first. */
export function byWords(ask: string, most = 6): { list: Near[]; sure?: Near } {
  const told = said(ask), first = lead(ask), thing = first.split(/\b(?:that|which|who|when|so|because)\b|[,;]/)[0].trim(), own: Near | undefined = told.sort && told.way ? { sort: told.sort, way: told.way, says: called(told.sort, told.way), score: 99, own: 3 } : undefined;
  const w = weigh(ask, { thing, works: "", how: "rigid" }), list = [...(told.sort ? [] : w.recipes), ...w.machines.filter((x) => !told.sort || x.sort === told.sort)].sort((a, b) => b.own - a.own || b.score - a.score), sure = own ?? (w.sure?.own ? w.sure : undefined);
  return { list: (own ? [own, ...list.filter((x) => x.way !== own.way || x.sort !== own.sort)] : list).slice(0, most), ...(sure ? { sure } : {}) };
}
