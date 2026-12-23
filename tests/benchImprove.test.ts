// The search for better versions: it must never offer something worse at what matters, broken, or different from what was asked for.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { improve, free, type Better } from "../src/bench/studio/improve";
import { build, knobs, measures, type Made, type Plan } from "../src/bench/studio/plan";
import { quick, strong, worst } from "../src/bench/studio/checks";
import { resized } from "../src/bench/studio/talk";
import { tools } from "./machineKit";

const plan = (sort: string, way: string, extras: string[], goals: [string, "more" | "less"][], more: Partial<Plan> = {}): Plan => ({ v: 1, ask: "a thing", name: "Thing", blurb: "", sort, way, extras, works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "THING" }, log: [], ...more, brief: { musts: [], loose: [], ...(more.brief ?? {}), goals: goals.map(([id, better]) => ({ id, better, label: id })) } }) as unknown as Plan;
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const now = (b: Made, id: string) => measures(b).find((m) => m.id === id)!.value;
const search = (p: Plan, o: Parameters<typeof improve>[4] = {}): [Better, Made] => { const made = build(k, e, p); return [improve(k, e, p, { made }, { wall: 60000, run: false, ...o }), made]; };

describe("searching for a better version", () => {
  it("finds a plane that flies much longer without costing much more", () => {
    const p = plan("aircraft", "plane", [], [["minutes", "more"]]), [r, was] = search(p, { tries: 60 }); expect(r.list.length).toBeGreaterThan(0); expect(r.tried).toBeGreaterThan(20);
    for (const v of r.list) { const b = build(k, e, v.plan); expect(now(b, "minutes")).toBeGreaterThan(now(was, "minutes") * 0.98); expect(now(b, "price")).toBeLessThan(now(was, "price") * 1.36); expect(worst([...quick(v.plan, b), ...strong(e, b)])).not.toBe("stop"); }
    expect(Math.max(...r.list.map((v) => now(build(k, e, v.plan), "minutes")))).toBeGreaterThan(now(was, "minutes") * 1.3);
  }, 120000);
  it("never offers a rover that runs for less when running time is what matters", () => {
    const p = plan("robot", "four wheels", ["camera"], [["minutes", "more"]]), [r, was] = search(p, { tries: 60 }); for (const v of r.list) expect(now(build(k, e, v.plan), "minutes")).toBeGreaterThan(now(was, "minutes") * 0.975);
  }, 120000);
  it("leaves alone whatever the person set, and what the thing is for", () => {
    const p = plan("aircraft", "drone", ["camera"], [["kg", "less"]], { tune: { prop: "5", payload: 300 }, locked: ["prop", "payload"] }), [r] = search(p, { tries: 24, wide: true }); expect(free(p).map((x) => x.key)).not.toContain("prop"); expect(free(p, true).map((x) => x.key)).not.toContain("payload"); for (const v of r.list) { expect(v.plan.tune.prop).toBe("5"); expect(v.plan.tune.payload).toBe(300); expect(v.plan.extras).toEqual(["camera"]); }
  }, 120000);
  it("still meets every number it was given", () => {
    const p = plan("robot", "four legs", [], [["price", "less"]]), first = build(k, e, p), tall = now(first, "tall"), held = { ...p, brief: { ...p.brief, musts: [{ id: "tall", label: "Height", op: ">=" as const, value: tall * 0.98, unit: "mm", words: "that tall" }] } }, [r] = search(held, { tries: 50 }); for (const v of r.list) expect(now(build(k, e, v.plan), "tall")).toBeGreaterThanOrEqual(tall * 0.979);
  }, 120000);
  it("gives the same answer twice", () => { const p = plan("robot", "two wheels", [], [["price", "less"]]), [a] = search(p, { tries: 40 }), [b] = search(p, { tries: 40 }); expect(b.list.map((v) => v.plan.tune)).toEqual(a.list.map((v) => v.plan.tune)); }, 120000);
  it("has nothing to do when everything is held", () => { const p = plan("robot", "two wheels", [], [["price", "less"]]), all = { ...p, locked: knobs(p).map((x) => x.key) }, [r] = search(all); expect(r.tried).toBe(0); expect(r.list).toEqual([]); });
});
describe("bigger and smaller", () => {
  it("moves to the next propeller, and never takes a rocket's height for its size", () => {
    expect(resized(knobs(plan("aircraft", "drone", [], [])), 1.35)).toEqual({ prop: "7" }); expect(resized(knobs(plan("aircraft", "drone", [], [])), 0.7)).toEqual({ prop: "3" }); const r = resized(knobs(plan("aircraft", "rocket", [], [])), 1.35); expect(r).not.toHaveProperty("height"); expect(r.tube).toBe("66");
  });
});
