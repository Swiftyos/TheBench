// Scores change requests on a real model. BENCH_URL=http://127.0.0.1:9942/v1 BENCH_RESULTS=out.json BENCH_SET=tuned|held-out|fresh|chains pnpm exec vitest run tests/benchRefine.live.test.ts
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { refine } from "../src/bench/refine";
import { describeRule, type Spec } from "../src/bench/spec";
import { LocalModelClient } from "../src/lib/localModel";
import { BASES, CHAINS, damage, FRESH, HELD_OUT, TUNED, unsound } from "./benchRefine";

it.skipIf(!process.env.BENCH_URL)("makes the change that was asked for, and only that", async () => {
  const baseUrl = process.env.BENCH_URL!, model = (await (await fetch(baseUrl + "/models")).json()).data[0].id, client = new LocalModelClient();
  await client.load("api", false, {}, { baseUrl, model, disableThinking: true });
  const set = process.env.BENCH_SET ?? "tuned", out: any[] = [], only = new RegExp(process.env.BENCH_ONLY ?? "", "i");
  const pool = async <T,>(jobs: T[], run: (job: T, i: number) => Promise<void>) => { let n = 0; await Promise.all([1, 2, 3, 4].map(async () => { for (let i; (i = n++) < jobs.length; ) await run(jobs[i], i); })); };
  if (set === "chains") await pool(CHAINS, async (c, i) => {
    let s: Spec = BASES[c.on]; const steps: string[] = [];
    for (const ask of c.asks) { const r = await refine(client, ask, s); if (r.spec) s = r.spec; steps.push(`${ask} -> ${r.changes.map((x) => `${x.was ?? "+"} => ${x.now ?? "gone"}`).join(" | ") || "nothing"}${r.note ? ` (${r.note})` : ""}`); }
    const lost = c.want.filter(([, w]) => !w(s)).map(([n]) => n);
    out[i] = { on: c.on, ask: c.asks.join(" / "), did: !lost.length, lost, kept: true, damage: [], unsound: unsound(s, BASES[c.on]), steps };
  }); else await pool(({ "held-out": HELD_OUT, fresh: FRESH }[set] ?? TUNED).filter((a) => only.test(a.ask)), async (a, i) => {
    const before = BASES[a.on], start = performance.now(); let r; try { r = await refine(client, a.ask, before); } catch (e) { out[i] = { ...a, error: String(e) }; return; }
    const after = r.spec ?? before, hurt = damage(before, after, a.free);
    out[i] = { on: a.on, ask: a.ask, did: a.want ? !!r.spec && a.want(after) : !r.changes.length && !!r.note, kept: !hurt.length, damage: hurt, unsound: unsound(after, before), by: r.by, note: r.note, seconds: +((performance.now() - start) / 1000).toFixed(1), changes: r.changes, rules: after.rules.map(describeRule) };
  });
  client.stop();
  writeFileSync(process.env.BENCH_RESULTS!, JSON.stringify(out, null, 1));
}, 600_000);
