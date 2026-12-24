// Runs every idea through a real model. BENCH_URL=http://127.0.0.1:9942/v1 BENCH_RESULTS=out.json pnpm exec vitest run tests/benchIdeas.live.test.ts
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { design } from "../src/bench/design";
import { describeRule } from "../src/bench/spec";
import { LocalModelClient } from "../src/lib/localModel";
import { FRESH_IDEAS, IDEAS, MUST, type Reach } from "./benchIdeas";
import { unsound } from "./benchRefine";

it.skipIf(!process.env.BENCH_URL)("runs 50+ project ideas", async () => {
  const baseUrl = process.env.BENCH_URL!, model = (await (await fetch(baseUrl + "/models")).json()).data[0].id;
  const client = new LocalModelClient();
  await client.load("api", false, {}, { baseUrl, model, disableThinking: true });
  const out: unknown[] = [], only = new RegExp(process.env.BENCH_ONLY ?? "", "i"), ideas: [string, Reach, RegExp?][] = process.env.BENCH_SET === "fresh" ? FRESH_IDEAS : IDEAS.map(([a, r]) => [a, r, MUST[a]]), queue = ideas.filter(([a]) => only.test(a)).map((x, i) => [i, ...x] as const);
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { for (let job; (job = queue.shift()); ) {
    const [i, ask, want, must] = job;
    try { const d = await design(client, ask), text = d.spec ? [...d.spec.rules.map(describeRule), `shows ${d.spec.screen}`].join("; ") : ""; out[i] = { ask, unsound: d.spec ? unsound(d.spec) : [], job: must && must.test(text) && d.spec!.parts.length <= 4, want, said: d.reach, missing: d.missing, name: d.spec?.name, parts: d.spec?.parts.join(" "), rules: d.spec?.rules.map(describeRule), note: d.note }; }
    catch (e) { out[i] = { ask, want, error: String(e) }; }
  } }));
  client.stop();
  writeFileSync(process.env.BENCH_RESULTS!, JSON.stringify(out, null, 1));
}, 600_000);
