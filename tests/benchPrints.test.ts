// Printed parts made stronger by more walls and filling: the note, the weight and the drawing all have to say the same, on the left and on the right.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { part, tested } from "../src/bench/lab/strength";
import { asked, insideOf, pairOf, reprint } from "../src/bench/machine/inside";
import { READY } from "../src/bench/ready";
import type { Engine } from "../src/bench/sim/engine";
import { samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { firmed, firmer, printed } from "../src/bench/studio/prints";
import { strong } from "../src/bench/studio/checks";
import { tools } from "./machineKit";

describe("what a note asks for", () => {
  it.each(["Print it with 5 walls and 50% infill.", "Print it with 6 walls, solid, as the whole leg hangs from it", "Print it solid.", "Print it standing up, 3 walls and 40% infill", "Print it on its side", "", undefined])("can be made stronger: %s", (n) => {
    for (const [w, f] of [[4, 0.35], [5, 0.5], [6, 1]] as const) { const q = asked(reprint(n, w, f)); expect(q.walls).toBe(w); expect(q.fill).toBeCloseTo(f, 6); if (n) expect(q.lay).toEqual(asked(n).lay); }
  });
  it("knows a left part and a right part as one kind", () => { expect(pairOf("hip-block-b")).toBe("hip-block"); expect(pairOf("foot-l")).toBe("foot"); expect(pairOf("shin-l-64")).toBe("shin"); expect(pairOf("shin-137")).toBe("shin"); expect(pairOf("hip-top")).toBe("hip-top"); expect(pairOf("lid")).toBe("lid"); });
});

describe("a dog whose legs are printed too thin", () => {
  let k: Kernel, e: Engine, thin: Plan, b: Made;
  beforeAll(async () => { ({ k, e } = await tools()); const p = READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan; thin = printed(printed(p, "shin", 2, 0.15), "hip-block", 3, 0.3); b = build(k, e, thin); }, 120000);
  it("prints both sides alike, and weighs less for it", () => { const inside = (m: Made, t: RegExp) => new Set(m.m.items.filter((x) => t.test(x.type)).map((x) => JSON.stringify(insideOf(x)))); expect(b.m.items.filter((x) => /^hip-block-[ab]$/.test(x.type)).length).toBe(4); expect(inside(b, /^hip-block/).size).toBe(1); expect(b.kg).toBeLessThan(build(k, e, READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan).kg); }, 60000);
  it("is found out, and put right with nothing but plastic", () => {
    expect(strong(e, b).some((c) => c.group === "strength" && c.state !== "ok")).toBe(true); const f = firmed(e, thin, b)!; expect(f).not.toBeNull(); expect(f.did.length).toBeGreaterThan(0); expect(f.plan.look).toEqual(thin.look); expect(f.plan.tune).toEqual(thin.tune);
    const now = build(k, e, f.plan); for (const g of tested(e, now)) expect(g.margin, g.item.name).toBeGreaterThan(1); expect(strong(e, now).filter((c) => c.group === "strength" && c.state !== "ok").map((c) => c.says)).toEqual([]); expect(firmed(e, f.plan, now)).toBeNull();
  }, 120000);
  it("is offered as one change from the finding itself", () => { const bad = b.m.tests.flatMap((t) => (t.kind === "block" ? [part(e, b, t)] : [])).find((x) => !x.ok)!; expect(bad?.fixes?.length).toBe(1); const f = firmer(thin, bad)!; expect(f.cures).toBe(true); expect(f.says).toMatch(/^Print the .+ (?:solid|with) /); expect(f.costs).toEqual([]); expect(samePlan(f.plan, thin)).toBe(false); }, 120000);
  it("stays with the design when it's saved or sent", () => { const back = sanitizePlan(JSON.parse(JSON.stringify(thin)))!; expect(back.prints).toEqual(thin.prints); expect(samePlan(back, thin)).toBe(true); expect(sanitizePlan({ ...JSON.parse(JSON.stringify(thin)), prints: { shin: [900, 7], "<b>": [3, 0.4], lid: "x" } })!.prints).toEqual({ shin: [12, 1] }); });
});
