// The camera plane that goes 100 km, and the small aircraft that somebody could make at home.
import { describe, expect, it } from "vitest";
import { type Draft, halfFor, hung } from "../src/bench/air/draft";
import { edgeOf, halfOf } from "../src/bench/air/holds";
import { craftGoal, missionFrom, worked } from "../src/bench/machine/families/craft";
import { build, type Plan, setOf, turn } from "../src/bench/studio/plan";
import { goals, real } from "./airGoals";
import type { RealAir } from "./airReal";
import { tools } from "./machineKit";

const blank = (ask: string): Plan => ({ v: 1, ask, name: "Test", blurb: "", sort: "aircraft", way: "aircraft", extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [] });

const CAMERA: RealAir = {
  name: "Camera plane",
  ask: "Make a camera drone that has wings so it can fly 100km and land vtol all on battery",
  kg: 2.04,
  layout: "lift-and-cruise",
  near: [0.8, 1.2],
  from: "nothing real: this holds it to the one the Bench worked out on 2026-12-24",
};
goals("small ones to make", [CAMERA, ...real("Striver", "DeltaQuad")]);

describe("the wing that gets checked", () => {
  it("weighs what its parts weigh, spar and all", { timeout: 300_000 }, async () => {
    const { k, e } = await tools(),
      words = "an electric vtol plane carrying 600 g for 115 km",
      p = turn(blank(words), Object.fromEntries(Object.entries(craftGoal(words)).map(([id, h]) => [id, h.v]))),
      d = worked(e, missionFrom(setOf(p))).small?.draft as Draft,
      [plan, made] = [halfFor(d), halfOf(build(k, e, p), d.wing, d.air.clAlpha, hung(d))].map((h) => ({ kg: h.slices.reduce((a, s) => a + s.m * s.dy, 0), at: edgeOf(h, 60).flutter }));
    // The spar was missed once, because its name had changed. A light wing on a heavy boom flutters far sooner.
    expect(made.kg / plan.kg).toBeGreaterThan(0.9);
    expect(made.kg / plan.kg).toBeLessThan(1.05);
    expect(made.at / plan.at).toBeGreaterThan(0.92);
    expect(made.at / plan.at).toBeLessThan(1.08);
  });
});

describe("the finished plane", () => {
  it.each(["an electric plane with a camera that films for 2 hours, thrown by hand", "a mapping plane that flies 60 km on battery", CAMERA.ask])("passes the flight and strength checks its plan passed: %s", { timeout: 300_000 }, async (words) => {
    const { k, e } = await tools(),
      p = turn(blank(words), Object.fromEntries(Object.entries(craftGoal(words)).map(([id, h]) => [id, h.v]))),
      d = worked(e, missionFrom(setOf(p))).small?.draft as Draft,
      b = build(k, e, p);
    expect((b.m.finds?.(b, e) ?? []).filter((f) => !f.ok).map((f) => `${f.name}: ${f.says}`)).toEqual([]);
    // A nose drafted heavier than it is puts the balance point in the wrong place, and the whole plane comes out too big.
    expect(b.kg / d.kg).toBeGreaterThan(0.94);
    expect(b.kg / d.kg).toBeLessThan(1.04);
  });
});
