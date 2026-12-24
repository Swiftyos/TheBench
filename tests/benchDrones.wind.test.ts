import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { DRONE } from "../src/bench/machine/families/drone";
import { droneGoal, heldTo, windOf } from "../src/bench/machine/families/goal";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { Engine } from "../src/bench/sim/engine";

// Somebody who asks for a drone for strong wind gets one designed for it, and it's flown to see.
let k: Kernel, e: Engine;
beforeAll(async () => {
  k = await loadKernel();
  e = await Engine.load(readFileSync(process.env.ENGINE ?? "src/bench/sim/engine.wasm"));
});
const made = (ask: string): Built => {
  const g = droneGoal(ask);
  return assemble(k, e, DRONE.build(settle(DRONE, Object.fromEntries(Object.entries(g).map(([id, x]) => [id, x.v])) as never), { color: "#888", accent: "#f60", label: "" }, e));
};
const STRONG = "Make me a camera drone that can fly in 50 knot winds";

describe("wind in somebody's own words", () => {
  it.each([
    ["50 knot winds", 25.7],
    ["winds of 60 mph", 26.8],
    ["gusts up to 20 m/s", 20],
    ["a 90 km/h wind", 25],
    ["force 8", 17.2],
    ["a gale", 17.2],
    ["strong winds", 13.9],
  ])("%s", (t, v) => {
    expect(windOf(t)!.v).toBeCloseTo(v, 1);
  });
  it.each(["a drone that flies at 20 m/s", "a racing drone that goes 100 mph", "a drone that lifts 5 kg", "a drone to look at wind turbines"])("%s: says nothing about wind", (t) => {
    expect(windOf(t)).toBeUndefined();
  });
  it("is a promise the design is checked against", () => {
    expect(heldTo(droneGoal(STRONG))).toContainEqual(expect.objectContaining({ id: "wind", op: ">=", value: 26 }));
  });
});
describe("a drone for strong wind", () => {
  it("holds still in 50 knots when it's flown, and says what that costs", () => {
    const b = made(STRONG),
      s = new Sim(e, b, "field", { seed: 1, weather: { wind: 6 } });
    expect(b.m.facts.find((f) => f.id === "wind")!.value).toBeGreaterThanOrEqual(26);
    expect(b.m.notes.map((n) => n.title).join("\n")).toMatch(/minutes in that wind[\s\S]*stay level/);
    s.run([{ do: "blow" }]);
    while (s.w.t < 400 && !s.broke && !/held still|Even 4/.test(s.doing)) s.go(0.05);
    expect(s.broke).toBeFalsy();
    expect(Number(s.doing.match(/held still in (\d+)/)?.[1])).toBeGreaterThanOrEqual(26);
  }, 300000);
  it("is an ordinary camera drone when nobody mentions wind", () => {
    const b = made("make me a camera drone");
    expect(b.m.facts.some((f) => f.id === "wind")).toBe(false);
    expect(b.links.reduce((a, l) => a + l.kg, 0)).toBeLessThan(0.4);
  });
  it("says so when it isn't made for it", () => {
    expect(made("a racing drone for 40 knot winds").m.notes.map((n) => n.title)).toContain("Not designed for 21 m/s of wind");
  });
});
