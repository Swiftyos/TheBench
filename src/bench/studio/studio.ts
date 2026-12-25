// From a sentence to a checked design. The model answers small questions; code builds, measures, tests and works out what would fix it; the model picks. Every choice is written down with who made it and why.
import { autofix, outLoud } from "./autofix";
import { danger } from "../design";
import { agesIn, fitTo, grownIn, unagedIn } from "./young";
import type { Kernel } from "../geometry";
import { askExtras, askNotice, askSort, askTell, askWay, called, EXTRAS, flown, headOf, heard, lead, needed, openWays, ruledOut, said, SORTS, type Extra, type Question, type Sort, type SortId } from "../machine/blocks/interview";
import { dressOf } from "../machine/blocks/dress";
import type { Value } from "../machine/family";
import { wont } from "../air/layouts";
import { FLIER, mayBeReal } from "../air/mission";
import { nameOf } from "../machine/paint";
import type { Engine } from "../sim/engine";
import { isWorked, others, stale, type Kept } from "../core/kept";
import type { Way } from "../core/types";
import { TOOL_IDS, type ToolId } from "../materials/tools";
import { thingOf, type Recipe } from "../things";
import { askWhat, askWhich, readWhat, NONE, type What } from "../things/ask";
import { SCRATCH } from "../things/any/family";
import { MIXES, MIXTURE, mixPlan, type MixIdea } from "../things/any/mix-idea";
import type { Idea } from "../things/any/way";
import { spoken } from "../things/thing";
import { COLORS } from "../spec";
import { askGoal, cannot, denied, mustOf, mustSays, wishes } from "./brief";
import type { Help } from "./anything";
import { misfit, off, quick, sofar, strong, trial, worst, type Check, type State } from "./checks";
import { dyes, tinted } from "./dye";
import { fixes, unfinished, watch, type Fix } from "./fixes";
import { firmed } from "./prints";
import { improving, type Better } from "./improve";
import { jobFor, jobSays } from "./droneJob";
import type { Odds } from "./odds";
import { judged, leftOut, undone } from "./leftout";
import { askShop, boxy, isBot, lacks, needsCircuit, OTHER, stills, weigh } from "./route";
import { bared, build, familyOf, FLIES, fromScratch, hasPart, knobs, measures, partName, partsFor, say, turn, wayWords, whyNot, wish, workedOut, type Entry, type Knob, type Made, type Measure, type Must, type Plan } from "./plan";
import { cobotGoal, partsOf, promised, sized, spare } from "../machine/families/cobot-goal";
import { droneGoal, heldTo, jobbed, kindOf, leftOver } from "../machine/families/goal";
import { said as about, single, UNIT_NAMES, unitsIn, type Said } from "./meant";
import { funName, labelled } from "./names";
import { babyNow } from "./notyet";
import { joined, quizFor, said as saidTo, type Person, type Quiz, type Told } from "./quiz";
import { askBest, askChoices, askFix, askLook, askSize, choices, counted, letter, named, plainLine, resized, SIZES, sizeWord, truthsOf, untrue, type SizeWord } from "./talk";
import { fatesOf, inUnits, isChange, judgedBy, pickFor, type Placed, tellAll } from "./where";

/** Anything that can answer a small typed question: the model on this Mac, or another. */
export type Mind = { name: string; ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; /** How sure it is of each of a few answers. */ odds?: Odds };
export type Option = { id: string; name: string; says: string; plan: Plan };
/** A model that isn't loaded would do this better. Nothing is loaded unless somebody says so. */
export type Offer = { model: string; says: string };
export type Event =
  | { kind: "busy"; says: string; share?: number } | { kind: "settled"; entry: Entry } | { kind: "draft"; plan: Plan; made: Made; checks: Check[] }
  | { kind: "options"; title: string; list: Option[]; picked: number; because: string } | { kind: "refused"; says: string; offer?: Offer } | { kind: "ideas"; list: { id: Extra; says: string }[] } | { kind: "done"; plan: Plan; made: Made; checks: Check[]; state: State; offer?: Offer };
export type Bench = { kernel: Kernel; e: Engine; mind: Mind; signal?: AbortSignal; /** Their workshop: tools and whether a design may need more. */ shop?: import("../materials/shop").Shop; /** Somebody who can be asked something along the way. Left out, nobody is. */ person?: Person; /** Once a design works, builds a hundred or so versions round it and offers the best. `false` leaves that out. */ improve?: false; /** `false` leaves out every ready-made kind, machines too, so everything is drawn. For measuring. */ recipes?: false; /** The tools they have. What most people have, if nobody says. */ tools?: ToolId[]; /** The ways a part may be made. All there are, if nobody says. */ ways?: Way[]; /** Whoever is at it sets every number themselves: a design is checked, and nothing is changed to make it pass. */ only?: true; /** A bigger model that could draw, but would have to be loaded first. */ could?: { model: string; name: string } } & Help;
const LIKE = /\b(droid|duck|dog|cat|dinosaur|t-?rex|person|human(?:oid)?|puppy|kitten|robot dog)\b/i, SMALL = "small(?:er)?|little|mini|miniature|tiny|compact", /** A small humanoid is a robot of its own, with a friendly face, and not the tall one shrunk. */ SPROUT = new RegExp(`\\b(?:${SMALL}|child|kid|toddler|friendly|cute)\\b[^.,;]{0,24}\\bhumanoids?\\b`, "i");
/** What it's to look like, if they said. */
export const likeOf = (t: string) => { if (SPROUT.test(t)) return "sprout"; const w = t.match(LIKE)?.[1].toLowerCase(); return !w ? undefined : /duck/.test(w) ? "duck" : /droid/.test(w) ? "droid" : /dog|puppy/.test(w) ? "dog" : /cat|kitten/.test(w) ? "cat" : /dino|rex/.test(w) ? "dinosaur" : "person"; };
/** The size they asked for. A word that has already picked the small humanoid is used up, but a "very small" one is smaller still. */
export const sizeIn = (t: string) => sizeWord(t.replace(new RegExp(`(?<!\\b(?:very|really|extra|super) )\\b(?:${SMALL})\\b(?=[^.,;]{0,24}\\bhumanoids?\\b)`, "gi"), " "));
/** Falls back to the first few words, cut between words. */
export const short = (t: string) => { let out = ""; for (const w of t.trim().replace(/^(i (want|need|would like)|make me|build me|design)\s+/i, "").replace(/^(an?|the|some(thing)?( to)?)\s+/i, "").split(/\s+/)) { if ((out + " " + w).length > 22 || /^(that|which|with|for|to|so)$/i.test(w)) break; out = `${out} ${w}`.trim(); } return out || "Project"; };
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** A small model's reasons come with stray marks and get cut off mid-word. Keeps the part that reads properly. */
export function tidy(s: string): string { let t = s.replace(/[*`_#]+/g, "").replace(/[^\x20-\x7e£€°×–’“”‘éè]+/g, " ").replace(/\s+/g, " ").trim(); if (t.length > 84 && !/[.!?]$/.test(t)) t = t.replace(/[\s,;:(–-]+[^\s]*$/, "").replace(/[\s,;:(–-]+(and|or|but|so|the|a|an|to|of|for|with|by|in|on|as|is|are|its?|that|which|while|it's)$/i, "") + "…"; return t.replace(/[.,;:\s(–-]+$/, "").replace(/\(([^)]*)$/, "$1"); }
/** Asks, and asks once more if the answer makes no sense. After that the usual answer stands and the log says so. */
export async function answer<T>(b: Pick<Bench, "mind" | "signal">, q: Question, read: (a: Record<string, unknown>) => T | null | undefined): Promise<{ v: T | null; because: string }> {
  /* Nothing to choose from is no question. A server given an empty list says it broke, and that reads as the model having gone. */ const { pick } = (q.schema as { properties?: { pick?: { enum?: unknown[] } } }).properties ?? {}; if (pick?.enum && !pick.enum.length) return { v: null, because: "" };
  for (let n = 0; n < 2; n++) { b.signal?.throwIfAborted(); try { const a = await b.mind.ask(q, b.signal), v = read(a); if (v !== null && v !== undefined) return { v, because: tidy(String(a.because ?? "")) }; } catch (x) { if (b.signal?.aborted) throw x; } } return { v: null, because: "" };
}
const usual = "It gave no clear answer, so the bench used the usual one";

/** One step off bone and orange, so a colour somebody names is never taken for one nobody has picked yet. */
export const BARE = { color: "#ece5d0", accent: "#ff501e" };
/** What they said about the thing itself. The colour in "that sorts red blocks" or "for a pink bedroom" is something else's. */
const itself = (ask: string) => ask.replace(/\b(?:that|which|who|to|for|so|when|where|while|because|if)\b[^,.;]*?(?=,|\.|;|\bwith\b|\band (?:an?|the|its|has|have|is)\b|$)/gi, (c) => { if (/^(?:that|which)(?:['’]s| is| are| has| have| comes?| looks?| should be)\b/i.test(c)) return c; const m = c.match(/\b(?:in|painted|colou?red) ((?:dark |light |bright |pale )?[a-z]+)\b.*$/i); return m && tinted(m[1]) ? ` ${m[0]}` : " "; });
/** A bag has a piece called the bag, but "a grey bag" means all of it. So what it's called becomes "it" in the opening words. */
const calledIt = (words: string) => { const front = words.split(/\bwith\b|[,.;]/i)[0], noun = headOf(front.split(/\s+/).filter((w) => !tinted(w) && !/^and$/i.test(w)).join(" ")); return noun ? front.replace(/[a-z]+/gi, (w) => (headOf(w) === noun ? "it" : w)) + words.slice(front.length) : words; };
/** The colours it starts in: the ones they named, part by part, then the picture's for a robot drawn from one, then the model's. `made` is it in the bare colours. `lost` is what they wanted coloured that it hasn't got. */
export function firstLook(made: Made, p: Plan, ask: string, likes: { color?: string; accent?: string }): { look: Plan["look"]; who: Entry["who"]; pick: string; because: string; lost: string[] } {
  const words = calledIt(itself(ask)), q: Plan = { ...p, name: "", works: "", ask: short(ask), look: { ...p.look, ...BARE } }, cs = words.split(/\bwith\b|[,.;]/i).filter(tinted), d = cs.length ? dyes(made, q, words) : null, front = tinted(words.split(/\bwith\b|[,.;]/i)[0]) ? cs[0] : "";
  /* A colour at the front is the whole thing's, even when the word after it means nothing here: "a blue oak wardrobe". */ const plain = front && !dyes(made, q, front) ? [...front.toLowerCase().matchAll(/[a-z]+/g)].flatMap(([w]) => dyes(made, q, w)?.look.color ?? []) : [], pic = made.kit && dressOf(made.kit)?.look, likely = { color: COLORS[likes.color ?? ""] ?? COLORS.bone, accent: COLORS[likes.accent ?? ""] ?? COLORS.orange }, base = pic ?? made.m.wears ?? likely;
  const main = d && d.look.color !== BARE.color ? d.look.color : plain[0], second = d && d.look.accent !== BARE.accent ? d.look.accent : plain[1], color = main ?? base.color, says = (c: string) => low(nameOf(c)); let accent = second ?? base.accent; if (accent === color) accent = base.color !== color ? base.color : color === COLORS.orange ? COLORS.black : COLORS.orange;
  const parts = d?.look.parts, both = `${says(color)} with ${says(accent)}`; return { look: { ...p.look, color, accent, ...(parts ? { parts } : {}) }, who: main || second || parts ? "you" : pic || made.m.wears ? "bench" : "model", pick: !parts ? both : main || second ? low(d.pick) : `${both}, ${low(d.pick)}`, because: main || second || parts ? "You named the colour" : pic ? "The colours it was drawn in. Name others and it takes those" : made.m.wears ? "The colours these usually come in. Name others and it takes those" : "To tell it apart on the bench", lost: cs.filter((c) => c !== front && !dyes(made, q, c)).map((c) => c.trim().replace(/^(?:and|an?|the|its) /i, "")) };
}
type Put = (who: Entry["who"], what: string, pick: string, because: string) => Event;
type Is = Pick<Plan, "sort" | "way" | "extras" | "works" | "made" | "mix"> & { /** An aircraft as big as the real ones, for people to ride in or a real one's work. */ full?: boolean };
/** The machine that stands in the same list as the recipes, and how much it needs in common to be there. */
/** Something to learn, not something to have. */
const SKILL = /^(?:how to )?(?:learn(?:ing)?|understand(?:ing)?|choos(?:e|ing)|get(?:ting)? started|an? (?:intro|beginner|guide)|intro(?:duction)?|adjust(?:ing)?|drill(?:ing)?|sharpen(?:ing)?|experiment(?:ing|s)? with|\d+ (?:\w+ ){0,3}tips?|tips for)\b/i, LESSON = "That sounds like a skill or a lesson, so there's nothing for the Bench to design. Ask for something you'd build to do it with.";
const MACHINE = "machine", /** Made by mixing, cooking or taking a picture, so there's nothing to draw. */ UNDRAWN: What["how"][] = ["food", "mix", "photo", "skill"], NEAR = 10, /** More than one loose word: "fishing rod" shares only "fish" with a fish feeder. */ SOME = 12, /** Enough words in common for code's guess to stand beside the model's. */ STRONG = 14;
const an = (t: string) => (/^(an?|the|some|two|three) /i.test(t) || /[^s]s$/.test(t) ? t : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t}`), low = (t: string) => (/^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/** What it is and how it does it. Their own words come first, then the model's choice, then one more look: is that really what they asked for? Nobody who wanted a water bottle is handed a games console. */
export async function* place(b: Bench, ask: string, put: Put): AsyncGenerator<Event, { is: Is } | { no: string }> {
  const words = said(ask), bare = b.recipes === false, told: typeof words = bare ? { extras: words.extras } : words;
  // Most things people make have no motor in them. The model says what it is and how it's made, both of which it does well. Code then weighs every recipe and every machine against that, and settles it when one plainly goes by the name. Only the close ones go back to the model.
  const { mixing, poured } = await import("../things/any/mixing"), what = told.way ? null : /* "20 kg of mortar for a garden wall" is mortar, not a wall. */ poured(ask) ?? (await answer(b, askWhat(ask), readWhat)).v, thing = low(what?.thing ?? short(ask)), w = what && !told.sort ? weigh(ask, what) : null, sure = w?.sure, guess = w ? w.machines : what ? weigh(ask, what).machines : [], top = guess[0];
  /** Nobody has a ready-made kind for it, so it gets drawn. Food and mixtures aren't things with a shape of their own. */ const drawn = async function* (as: What | null = what): AsyncGenerator<Event, { is: Is } | null> { if (!as || UNDRAWN.includes(as.how)) return null; const { anything } = await import("./anything"), drew: Idea | null = yield* anything(b, ask, as, put); if (!drew) return null; const live = needsCircuit(ask, as), made: Idea = live ? { ...drew, electric: true } : drew; if (live) yield put("bench", "Left off", "its wiring and its program", "It's drawn, with room for the parts that are bought. The Bench can't work out the electronics of a drawn design yet"); return { is: { sort: "thing", way: made.draw || made.parts.length ? SCRATCH : "", extras: [], works: made.works, made } }; };
  const recipe = function* (id: string, why: string): Generator<Event, { is: Is }> { yield put("model", "What it is", thingOf(id)!.name, why); const not = lacks(thingOf(id)!, ask); if (not.length) yield put("bench", "Left off", list(not.map((y) => EXTRAS[y])), "The Bench can't fit that to this kind of thing yet"); return { is: { sort: "thing", way: id, extras: [], works: what!.works } }; };
  /** Food, soap, a potting mix: worked out from what goes in. What isn't mixed after all goes on to be drawn. */ const mixes = async function* (): AsyncGenerator<Event, { is: Is } | { no: string } | null> { if (!what || !MIXES.includes(what.how)) return null; const mix = yield* mixing(b, ask, what, put); return !mix || "no" in mix ? mix : { is: { sort: "thing", way: MIXTURE, extras: [], works: what.works, mix } }; };
  if (what && !told.sort && SKILL.test(ask.trim())) return { no: LESSON };
  if (bare) { const d = (yield* mixes()) ?? (yield* drawn()); return d ?? { no: what?.how === "skill" ? LESSON : `The Bench can't design ${an(thing)} yet.` }; }
  if (sure?.sort === "thing") return yield* recipe(sure.way, what!.works);
  const wheels = !!w?.motor && !!top && top.score >= NEAR; if (w && !sure && !wheels) { const m = yield* mixes(); if (m) return m; }
  /* A box with a light on it is no desk lamp, so a lamp it has a drawing of is drawn. */ if (w && top?.way === "desk box" && (!sure || sure.way === "desk box")) { const it = await (await import("./anything")).lampBy(b, what!.thing, lead(ask).split(/[,;(]|\b(?:with|that|which|for|on|in)\b/)[0]), d = it ? yield* drawn({ ...what!, thing: it }) : null; if (d) return d; }
  /* A close call between recipes isn't worth making when somebody here can draw the very thing, or the bench knows it by that name. */ if (w && !sure && !wheels && what!.how !== "skill" && (b.pen || (await (await import("./anything")).knownBy(b, what!.thing)))) { const d = yield* drawn(); if (d) return d; }
  if (w && !sure) {
    // The few with real evidence behind them, and the machine that comes nearest standing in the same list. With nothing to show, nobody gets asked. Of things with a motor the model can't tell which it's like, so those go straight on to the machines.
    /* The smallest models call a storage tray a machine, so what goes by the name is on the list whatever they called it. */ const near = [...new Map([...stills(ask, what!).slice(0, 2), ...w.recipes].map((x) => [x.way, x])).values()].slice(0, 4), rival = top && top.score >= NEAR ? [{ id: MACHINE, what: `${called(top.sort, top.way)}${top.sort === "furniture" ? "" : ", with motors or electronics in it"}` }] : [], offer = [...near.map((x) => ({ id: x.way, what: x.says })), ...rival];
    const r = near.length ? await answer(b, askShop(ask, what!, offer), (a) => (a.pick === OTHER || offer.some((t) => t.id === a.pick) ? String(a.pick) : null)) : rival.length && !w.motor ? await answer(b, askWhich(ask, what!, rival as Recipe[]), (a) => (a.pick === MACHINE ? MACHINE : a.pick === NONE ? OTHER : null)) : { v: OTHER, because: "" };
    if (r.v && r.v !== OTHER && r.v !== MACHINE) return yield* recipe(r.v, what!.works || r.because);
    if (what!.how === "skill") return { no: LESSON };
    if (!w.motor && what!.how !== "furniture" && r.v !== MACHINE) return (b.pen ? null : yield* drawn()) ?? { no: `The Bench can't design ${an(thing)} yet.${near[0] ? ` The nearest on its list is "${thingOf(near[0].way)!.name}".` : ""}` };
  }
  const best = (sort: SortId) => { const [a, z] = guess.filter((g) => g.sort === sort); return a && a.score >= 10 && a.score >= 1.15 * (z?.score ?? 0) ? a.way : undefined; };
  // Their words for the way beat the model's. After that its two best sorts are tried in turn, and each has to pass the last look.
  const own: { sort?: SortId; way?: string } = told.sort ? told : sure ?? told;
  const s = sure ? { v: null, because: "" } : await answer(b, askSort(ask, own.sort), (a) => { const ps = ((a.picks as string[] | undefined) ?? []).filter((x): x is SortId => x in SORTS && x !== "thing"); return ps.length ? { picks: ps, works: String(a.works ?? "") } : null; }), works = s.v?.works || what?.works || "";
  // Code's guess goes first where it's strong. It only counts when the model, asked by itself, came to the same sort: two who agree are right far more often than the model is about its own answer.
  /* "Table tennis robot" says what it does, and that beats what everybody calls a machine. One word in common doesn't: a ball droid isn't a ball launcher. */ const robot = isBot(ask, thing), next = guess.find((g) => g.sort !== top?.sort)?.score ?? 0, firm = !own.sort && top && top.score >= STRONG && top.score >= 1.2 * next ? top : undefined, /* Twice the evidence of anything else beats a sort the model didn't think of. */ plain = !!firm && firm.score >= 18 && firm.score >= 1.8 * next, picks: SortId[] = own.sort ? [own.sort] : [...new Set([...(firm && ((robot && (firm.sort === "robot" || firm.score >= 18)) || plain || s.v?.picks.includes(firm.sort)) ? [firm.sort] : []), ...(s.v?.picks ?? [])])]; let nearestTo = "";
  const box = boxy(what?.how, `${ask} ${works}`), agree = (sort: SortId) => guess.some((g) => g.sort === sort && g.score >= SOME && g.score >= 0.6 * top.score) || (sort === "device" && box);
  // Anything called a robot is a robot, so it's never turned away: if nothing agrees, the first one is the nearest thing to it.
  const kin = robot, does = `${thing}. ${works}`.toLowerCase(), home: SortId | null = !kin || own.sort ? null : /\bswim|under ?water|\bdiv(e|es|ing)\b|\bfloats?\b|\bfish\b(?! tank)/.test(does) ? "boat" : /\bfl(y|ies|ying)\b(?! off)/.test(does) ? "aircraft" : null;
  /* One that swims isn't one on wheels, and nobody rides a robot unless they say so. */ const some = (home ? [home, ...picks.filter((x) => x !== home)] : picks).filter((x) => !(kin && x === "ride" && !/\brid(?:e|es|ing|er)\b|\bsit|\bseat/.test(ask.toLowerCase()))), tries: SortId[] = some.length || !kin ? some : ["robot"], order = kin && tries.length ? [...tries, tries[0]] : tries;
  for (const [turn, sort] of order.entries()) { const last = turn === tries.length;
    if (!own.sort && !last && !agree(sort) && !(kin && sort === (home ?? "robot"))) { nearestTo ||= called(sort, best(sort) ?? guess.find((g) => g.sort === sort)?.way ?? Object.keys(SORTS[sort].ways)[0]); continue; }
    const open = openWays(sort, `${ask}\n${thing}`, !!w?.motor); if (!own.way && !last && !open.length) { nearestTo ||= called(sort, Object.keys(SORTS[sort].ways)[0]); continue; }
    const settled = own.way && own.sort === sort ? own.way : best(sort) ?? (open.length === 1 ? open[0] : undefined), picked = settled ? { v: settled, because: "" } : await answer(b, askWay(ask, works, sort, open.length ? open : undefined), (a) => (String(a.pick) in SORTS[sort].ways ? String(a.pick) : null)), way0 = picked.v ?? open[0] ?? Object.keys(SORTS[sort].ways)[0];
    /* "An ambulance helicopter" and "a helicopter that does loops" are both helicopters. Only one of them carries people. */ const either = sort === "aircraft" && ["plane", "jet", "helicopter", "tilt wing", "aircraft"].includes(way0), full = either && (await (await import("./craftJob")).fullSize({ odds: b.mind.odds, signal: b.signal }, ask)), way = full ? "aircraft" : way0;
    yield put(told.sort ? "you" : "model", "What it is", SORTS[sort].says, told.sort ? "Your own words settle it" : last ? `The nearest the Bench can make to ${an(thing)}` : works || usual);
    yield put(told.way ? "you" : "model", (SORTS[sort] as Sort).ask.replace(/\?$/, ""), way0 === "aircraft" ? "whichever way does the job best" : wayWords({ sort, way: way0 }), told.way ? "Your own words settle it" : picked.because || works || usual);
    if (full && way0 !== "aircraft") yield put("model", "Which size", "a full-size one", 'Going by what you said. Say "a model" for one flown by remote control'); else if (either && way0 !== "aircraft" && mayBeReal(ask)) yield put("bench", "Which size", "a small one, flown by remote control", 'Say "full-size" for the kind people ride in');
    // ---- the parts it can't do without ----
    const can = partsFor({ sort, way }), okay = (y: Extra) => can.includes(y), asked = sort === "aircraft" ? flown(ask, told.extras) : way === "work arm" ? partsOf(ask, told.extras) : told.extras, had = asked.filter(okay), named = (xs: Extra[]) => list(xs.map((y) => partName({ sort, way }, y))), more = needed(ask, sort, way, had, heard(works)), q = askNotice(ask, works, sort, [...had, ...more]), sense = q ? await answer(b, q, (a) => (a.pick === "nothing" || okay(a.pick as Extra) ? String(a.pick) : null)) : { v: null, because: "" };
    if (sense.v && sense.v !== "nothing") more.push(sense.v as Extra);
    const q2 = askTell(ask, works, sort, [...had, ...more]), tell = q2 ? await answer(b, q2, (a) => (a.pick === "nothing" || okay(a.pick as Extra) ? String(a.pick) : null)) : { v: null }; if (tell.v && tell.v !== "nothing") more.push(tell.v as Extra);
    /* An aircraft worked out from its job says for itself which camera, and why. */ const asks = way === "aircraft" ? had.filter((x) => x !== "camera") : had; if (asks.length) yield put("you", "It must have", named(asks), "You asked for it"); if (more.length) yield put("model", "It also needs", named(more), sense.v && sense.v !== "nothing" ? sense.because || works : works);
    // Asked for, but this kind of thing can't have it: said out loud, never dropped. Words about the thing it works on, such as the doors of a wardrobe, aren't parts of it.
    const byHand = sort === "aircraft" && told.extras.includes("remote"); if (byHand && !["rocket", "space rocket", "jetpack"].includes(way)) yield put("bench", "Comes with it", "a radio transmitter to fly it by", "You asked for a remote control, and everything here that flies is flown by hand");
    const cant = leftOut({ ask, sort, way });
    if (cant.length) yield put("bench", "Left off", named(cant), `The Bench can't fit ${cant.length > 1 ? "those" : "that"} to ${called(sort, way)} yet`);
    for (const c of cannot({ ask, sort, way })) yield put("bench", "Left off", c.what, c.why);
    return { is: { sort, way, extras: [...had, ...more], works, ...(full ? { full } : {}) } };
  }
  const d = yield* drawn(); return d ?? { no: tries.length ? `The Bench can't design ${an(thing)} yet. The nearest it can make is ${nearestTo}. Ask for that if it would do.` : "The Bench couldn't work out what that is. Say what it's for, or what it looks like." };
}
/** What the Bench won't design for anybody, with the reason. */
export const refuses = (ask: string): string | undefined => danger(ask) ?? (said(ask).sort === "aircraft" || FLIER.test(ask.toLowerCase()) ? wont(ask) : undefined);
/** Puts the one question worth asking to whoever's there, and starts again with their answer as part of the wish, so that every check on a wish sees it too. Undefined when there's nothing to ask, or they left it to the Bench. */
export async function* asks(b: Bench, ask: string, quiz: Promise<Quiz | null> | null): AsyncGenerator<Event, Plan | null | undefined> {
  const q = await quiz; if (!q || !b.person) return undefined; yield { kind: "busy", says: "One question first" }; const r = await b.person(q), a = saidTo(q, r); if (!a) return undefined; const whole = joined(ask, a);
  /* What was tapped came off a list with no small children on it. What was typed could be anything. */ const no = r?.own ? await babyNow({ odds: b.mind.odds, signal: b.signal }, whole) : undefined; if (no) { yield { kind: "refused", says: no }; return null; }
  return yield* design(b, whole, [{ asked: q.says, said: a }]);
}
export async function* design(b: Bench, ask: string, /** What they were asked, and what they said. */ told: readonly Told[] = []): AsyncGenerator<Event, Plan | null> {
  const no = refuses(ask); if (no) { yield { kind: "refused", says: no }; return null; }
  const log: Entry[] = [], put: Put = (who, what, pick, because) => { const entry = { who, what, pick, because }; log.push(entry); return { kind: "settled", entry }; };
  /** Somebody with a bigger model at hand hears that it would do better. It isn't loaded by itself: that takes a minute and puts the other one out of memory. */ const offer = b.could && !b.pen ? { offer: { model: b.could.model, says: `${b.could.name} can draw this better. It takes about a minute to load.` } } : {};
  for (const t of told) yield put("you", t.asked, t.said, "You were asked"); /* Written while the rest is being worked out, and asked only once it's known that it can be made at all. */ const quiz = b.person && !told.length ? quizFor(b.mind, ask, b.signal) : null;
  yield { kind: "busy", says: "Working out what it is" };
  /* What the Bench can work out from its job comes first: every part of that is sized for its pushes and the whole of it is proved. Nothing here means it's for no such job. */ if (b.recipes !== false) { const w = yield* (await import("./worked")).designWorked(b, ask, log, put, undefined, quiz); if (w !== undefined) return w; }
  const r = yield* place(b, ask, put); if ("no" in r) { yield { kind: "refused", says: r.no, ...(r.no.startsWith("The Bench can't design") ? offer : {}) }; return null; } const again = yield* asks(b, ask, quiz); if (again !== undefined) return again;
  if (r.is.mix) return yield* finishMixed(b, ask, r.is.works, r.is.mix, log, put); if (!r.is.made) return yield* (r.is.sort === "aircraft" && r.is.way === "aircraft" ? (await import("./crafting")).designCraft(b, ask, r.is, log, put) : finish(b, ask, r.is, log, put)); const run = finishDrawn(b, ask, r.is.made, log, put); for (;;) { const x = await run.next(); if (x.done) return x.value; yield x.value.kind === "done" ? { ...x.value, ...offer } : x.value; }
}
/** A name for something drawn or mixed, which came with its own colours and is called what it is until now. */
async function* christened(b: Bench, p: Plan, put: Put): AsyncGenerator<Event, Plan> { if (!b.mind.odds) return p; yield { kind: "busy", says: "Giving it a name" }; const { name } = await funName(b, p.ask); if (!name) return p; yield put("model", "Name", name, `It's ${an(p.name.charAt(0).toLowerCase() + p.name.slice(1))}. Click its name to call it something else`); return { ...p, name, look: { ...p.look, label: p.look.label && labelled(name) } }; }
/** From what goes in to a mixture that passes its checks. How much, how sweet and what's in it have been read from their words already, so only what it costs and how long it takes are left to hold it to. */
async function* finishMixed(b: Bench, ask: string, works: string, mix: MixIdea, log: Entry[], put: Put): AsyncGenerator<Event, Plan> {
  const { pinned } = await import("./anything"), { plan, made, said } = pinned(b, mixPlan(ask, mix, { works, log, by: b.mind.name, ...(b.shop ? { shop: b.shop } : {}) }), put, ["money", "time"]); yield { kind: "draft", plan: { ...plan, brief: { musts: [], goals: [], loose: [] } }, made, checks: quick(plan, made) }; for (const x of said) yield x;
  /* No setting of a mixture can cure what's wrong with it, so nothing is tried. */ return yield* settleDown({ ...b, improve: false }, { ...(yield* christened(b, plan, put)), log }, made, { fresh: true, rounds: 0 });
}
/** From a drawing to a design that passes its checks: their numbers, what matters most, and whatever is still wrong with it. Its size, its colours and its name came with it. */
async function* finishDrawn(b: Bench, ask: string, made0: Idea, log: Entry[], put: Put): AsyncGenerator<Event, Plan> {
  const { firmPlan } = await import("./anything"), { plan, made, said } = firmPlan(b, ask, made0, { log, by: b.pen?.name ?? b.mind.name }, put); yield { kind: "draft", plan: { ...plan, brief: { musts: [], goals: [], loose: [] } }, made, checks: quick(plan, made) }; for (const x of said) yield x; const { goals } = plan.brief;
  return yield* settleDown(goals.length ? b : { ...b, improve: false }, { ...(yield* christened(b, plan, put)), log }, made, { fresh: true });
}
/** Its name, its colours and the line under its name. The words come first, and what they leave open is the model's. */
export async function* dressed(b: Bench, ask: string, plan: Plan, made: Made, put: Put): AsyncGenerator<Event, Plan> {
  const [l, fun] = await Promise.all([answer(b, askLook(plan, truths(plan, made)), (a) => (typeof a.name === "string" && a.name.trim() ? a : null)), funName(b, ask)]), name = fun.name ?? ((fun.plain ? "" : String(l.v?.name ?? "").trim().slice(0, 24)) || short(ask)), first = firstLook(made, plan, ask, { color: String(l.v?.color ?? ""), accent: String(l.v?.accent ?? "") });
  const out: Plan = { ...plan, name: name.charAt(0).toUpperCase() + name.slice(1), blurb: String(l.v?.blurb ?? "").trim(), look: { ...first.look, label: labelled(name) } }; yield put(first.who, "Name and colours", `${out.name}, ${first.pick}`, first.because); for (const x of first.lost) yield put("bench", "Left off", x, "It has no part by that name to colour. Under Colours, each part can have its own"); return out;
}
/** The choices a recipe's own words settle. The longest phrase wins, because "bench with a back" says more than "bench". Of two as long, the later in its list does. */
export function heardFor(p: Pick<Plan, "sort" | "way">, ask: string): Record<string, { v: Value; said: string }> {
  if (p.sort === "aircraft" && p.way === "drone") return droneGoal(ask); if (p.sort === "arm" && p.way === "work arm") return cobotGoal(ask);
  const hits = ((p.sort === "thing" && thingOf(p.way)?.hears) || []).flatMap(([re, set], i) => { const m = spoken(ask, re); return m ? [{ set, said: m, i }] : []; }).sort((a, b) => a.said.length - b.said.length || a.i - b.i);
  return Object.assign({}, ...hits.map((h) => Object.fromEntries(Object.entries(h.set).map(([id, v]) => [id, { v, said: h.said }]))));
}
/** What the words settle about a design: its choices, the numbers it's held to, and the words nobody has used yet. `jobs` means its job settles its size. */
export function hears(p: Pick<Plan, "sort" | "way">, ask: string): { told: ReturnType<typeof heardFor>; jobs: boolean; rest: string; musts: Plan["brief"]["musts"] } { const told = heardFor(p, ask), drone = p.sort === "aircraft" && p.way === "drone"; if (p.sort === "arm" && p.way === "work arm") return { told, jobs: sized(told), rest: spare(ask, told), musts: promised(told) }; return { told, jobs: drone && jobbed(told), rest: drone ? leftOver(ask, told) : ask, musts: drone ? heldTo(told) : [] }; }
/** Somebody means to fly it, rather than have one built for them. "Make me a jetpack" is a small one. */
const WORN = /\b(wear(able|ing)?|worn|strap|on my back|person|human|people|adult|grown|iron ?man|(full|life)[ -]?sized?|(fly|flies|flying|carry|carries|lift|lifts|takes?) (me|myself|us)|i can (fly|ride) in|myself|to work|commut\w+)\b/, TOY = /figure|doll|teddy|toy|puppet|\bmodel\b|\bmini(ature)?\b/;
export const wearable = (ask: string) => WORN.test(ask.toLowerCase()) && !TOY.test(ask.toLowerCase());
/** From knowing what it is to a design that passes its checks: a first version, their numbers, the size, the choices, a name, and what matters most. */
async function* finish(b: Bench, ask: string, is: Pick<Plan, "sort" | "way" | "extras" | "works">, log: Entry[], put: (who: Entry["who"], what: string, pick: string, because: string) => Event): AsyncGenerator<Event, Plan | null> {
  const { sort, way, extras, works } = is, can = partsFor(is), okay = (y: Extra) => can.includes(y);
  // ---- a first version, to have something to measure ----
  let plan: Plan = { v: 1, ask, name: "New project", blurb: "", sort, way, extras, like: likeOf(ask), works, tune: {}, locked: [], look: { ...BARE, label: "" }, brief: { musts: [], goals: [], loose: [] }, log, by: b.mind.name, ...(b.shop ? { shop: b.shop } : {}) };
  const own = named(ask, knobs(plan)), { told, jobs: named_, rest, musts } = hears(plan, ask), /* What the drone is for, where the words leave it open. */ use = sort === "aircraft" && way === "drone" ? await jobFor({ odds: b.mind.odds, signal: b.signal }, ask, told) : null, jobs = named_ || !!use; for (const [id, h] of Object.entries(told)) { if (use && use.told[id]?.v !== h.v) continue; own[id] = h.v; const y = knobs(turn(plan, own)).find((x) => x.key === id); if (y && !(sort === "aircraft" && ["camera", "minutes"].includes(id)) /* said further down */) yield put("you", y.name, "pick" in y ? y.pick[String(h.v)] ?? String(h.v) : "yes" in y ? (h.v ? "yes" : "no") : say(Number(h.v), "unit" in y ? (y.unit ?? "") : ""), `You said "${h.said}"`); }
  if (use) { for (const [id, h] of Object.entries(use.told)) if (id in told || !(id in own)) own[id] = h.v; yield put(use.by, "What it's for", ...jobSays(use)); }
  if (okay("gps") && ruledOut(ask).includes("gps")) { own.gps = false; yield put("you", "GPS", "left out", "You said you don't want it. It can't hold still in the wind or find its way home without it"); }
  if (way === "jetpack") { const worn = wearable(ask); if (worn) own.who = "person"; yield put(worn ? "you" : "bench", "Who flies it", worn ? "a person, in the simulator only" : "an action figure", worn ? "A real home-built one kills people, so the Bench never makes one you could build" : "You can build this one. Ask for one you can wear to fly it yourself, in the simulator only"); }
  if (Object.keys(own).length) plan = { ...turn(plan, own), locked: Object.keys(own) };
  yield { kind: "busy", says: "Putting a first version together" }; let made = build(b.kernel, b.e, plan), ms = measures(made); yield { kind: "draft", plan, made, checks: quick(plan, made, ms) };
  // Asked for, but this very body can't have it, such as a tray on something that rocks from foot to foot. It says why and goes on without, as with anything else the Bench can't fit.
  const fit = bared(b.e, plan, made); if (fit.lost.length) { plan = fit.plan; for (const x of fit.lost) yield put("bench", "Left off", low(x.name), x.why); made = build(b.kernel, b.e, plan); ms = measures(made); }
  /* Does it do what they asked for? Asked while the rest gets settled, with the parts it has now. */ const does = judged(b, plan);
  // ---- their numbers ----
  plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts, ...musts] } }; plan = { ...(yield* numbers(b, plan, ms, rest, put)), log };
  if (sort === "aircraft" && heard(ask).includes("tray") && plan.tune.payload === undefined && knobs(plan).some((k) => k.key === "payload")) { plan = { ...turn(plan, { payload: 250 }), locked: [...plan.locked, "payload"] }; yield put("bench", "Carries", "250 g", "You didn't say how heavy, so this is a small parcel. Give a weight to change it"); }
  // ---- size, named choices, name and colour ----
  const word = jobs ? null : sizeIn(ask) /* its job has settled its size */, sz = jobs ? { v: null, because: "" } : word ? { v: word, because: "" } : plan.locked.length < 3 && Object.keys(resized(knobs(plan), 1.4)).length ? await answer(b, askSize(plan, made.hi.map((v, i) => v - made.lo[i]) as [number, number, number]), (a) => (String(a.pick) in SIZES ? (a.pick as SizeWord) : null)) : { v: null, because: "" };
  if (sz.v && sz.v !== "usual") { const next = turn(plan, resized(knobs(plan), SIZES[sz.v])); try { const m2 = build(b.kernel, b.e, next); if (off(quick(next, m2)) <= off(quick(plan, made)) + 0.01) { const was = made; plan = next; made = m2; yield put(word ? "you" : "model", "Size", `${sz.v} than usual`, word ? "Your own words settle it" : sz.because); if (word) plan = sizeMust(plan, was, made, word); } else yield put("bench", "Size", "as usual", `It was to be ${sz.v}, but then it stopped working`); } catch { yield put("bench", "Size", "as usual", `It can't be built ${sz.v}`); } }
  const done = workedOut(plan), open = choices(knobs(plan), done), cq = askChoices(plan, knobs(plan), done), c = cq ? await answer(b, cq, (a) => Object.fromEntries(open.filter((k) => "pick" in k && String(a[k.key]) in k.pick && a[k.key] !== k.now).map((k) => [k.key, a[k.key] as Value]))) : { v: {}, because: "" };
  for (const [key, v] of Object.entries(c.v ?? {})) { const k = open.find((y) => y.key === key) as Knob & { pick: Record<string, string> }; const next = turn(plan, { [key]: v }); try { const m2 = build(b.kernel, b.e, next); if (off(quick(next, m2)) > off(quick(plan, made)) + 0.05) { yield put("bench", k.name, k.pick[String(k.now)], `It was to be ${k.pick[String(v)]}, but then it stopped working`); continue; } plan = next; made = m2; yield put("model", k.name, k.pick[String(v)], c.because); } catch { /* keep the usual one */ } }
  plan = yield* dressed(b, ask, plan, made, put);
  // ---- what matters most ----
  made = build(b.kernel, b.e, plan); ms = measures(made); if (sort === "aircraft" && way === "drone") { const kind = kindOf(Object.fromEntries(knobs(plan).map((k) => [k.key, k.now])), new Set(Object.keys(plan.tune)), made.kg); if (kind) yield put("bench", "Kind of drone", kind.pick, kind.why); } let goals = wishes(ask, ms).filter((g) => !(word || plan.like === "sprout") || !/tiny|small|compact|pocket|mini|little/.test(g.because ?? "")); if (!goals.length) { const g = askGoal(ask, works, ms), r = g ? await answer(b, g, (a) => ms.find((m) => m.id === a.pick)) : { v: null, because: "" }; if (r.v) goals = [{ id: r.v.id, label: r.v.label, better: r.v.better!, because: r.because }]; }
  if (goals.length) { plan = { ...plan, brief: { ...plan.brief, goals } }; yield put(/^You said/.test(goals[0].because ?? "") ? "you" : "model", "What matters most", list(goals.map(wish)), goals[0].because ?? ""); }
  for (const y of made.kit?.why ?? []) log.push({ who: "bench", ...y });
  const not = use?.job === "other" ? { way, extras: plan.extras } : use?.by === "model" || use?.like ? undefined : (await does).brief.undone; if (not) { plan = { ...plan, brief: { ...plan.brief, undone: not } }; yield put("model", "The main job", "it can't do that yet", "Nothing on it does what you asked for"); }
  const out = yield* settleDown(b, { ...plan, log }, made, { fresh: true });
  // Its other ideas are offered, not added. The person taps the ones they like.
  const never = ruledOut(ask), spare = heard(works).filter((y) => okay(y) && !out.extras.includes(y) && !never.includes(y)), q = askExtras(ask, works, sort, way, out.extras), i = q ? await answer(b, q, (a) => (Array.isArray(a.pick) ? [...new Set(a.pick as Extra[])].filter(okay) : null)) : null; const ideas: Extra[] = []; for (const y of new Set([...spare, ...(i?.v ?? [])])) if (ideas.length < 4 && !never.includes(y) && !hasPart(out, y) && !whyNot(b.e, out, y)) ideas.push(y); if (ideas.length) yield { kind: "ideas", list: ideas.map((id) => ({ id, says: partName(is, id) })) };
  return out;
}

/** A size they asked for is held to, so no later fix or search can quietly undo it: at least half the way from the usual size to the new one. */
export function sizeMust(p: Plan, was: Made, now: Made, word: SizeWord): Plan {
  const a = was.hi.map((v, i) => v - was.lo[i]), b = now.hi.map((v, i) => v - now.lo[i]), i = a.indexOf(Math.max(...a)), grow = SIZES[word] > 1; if ((grow ? b[i] <= a[i] : b[i] >= a[i]) || p.brief.musts.some((m) => !m.size && m.id.split(".").pop() === ["long", "wide", "tall"][i])) return p;
  return { ...p, brief: { ...p.brief, musts: [...p.brief.musts.filter((m) => !m.size), { id: ["long", "wide", "tall"][i], label: ["Length", "Width", "Height"][i], op: grow ? ">=" : "<=", value: Math.round((a[i] + b[i]) / 2), unit: "mm", words: word, size: true }] } };
}
const COUNT: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
/** Sets one number of theirs on the design, and holds it to that from then on. */
export function* setTo(plan: Plan, x: Extract<Placed, { to: "set" }>, own: string, ms: Measure[], put: (who: Entry["who"], what: string, pick: string, because: string) => Event): Generator<Event, Plan> {
  const a = x.s;
  for (const f of [x.f, ...(x.more ?? [])]) {
    const k = f.knob ?? knobs(plan).find((y) => y.key === f.id || y.key.endsWith("." + f.id)); if (k && "pick" in k) { const v = pickFor(k, a.value); if (v !== undefined) { plan = { ...turn(plan, { [k.key]: v }), locked: [...new Set([...plan.locked, k.key])] }; yield put("you", k.name, k.pick[v], `You said "${a.raw}"`); } continue; }
    const m: Must = { ...mustOf(a, f), ...judgedBy(f, ms) }; const now = k && "min" in k ? Number(k.now) : undefined, /* Under a bed it only has to be low enough, and over a kerb high enough. */ fine = now !== undefined && !x.fill && ((a.role === "room" && m.op === "<=" && now <= m.value) || (a.role === "over" && m.op === ">=" && now >= m.value));
    plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts.filter((y) => y.id !== m.id), m] } };
    if (k && "min" in k && !fine) { const v = Math.min(k.max, Math.max(k.min, m.value)), n = (v - k.min) / k.step; plan = { ...turn(plan, { [k.key]: Math.round(((m.op === "<=" ? Math.floor(n + 1e-6) : Math.ceil(n - 1e-6)) * k.step + k.min) * 1e6) / 1e6 }), locked: [...new Set([...plan.locked, k.key])] }; }
    yield put(x.by, "Has to be", mustSays(m), `You said "${a.raw}"${x.why ? `. ${x.why}` : ""}`); if (k && "min" in k && !fine && ((m.op !== "<=" && m.value > k.max * 1.001) || (m.op !== ">=" && m.value < k.min * 0.999))) yield put("bench", k.name, say(m.value > k.max ? k.max : k.min, k.unit ?? ""), `You said "${a.raw}", but ${own} here goes from ${say(k.min, k.unit ?? "")} to ${say(k.max, k.unit ?? "")}`);
  }
  return plan;
}
/** Every number in the words, made into something to hold the design to. What can't be measured is kept and said out loud. */
export async function* numbers(b: Bench, start: Plan, ms: Measure[], words: string, put: (who: Entry["who"], what: string, pick: string, because: string) => Event): AsyncGenerator<Event, Plan> {
  let plan = start; const axes = words.toLowerCase().match(/\b(\d|two|three|four|five|six|seven)[- ]?(?:axis|axes|dof|degrees? of freedom|joints?)\b/), jk = axes && knobs(plan).find((k) => k.key.endsWith(".joints"));
  // "3-axis" is how many joints an arm has. One it can't have is said out loud, with what it gets.
  if (axes && jk && "min" in jk) { const n = COUNT[axes[1]] ?? Number(axes[1]), v = Math.min(jk.max, Math.max(jk.min, n)); plan = { ...turn(plan, { [jk.key]: v }), locked: [...new Set([...plan.locked, jk.key])] }; if (v === n) yield put("you", "Joints", String(v), `You said "${axes[0]}"`); else { yield put("bench", "Joints", String(v), `You said "${axes[0]}", but the arms here have ${jk.min} to ${jk.max}`); plan = { ...plan, brief: { ...plan.brief, loose: [...plan.brief.loose, axes[0]] } }; } }
  const legs = plan.way.match(/^(two|four|six) (?:wheels|legs|hulls)$/), settled = `${SORTS[plan.sort].says} ${wayWords(plan)} ${plan.way}`.toLowerCase();
  /* What each number is about, by the words beside it, and which setting that is. */ const thing = plan.sort === "thing", /* What everyday things are called is a list of all they could be, and none of those is what this one is. */ own = thing ? "this kind of thing" : called(plan.sort, plan.way), change = isChange(words, plan.ask), all = about(words, [...(thing ? [] : [own, plan.way]), ...(change ? [plan.name] : [])], change), loose = (raw: string) => { if (!plan.brief.loose.includes(raw)) plan = { ...plan, brief: { ...plan.brief, loose: [...plan.brief.loose, raw] } }; }, used = (raw: string) => { if (plan.brief.loose.includes(raw)) plan = { ...plan, brief: { ...plan.brief, loose: plan.brief.loose.filter((x) => x !== raw) } }; };
  const left: Said[] = []; for (const a of all) {
    if (a.role === "idle") continue; if (axes && a.raw && axes[0].includes(a.raw.toLowerCase())) continue;
    /* "Two wheels" is what this kind is called. Another number of them can't be had. */ if (a.dim === "count" && legs && [a.of, ...a.raw.toLowerCase().split(/[^a-z]+/).map(single)].includes(single(legs[0].split(" ")[1]))) { if (a.value !== COUNT[legs[1]] && !(plan.way === "two wheels" && a.value === 3)) { loose(a.raw); yield put("bench", "Left off", a.raw, `This kind goes on ${plan.way}`); } else used(a.raw); continue; }
    if (a.dim === "count" && !thing && a.of && new RegExp(`\\b(?:${Object.keys(COUNT).filter((w) => COUNT[w] === a.value).join("|") || a.value}|${a.value}) (?:[a-z]+ ){0,2}${a.of}`).test(settled)) continue;
    const c = a.role === "hour" ? undefined : counted(a.value, a.noun || (a.dim === "length" ? "inch" : ""), knobs(plan)) ?? (a.dim === "length" && /inch|"/.test(a.raw) ? counted(Math.round(a.value / 25.4), a.near.split(" ").filter((w) => /prop|screen|wheel/.test(w))[0] ?? "", knobs(plan)) : undefined);
    if (c && "pick" in c) { const v = String(a.dim === "length" ? Math.round(a.value / 25.4) : a.value); plan = { ...turn(plan, { [c.key]: v }), locked: [...new Set([...plan.locked, c.key])] }; used(a.raw); yield put("you", c.name, c.pick[v], `You said "${a.raw}"`); continue; } left.push(a);
  }
  const { list: read, unit } = inUnits(left, ms, knobs(plan), [...new Set([...unitsIn(all), ...(change ? unitsIn(about(plan.ask)) : [])])]), told = await tellAll(change ? `${plan.ask}. Now they say: ${words}` : words, thing ? wayWords(plan).split(":")[0] : own, fatesOf(read, ms, knobs(plan), `${plan.sort}/${plan.way}`), b.mind, b.signal);
  const bare = [...new Set(told.filter((x) => x.to === "set" && x.s.bare).map((x) => x.s.raw))]; if (unit && bare.length) yield put("bench", "Unit", `Read as ${UNIT_NAMES[unit]}`, `You said "${bare.join(" ").slice(0, 60)}" and no unit. That's what makes sense for ${own}`);
  for (const x of told) {
    const a = x.s; if (x.to === "drop") { used(a.raw); continue; }
    if (x.to === "say") { /* Of "25 by 17 cm" only the 17 may be left over. */ loose(a.bit && told.some((y) => y.to === "set" && y.s.raw === a.raw) ? a.bit : a.raw); if (a.goes === "yes") yield put("bench", "Left off", a.raw, `The Bench doesn't work out how far ${own} goes, so it can't hold it to that`); continue; }
    /* "For 4 people" gives way to a width of their own. */ if (x.why && told.some((y) => y !== x && y.to === "set" && y.f.id === x.f.id)) { used(a.raw); continue; }
    plan = yield* setTo(plan, x, own, ms, put);
    used(a.raw);
  }
  /* A child on something with a motor: how big they are and how fast it goes follow from their age. Somebody who changes their mind says who it's for now. */ const whom = change && !plan.brief.ages ? unagedIn(plan.ask) : null, ages = agesIn(change ? (whom ? `my ${whom}, ${words}` /* "He's 12" is about them */ : words) : plan.ask), grown = change && !ages.length && ((!!(whom || plan.brief.ages?.length) && grownIn(words)) || /\b(?:for (?:me|myself|an adult|a grown[- ]?up|a grown man|a grown woman|adults|grown[- ]?ups))\b/i.test(words));
  if (ages.length || grown) { plan = { ...plan, brief: { ...plan.brief, ages } }; if (change) yield put("you", "Who it's for", ages.length ? `a child of ${ages.join(" and one of ")}` : "somebody grown up", "You said so"); for (const s of fitTo(plan, ages)) { plan = turn(plan, { [s.key]: s.to }); yield put("bench", s.name, s.says, s.because); } }
  return plan;
}
/** Checks a design and puts right what fails, a round at a time. Used after a first design and after every change. */
export async function* settleDown(b: Bench, start: Plan, first?: Made, o: { rounds?: number; /** Nobody has seen it yet. Once somebody has, putting a fault right never changes how it looks. */ fresh?: boolean } = {}): AsyncGenerator<Event, Plan> {
  /* One that was worked out has no settings to try. If it came in without its parts, or something it stands on has moved since, it gets worked out here. */ if (isWorked(start)) return yield* settleWorked(b, start);
  const rounds = b.only ? 0 : o.rounds ?? 5;
  const look = (p: Plan, m: Made): Check[] => [...quick(p, m), ...strong(b.e, m), ...unfinished(b.kernel, p)], ran = (m: Made) => trial(b.e, m, fromScratch(start) ? { seconds: watch(m) } : {}).check;
  let plan = start, made = first ?? build(b.kernel, b.e, plan), checks = look(plan, made); const tried = new Set<string>(); let best = { off: Infinity, plan, made, checks }; yield { kind: "draft", plan, made, checks };
  const put = (who: Entry["who"], what: string, pick: string, because: string): Event => { const entry = { who, what, pick, because }; plan = { ...plan, log: [...plan.log, entry] }; return { kind: "settled", entry }; };
  // Printed parts that come up short get more walls and more filling. There's nothing to weigh up: it's a few grams, and it looks the same.
  const firm = (): Event[] => { if (b.only || !checks.some((c) => c.group === "strength" && c.state !== "ok" && !misfit(c))) return []; const f = firmed(b.e, plan, made); if (!f) return []; const now = build(b.kernel, b.e, f.plan), all = look(f.plan, now); if (off(all) > off(checks) - 1e-6) return []; plan = f.plan; made = now; checks = all; return f.did.map((d) => put("bench", d.what, d.pick, d.because)); };
  for (let n = 0; n <= rounds; n++) {
    yield* firm(); b.signal?.throwIfAborted(); if (sofar(checks) !== "stop") { yield { kind: "busy", says: "Running it in the simulator" }; await pause(); checks = [...checks.filter((c) => c.group !== "works"), ran(made)]; }
    const bad = checks.filter((c) => (c.state === "stop" && !c.open) || (c.group === "asked" && c.state === "warn" && !c.near)); if (!bad.length || n === rounds) break;
    yield { kind: "draft", plan, made, checks }; yield { kind: "busy", says: `Looking for a way round: ${bad[0].name.toLowerCase()}` }; await pause();
    if (off(checks) < best.off) best = { off: off(checks), plan, made, checks }; const ways: Fix[] = fixes(b.kernel, b.e, plan, { made, checks }, { not: tried, bold: !!o.fresh }); if (!ways.length) { yield put("bench", "Couldn't fix", bad[0].name, `Nothing nearby makes it better${o.fresh ? "" : " without changing how it looks"}. It needs a different way of doing it, or a smaller ask`); break; }
    const r = ways.length > 1 ? await answer(b, askFix(plan, bad.map((c) => c.says), ways), (a) => { const i = letter(a.pick); return i >= 0 && i < ways.length ? i : null; }) : { v: 0, because: "The only change that helps" }, i = r.v ?? 0, f = ways[i]; tried.add(`${f.key}=${f.to}`);
    yield { kind: "options", title: bad[0].name, list: ways.map((y, j) => ({ id: String(j), name: y.says, says: [y.gives, ...y.costs.map((c) => `${c.label} ${c.by}`)].join(". "), plan: y.plan })), picked: i, because: r.because };
    const keep = plan.log; plan = { ...f.plan, log: keep }; yield put(r.v === null ? "bench" : "model", f.says, f.gives, r.because || "The change that helps most"); made = build(b.kernel, b.e, plan); checks = look(plan, made);
  }
  // If nothing cured it, keep the best try, not the last one.
  if (best.off < off(checks) - 1e-6) { const log = plan.log; ({ made, checks } = best); plan = { ...best.plan, log }; yield put("bench", "Kept", "the best try so far", "Later changes made it worse"); }
  yield { kind: "draft", plan, made, checks };
  // It works, so the bench builds a hundred or so versions round it. The model only says which of the best ones suits the person.
  if (b.improve !== false && worst(checks) !== "stop") {
    const found = yield* searched(b, plan, made, checks, { bold: false }) /* its shape and what it's made of were chosen a moment ago, with a reason */; if (found.list.length) {
      const list: Option[] = [...found.list.map((v) => ({ id: v.id, name: v.name, says: v.says, plan: { ...v.plan, log: plan.log } })), { id: "as", name: "As it is", says: "No change", plan }], r = await answer(b, askBest(plan, list), (a) => { const i = letter(a.pick); return i >= 0 && i < list.length ? i : null; }), i = r.v ?? 0, v = found.list[i];
      yield { kind: "options", title: "Best versions found", list, picked: i, because: r.because }; if (v) { const next = { ...v.plan, log: plan.log }, m2 = build(b.kernel, b.e, next), full = made.m.legs ? trial(b.e, m2).check : undefined; if (full?.state !== "stop") { plan = next; made = m2; checks = full ? [...v.checks.filter((c) => c.group !== "works"), full] : v.checks; yield put(r.v === null ? "bench" : "model", "Version", v.name, r.because || v.says); } }
    }
    if (found.tried) yield put("bench", "Searched", `${found.tried} versions built, ${found.worked} worked`, found.list.length ? found.matters.length ? `What matters most is ${list(found.matters.slice(0, 2).map((m) => m.name.charAt(0).toLowerCase() + m.name.slice(1)))}` : "These came out best" : "None is clearly better than this one"); yield { kind: "draft", plan, made, checks };
  }
  // What the closer look would find gets put right before anybody sees it. The fix button does the same for what turns up later.
  /* Somebody who decides everything presses for it themselves. */ if (worst(checks) !== "stop" && !plan.mix && !b.only) {
    yield { kind: "busy", says: "Putting the last things right" }; await pause(); const r = await autofix({ k: b.kernel, e: b.e, plan, made }, { wall: 15000, stop: () => !!b.signal?.aborted, ...(o.fresh ? {} : { same: true as const }) }); b.signal?.throwIfAborted();
    if (r.did.length) { plan = { ...r.plan, log: plan.log }; made = r.made; checks = [...look(plan, made), ran(made)]; for (const d of r.did) yield put("bench", "Fixed", outLoud(d.fix), d.issue.name); yield { kind: "draft", plan, made, checks }; }
  }
  // The line under its name has to be true of the design as it ended up. Whatever the model promised that isn't is swapped for the plain facts.
  plan = { ...plan, blurb: trueLine(plan, made) };
  yield { kind: "done", plan, made, checks, state: worst(checks) }; return plan;
}
async function* settleWorked(b: Bench, was: Plan & { core: Kept }): AsyncGenerator<Event, Plan> {
  /* Made for somebody else's tools, and now for these. */ const other = !!b.tools && others(was.core, b.tools), start = other ? { ...was, core: { ...was.core, shop: { ...was.core.shop, tools: TOOL_IDS.filter((t) => b.tools!.includes(t)) }, out: undefined } } : was;
  if (other || stale(start.core)) { const w = await import("./worked"), log = [...start.log], put: Put = (who, what, pick, because) => { const entry = { who, what, pick, because }; /* The same decision again takes the place of the old one. */ const i = log.findIndex((x) => x.what === what); if (i < 0) log.push(entry); else log[i] = entry; return { kind: "settled", entry }; }; if (other) yield put("you", "Made with", w.toolWords(start.core.shop.tools), "The tools you've ticked under Materials. Tick others and it gets made another way"); const p = yield* w.workOut(b, start, put, () => [...log]); return p ?? was; }
  const made = build(b.kernel, b.e, start), checks = [...quick(start, made), ...strong(b.e, made), trial(b.e, made).check]; yield { kind: "done", plan: start, made, checks, state: worst(checks) }; return start;
}
/** Its own line if that's still true of what got built, or else the plain facts. A design kept from last month may come out a little different today. */
export const trueLine = (p: Plan, made: Made) => (p.blurb && !undone(p) && !denied(p) && !untrue(p.blurb, p, truths(p, made)) && !cannot({ ...p, ask: p.blurb }).length ? p.blurb : plainLine(p, measures(made)));
const truths = (p: Plan, made: Made) => { const ms = measures(made); return truthsOf(p, knobs(p), ms, quick(p, made, ms).filter((c) => c.state === "note").map((c) => c.name)); };
/** The search, a slice at a time, so the page can show how far it is and stop it. */
export async function* searched(b: Bench, plan: Plan, made: Made, checks: Check[], o: Parameters<typeof improving>[4] = {}): AsyncGenerator<Event, Better> {
  const run = improving(b.kernel, b.e, plan, { made, checks }, { wall: 7000, ...o }); let last = 0; for (;;) { const r = run.next(); if (r.done) return r.value; if (Date.now() - last > 150) { last = Date.now(); yield { kind: "busy", says: r.value.says, share: r.value.share }; await pause(); b.signal?.throwIfAborted(); } }
}
const pause = () => new Promise<void>((go) => setTimeout(go, 0));
export { familyOf, FLIES, say };
