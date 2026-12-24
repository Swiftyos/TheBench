// The ready-made projects on the front page, built again from the file and put through every check and the simulator. If somebody changes a part or a rule and one of these no longer passes, it shows here first.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { READY } from "../src/bench/ready";
import { quick, strong, trial } from "../src/bench/studio/checks";
import { settleChip, type ChipPlan } from "../src/bench/studio/chips";
import { sanitizeChip, sanitizePlan } from "../src/bench/studio/keep";
import { build, knobs, measures, type Plan } from "../src/bench/studio/plan";
import { truthsOf, untrue } from "../src/bench/studio/talk";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const isChip = (p: Plan | ChipPlan): p is ChipPlan => "chip" in p, bad = (l: { state: string; name: string; says: string }[]) => l.filter((c) => c.state === "stop" || c.state === "warn").map((c) => `${c.name}: ${c.says}`);
describe("ready-made projects", () => {
  it("are plain data the page can fetch in a moment, each made by a model and saying so", () => {
    const src = readFileSync("src/bench/ready.ts", "utf8"); expect(src.match(/^import (?!type )/m)).toBeNull(); expect(new Set(READY.map((r) => r.id)).size).toBe(READY.length);
    for (const { id, plan } of READY) { expect(id).toMatch(/^ready:[a-z-]+$/); expect(plan.by, id).toMatch(/nanbeige/i); expect(plan.log.some((l) => l.who === "model"), id).toBe(true); expect(plan.name && plan.blurb && plan.ask, id).toBeTruthy(); }
  });
  it.each(READY.map((r) => [r.id, r.plan] as const))("%s opens as it was saved", (_, plan) => { if (isChip(plan)) expect(sanitizeChip(structuredClone(plan))?.set).toEqual(plan.set); else { const p = sanitizePlan(structuredClone(plan)); expect(p).toMatchObject({ sort: plan.sort, way: plan.way, extras: plan.extras, tune: plan.tune, name: plan.name, blurb: plan.blurb }); } });
  it.each(READY.map((r) => [r.id, r.plan] as const))("%s still passes every check and works in the simulator", async (_, plan) => {
    if (isChip(plan)) { let last; for await (const ev of settleChip({ mind: { name: "nobody", ask: async () => { throw new Error("It shouldn't need to ask anything"); } } }, plan)) last = ev; expect(last?.kind).toBe("done"); if (last?.kind === "done") { expect(bad(last.checks)).toEqual([]); expect(last.plan.set).toEqual(plan.set); } return; }
    const b = build(k, e, plan), ms = measures(b), first = [...quick(plan, b, ms), ...strong(e, b)]; expect(bad(first)).toEqual([]); const run = trial(e, b).check; expect(run.state, run.says).toBe("ok"); expect(untrue(plan.blurb, plan, truthsOf(plan, knobs(plan), ms, first.filter((c) => c.state === "note").map((c) => c.name)))).toBeNull();
  }, 240000);
});
