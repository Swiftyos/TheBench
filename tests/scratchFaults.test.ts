// Scratch: which changes by hand give a machine a fault the quick studies find, and what the fix finder offers for it.
import { it } from "vitest";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { READY } from "../src/bench/ready";
import { build, knobs, turn, type Plan } from "../src/bench/studio/plan";
import { studies, study } from "../src/bench/studio/study";
import { mend } from "../src/bench/studio/work";
import { loadKernel } from "../src/bench/geometry";
import { Engine } from "../src/bench/sim/engine";
const OUT = process.env.OUT!, WALL = Number(process.env.WALL ?? 100000);
it.skipIf(!process.env.OUT)("lists them", async () => {
  writeFileSync(OUT, ""); const t0 = Date.now(), say = (s: string) => appendFileSync(OUT, `${((Date.now() - t0) / 1000).toFixed(0)}s ${s}\n`);
  const k = await loadKernel(), e = await Engine.load(readFileSync("src/bench/sim/engine.wasm")), jobs = JSON.parse(process.env.JOBS!) as { id: string; set: Record<string, string | number> }[];
  for (const j of jobs) { if (Date.now() - t0 > WALL) return say("out of time"); const base = READY.find((r) => r.id === j.id)!.plan as Plan, p = turn(base, j.set); try { const made = build(k, e, p); for (const s of studies(made).filter((x) => !x.advice && x.takes <= 6)) { const bad = study(e, made, s.id, () => {}, k).findings.filter((f) => !f.ok); for (const f of bad) { say(`${j.id} ${JSON.stringify(j.set)} ${s.id}: ${f.name}: ${f.says}`); if (process.env.MEND) for (const x of await mend({ kernel: k, e }, p, made, s.id, f.id, () => {}, { wall: 30000 })) say(`   ${x.cures ? "CURES" : "helps"} ${x.key} -> ${x.to}${x.looks ? " LOOKS " + x.looks : ""}: ${x.gives}`); } } say(`${j.id} ${JSON.stringify(j.set)} done`); } catch (x) { say(`${j.id} ${JSON.stringify(j.set)} FAILED ${(x as Error).message}`); } }
}, 900000);
