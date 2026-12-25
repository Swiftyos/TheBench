// The jobs that take a while, the same whether they run in a page's worker, a test or the local server.
import { autofix, keyOf as issueKey, outLoud } from "./autofix";
import { off, quick, strong, trial, worst, type Check, type State } from "./checks";
import { change } from "./change";
import { changeChip, chipChecks, designChip, layout, settleChip, type ChipEvent, type ChipPlan } from "./chips";
import { betterRadio, changeRadio, designRadio, fitRadio, radioFiles, settleRadio, type Beats, type RadioEvent, type RadioPlan } from "./radios";
import { reportOf, type Report } from "../radio/report";
import type { Place } from "../radio/link";
import { sendOver, sweep, type Sweep, type Trial as Sent } from "../radio/whatif";
import { changeSays, fixes, near, sideEffects, spent, unfinished, type Fix, type Tally } from "./fixes";
import { factsOf, type PartFacts } from "./about";
import { alters, drawn, may } from "./style";
import type { Row } from "../docs";
import type { Finding } from "../lab/finding";
import { looksFor, whole, type Ask, type Looks } from "../lab/all";
import type { Whole } from "../lab/all/shown";
import { improving, type Search } from "./improve";
import type { Bed } from "../machine/papers/beds";
import { kitting, papersOf, toHtml, zipped, type Papers } from "../machine/papers";
import type { Grown } from "../machine/grow";
import type { Task } from "../machine/play";
import { craftFor } from "../machine/xplane";
import { cost } from "../machine/model";
import { alone, base64, png, shoot, type Picture } from "../machine/shoot";
import type { Value } from "../machine/family";
import { sizeSays } from "../things/any/edit";
import type { Of } from "../things/pieces";
import { dressed, grownChecks, grownIn, growAll, growPart, loadStudy, type Dressed, type Grew } from "./grown";
import { shopShares } from "./pay";
import { build, fromStock, knobs, measures, say, turn, WAY, type Knob, type Made, type Measure, type Plan } from "./plan";
import { safe, scratch } from "../lab/any/safe";
import type { Fault } from "../draw/build";
import { tried } from "../draw/check";
import { toTry, type Try } from "./cures";
import { oddIn } from "./drawn";
import { hear } from "./hear";
import type { KnownThing } from "./known";
import { needCore } from "../core/kept";
import type { ToolId } from "../materials/tools";
import type { Shop } from "../materials/shop";
import { needMix } from "../things/any/mix-idea";
import { drewOf, othersFor, piecesOf, stuffPiece } from "./pieces";
import { knownPlan, reinsOf, written, type Reins } from "./redraw";
import { design, settleDown, type Bench, type Event } from "./studio";
import { studies, study, studySoon, type Result } from "./study";

export type Work = { do: "design"; ask: string; /** The tools they've ticked. The worker can't look. */ tools?: ToolId[]; /** Their workshop and whether a design may need more tools than they have. */ shop?: Shop } | { /** Only puts it together, so that everything it's made of gets cut. */ do: "shapes"; plan: Plan; /** Hand over all of it, whatever was handed over before. */ all?: true } | { do: "change"; plan: Plan; words: string; /** The piece they're looking at. */ piece?: string; /** They set every number themselves, so nothing is changed to make it pass. */ only?: true } | { do: "settle"; plan: Plan; /** Made for these tools from now on. */ tools?: ToolId[]; shop?: Shop } | { do: "check"; plan: Plan; run?: boolean } | { do: "fixes"; plan: Plan; checks: Check[]; from?: number } | { /** Puts right whatever can be, and proves it. */ do: "fix"; /** They've asked it to keep trying. */ long?: true; plan: Plan; /** Only these. */ only?: Which[] } | { /** Looks for one change that puts right what a check found in a design made from scratch. */ do: "cure"; plan: Plan; checks: Check[]; /** The check's id. */ id: string } | { do: "mend"; plan: Plan; study: string; /** The finding's id. */ find: string; /** How many changes an earlier search got through. */ from?: number } | { /** A folder X-Plane 11 can fly, as a zip. */ do: "xplane"; plan: Plan } | { /** Looks for better versions of a design that already works. */ do: "better"; plan: Plan; /** What should improve, what has to hold and which settings may move. Without it the Bench picks. */ want?: Pick<Search, "vary" | "goals" | "keep"> } | { /** Shapes these kinds of parts to their loads, looking for the lightest. Without any, it makes whatever the plan has grown already. */ do: "grow"; plan: Plan; kinds?: string[]; how?: Grown } | { do: "study"; plan: Plan; study: string } | { do: "part"; plan: Plan; /** Which part, by its key. */ key: string } | { /** One simulation over the whole design at once. Without an ask, it says which there are. */ do: "whole"; plan: Plan; ask?: Ask } | { /** What a design would come to with one of its pieces in everything else it could be made of. */ do: "stuffs"; plan: Plan; piece: string } | { /** Which numbers in a drawing change which of its pieces. */ do: "reins"; plan: Plan } | { /** What's wrong with a drawing, line by line. */ do: "tried"; plan: Plan } | { /** The things people make that the Bench has drawings of, without the drawings. */ do: "things" } | { /** One of those as a design. */ do: "thing"; id: string } | { /** Something said about it that may be plain enough to do at once. */ do: "hear"; plan: Plan; words: string; /** The piece they're looking at. */ about?: string } | { /** A small picture for the list, drawn by sums alone. */ do: "picture"; plan: Plan; /** Only this part, by its key, sawn in half along its length. */ part?: string; /** As wide as it's high, for the wall of things people make. */ square?: true } | { do: "run"; plan: Plan; tasks: Task[]; place?: string; seconds?: number } | PaperWork | BedWork | { do: "kit"; plan: Plan; info: PaperInfo } | ChipWork | RadioWork;
/** One of the issues on the screen: "card" or the study that found it, and the finding. */
export type Which = { on: string; id: string; name: string };
/** What the fix button did, or could do. No plan when nothing could be done. */
export type Cured = { plan: Plan | null; had: number; gone: number; tried: number; did: { name: string; says: string }[]; left: { name: string; says: string; near: { key: string; says: string; less: string; plan: Plan }[]; /** There wasn't time to try everything. */ short?: true }[] };
/** The same for chips, which need neither the solid modeller nor the engine. */
export type ChipWork = { do: "chip"; ask: string } | { do: "rechip"; plan: ChipPlan; words: string } | { do: "setchip"; plan: ChipPlan } | { do: "checkchip"; plan: ChipPlan };
/** And for antennas and transmitters, which need the engine and not the solid modeller. */
export type RadioWork = { do: "radio"; ask: string } | { do: "reradio"; plan: RadioPlan; words: string } | { /** A setting was turned. `again` tunes every size that isn't held. */ do: "setradio"; plan: RadioPlan; again?: true } | { do: "checkradio"; plan: RadioPlan } | { do: "betterradio"; plan: RadioPlan; /** The measure to beat, or nothing to put right what fails. */ measure?: string; way?: "less" | "more" } | { do: "radiofiles"; plan: RadioPlan; link: string } | { /** One setting swept from end to end, with all else left alone. */ do: "sweepradio"; plan: RadioPlan; key: string } | { /** A message sent that far. */ do: "tryradio"; plan: RadioPlan; far: number; place: Place };
export type MachineWork = Exclude<Work, ChipWork | RadioWork>;
/** The drawings, the written half and the build guide, one at a time as they're ready. */
export type PaperWork = { do: "papers"; plan: Plan; info: PaperInfo; /** What the person is looking at, to have ready first. */ first?: string };
/** Just the printer beds and boards, to be looked at. */
export type BedWork = { do: "beds"; plan: Plan };
export type PaperInfo = { /** A PNG data address. */ picture?: string; link?: string; findings?: Finding[]; /** Other files for the kit. */ also?: Record<string, string> };
/** A piece of a paper under its heading, already safe to show. */
export type Part = { title: string; html: string; parts?: Part[] };
export type SheetOf = { id: string; number: string; title: string; about: string; path: string; /** The kind of part it shows, if it's a part's own sheet. */ part?: string; set: "drawings" | "cutting" | "circuit" };
export type Paper = { kind: "list"; code: string; /** Why there's nothing to make, for a machine that's only simulated. */ only?: string; sheets: SheetOf[] } | { kind: "sheet"; number: string; svg?: string; failed?: string } | { kind: "docs"; decision: string; brief: Part[]; checks: Part[]; tables: Record<string, Row[]> } | { kind: "guide"; parts: Part[]; /** What each step fits, for the 3D build view. */ steps?: { no: number; title: string; text: string; adds: number[] }[] } | { kind: "fittings"; /** Every step that fits a part, for the 3D build view. */ steps: { no: number; title: string; text: string; adds: number[] }[] } | { kind: "failed"; what: string; says: string };
/** What each built part comes to in the shop, by its place in the list. Only for what's cut from boards and lengths: the page can count the rest itself. */
export type Shares = { each?: number[]; /** What to take care of while making or using it, for a design made from scratch. Nothing is wrong with it. */ care?: Finding[] };
type Strip<T> = T extends { made: unknown } ? Omit<T, "made"> & { ms: Measure[] } & Shares : T;
/** An event without the built machine, which can't leave the worker. The page builds its own to show. */
export type Bare = Strip<Event>;
/** What a check knows before it has tested anything: the design's own numbers, the price among them. */
export type Early = { kind: "numbers"; ms: Measure[] } & Shares;
/** One piece in another material, really built, with everything round it sized to suit. Weight and price are for the whole design, against what it comes to now. */
export type Stuffed = { of: Of; kg: number; price: number; /** What the piece measures then, if that's something else. */ size?: string };
export type Tried = { kind: "stuffed"; it: Stuffed };
/** A change that puts a fault right: built, checked, and with what to tell the person once it's in. */
export type Cure = Pick<Try, "says" | "did" | "log" | "plan"> & { costs: Fix["costs"] };
export type ChipChecked = { checks: Check[]; state: State };
export type RadioChecked = { report: Report; state: State };
export type Checked = { checks: Check[]; ms: Measure[]; state: State; off: number } & Shares;
/** One version the search came up with: its own numbers, to set beside today's, and what was changed to get there. */
export type Found = { id: string; name: string; says: string; plan: Plan; ms: Measure[]; changed: string[] };
export type Better = { list: Found[]; tried: number; worked: number; /** What the numbers turn on most. */ matters: string[]; /** Today's numbers with every part as it's drawn, if some have been shaped to their loads. The others are worked out that way too. */ was?: Measure[]; /** When none would do: the nearest it came, and what was still wrong with that. */ nearest?: { says: string; wrong: string[] } };
/** One thing in the library, without its drawing. */
export type Listed = Omit<KnownThing, "prog">;
export type Answer = { beds: Bed[] } | { parts: number } | { things: Listed[] } | { plan: Plan | null } | { chip: ChipPlan | null } | ChipChecked | { radio: RadioPlan | null } | RadioChecked | { beats: Beats[] } | { sweep: Sweep } | { sent: Sent } | { files: Record<string, Uint8Array> } | Checked | { fixes: Fix[]; tally: Tally } | { better: Better } | { grown: Grew[] } | { stuffs: Stuffed[] } | { reins: Reins | null } | { faults: Fault[]; /** What can be built but was hardly meant. */ odd: Fault[] } | { /** Nothing when it's for the model. No plan when it was understood and can't be done, and `says` is why. */ turned: { says: string; plan?: Plan } | null } | { cures: Cure[] } | { mended: Cured } | { picture: string } | { zip: Uint8Array } | { papers: number } | { /** What one part can do, and what changes it. */ part: PartFacts } | { looks: Looks[] } | { whole: Whole } | Result | { went: number; seconds: number; end: string; check: Check };
export const bare = (x: Event): Bare => { if (!("made" in x)) return x as Bare; const { made, ...rest } = x; return { ...rest, ms: plainly(measures(made)) } as Bare; };
const share = (b: Pick<Bench, "kernel" | "e">, made: Made): Shares => (fromStock(made) ? { each: shopShares(b.kernel, b.e, made) } : {}), careful = (made: Made): Pick<Shares, "care"> => { const l = scratch(made) ? safe(made).filter((f) => f.advice) : []; return l.length ? { care: l } : {}; };
/** Hints are patterns, which don't need to travel. */
const plainly = (ms: Measure[]): Measure[] => ms.map(({ hint: _, ...m }) => m);

export const isChipWork = (w: Work): w is ChipWork => w.do === "chip" || w.do === "rechip" || w.do === "setchip" || w.do === "checkchip";
const RADIO = ["radio", "reradio", "setradio", "checkradio", "betterradio", "radiofiles", "sweepradio", "tryradio"];
export const isRadioWork = (w: Work): w is RadioWork => RADIO.includes(w.do);
export async function answerRadio(b: Pick<Bench, "mind" | "signal" | "e">, w: RadioWork, on: (e: RadioEvent) => void): Promise<Answer> {
  const through = async <T>(g: AsyncGenerator<RadioEvent, T>): Promise<T> => { for (;;) { const r = await g.next(); if (r.done) return r.value; on(r.value); } }, slowly = async <T>(g: Generator<number, T>, says: string): Promise<T> => { let last = 0; for (;;) { const r = g.next(); if (r.done) return r.value; if (performance.now() - last > 200) { last = performance.now(); on({ kind: "busy", says, share: r.value }); await new Promise((go) => setTimeout(go)); b.signal?.throwIfAborted(); } } }, report = (p: RadioPlan) => slowly(reportOf(b.e, p), "Simulating it");
  switch (w.do) { case "radio": return { radio: await through(designRadio(b, w.ask)) }; case "reradio": return { radio: await through(changeRadio(b, w.plan, w.words)) }; case "setradio": return { radio: await through(settleRadio(b, w.plan, w.again)) }; case "checkradio": { const r = await report(w.plan); return { report: r, state: worst(r.checks) }; } case "betterradio": return { beats: await through(w.measure ? betterRadio(b, w.plan, w.measure, w.way ?? "more") : fitRadio(b, w.plan)) }; case "sweepradio": return { sweep: await slowly(sweep(b.e, w.plan, w.key), "Trying each one") }; case "tryradio": { const r = await report(w.plan); if (r.radio !== "transmitter") throw new Error("Only a transmitter sends messages."); return { sent: sendOver(b.e, r.tx, w.far, w.place) }; } case "radiofiles": return { files: radioFiles(w.plan, await report(w.plan), w.link) }; }
}
export async function answerChip(b: Pick<Bench, "mind" | "signal">, w: ChipWork, on: (e: ChipEvent) => void): Promise<Answer> {
  if (w.do === "checkchip") { const checks = chipChecks(layout(w.plan)); return { checks, state: worst(checks) }; }
  const run = w.do === "chip" ? designChip(b, w.ask) : w.do === "rechip" ? changeChip(b, w.plan, w.words) : settleChip(b, w.plan); for (;;) { const r = await run.next(); if (r.done) return { chip: r.value }; on(r.value); }
}
// ---- machines built here lately ----
// Building one takes a second or two and drawing it takes several, and the next job is nearly always about the same one.
/** `plain` is the same with every part as it's drawn. Other versions are built that way, so that's what they're compared with. */
type Kept = { made: Made; plain: Made; grown: Grew[]; papers?: { all: Papers; findings: Finding[]; log: string } };
const lately = new Map<string, Kept>(), keyOf = ({ log: _, ...p }: Plan) => JSON.stringify(p);
const remember = (p: Plan, k: Kept) => { const key = keyOf(p); lately.delete(key); lately.set(key, k); if (lately.size > 2) lately.delete(lately.keys().next().value!); return k; };
const asKept = (d: Dressed): Kept => ({ made: d.b, plain: d.plain, grown: d.in });
/** Any shaped part the page hasn't sent along is made here, which can take a while. */
const kept = (b: Pick<Bench, "kernel" | "e">, p: Plan, tell: (share: number, says: string) => void = () => {}) => { const had = lately.get(keyOf(p)); if (had) return remember(p, had); const plain = build(b.kernel, b.e, p); return remember(p, asKept(dressed(plain, b.e, p, (i, how) => growPart(b.kernel, b.e, plain, i, how, { tell: (k, says) => tell(Math.min(0.9, k / 5), says) })))); };
function papersFor(b: Bench, plan: Plan, info: PaperInfo): Papers {
  const k = kept(b, plan), l = info.findings ?? [], log = JSON.stringify(plan.log); if (k.papers?.log !== log) { const mine = { all: null as unknown as Papers, findings: l, log }; mine.all = papersOf(k.made, { kernel: b.kernel, engine: b.e, ask: plan.ask, why: plan.log, picture: info.picture, link: info.link, also: info.also, findings: () => mine.findings }); k.papers = mine; }
  // The same list again means nothing has to be written twice.
  const p = k.papers!; if (JSON.stringify(l) !== JSON.stringify(p.findings)) p.findings = l; return p.all;
}
/** Cuts a paper at its headings, and those pieces at theirs. */
export function pieces(md: string, pics: Record<string, string> = {}, mark = "##"): Part[] { return md.split(new RegExp(`^${mark} `, "m")).slice(1).map((t) => { const at = t.indexOf("\n"), title = (at < 0 ? t : t.slice(0, at)).trim(), body = at < 0 ? "" : t.slice(at + 1), first = body.search(new RegExp(`^${mark}# `, "m")), parts = first < 0 ? [] : pieces(body, pics, mark + "#"); return { title, html: toHtml(first < 0 ? body : body.slice(0, first), pics), ...(parts.length ? { parts } : {}) }; }); }
const breath = () => new Promise<void>((go) => setTimeout(go));
/** `heard` gives the last thing the page asked for since it was last called: a sheet's number, "docs", "guide" or "stop". */
async function drawAll(b: Bench, w: PaperWork, on: (e: Paper) => void, heard: () => string | undefined): Promise<number> {
  const p = papersFor(b, w.plan, w.info); if (p.only) { const l = p.drawings(); on({ kind: "list", code: p.code, only: p.only, sheets: l.map(({ id, number, title, about, path }) => ({ id, number, title, about, path, set: "drawings" })) }); for (const q of l) { await breath(); if (heard() === "stop") break; try { on({ kind: "sheet", number: q.number, svg: q.draw().svg }); } catch (x) { on({ kind: "sheet", number: q.number, failed: x instanceof Error ? x.message : String(x) }); } } return l.length; }
  const sets = [["drawings", p.drawings()], ["cutting", p.cutting()], ["circuit", p.circuit()]] as const; on({ kind: "list", code: p.code, sheets: sets.flatMap(([set, l]) => l.map(({ id, number, title, about, path, part }) => ({ id, number, title, about, path, part, set }))) });
  const left = new Map<string, () => Paper>([["docs", () => { const d = p.docs(); return { kind: "docs", decision: d.decision, brief: pieces(d.brief), checks: pieces(d.checks, d.pictures), tables: d.registers }; }], ...sets.flatMap(([, l]) => l.map((q): [string, () => Paper] => [q.number, () => ({ kind: "sheet", number: q.number, svg: q.draw().svg })]))]);
  left.set("guide", () => { const g = p.guide(); return { kind: "guide", parts: pieces(g.md, g.pictures), steps: g.steps }; });
  left.set("fittings", () => ({ kind: "fittings", steps: p.fittings() })); let want: string | undefined = w.first, n = 0;
  // The first drawing, then how to build it, then the rest in order. Whatever's being looked at jumps the queue.
  const order = ["docs", sets.flatMap(([, l]) => l)[0]?.number, "guide", "fittings", ...left.keys()].filter((x): x is string => !!x);
  while (left.size) { await breath(); want = heard() ?? want; if (want === "stop") break; const id = want && left.has(want) ? want : order.find((x) => left.has(x))!, f = left.get(id)!; left.delete(id); try { on(f()); } catch (x) { const says = x instanceof Error ? x.message : String(x); on(id === "docs" || id === "guide" || id === "fittings" ? { kind: "failed", what: id, says } : { kind: "sheet", number: id, failed: says }); } n++; }
  return n;
}
/** What a setting went to, in a few words: "Hip height 150 to 168 mm". A choice is named and not explained. */
const went = (k: Knob, to: Value) => ("pick" in k ? `${k.name}: ${(k.pick[String(to)] ?? String(to)).split(/[:,(]/)[0].trim()}` : typeof to === "number" ? `${k.name} ${say(Number(k.now), "")} to ${say(to, (k as { unit?: string }).unit ?? "")}` : `${k.name}: ${to ? "yes" : "no"}`);
/** Numbers that say what it's for. Putting a fault right never touches these. */
const JOB = /^(look|color)|^(eye|sense|kit)$|\.(shows|job|tint|hold|tool|eye|sockets|melts)$/;
/** Nearby changes that put right what one study found, each judged by that same study. Code does the trying, and the person picks. */
export async function mend(b: Pick<Bench, "kernel" | "e">, plan: Plan, made: Made, id: string, find: string, tell: (share: number, says: string) => void = () => {}, o: { wall?: number; most?: number; /** Where an earlier search had to stop. */ from?: number; tally?: Tally } = {}): Promise<Fix[]> {
  const t0 = Date.now(), wall = o.wall ?? 30000, most = o.most ?? 3, look = (m: Made) => (id === "own" ? m.m.finds?.(m, b.e) ?? [] : id.startsWith("load-") ? loadStudy(b.e, m, m, id).findings : study(b.e, m, id, () => {}, b.kernel).findings), short = (l: Finding[]) => l.reduce((a, f) => a + (f.ok ? 0 : 1 / Math.max(0.02, f.margin) - 0.98), 0), had = look(made), mine = had.find((f) => f.id === find); if (!mine || mine.ok) return [];
  const was = measures(made), /* Laying everything out on boards again for each of a hundred tries takes too long. */ more = (was.find((m) => m.id === "price")?.value ?? 0) - cost(made), holds = (p: Plan, m: Made, ms: Measure[]) => off([...quick(p, m, ms), ...strong(b.e, m, false)]), start = holds(plan, made, was), total = short(had), best = new Map<string, Fix>(), cured = () => [...best.values()].filter((f) => f.cures).length;
  // Settings the finding talks about go first: "a bigger case" means the case. Then the nearest value of each before a second value of any.
  const words = new Set(`${mine.name} ${mine.says} ${(mine.fixes ?? []).map((x) => x.says).join(" ")}`.toLowerCase().match(/[a-z]{4,}/g)), told = (k: Knob) => `${k.of} ${k.name} ${k.kind ?? ""}`.toLowerCase().match(/[a-z]{4,}/g)?.filter((w) => words.has(w) || (w === "body" && words.has("case"))).length ?? 0, far = (k: Knob, v: unknown) => Math.abs(Number(v) - Number(k.now)) || 0;
  const ks = knobs(plan), own = drawn(plan, ks), rows = ks.filter((k) => !k.locked && !WAY.test(k.key) && !JOB.test(k.key)).map((k) => ({ k, n: told(k), l: near(k).sort((p, q) => far(k, p) - far(k, q)) })).sort((p, q) => q.n - p.n), few = (as: "yes" | "last") => [0, 1, 2, 3, 4].flatMap((i) => rows.flatMap(({ k, l }) => { const to = l.filter((v) => may(k, v, own) === as)[i]; return to === undefined ? [] : [{ k, to, bold: as === "last" }]; })), /* What would alter the look of it comes last, and only if nothing else has put it right. */ from = o.from ?? 0, plain = few("yes").slice(from), tries = [...plain, ...few("last")], least = 14; let goes = 0, late = 0, t1 = 0;
  for (const { k, to, bold } of tries) { if (bold && !t1) { if (cured()) break; t1 = Date.now(); } if (!bold && spent(t0, wall, goes, least)) continue; if ((bold && spent(t1, wall * 0.4, late, 4)) || cured() >= most) break; if (bold) late++; else goes++; if (o.tally) Object.assign(o.tally, { tried: from + goes, of: from + plain.length }); if (best.get(k.key)?.cures) continue; tell(Math.min(0.97, Math.max((goes + late) / tries.length, (Date.now() - t0) / (goes < least ? wall * 4 : wall))), `${cured() ? `${cured()} found. ` : ""}Trying ${("pick" in k ? went(k, to) : changeSays(k, to)).replace(/^./, (c) => c.toLowerCase())}`); await breath(); try {
    const p = turn(plan, { [k.key]: to }), m = build(b.kernel, b.e, p); if (holds(p, m, measures(m, cost(m) + more)) > start + 0.02) continue; const l = look(m), f = l.find((x) => x.id === find), left = short(l); if (left > total - 0.01 || (!f && id.startsWith("load-"))) continue; /* A part whose loads can no longer be told isn't a cure. */
    const old = best.get(k.key); if (!old || left < old.left - 1e-6) best.set(k.key, { key: k.key, from: k.now, to, says: "pick" in k ? went(k, to) : changeSays(k, to), ...(bold ? { looks: alters(k, to) } : {}), gives: (bold ? `Changes how it looks: ${alters(k, to)}. ` : "") + (f?.says ?? "That no longer comes up."), cures: (!f || f.ok) && left < total - (1 / Math.max(0.02, mine.margin) - 0.98) + 1e-6, left, plan: p, costs: sideEffects(was, measures(m)) });
  } catch { /* Couldn't be built or looked at, so it's not one to offer. */ } }
  // One that puts it right beats any that only help, and between equals the one that changes least else.
  const about = (f: Fix) => rows.find((r) => r.k.key === f.key)!.n, all = [...best.values()].sort((p, q) => Number(q.cures) - Number(p.cures) || Number(!!p.looks) - Number(!!q.looks) || about(q) - about(p) || p.costs.length - q.costs.length || p.left - q.left), full = all.filter((f) => f.cures); return (full.length ? full : all).slice(0, most);
}
/** Half as dear again, or half as heavy, isn't a small change any more. */
const dear = (was: Measure[], now: Measure[]) => ([["price", 10], ["kg", 1]] as const).some(([id, least]) => { const a = was.find((m) => m.id === id)?.value, b = now.find((m) => m.id === id)?.value; return a !== undefined && b !== undefined && b - a > Math.max(least, a / 2); });
/** The first change that really cures it and breaks nothing else. A piece in somebody's hand shouldn't keep them waiting, so it looks for one and not for the best of all. */
export async function cure(b: Pick<Bench, "kernel" | "e">, plan: Plan, made: Made, checks: Check[], id: string, o: { most?: number; wall?: number; stop?: () => boolean } = {}): Promise<Cure[]> {
  const t0 = Date.now(), c = checks.find((x) => x.id === id), fails = (x: Check) => x.state === "stop" || (x.state === "warn" && x.over > 0), had = new Set(checks.filter(fails).map((x) => x.id)), was = measures(made), out: Cure[] = []; if (!c) return out; let goes = 0;
  /* What's wrong with a drawing has no name of its own, only what it says, and it moves up the list when the one before it is gone. */ const gist = (x: Check) => x.says.replace(/[\d.,]+/g, ""), known = new Set(checks.map(gist)), still = (x: Check) => (/^drawn-/.test(x.id) ? gist(x) === gist(c) || !known.has(gist(x)) : x.id === id ? /* The same line about another piece is the next thing to put right, not this one. */ x.finding?.piece === c.finding?.piece : !had.has(x.id));
  for (const t of toTry(plan, c, b.kernel)) { await breath(); if (o.stop?.() || out.length >= (o.most ?? 1) || spent(t0, o.wall ?? 9000, goes)) break; goes++; try { const m = build(b.kernel, b.e, t.plan), ms = measures(m); if (!t.told && dear(was, ms)) continue; if ([...quick(t.plan, m, ms), ...unfinished(b.kernel, t.plan), ...strong(b.e, m)].some((x) => fails(x) && still(x))) continue; out.push({ says: t.says, did: t.did, log: t.log, plan: t.plan, costs: sideEffects(was, ms) }); } catch { /* It can't be built like that. */ } }
  return out;
}
export async function answerJob(b: Bench, w: MachineWork, on: (e: Bare | Paper | Early | Tried) => void, tell: (share: number, says: string) => void, heard: () => string | undefined = () => undefined): Promise<Answer> {
  /* What a mixture is worked out from only comes when there's one. */ if ("plan" in w && w.plan.mix) await needMix(); if ("plan" in w && w.plan.core) await needCore();
  if (w.do === "design" || w.do === "change" || w.do === "settle") { const run = w.do === "design" ? design({ ...b, ...(w.tools ? { tools: w.tools } : {}), ...(w.shop ? { shop: w.shop } : {}) }, w.ask) : w.do === "change" ? change({ ...b, ...(w.only ? { only: w.only } : {}) }, w.plan, w.words, w.piece) : settleDown({ ...b, improve: false, ...(w.tools ? { tools: w.tools } : {}), ...(w.shop ? { shop: w.shop } : {}) }, w.plan); let plan: Plan | null = null; for (;;) { const r = await run.next(); if (r.done) { plan = r.value; break; } if (r.value.kind === "done" && !r.value.made.trim && !Object.keys(grownIn(r.value.plan)).length) remember(r.value.plan, { made: r.value.made, plain: r.value.made, grown: [] }); on(r.value.kind === "done" ? { ...bare(r.value), ...share(b, r.value.made), ...careful(r.value.made) } as Bare : bare(r.value)); } return { plan }; }
  if (w.do === "shapes") { const plain = build(b.kernel, b.e, w.plan); if (!Object.keys(grownIn(w.plan)).length) remember(w.plan, { made: plain, plain, grown: [] }); return { parts: plain.m.items.length }; }
  if (w.do === "stuffs") {
    const now = kept(b, w.plan, tell).plain, num = (m: Made, id: string) => measures(m).find((x) => x.id === id)?.value ?? NaN, price = num(now, "price"), was = piecesOf(w.plan).get(w.piece), out: Stuffed[] = []; if (!was) return { stuffs: [] };
    for (const of of othersFor(w.plan, w.piece)) { await breath(); if (heard() === "stop") break; const t = stuffPiece(w.plan, w.piece, of); if (t.plan === w.plan) continue; try { const m = build(b.kernel, b.e, t.plan), s = piecesOf(t.plan).get(w.piece)!, [a, z] = [sizeSays(was.shape, was.size), sizeSays(s.shape, s.size)], it: Stuffed = { of, kg: m.kg - now.kg, price: num(m, "price") - price, ...(a === z ? {} : { size: z }) }; out.push(it); on({ kind: "stuffed", it }); } catch { /* It can't be built like that, so it isn't offered. */ } }
    return { stuffs: out };
  }
  if (w.do === "reins" || w.do === "tried") { const d = drewOf(w.plan); return w.do === "reins" ? { reins: d ? reinsOf(d) : null } : { faults: d ? tried(b.kernel, b.e, d).faults : [], odd: d ? oddIn(written(d.draw)) : [] }; }
  /* The library is a lot of text, so it's only fetched when somebody wants it. */ if (w.do === "things" || w.do === "thing") { const l = await (await import("./anything")).known(); if (w.do === "things") return { things: l.map(({ prog: _, ...k }) => k) }; const k = l.find((x) => x.id === w.id); return { plan: k ? knownPlan(k) : null }; }
  if (w.do === "hear") { const t = hear(w.plan, w.words, w.about); return { turned: t && { says: t.says, ...(t.plan === w.plan ? {} : { plan: t.plan }) } }; }
  if (w.do === "cure") return { cures: await cure(b, w.plan, kept(b, w.plan, tell).plain, w.checks, w.id, { stop: () => heard() === "stop" }) };
  if (w.do === "fix") {
    const only = w.only?.map((x) => issueKey(x.on, x.id, x.name)), also = w.only?.map((x) => x.on).filter((x) => x !== "card"), dress = (p: Plan) => { const plain = build(b.kernel, b.e, p); return Object.keys(grownIn(p)).length ? dressed(plain, b.e, p).b : plain; };
    const r = await autofix({ k: b.kernel, e: b.e, plan: w.plan, made: dress(w.plan) }, { only, also, build: dress, stop: () => heard() === "stop", tell, ...(w.long ? { wall: 240000 } : {}) });
    return { mended: { plan: r.did.length ? r.plan : null, had: r.had, gone: r.gone, tried: r.tried, did: r.did.map((d) => ({ name: d.issue.name, says: outLoud(d.fix) })), left: r.left.map((l) => ({ name: l.issue.name, says: l.issue.says, near: l.near.map(({ key, says, less, plan }) => ({ key, says, less: less ?? "", plan })), ...(l.short ? { short: true as const } : {}) })) } };
  }
  if (w.do === "papers") return { papers: await drawAll(b, w, on, heard) };
  if (w.do === "beds") { const k = kept(b, w.plan, tell); tell(0.6, "Setting them out"); await breath(); /* Not kept: the real papers want their picture and findings, which this has none of. */ return { beds: (k.papers?.all ?? papersOf(k.made, { kernel: b.kernel, engine: b.e, ask: w.plan.ask })).beds() }; }
  if (w.do === "kit") { const g = kitting(papersFor(b, w.plan, w.info)); for (;;) { const r = g.next(); if (r.done) return { zip: r.value }; tell(r.value.of ? r.value.done / r.value.of : 0, r.value.what); } }
  if (w.do === "xplane") { tell(0.2, "Shaping it for X-Plane"); await breath(); const { folder, files } = craftFor(kept(b, w.plan, tell).made, b.e), all = Object.entries(files), out: Record<string, Uint8Array> = {}; for (const [i, [path, make]] of all.entries()) { tell(0.2 + (0.7 * i) / all.length, path); await breath(); out[`${folder}/${path}`] = make(); } return { zip: zipped(out) }; }
  if (w.do === "picture") {
    const made = lately.get(keyOf(w.plan))?.made ?? dressed(build(b.kernel, b.e, w.plan), b.e, w.plan).b, i = w.part ? made.m.items.findIndex((x) => x.key === w.part) : -1, it = i < 0 ? null : alone(made, i, "#cfccc0"), url = (p: Picture) => `data:image/png;base64,${base64(png(p))}`;
    return { picture: url(it ? shoot(it, { w: 620, h: Math.round(Math.min(330, Math.max(170, (620 * 1.2 * (it.hi[2] - it.lo[2])) / (it.hi[0] - it.lo[0])))), from: [0.2, -1, 0.26], cut: true, back: null, floor: false, snug: true }) : shoot(made, { ...(w.square ? { w: 296, h: 296 } : { w: 480, h: 340 }), back: null, floor: true, snug: true })) };
  }
  if (w.do === "grow" && w.kinds) return { grown: growAll(b.kernel, b.e, build(b.kernel, b.e, w.plan), w.kinds, w.how ?? { how: "lighten" }, tell) };
  const { made, plain, grown } = kept(b, w.plan, tell), ms = measures(made); if (w.do === "grow") return { grown };
  if (w.do === "check") { const each = share(b, made); on({ kind: "numbers", ms: plainly(ms), ...each }); const checks = [...quick(w.plan, made, ms), ...unfinished(b.kernel, w.plan), ...strong(b.e, made), ...grownChecks(grown)]; if (w.run !== false && worst(checks) !== "stop") { tell(0.5, "Running it in the simulator"); checks.push(trial(b.e, made).check); } return { checks, ms: plainly(ms), state: worst(checks), off: off(checks), ...each, ...careful(made) }; }
  const tally: Tally = { tried: 0, of: 0 }; if (w.do === "mend") return { fixes: await mend(b, w.plan, plain, w.study, w.find, tell, { from: w.from, tally }), tally };
  if (w.do === "better") { const run = improving(b.kernel, b.e, w.plan, { made: plain }, { wall: 20000, tries: 260, ...w.want }), had = knobs(w.plan); let last = 0; for (;;) { const r = run.next(); if (!r.done) { if (Date.now() - last > 120) { last = Date.now(); tell(r.value.share, r.value.says); await breath(); } continue; } const f = r.value; return { better: { ...(grown.length ? { was: plainly(measures(plain)) } : {}), ...(f.nearest ? { nearest: f.nearest } : {}), tried: f.tried, worked: f.worked, matters: f.matters.slice(0, 2).map((m) => m.name), list: f.list.map(({ id, name, says, plan, ms: own }) => ({ id, name, says, plan, ms: plainly(own), changed: had.filter((k) => plan.tune[k.key] !== undefined && plan.tune[k.key] !== k.now).map((k) => went(k, plan.tune[k.key])) })) } }; } }
  if (w.do === "fixes") return { fixes: fixes(b.kernel, b.e, w.plan, { made: plain, checks: w.checks }, { from: w.from, tally }), tally };
  if (w.do === "part") return { part: factsOf(b, w.plan, plain, w.key) };
  if (w.do === "whole") { if (!w.ask) return { looks: looksFor(b.e, made) }; tell(0.03, "Setting it up"); await breath(); return { whole: await whole(b.kernel, b.e, made, w.ask, tell) }; }
  if (w.do === "run") return trial(b.e, made, { tasks: w.tasks, place: w.place, seconds: w.seconds ?? 30, wall: 20000 });
  return w.study.startsWith("load-") ? loadStudy(b.e, made, plain, w.study) : studySoon(b.e, made, w.study, tell, b.kernel);
}
export { studies };
