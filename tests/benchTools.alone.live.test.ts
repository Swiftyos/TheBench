// A small model working by itself with the toolbox, the way it would over MCP: it gets the tools, somebody's words, and nobody to help. Keeps every call and answer, how long each took, and what it ended up with.
// BENCH_URL=http://127.0.0.1:9942/v1 OUT=folder [ASKS="ask|ask"] [SET=projects|unseen|unseen2|blind|kinds] [FILE=asks.json] [ONLY=regex] [TOOLS=start_design,change_design] [LANES=1] npx vitest run tests/benchTools.alone.live.test.ts
// SET=kinds stops as soon as it's settled what the thing is, and marks that against FILE: [{ ask, kind: ["thing/bag"], none: may be turned down }].
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { heard } from "../src/bench/machine/blocks/interview";
import { png, shoot } from "../src/bench/machine/shoot";
import { check, takes } from "../src/bench/mcp/check";
import { HOW, INFO } from "../src/bench/mcp/info";
import { isChip } from "../src/bench/studio/chips";
import { build, knobs, measures } from "../src/bench/studio/plan";
import { memory, toolbox } from "../src/bench/studio/tools";
import { thingOf } from "../src/bench/things";
import type { Said } from "../src/bench/tools/tool";
import { blindAsks } from "./benchIdeas.blind";
import { judge, tally, type Got, type Score } from "./benchIdeas.judge";
import { GADGETS, PROJECTS } from "./benchIdeas";
import { UNSEEN2 } from "./benchIdeas.unseen2";
import { UNSEEN, type Unseen } from "./benchUnseen";
import { tools as kit } from "./machineKit";

const env = process.env, slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
type Msg = { role: string; content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[]; tool_call_id?: string };
type Call = { name: string; args: Record<string, unknown>; says: string; failed: boolean; thought: number; took: number };
type Alone = Got & { words: string; calls: Call[]; last: string; seconds: number; waited: number; name?: string; finished: boolean };
/** Sent back when a kind is all that's wanted, before anything is built. */
class Enough extends Error { constructor(public kind: string) { super("enough"); } }

it.skipIf(!env.BENCH_URL)("a small model, alone with the tools", async () => {
  const out = env.OUT!, base = env.BENCH_URL!, model = (await (await fetch(base + "/models")).json()).data[0].id as string, only = new RegExp(env.ONLY ?? "", "i"), quick = env.SET === "kinds", offered = (env.TOOLS ?? "start_design,change_design").split(","), { k, e } = await kit(); mkdirSync(out, { recursive: true }); writeFileSync(`${out}/log.txt`, ""); const tell = (s: string) => appendFileSync(`${out}/log.txt`, s + "\n");
  const alone = async (words: string): Promise<Alone> => {
    const store = memory(), box = toolbox(async () => ({ k, e, store, site: "https://example.test/bench.html" })).filter((t) => offered.includes(t.name)), said = env.HOW ?? HOW, msgs: Msg[] = [{ role: "system", content: `${INFO.says} ${said} When it's finished, tell the person in two or three plain sentences what you made.` }, { role: "user", content: words }], t0 = Date.now();
    const r: Alone = { ask: words, words, extras: [], cant: [], ms: [], ks: [], checks: [], calls: [], last: "", seconds: 0, waited: 0, finished: false }; let id = "", bad = "";
    try { for (let turn = 0; turn < 12; turn++) {
      const from = Date.now(), a = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model, messages: msgs, tools: box.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input } })), temperature: 0, max_tokens: 700, chat_template_kwargs: { enable_thinking: false } }) }).then((x) => x.json()), m = a.choices?.[0]?.message as Msg | undefined, thought = Date.now() - from; r.waited += thought / 1000;
      if (!m) { r.failed = `No answer: ${JSON.stringify(a).slice(0, 300)}`; break; } msgs.push(m); if (!m.tool_calls?.length) { r.last = m.content ?? ""; break; }
      for (const c of m.tool_calls) {
        const t = box.find((x) => x.name === c.function.name), at = Date.now(); let args: Record<string, unknown> = {}, s: Said; try { args = JSON.parse(c.function.arguments || "{}"); } catch { /* it goes on as nothing, and the tool says what's missing */ }
        if (!t) s = { say: `There's no tool called ${c.function.name}. There are: ${box.map((x) => x.name).join(", ")}.`, failed: true };
        else { const seen = check(t.input, args); if (seen.wrong.length) s = { say: `${seen.wrong.slice(0, 8).join("\n")}\n${takes(t.input)}\nNothing was done. Put that right and call ${t.name} again.`, failed: true }; else s = await t.run(seen.args, { progress: (_, says) => { const b = /^Building it: (.+)$/.exec(says); if (quick && b) throw new Enough(b[1]); } }); }
        r.calls.push({ name: c.function.name, args, says: s.say, failed: !!s.failed, thought, took: Date.now() - at }); const d = s.data as { id?: string; finished?: boolean } | undefined; if (!s.failed && d?.id) { id = d.id; r.finished = !!d.finished; } if (s.failed) bad = s.say; msgs.push({ role: "tool", tool_call_id: c.id, content: s.say });
      }
    } } catch (x) { if (x instanceof Enough) r.kind = x.kind; else r.failed = (x as Error).stack?.split("\n").slice(0, 4).join(" | ") ?? String(x); }
    const p = id ? store.read(id) : null; if (p) {
      r.name = p.name; r.color = p.look.color; if (isChip(p)) r.kind = `chip/${p.chip}`;
      else { const b = build(k, e, p), last = [...r.calls].reverse().find((c) => !c.failed)!; r.kind = `${p.sort}/${p.way}`; r.extras = p.extras; r.ms = measures(b).map(({ id: i, label, value, unit }) => ({ id: i, label, value, unit })); r.ks = knobs(p).map(({ key, name, now }) => ({ key, name, now })); if (p.sort === "thing" && thingOf(p.way)?.how.includes("gadget")) r.wired = heard([...new Set(b.m.items.filter((i) => i.how === "buy").map((i) => i.name))].join(". ")); r.cant = [...p.brief.loose, ...p.log.filter((l) => l.what === "Left off").map((l) => `${l.pick}. ${l.because}`), ...[...last.says.matchAll(/^(?:Left off|This kind of thing can't have|I couldn't tell).*$/gm)].map((m) => m[0])]; r.did = p.log.filter((l) => l.who === "you" && l.what !== "What it is").map((l) => `${l.what}: ${l.pick}`);
        r.checks = marks(r.calls); try { writeFileSync(`${out}/${slug(words)}.png`, png(shoot(b, { w: 640, h: 440, close: 1.1, back: "#2a2c2f" }))); } catch { /* the numbers are enough */ } }
    } else if (!r.kind && !r.failed) r.refused = r.last || bad || "nothing was made"; r.seconds = (Date.now() - t0) / 1000; return r;
  };
  const show = (r: Alone, s?: { good: boolean; why: string[] }) => [`### ${r.words}`, ...r.calls.flatMap((c) => [`  -> ${c.name} ${JSON.stringify(c.args)}  (${(c.thought / 1000).toFixed(1)} s to ask, ${(c.took / 1000).toFixed(1)} s to do)`, ...c.says.split("\n").map((l) => `     ${l}`)]), `  SAYS ${r.last.replace(/\s+/g, " ")}`, `  = ${r.refused ? "REFUSED" : `${r.kind} "${r.name ?? ""}" ${r.finished ? "finished" : "NOT finished"}`}, ${r.calls.length} calls, ${r.seconds.toFixed(0)} s, ${r.waited.toFixed(0)} s of it the model${r.failed ? `  FAILED ${r.failed}` : ""}`, ...(s ? [`  >> ${s.good ? "GOOD" : "MISS " + s.why.join("; ")}`] : []), ""].join("\n");
  const lanes = async <T>(jobs: T[], work: (j: T) => Promise<void>) => { const queue = [...jobs]; await Promise.all(Array.from({ length: Number(env.LANES ?? 1) }, async () => { for (let j; (j = queue.shift()) !== undefined; ) await work(j); })); };
  if (quick) {
    const rows = (JSON.parse(readFileSync(env.FILE!, "utf8")) as { ask: string; kind: string[]; none?: boolean; skip?: boolean }[]).filter((x) => !x.skip && only.test(x.ask)); let right = 0, calls = 0; await lanes(rows, async (x) => { const r = await alone(x.ask), ok = r.refused ? !!x.none || !x.kind.length : x.kind.some((y) => `${r.kind}`.startsWith(y.replace(/\*$/, ""))); if (ok) right++; calls += r.calls.length; tell(show(r, { good: ok, why: [`wanted ${x.kind.join(" or ") || "to be turned down"}`] })); }); tell(`${right} of ${rows.length}, ${calls} calls`); return;
  }
  const set: Unseen[] = env.ASKS ? env.ASKS.split("|").map((ask) => PROJECTS.find((x) => x.ask === ask) ?? { ask, kind: [] }) : env.SET === "unseen" ? UNSEEN : env.SET === "unseen2" ? UNSEEN2 : env.SET === "blind" ? blindAsks(env.FILE!) : PROJECTS, scores: (Score & { ask: string })[] = [], all: Alone[] = [];
  await lanes(set.filter((x) => only.test(x.ask)), async (w) => { const r = await alone(w.ask), known = w.kind.length || w.refuse || w.never, s = judge(w, r, GADGETS[w.ask]); all.push(r); if (known) scores.push({ ask: w.ask, ...s }); writeFileSync(`${out}/${slug(w.ask)}.json`, JSON.stringify({ ...r, ...(known ? { score: s } : {}) }, null, 1)); tell(show(r, known ? s : undefined)); });
  const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0, made = all.filter((r) => !r.refused); tell(`${tally(scores)}\nfinished ${made.filter((r) => r.finished).length} of ${made.length} started; usually ${mid(all.map((r) => r.calls.length))} calls and ${mid(all.map((r) => r.seconds)).toFixed(0)} s, ${mid(all.map((r) => r.waited)).toFixed(0)} s of it the model; the slowest took ${Math.max(...all.map((r) => r.seconds)).toFixed(0)} s`);
}, 7_200_000);
/** The checks as the last answer that ran them put them. It says failures one by one and only counts what passed, so this is the same evidence the model had. */
function marks(calls: Call[]): Got["checks"] {
  const says = [...calls].reverse().find((c) => !c.failed && /Doing its job in the simulator|^FAILS\./m.test(c.says))?.says ?? ""; return [...says.matchAll(/^(OK|Note|Careful|FAILS)\. ([^:]+): (.*)$/gm)].map(([, s, name, x]) => ({ id: name === "Doing its job in the simulator" ? "works" : name, group: /^You said/.test(name) ? "asked" : "rules", name, state: { OK: "ok", Note: "note", Careful: "warn", FAILS: "stop" }[s]!, says: x }));
}
