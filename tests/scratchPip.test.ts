// Scratch: the ready dog, put right by the bench itself, then run and its line made true again.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { READY } from "../src/bench/ready";
import { quick, strong, trial, worst } from "../src/bench/studio/checks";
import { build, measures, type Plan } from "../src/bench/studio/plan";
import { firmed } from "../src/bench/studio/prints";
import { trueLine } from "../src/bench/studio/studio";
import { tools } from "./machineKit";
it("pip", async () => {
  const { k, e } = await tools(), p = READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan, t0 = Date.now(), b = build(k, e, p), t1 = Date.now(), f = firmed(e, p, b), t2 = Date.now(); let plan = f ? { ...f.plan, log: [...p.log, ...f.did.map((d) => ({ who: "bench" as const, ...d }))] } : p; const now = build(k, e, plan), t3 = Date.now(), checks = [...quick(plan, now), ...strong(e, now)], t4 = Date.now(), run = trial(e, now), t5 = Date.now(); plan = { ...plan, blurb: trueLine(plan, now) };
  writeFileSync(process.env.OUT!, JSON.stringify({ ms: { build: t1 - t0, firm: t2 - t1, again: t3 - t2, checks: t4 - t3, run: t5 - t4 }, kg: [b.kg, now.kg], state: worst([...checks, run.check]), bad: checks.filter((c) => c.state === "stop" || c.state === "warn").map((c) => c.says), run: run.check.says, blurb: plan.blurb, minutes: measures(now).find((m) => m.id === "minutes")?.value, prints: plan.prints, notes: now.m.items.filter((i) => ["shin", "hip-block-a"].some((x) => i.type.startsWith(x))).map((i) => i.note).slice(0, 5), did: f?.did, plan }, null, 1));
}, 600000);
