// The fix button: what it says it has put right has to be right.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { autofix, issuesOf } from "../src/bench/studio/autofix";
import { decodePlan, encodePlan } from "../src/bench/studio/keep";
import { build, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const plan = (way: string): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
const caseOf = (p: Plan) => ({ k, e, plan: p, made: build(k, e, p) });

describe("a bolt with no hole", () => {
  it.each(["slotply", "gardenseat"])(
    "gets one in a %s, and nothing else goes wrong",
    async (way) => {
      const was = caseOf(plan(way)),
        had = issuesOf(was);
      expect(had.some((i) => i.id.startsWith("fit-no-hole"))).toBe(true);
      const r = await autofix(was),
        then = issuesOf(caseOf(r.plan));
      expect(r.did.length).toBeGreaterThan(0);
      expect(then.filter((i) => i.id.startsWith("fit-no-hole")).map((i) => i.says)).toEqual([]);
      // One hole through every part can put several issues right at once, and nothing that wasn't there before may turn up.
      expect(then.length).toBeLessThanOrEqual(had.length - r.did.length);
      expect(then.filter((i) => !had.some((h) => h.key === i.key)).map((i) => i.says)).toEqual([]);
      // The hole is really cut: there's less of the part than before.
      const kg = (b: typeof was.made, type: string) => b.bulk[b.m.items.findIndex((x) => x.type === type)].kg,
        on = r.plan.reshape![0].on;
      expect(kg(r.made, on)).toBeLessThan(kg(was.made, on));
      // It's kept in a link, so whoever opens it gets the holes too.
      expect(decodePlan(encodePlan(r.plan))?.reshape).toEqual(r.plan.reshape);
    },
    240000,
  );
});
