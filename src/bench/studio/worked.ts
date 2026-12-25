// Things that get worked out from the jobs they have to do. The model is asked one small thing: which job is this for, from a short list. Code reads the numbers.
// The core does the rest. It finds what pushes on what, tries every way of making each part that the tools here can manage, and proves the finished thing. What it can't do it says, with the limit and what would change that.
import { working } from "../core/done";
import { aTool, keyOf, workedPlan, type Done, type Kept } from "../core/kept";
import { MEASURES } from "../core/measures";
import { WORDS, type Read } from "../core/measures/words";
import { pack } from "../core/pack";
import { jobsOf } from "../core/solve";
import { isNo, type Job, type No, type Solved, type Way, type WayId } from "../core/types";
import { START, TOOLS, TOOL_IDS, type ToolId } from "../materials/tools";
import { askWhat, readWhat } from "../things/ask";
import { pinned } from "./anything";
import { amounts } from "./brief";
import { quick, strong, trial, worst } from "./checks";
import { funName } from "./names";
import { mean, oddsOf, pick } from "./odds";
import { build, type Entry, type Plan } from "./plan";
import type { Quiz } from "./quiz";
import { answer, asks, settleDown, type Bench, type Event } from "./studio";

type Put = (who: Entry["who"], what: string, pick: string, because: string) => Event;
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`), cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), pause = () => new Promise<void>((go) => setTimeout(go, 0)), quote = (l: string[]) => list([...new Set(l)].map((x) => `"${x}"`));
/** $ for an hour of somebody's own time, set against what the parts cost. A guess: enough that nobody saves a dollar with an hour of filing. */ export const HOUR = 15;

// ---- is it for one of the jobs the core can do? ----
/** What they want, without what it's for: "a shelf" out of "make me a shelf for my trebuchet". */
export const front = (ask: string): string => { let t = ask.trim(); for (let was = ""; was !== t; ) { was = t; t = t.replace(/^(?:please|hi|hello|hey|so|ok|okay|i(?:'d| would|'ve always| have always)? (?:want(?:ed)?|need|like|love)(?: to (?:make|build|have|design|own|try))?|(?:can|could|would) you(?: please)? (?:make|build|design)(?: me)?|(?:help me )?(?:make|build|design)(?: me)?|let'?s (?:make|build|design)|how (?:do i|to) (?:make|build))[\s,:]+/i, ""); } return t.split(/\b(?:that|which|who|with|for|to|so|and|in|on|from|made|using|can|capable|about)\b|[,.;:!?]/i)[0].trim().replace(/ (?:please|thanks|thank you)$/i, ""); };
const NONE = "none", /** Both answers together have to be more likely right than wrong. Below this it goes to the designer that draws. */ SURE = 0.5;
/** Their wish the way both questions put it. After a long story a small model starts to chat instead of answering, so only its first sentence goes in. */
const wished = (ask: string) => { const t = ask.replace(/\s+/g, " ").trim(), one = t.match(/^.{12,}?[.!?](?=\s|$)/)?.[0] ?? t; return (one.length < 60 ? t : one).slice(0, 200); };
/** The name of such a thing, if that's what they want and not just part of what it's for or goes with: "a sound meter kit", but not "a sound meter stand". */
const named = (what: string, names?: RegExp) => { for (const t of [what, what.replace(/ (?:kit|project|machine|toy|model|robot|set)$/i, "")]) for (const m of names ? t.matchAll(new RegExp(names, "gi")) : []) if (m.index + m[0].length === t.length) return m[0]; return undefined; };
/** Something that only goes with such a thing, by its name: "a sound meter stand", "a trebuchet poster". */
const beside = (what: string, names?: RegExp) => !!names && new RegExp(`(?:${names.source})[ -](?:\\w+ )?(?:holder|stand|case|box|bag|mount|cover|shelf|rack|bracket|poster|book|sticker|costume|cake|game|plan|picture|photo|tee ?-?shirt|t-shirt|mug)s?$`, "i").test(what);
/** Which job it's for, or nothing when it's for something else. First the model says what the finished thing does, forwards and backwards. Then whether what the Bench would make for that is really what they want: a crossbow throws too, and it's no trebuchet. */
export async function jobIn(b: Pick<Bench, "mind" | "signal">, ask: string): Promise<{ id: string; /** The word that settles it. */ named?: string } | null> {
  const main = Object.values(MEASURES).filter((m) => WORDS[m.id]?.yes?.length), what = front(ask); for (const m of main) { const hit = named(what, WORDS[m.id].names); if (hit) return { id: m.id, named: hit }; } if (!main.length || main.some((m) => named(what, WORDS[m.id].others) || beside(what, WORDS[m.id].names) || beside(what, WORDS[m.id].others))) return null;
  const most = Math.max(...main.map((m) => Math.max(WORDS[m.id].yes!.length, WORDS[m.id].no?.length ?? 0))), each = Array.from({ length: most }, (_, i) => main.flatMap((m) => [...(WORDS[m.id].yes![i] ? [{ wish: WORDS[m.id].yes![i], m, fits: true }] : []), ...(WORDS[m.id].no?.[i] ? [{ wish: WORDS[m.id].no![i], m, fits: false }] : [])])).flat();
  const put = (w: string) => `The wish: "${w}"\nThe letter:`, o = { id: "job", intro: "Somebody says what they want to make at home. What will the finished thing do by itself?", list: { ...Object.fromEntries(main.map((m) => [m.id, WORDS[m.id].does ?? m.says])), [NONE]: "None of those. It does something else, or it's only furniture, a holder, a tool or a toy that goes with one of them." }, shots: each.map((x): [string, string] => [put(x.wish), x.fits ? x.m.id : NONE]), says: put(wished(ask)), letters: true, bare: true, raw: true };
  try {
    const odds = oddsOf(b.mind), p = mean([await pick(odds, o, b.signal), await pick(odds, { ...o, back: true }, b.signal)]), top = main.map((m) => m.id).sort((x, y) => p[y] - p[x])[0]; if (p[top] < SURE) return null;
    const offer = (w: string, id: string) => `They want: "${w}"\nThe machine: ${WORDS[id].makes ?? MEASURES[id].says}.\nWould it do that job?`, fits = await odds({ id: "fits", marks: ["yes", "no"], messages: [{ role: "system", content: "Somebody says what they want. You say whether one certain machine would do that job for them. Say no if they want another kind of thing, or something that only goes with it. Answer with yes or no only." }, ...each.flatMap((x) => [{ role: "user" as const, content: offer(x.wish, x.m.id) }, { role: "assistant" as const, content: x.fits ? "yes" : "no" }]), { role: "user", content: offer(wished(ask), top) }] }, b.signal);
    return p[top] * (fits.yes ?? 0) >= SURE ? { id: top } : null;
  } catch (x) { if (b.signal?.aborted) throw x; return null; }
}
/** The jobs with their numbers, and which of their words gave each. */
export function jobsFrom(ask: string, main: string): { jobs: Job[]; said: Record<string, string[]> } | No {
  const l = amounts(ask), reads: Record<string, Read> = {}, order = [main], add = (m: string) => { if (!order.includes(m)) order.push(m); }; for (const c of WORDS[main]?.comes ?? []) if (!c.not.test(ask)) add(c.measure);
  // What goes with it, if they said something about that too: how long it runs, how fast it charges.
  for (const m of Object.values(MEASURES)) if (!WORDS[m.id]?.yes?.length && order.some((x) => (WORDS[x]?.comes ?? []).some((c) => c.measure === m.id || MEASURES[c.measure]?.also?.includes(m.id))) && WORDS[m.id]?.read(ask, l, false).said.length) add(m.id);
  for (const m of order) reads[m] = WORDS[m]?.read(ask, l, false) ?? { said: [] }; const jobs = jobsOf(order.map((m) => ({ measure: m, ...(reads[m].want === undefined ? {} : { want: reads[m].want }), ...(reads[m].with ? { with: reads[m].with } : {}) })));
  return isNo(jobs) ? jobs : { jobs, said: Object.fromEntries(Object.entries(reads).map(([m, r]) => [m, r.said])) };
}

// ---- their workshop ----
/** Tools as somebody would say them. Everybody has a rule and a pencil, so those go without saying. */
export const toolWords = (tools: readonly ToolId[]): string => { const big = TOOL_IDS.filter((t) => tools.includes(t) && /^(?:Power tools|Machines|Printers and lasers)$/.test(TOOLS[t].kind)).map(aTool), iron = tools.includes("solderingiron") ? ["a soldering iron"] : []; return list([tools.some((t) => TOOLS[t].kind === "Hand tools") ? "hand tools" : "", ...big, ...iron].filter(Boolean)) || "nothing but your hands"; };
/** What people call a tool, where that isn't its name on the list. */
const CALLED: Partial<Record<ToolId, RegExp>> = { printer: /\b3-?d ?-?print(?:er|ing)?\b|(?<!\b(?:laser|inkjet|paper|photo|office|label|resin) ?)\bprinter\b/i, diodelaser: /\b(?:diode )?laser(?: ?-?cutter| engraver)?\b(?! ?printer)/i, solderingiron: /\bsolder(?:ing)?(?: ?iron)?\b/i, drill: /\b(?:cordless |hand |electric |power )?drill\b(?! ?press)/i, drillpress: /\b(?:drill ?press|pillar drill|bench drill)\b/i, handsaw: /\b(?:hand|panel) ?saw\b/i, cncrouter: /\bcnc(?: ?router| machine)?\b/i, mitresaw: /\b(?:mitre|miter|chop) ?saw\b/i, copingsaw: /\b(?:coping|fret) ?saw\b/i, spanners: /\b(?:spanners?|wrench(?:es)?)\b/i, hexkeys: /\b(?:hex|allen) keys?\b/i };
/** The tools a sentence is about, and whether they have them now or not. */
export function toolsIn(words: string): { id: ToolId; on: boolean }[] {
  const out: { id: ToolId; on: boolean }[] = []; let off = false;
  for (const c of words.split(/[,.;]|\b(?:and|but|then|now)\b/i)) { const no = /\b(?:no|not|without|haven'?t|don'?t|sold|lost|broke(?:n)?|can'?t use|lose|get rid of)\b/i.test(c), yes = /\b(?:with|have|got|bought|use|using|add|own|borrow(?:ed)?)\b/i.test(c); off = no || (off && !yes); for (const id of TOOL_IDS) if ((CALLED[id] ?? new RegExp(`\\b${TOOLS[id].name.toLowerCase().replace(/[^a-z0-9 ]/g, ".").replace(/s$/, "s?")}\\b`, "i")).test(c)) out.push({ id, on: !off }); } return out;
}

// ---- from jobs to a design ----
const HOW: Record<WayId, string> = { stick: "Sawn from lengths", sheet: "Cut from board", print: "Printed", cover: "Made as a case", fit: "Bought and drilled", rod: "Cut from rod", bend: "Bent", turn: "Turned", sew: "Sewn" };
/** Why a part is made the way it is: what the other ways would have cost, or why they're out. */
export function whySo(s: Pick<Solved, "made" | "tried">): string {
  const best = new Map<WayId, Solved["tried"][number]>(); for (const t of s.tried) { const h = best.get(t.way); if (!h || (h.no && !t.no) || (!t.no && !h.no && t.total! < h.total!)) best.set(t.way, t); } const others = [...best.values()].filter((t) => t.way !== s.made.way), dear = others.filter((t) => !t.no && t.total !== undefined).sort((x, y) => x.total! - y.total!), out = others.filter((t) => t.no);
  return [`Comes to $${s.made.cost.total.toFixed(2)} with your time`, ...(dear.length ? [`${HOW[dear[0].way].toLowerCase()} it would be $${dear[0].total!.toFixed(2)}`] : []), ...(out.length ? [`${out.length} other ${out.length > 1 ? "ways don't" : "way doesn't"} work: ${low(out[0].no!).replace(/\.$/, "")}`] : [])].join(", ");
}
/** What it says when it can't be done: which part, which limit, and what somebody could do about it. What only a designer could change, such as making it in two halves, stays out. */
export const cant = (n: No): string => { const w = n.would?.filter((x) => x.do === "tool" || x.do === "job").map((x) => x.says).find(Boolean), t = [n.no.replace(/([^.!?])$/, "$1."), ...(w ? [w] : []), ...(n.buy && !w ? [`${cap(aTool(n.buy))} would do it.`] : [])]; return t.join(" "); };

/** Works it out, shows every step, and gives back the finished plan. What's in `start.core.out` already is left behind. */
export async function* workOut(b: Bench, start: Plan & { core: Kept }, put: Put, log: () => Entry[]): AsyncGenerator<Event, Plan | null> {
  const core: Kept = { ...start.core, out: undefined }, ways = b.ways ?? (await import("../core/ways")).OPEN, run = working(cap(core.thing), core, { k: b.kernel, e: b.e }, { ways }); let done: Done | undefined; const as = (d: Done): Plan & { core: Kept } => ({ ...start, core: { ...core, out: pack(d) }, log: log() });
  while (!done) { b.signal?.throwIfAborted(); const r = run.next(); if (r.done) { if (isNo(r.value)) { yield { kind: "refused", says: cant(r.value) }; return null; } done = r.value; break; } yield { kind: "busy", says: r.value.says }; if (r.value.so) { const plan = as(r.value.so), made = build(b.kernel, b.e, plan); yield { kind: "draft", plan, made, checks: quick(plan, made) }; } await pause(); }
  // How each part came to be made, for whoever wants to know why.
  for (const [id, made] of Object.entries(done.made)) yield put("bench", done.called[id] ?? cap(id), made.says.replace(/\.$/, ""), whySo({ made, tried: done.tried[id] ?? [] })); const p = done.proof!; yield put("bench", "Tried out", p.ready ? "it does its job" : "not settled yet", p.ready ? `${p.runs} runs in the simulator: as drawn, with every number a bit out, and with each part missing in turn` : p.open[0] ?? p.jobs.find((f) => !f.ok)?.says ?? "");
  const said: Event[] = [], held = pinned(b, { ...as(done), brief: { musts: [], goals: [], loose: [] } }, (...a) => { const e = put(...a); said.push(e); return e; }, ["money", "mass", "length"]); for (const x of said) yield x; const plan = { ...held.plan, log: log(), /* One they've said doesn't matter isn't brought up again. */ ...(start.core.out ? { brief: { ...held.plan.brief, loose: held.plan.brief.loose.filter((x) => start.brief.loose.includes(x)) } } : {}) }, checks = [...quick(plan, held.made), ...strong(b.e, held.made), trial(b.e, held.made).check];
  yield { kind: "done", plan, made: held.made, checks, state: worst(checks) }; return plan;
}

/** A design for what they asked, if the core has a job like that. Nothing when it hasn't, and the designer that draws gets it. */
export async function* designWorked(b: Bench, ask: string, log: Entry[], put: Put, /** Which job it's for, if somebody has worked that out already. */ job?: { id: string; named?: string }, /** The question worth asking, if there turns out to be one. */ quiz: Promise<Quiz | null> | null = null): AsyncGenerator<Event, Plan | null | undefined> {
  const it = job ?? (await jobIn(b, ask)); if (!it || /* Nothing here makes parts, so there is nothing to work out. */ !(b.ways ?? (await import("../core/ways")).OPEN).length) return undefined; const again = yield* asks(b, ask, quiz); if (again !== undefined) return again; const got = jobsFrom(ask, it.id); if (isNo(got)) { yield { kind: "refused", says: cant(got) }; return null; } const { jobs, said } = got;
  const thing = low(it.named ?? (await answer(b, askWhat(ask), readWhat)).v?.thing ?? (front(ask).replace(/^(?:an?|the|some) /i, "") || "project")), tools = TOOL_IDS.filter((t) => (b.tools ?? START).includes(t)), core: Kept = { thing, jobs, shop: { tools, hour: HOUR }, picks: {} };
  yield put(it.named ? "you" : "model", "What it is", thing, it.named ? "Your own words settle it" : `It has to ${MEASURES[it.id].says}`); for (const j of jobs) yield put(said[j.measure]?.length ? "you" : "bench", "Its job", low(j.says).replace(/\.$/, ""), said[j.measure]?.length ? `You said ${quote(said[j.measure])}` : j.set === "rule" ? "It always goes with that" : "The usual, because you gave no number"); yield put(b.tools ? "you" : "bench", "Made with", toolWords(tools), b.tools ? "The tools you've ticked under Materials. Tick others and it gets made another way" : "What most people have. Tick your own under Materials");
  const { name } = await funName(b, ask); if (name) yield put("model", "Name", name, "Click its name to call it something else");
  return yield* workOut(b, { ...workedPlan(ask, core, { log: [...log], by: b.mind.name }), ...(name ? { name } : {}) }, put, () => [...log]);
}

// ---- changing one that's there ----
const MORE = /\b(?:further|farther|longer|higher|stronger|harder|more|bigger|louder|finer|closer|better|more (?:accurate|precise))\b/i, LESS = /\b(?:less|shorter|nearer|not so far|weaker|gentler|softer|coarser|rougher)\b/i, BIT = /\b(?:a (?:bit|little|touch)|slightly)\b/i, LOTS = /\b(?:much|a lot|way|twice|double)\b/i;
/** What their words change about its jobs and its tools. */
export function heardChange(core: Kept, words: string): { core: Kept; did: { what: string; pick: string }[] } | No {
  const l = amounts(words), did: { what: string; pick: string }[] = [], lead = core.jobs[0], tools = toolsIn(words); let heard = false;
  const jobs = core.jobs.map((j) => {
    const m = MEASURES[j.measure], r = WORDS[j.measure]?.read(words, l, j === lead) ?? { said: [] }, was = j.least ?? j.most ?? m.usual.want; let want = r.want;
    /* "Make it throw further", with no number. */ if (want === undefined && j === lead && !tools.length) { const way = MORE.test(words) ? 1 : LESS.test(words) ? -1 : 0; if (way) want = Number((was * (BIT.test(words) ? 1.2 : LOTS.test(words) ? 2 : 1.4) ** (way * (m.better === "more" ? 1 : -1))).toPrecision(2)); }
    if ((want === undefined || want === was) && !r.with) return j; const next: Job = { ...j, ...(want === undefined ? {} : m.better === "more" ? { least: want } : { most: want }), with: { ...j.with, ...r.with }, set: "said" }; next.says = m.line(next); if (next.says === j.says) return j; heard = true; did.push({ what: "It has to", pick: low(next.says).replace(/\.$/, "") }); return next; });
  let shop = core.shop; if (tools.length) { const set = new Set(shop.tools); for (const t of tools) if (t.on) set.add(t.id); else set.delete(t.id); const next = TOOL_IDS.filter((t) => set.has(t)); if (next.length !== shop.tools.length || next.some((t) => !shop.tools.includes(t))) { shop = { ...shop, tools: next }; heard = true; did.push({ what: "Made with", pick: toolWords(next) }); } else if (!heard) return { no: `It's made with ${toolWords(next)} already, so nothing changes.` }; }
  if (!heard) return { no: `The Bench can't change that about a design it worked out yet. You can change what it has to do${lead ? `, such as "${low(lead.says).replace(/\.$/, "")}"` : ""}, the tools it's made with, its name and its colours.` };
  return { core: { ...core, jobs, shop, out: undefined }, did };
}
export async function* changeWorked(b: Bench, was: Plan & { core: Kept }, words: string, put: Put, log: () => Entry[], /** Its name or its colours have changed already, so there's something to show for it whatever else was said. */ heard = false): AsyncGenerator<Event, Plan | null> {
  const got = heardChange(was.core, words); if (isNo(got) && heard) return yield* settleDown(b, was); if (isNo(got)) { yield { kind: "refused", says: got.no }; return null; } if (keyOf(got.core) === keyOf(was.core)) { yield { kind: "refused", says: "That's what it does already." }; return null; }
  for (const d of got.did) yield put("you", d.what, d.pick, `You said "${words.length > 60 ? `${words.slice(0, 57)}…` : words}"`); return yield* workOut(b, { ...was, core: got.core, works: low(got.core.jobs[0].says).replace(/\.$/, "") }, put, log);
}
