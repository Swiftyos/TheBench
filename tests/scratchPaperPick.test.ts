// Scratch: asks "which of these?" again for asks already named, with some recipes renamed or reworded in memory only, and keeps the word scores beside the model's pick.
import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { extractJson } from "../src/bench/design";
import { askWhat, askWhich, likely, readWhat, type What } from "../src/bench/things/ask";
import { THINGS } from "../src/bench/things";
import { LocalModelClient } from "../src/lib/localModel";
const env = process.env, S = "/private/tmp/claude-501/s/599461065596/scratchpad/paper/";
it.skipIf(!env.BENCH_URL || !env.LIST)("which", async () => {
  const set = JSON.parse(env.SET ?? "{}") as Record<string, { id?: string; what?: string; like?: string }>; for (const t of THINGS) { const c = set[t.id]; if (c) Object.assign(t, c); }
  const want = JSON.parse(readFileSync(S + env.LIST + "-want.json", "utf8")) as Record<string, string | string[]>, list = JSON.parse(readFileSync(S + env.LIST + ".json", "utf8")) as { id: number; name: string }[]; let known: { id: number; what?: What }[] = []; try { known = JSON.parse(readFileSync(S + env.LIST + "-out.json", "utf8")); } catch { /* none yet */ }
  const c = new LocalModelClient(), base = env.BENCH_URL!, model = (await (await fetch(base + "/models")).json()).data[0].id as string; await c.load("api", false, {}, { baseUrl: base, model, disableThinking: true });
  const ask = async (q: { messages: { role: "system" | "user" | "assistant"; content: string }[]; schema: object }) => extractJson(await c.stream("generate", q.messages, { maxNewTokens: 220, schema: q.schema })) as Record<string, unknown>, queue = [...list], all: object[] = [], out: string[] = []; let ok = 0, near0 = 0;
  await Promise.all([0, 1].map(async () => { for (let p; (p = queue.shift()); ) { const w = known.find((k) => k.id === p!.id)?.what ?? readWhat(await ask(askWhat(p.name))); if (!w) { out.push(`?? ${p.name}`); continue; } if (!known.some((k) => k.id === p!.id)) known.push({ id: p.id, what: w });
    const scored = likely(p.name, w, Number(env.MOST ?? 10)).filter((x) => !["gadget", "machine"].includes(w.how) || x.t.how.includes(w.how)), near = scored.map((x) => x.t), q = askWhich(p.name, w, near); if (env.SAY) q.messages[0].content = q.messages[0].content.replace("Which one makes that thing?", env.SAY); const r = near.length ? await ask(q) : { pick: "none", because: "nothing near" }, good = ([want[p.id]].flat() as string[]).map((x) => set[x]?.id ?? x); near0 += +good.some((g) => near.some((n) => n.id === g));
    all.push({ name: p.name, want: good, near: scored.map((x) => [x.t.id, Math.round(x.score * 100) / 100]), pick: r.pick }); if (good.includes(String(r.pick))) ok++; else out.push(`NO ${p.name} | ${w.thing} / ${w.how} | near ${near.slice(0, 6).map((n) => n.id)} | pick ${r.pick} (want ${good}) ${String(r.because).slice(0, 130)}`); } }));
  writeFileSync(S + env.LIST + "-out.json", JSON.stringify(known)); writeFileSync(S + (env.TO ?? "which") + ".json", JSON.stringify(all)); writeFileSync(S + (env.TO ?? "which") + ".txt", [`${ok} of ${list.length} right; ${near0} had it among the ten offered`, ...out.sort()].join("\n") + "\n");
}, 3_600_000);
