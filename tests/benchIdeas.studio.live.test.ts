// Runs asks through the real studio with a real model and keeps everything: what it understood, who chose what and why, every check, the run, the numbers and a picture.
// BENCH_URL=http://127.0.0.1:9942/v1 SET=projects|unseen|turns|blind|swaps|learn OUT=folder [FILE=asks.json] [ONLY=regex] [PART=0/2] [LANES=2] [ASKS="ask|ask"] [ROUTE=studio] [RESUME=1] pnpm exec vitest run tests/benchIdeas.studio.live.test.ts
// PEN=http://127.0.0.1:9943/v1 has a bigger model there do the drawing. LIB=things.json gives it known things to start from. RECIPES=off leaves out every ready-made kind, machines too, so everything is drawn.
// Which way an ask goes is settled by `route`, the same function the page uses. ROUTE=studio skips the small gadgets, as the toolbox does.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { design as gadget, extractJson, type Draft } from "../src/bench/design";
import type { Question } from "../src/bench/machine/blocks/interview";
import { png, shoot } from "../src/bench/machine/shoot";
import { describeRule, type Spec } from "../src/bench/spec";
import { change } from "../src/bench/studio/change";
import { chipPicture } from "../src/bench/studio/chipTools";
import { chipMeasures, designChip, layout, saidChip, type ChipEvent, type ChipPlan } from "../src/bench/studio/chips";
import { build, knobs, measures, say, type Plan } from "../src/bench/studio/plan";
import { heard } from "../src/bench/machine/blocks/interview";
import { thingOf } from "../src/bench/things";
import { route } from "../src/bench/studio/route";
import { penFrom, whoDraws } from "../src/bench/studio/drawers";
import type { Pen } from "../src/bench/studio/drawn";
import type { KnownThing } from "../src/bench/studio/known";
import { oddsFrom } from "../src/bench/studio/odds";
import { design, type Event, type Mind } from "../src/bench/studio/studio";
import { LocalModelClient } from "../src/lib/localModel";
import { blindAsks, blindTurns, swapped } from "./benchIdeas.blind";
import { gadgetGot, gadgetPicture } from "./benchIdeas.gadget";
import { judge, tally, type Got, type Score } from "./benchIdeas.judge";
import { GADGETS, PROJECTS } from "./benchIdeas";
import { UNSEEN2 } from "./benchIdeas.unseen2";
import { UNSEEN, UNSEEN_TURNS, type Look, type Turn, type Unseen } from "./benchUnseen";
import { tools } from "./machineKit";

const env = process.env, slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
type Run = Got & { /** What the page keeps when it makes a small gadget instead of a machine. */ spec?: Spec; words: string; plan: Plan | ChipPlan | null; ideas: string[]; seconds: number; questions: number; /** How often the one that draws was asked. */ drew?: number; waited: number; log: string[] };
const lines = (x: Event | ChipEvent): string[] => x.kind === "settled" ? [`[${x.entry.who}] ${x.entry.what}: ${x.entry.pick}  (${x.entry.because})`] : x.kind === "refused" ? ["REFUSED " + x.says] : x.kind === "busy" && !x.share ? [`... ${x.says}`] : x.kind === "ideas" ? ["ideas: " + x.list.map((y) => y.says).join("; ")] : x.kind === "options" ? [`? ${x.title}`, ...x.list.map((y, i) => `   ${i === x.picked ? ">" : " "} ${y.name}. ${y.says}`)] : [];
/** What it says it can't do: turned down, left off, or kept as something it can't measure. */
const cantOf = (p: Plan | ChipPlan, checks: Got["checks"]) => [...p.log.filter((l) => /left off|can't|cannot|couldn't|not fitted|instead/i.test(`${l.what} ${l.pick}`) || (l.who === "bench" && /can't|cannot/i.test(l.because))).map((l) => `${l.what}: ${l.pick}. ${l.because}`), ...("brief" in p ? p.brief.loose : []), ...checks.filter((c) => c.id === "only" || /can't/i.test(c.name)).map((c) => `${c.name}: ${c.says}`)];
it.skipIf(!env.BENCH_URL)("the studio, with a real model", async () => {
  const out = env.OUT!, part = (env.PART ?? "0/1").split("/").map(Number), only = new RegExp(env.ONLY ?? "", "i"), { k, e } = await tools(), c = new LocalModelClient(), base = env.BENCH_URL!, model = (await (await fetch(base + "/models")).json()).data[0].id as string; mkdirSync(out, { recursive: true });
  await c.load("api", false, {}, { baseUrl: base, model, disableThinking: true }); const odds = oddsFrom({ baseUrl: base, model, disableThinking: true });
  const who = env.PEN ? (await whoDraws(env.PEN)).now : undefined; if (env.PEN && !who) throw new Error(`Nobody at ${env.PEN} can draw`); const seenOnly = (l: (KnownThing & { thing?: string; seen?: boolean; faults?: unknown[] })[]): KnownThing[] => l.filter((x) => x.prog && x.seen !== false && !x.faults?.length).map((x) => ({ id: x.id, name: x.name ?? x.thing!, also: x.also ?? [], works: x.works, kind: x.kind, prog: x.prog })), help = { ...(who ? { pen: penFrom(env.PEN!, who, { disableThinking: true }) } : {}), ...(env.LIB ? { library: seenOnly(JSON.parse(readFileSync(env.LIB, "utf8"))) } : {}), ...(env.RECIPES === "off" ? { recipes: false as const } : {}), ...(env.IMPROVE === "off" ? { improve: false as const } : {}) };
  const text = `${out}/log-${part[0]}.txt`, tell = (s: string) => appendFileSync(text, s + "\n"); writeFileSync(text, "");
  /** Follows one run to its end. */
  const put = async (q: Question, signal?: AbortSignal) => extractJson(await c.stream("generate", q.messages, { maxNewTokens: 260, schema: q.schema, signal })) as Record<string, unknown>;
  const follow = async (words: string, go: (mind: Mind, pen?: Pen) => AsyncGenerator<Event | ChipEvent>, what?: Record<string, unknown>): Promise<Run> => {
    let questions = 0, waited = 0, drew = 0; const t0 = Date.now(), log: string[] = [], r: Run = { ask: words, words, extras: [], cant: [], ms: [], ks: [], checks: [], plan: null, ideas: [], seconds: 0, questions: 0, waited: 0, log };
    const mind: Mind = { name: model.split("/").pop()!.replace(/\.gguf$/, ""), ask: async (q, signal) => { if (what && q.id === "what" && q.messages.at(-1)?.content === words) return what; const t = Date.now(); questions++; try { const a = await put(q, signal); if (env.TALK) log.push(`   ~ ${q.id}: ${JSON.stringify(a)}`); return a; } finally { waited += Date.now() - t; } }, odds };
    /** The one that draws is timed and written down like the other. */ const pen: Pen | undefined = help.pen && { ...help.pen, write: async (m, o) => { const t = Date.now(); drew++; try { const a = await help.pen!.write(m, o); if (env.TALK) { const q = m.at(-1)!.content, said = typeof q === "string" ? q : q.map((x) => (x.type === "text" ? x.text : "[picture]")).join(" "); log.push(`   ~ pen ${((Date.now() - t) / 1000).toFixed(1)} s: ${said.replace(/\s+/g, " ").slice(0, 160)}`, ...a.split("\n").map((l) => `      | ${l.slice(0, 300)}`)); } return a; } finally { waited += Date.now() - t; } } };
    try { for await (const x of go(mind, pen)) { log.push(...lines(x)); if (x.kind === "refused") r.refused = x.says; if (x.kind === "ideas") r.ideas = x.list.map((y) => y.id); if (x.kind === "done") { r.plan = x.plan; r.state = x.state; r.checks = x.checks.map(({ id, group, name, state, says }) => ({ id, group, name, state, says })); if ("made" in x) { r.kind = `${x.plan.sort}/${x.plan.way}`; r.extras = x.plan.extras; if (x.plan.sort === "thing" && thingOf(x.plan.way)?.how.includes("gadget")) r.wired = heard([...new Set(x.made.m.items.filter((i) => i.how === "buy").map((i) => i.name))].join(". ")); r.ms = measures(x.made).map(({ id, label, value, unit }) => ({ id, label, value, unit })); r.ks = knobs(x.plan).map(({ key, name, now }) => ({ key, name, now })); } else { r.kind = `chip/${x.plan.chip}`; const d = layout(x.plan); r.ms = chipMeasures(d).map(({ id, label, value, unit }) => ({ id, label, value, unit })); r.ks = Object.entries(x.plan.set).map(([key, now]) => ({ key, name: key, now })); } r.color = x.plan.look.color; } } } catch (x) { r.failed = (x as Error).stack?.split("\n").slice(0, 4).join(" | ") ?? String(x); log.push("FAILED " + r.failed); }
    if (r.plan) { r.cant = cantOf(r.plan, r.checks); r.did = r.plan.log.filter((l) => l.who === "you" && !/^(What it is|Left off)$/.test(l.what)).map((l) => `${l.what}: ${l.pick}`); } return { ...r, seconds: (Date.now() - t0) / 1000, questions, ...(drew ? { drew } : {}), waited: waited / 1000 };
  };
  /** What the page does with an ask. `route` settles it for both, so what's scored is what people see. */
  const page = async (words: string): Promise<Run> => {
    if (env.ROUTE === "studio") return follow(words, asked(words)); const t0 = Date.now(); let questions = 0, d: Draft | undefined; const client = Object.assign(Object.create(c), { stream: (...a: Parameters<typeof c.stream>) => { questions++; return c.stream(...a); } }) as LocalModelClient;
    const to = await route(words, { ask: (q, signal) => { questions++; return put(q, signal); }, box: async (w, signal) => (d = await gadget(client, w, signal)), odds: (q, signal) => { questions++; return odds(q, signal); } }), took = (Date.now() - t0) / 1000, note = [...(to.to === "studio" && to.what ? [`[route] ${to.what.thing}: ${to.what.how}. ${to.what.works}`] : [`[route] ${to.to}`]), ...(d ? [`[gadget] ${d.reach}${d.missing ? `, missing ${d.missing}` : ""}${d.note ? `. ${d.note}` : ""}`] : [])];
    if (to.to === "no") return { ask: words, words, extras: [], cant: [], ms: [], ks: [], checks: [], plan: null, ideas: [], seconds: took, questions, waited: took, refused: to.says, log: [...note, `REFUSED ${to.says}`, ...(to.or ? [`   button: ${to.or.says}`] : [])] };
    if (to.to !== "box") { const r = await follow(words, asked(words), to.to === "studio" ? to.what : undefined); return { ...r, log: [...note, ...r.log], seconds: r.seconds + took, questions: r.questions + questions, waited: r.waited + took }; }
    const { b: _b, ...got } = gadgetGot(k, words, to.spec); return { ...got, words, spec: to.spec, plan: null, ideas: [], seconds: took, questions, waited: took, log: [...note, ...to.spec.rules.map(describeRule), ...(to.spec.screen ? [`Shows ${to.spec.screen}`] : [])] };
  };
  const picture = (r: Run, file: string) => { try { if (r.spec) writeFileSync(file, gadgetPicture(r.spec, gadgetGot(k, r.words, r.spec).b)); else if (r.plan) writeFileSync(file, "chip" in r.plan ? png(chipPicture(r.plan, layout(r.plan))) : png(shoot(build(k, e, r.plan), { w: 640, h: 440, close: 1.1, back: env.RECIPES === "off" ? "#e9e7e2" : "#2a2c2f" }))); } catch (x) { r.log.push("no picture: " + String(x)); } };
  const show = (r: Run, s?: { good: boolean; why: string[] }) => [`### ${r.words}`, ...r.log.map((l) => "  " + l), ...(r.plan || r.spec ? [`  = ${(r.state ?? "").toUpperCase()} ${r.spec ? `gadget (${r.spec.parts.join(", ")})` : r.kind} "${(r.plan ?? r.spec)!.name}": ${(r.plan ?? r.spec)!.blurb}`, "  " + r.ms.map((m) => `${m.label} ${say(m.value, m.unit)}`).join(", "), ...r.checks.map((y) => `    ${{ ok: "ok  ", note: "note", warn: "WARN", stop: "STOP" }[y.state]} ${y.name}: ${y.says}`), ...(r.cant.length ? [`    can't: ${r.cant.join(" / ")}`] : [])] : []), `  ${r.seconds.toFixed(0)} s, ${r.questions} questions${r.drew ? `, ${r.drew} to the one that draws` : ""}, ${r.waited.toFixed(0)} s waiting for them`, ...(s ? [`  >> ${s.good ? "GOOD" : "MISS " + s.why.join("; ")}`] : []), ""].join("\n");
  const lanes = async <T>(jobs: T[], work: (j: T) => Promise<void>) => { const queue = [...jobs]; await Promise.all(Array.from({ length: Number(env.LANES ?? 2) }, async () => { for (let j; (j = queue.shift()) !== undefined; ) await work(j); })); };
  const asked = (words: string) => (mind: Mind, pen?: Pen) => (saidChip(words) ? designChip({ mind }, words) : design({ kernel: k, e, mind, ...help, ...(pen ? { pen } : {}) }, words)) as AsyncGenerator<Event | ChipEvent>;
  if (env.SET === "swaps") {
    // Changes written by somebody else. Each base is designed once, then every change starts from that same design.
    const all: { on: string; ask: string; good: boolean; why: string[] }[] = [], turns = blindTurns(env.FILE!), side = (r: Run) => ({ ...r, name: r.plan?.name, accent: (r.plan as Plan | null)?.look.accent });
    await lanes([...new Set(turns.map((t) => t.on))].filter((_, i) => i % part[1] === part[0]), async (on) => {
      if (!turns.some((t) => t.on === on && only.test(t.ask))) return; const file = `${out}/base-${slug(on)}.json`, was: Run = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : await follow(on, asked(on)); if (!existsSync(file)) writeFileSync(file, JSON.stringify(was, null, 1)); tell(show(was));
      for (const t of turns.filter((x) => x.on === on && only.test(x.ask))) { const r = was.plan ? await follow(t.ask, (mind) => change({ kernel: k, e, mind }, was.plan as Plan, t.ask)) : { ...was, plan: null, refused: undefined, failed: "its base was never made" }, s = swapped(t, side(was), side(r)); all.push({ on, ask: t.ask, ...s }); tell(show({ ...r, words: `${on} >>> ${t.ask}` }, s)); writeFileSync(`${out}/${slug(`${on} ${t.ask}`)}.json`, JSON.stringify({ ...r, score: s }, null, 1)); }
    }); writeFileSync(`${out}/score-${part[0]}.json`, JSON.stringify(all, null, 1)); tell(`${all.filter((x) => x.good).length} of ${all.length}`); return;
  }
  if (env.SET === "turns") {
    // Each base is designed once, then every change starts from that same design.
    const bases = [...new Set(UNSEEN_TURNS.map((t) => t.on))].filter((_, i) => i % part[1] === part[0]), look = (r: Run): Look => ({ plan: r.plan as Plan, m: Object.fromEntries(r.ms.map((m) => [m.id, m.value])), k: Object.fromEntries(r.ks.map((x) => [x.key, x.now])) }), all: { on: string; ask: string; good: boolean; why: string[] }[] = [];
    await lanes(bases, async (on) => {
      const file = `${out}/base-${slug(on)}.json`, was: Run = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : await follow(on, asked(on)); if (!existsSync(file)) writeFileSync(file, JSON.stringify(was, null, 1)); tell(show(was));
      for (const t of UNSEEN_TURNS.filter((x) => x.on === on && only.test(x.ask))) { const r = await follow(t.ask, (mind) => change({ kernel: k, e, mind }, was.plan as Plan, t.ask)), s = turned(t, was, r, look); all.push({ on, ask: t.ask, ...s }); tell(show({ ...r, words: `${on} >>> ${t.ask}` }, s)); writeFileSync(`${out}/${slug(on + " " + t.ask)}.json`, JSON.stringify({ ...r, score: s }, null, 1)); }
    });
    writeFileSync(`${out}/score-${part[0]}.json`, JSON.stringify(all, null, 1)); tell(`${all.filter((x) => x.good).length} of ${all.length}`); return;
  }
  const set: Unseen[] = env.ASKS ? env.ASKS.split("|").map((ask) => [...PROJECTS, ...UNSEEN].find((x) => x.ask === ask) ?? { ask, kind: [] }) : env.SET === "unseen" ? UNSEEN : env.SET === "unseen2" ? UNSEEN2 : env.SET === "blind" ? blindAsks(env.FILE!) : env.SET === "learn" ? (JSON.parse(readFileSync(env.FILE!, "utf8")) as { ask: string; kind?: string[] }[]).map((x) => ({ ask: x.ask, kind: x.kind ?? [] })) : PROJECTS, scores: (Score & { ask: string })[] = [];
  await lanes(set.filter((x) => only.test(x.ask)).filter((_, i) => i % part[1] === part[0]), async (w) => { /* RESUME=1 goes on with a run that was stopped: what's already in the folder is judged again and not made again. */ const file = `${out}/${slug(w.ask)}.json`, had = env.RESUME && existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Run) : null, r = had ?? (await page(w.ask)), known = w.kind.length || w.refuse || w.never, s = judge(w, r, GADGETS[w.ask]); if (had) { if (known) scores.push({ ask: w.ask, ...s }); tell(show(r, known ? s : undefined)); return; } if (known) scores.push({ ask: w.ask, ...s }); picture(r, `${out}/${slug(w.ask)}.png`); writeFileSync(`${out}/${slug(w.ask)}.json`, JSON.stringify({ ...r, ...(known ? { score: s } : {}) }, null, 1)); tell(show(r, known ? s : undefined)); });
  writeFileSync(`${out}/score-${part[0]}.json`, JSON.stringify(scores, null, 1)); tell(tally(scores));
}, 4 * 3_600_000);
/** Did the change do what was asked, and leave everything else alone? */
function turned(t: Turn, was: Run, now: Run, look: (r: Run) => Look): { good: boolean; why: string[] } {
  const why: string[] = [], may = new Set<string>(t.may ?? []); if (t.want === null) { if (!now.refused) why.push(now.plan ? "did something instead of saying it can't" : `nothing came back${now.failed ? ": " + now.failed : ""}`); return { good: !why.length, why }; }
  if (!now.plan) return { good: false, why: [now.refused ? `turned down: ${now.refused}` : `nothing came back${now.failed ? ": " + now.failed : ""}`] }; const a = was.plan as Plan, b = now.plan as Plan; if (!t.want(look(was), look(now))) why.push("not what was asked");
  if (!may.has("way") && (a.sort !== b.sort || a.way !== b.way)) why.push(`turned into ${b.sort}/${b.way}`); if (!may.has("extras") && [...a.extras].sort().join() !== [...b.extras].sort().join()) why.push(`parts went from ${a.extras.join(", ") || "none"} to ${b.extras.join(", ") || "none"}`); if (!may.has("look") && (a.look.color !== b.look.color || a.look.accent !== b.look.accent)) why.push("its colours changed"); if (!may.has("name") && a.name !== b.name) why.push("its name changed");
  const bad = now.checks.filter((c) => c.state === "stop" || (c.group === "asked" && c.state === "warn")); if (bad.length) why.push(`fails: ${bad.map((c) => `${c.name}: ${c.says}`).join(" | ")}`); return { good: !why.length, why };
}
