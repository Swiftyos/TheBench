// Asks a real model what each of many projects is and which recipe makes it, and keeps every answer. For seeing what's missing, and for comparing models.
// BENCH_URL=http://127.0.0.1:9942/v1 LIST=projects.json OUT=answers.json [MODEL=name] [LANES=4] [WHICH=1] [MOST=100] pnpm exec vitest run tests/benchAsk.live.test.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { extractJson } from "../src/bench/design";
import { askRight, askWhat, askWhich, likely, NONE, readWhat, type What } from "../src/bench/things/ask";
import { thingOf } from "../src/bench/things";
import { LocalModelClient } from "../src/lib/localModel";
type Project = { id: number; name: string; sum?: string }; type Answer = { id: number; ask: string; what?: What | null; near?: string[]; pick?: string; because?: string; right?: string; ms?: number };
/** The name and the first sentence about it, which is about what somebody would type. */
export const askOf = (p: Project) => { const first = (p.sum ?? "").replace(/\s+/g, " ").trim().match(/^.*?[.!?](?=\s|$)/)?.[0] ?? (p.sum ?? "").trim(); return `${p.name}${first ? `${/[.!?]$/.test(p.name) ? "" : "."} ${first}` : ""}`.slice(0, 200).trim(); };
const env = process.env;
it.skipIf(!env.BENCH_URL || !env.LIST)("what is it, and which recipe makes it", async () => {
  const list = (JSON.parse(readFileSync(env.LIST!, "utf8")) as Project[]).slice(0, Number(env.MOST ?? 1e9)), c = new LocalModelClient(), base = env.BENCH_URL!, model = env.MODEL ?? ((await (await fetch(base + "/models")).json()).data[0].id as string); await c.load("api", false, {}, { baseUrl: base, model, disableThinking: true });
  const done: Answer[] = existsSync(env.OUT!) ? JSON.parse(readFileSync(env.OUT!, "utf8")) : [], have = new Map(done.map((a) => [a.id, a])), queue = list.filter((p) => { const a = have.get(p.id); return !a || (env.WHICH && a.what && a.pick === undefined); }), out = new Map(have); let n = 0;
  const ask = async (q: { messages: { role: "system" | "user" | "assistant"; content: string }[]; schema: object }) => extractJson(await c.stream("generate", q.messages, { maxNewTokens: 220, schema: q.schema })) as Record<string, unknown>;
  await Promise.all(Array.from({ length: Number(env.LANES ?? 4) }, async () => { for (let p; (p = queue.shift()); ) { const words = askOf(p), t = Date.now(), a: Answer = { ...(out.get(p.id) ?? { id: p.id, ask: words }) }; try {
    a.what ??= readWhat(await ask(askWhat(words))); if (env.WHICH && a.what && a.what.how !== "skill") { const how = a.what.how, near = likely(words, a.what).map((x) => x.t).filter((t) => !["gadget", "machine"].includes(how) || t.how.includes(how)); a.near = near.map((x) => x.id); if (near.length) { const r = await ask(askWhich(words, a.what, near)); a.pick = String(r.pick); a.because = String(r.because ?? ""); const y = thingOf(a.pick); if (y) a.right = String((await ask(askRight(words, `${y.name.toLowerCase()}: ${y.what}`))).pick); } else a.pick = NONE; } a.ms = (a.ms ?? 0) + Date.now() - t;
  } catch (x) { a.because = "failed: " + String(x).slice(0, 120); } out.set(p.id, a); if (++n % 20 === 0) writeFileSync(env.OUT!, JSON.stringify([...out.values()])); } }));
  writeFileSync(env.OUT!, JSON.stringify([...out.values()]));
}, 7_200_000);
