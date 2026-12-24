// What the Bench reads in a goal for a drone, before it builds anything: the kind of frame, how many motors, and what it carries.
import { describe, expect, it } from "vitest";
import { heard, said } from "../src/bench/machine/blocks/interview";
import { settle } from "../src/bench/machine/family";
import { DRONE } from "../src/bench/machine/families/drone";
import { droneGoal } from "../src/bench/machine/families/goal";
import { knobs, type Plan } from "../src/bench/studio/plan";
import { weigh } from "../src/bench/studio/route";
import { truthsOf, untrue } from "../src/bench/studio/talk";
import { CAMERA, POCKET, WORK } from "./droneGoals";
const read = (ask: string) => settle(DRONE, { camera: true, ...Object.fromEntries(Object.entries(droneGoal(ask)).map(([k, x]) => [k, x.v])) }) as Record<string, unknown>;

describe("a goal gives the right kind of drone", () => {
  it.each([...POCKET, ...CAMERA, ...WORK].map((r) => [r.name, r] as const))("%s", (_, r) => { expect(said(r.ask).sort).toBe("aircraft"); expect(read(r.ask)).toMatchObject({ frame: r.frame, rotors: r.rotors }); });
  it.each([
    ["a drone", "flat-plate"], ["a fast FPV racing drone", "flat-plate"], ["a drone with six propellers", "flat-plate"], ["a drone that films my farm", "folding"], ["make me a camera drone", "folding"], ["an fpv camera drone", "flat-plate"], ["a racing drone with a camera", "flat-plate"],
    ["a drone to cover farmland faster", "big-arms"], ["a farm drone that maps my fields", "folding"], ["a drone with 16 inch propellers", "tube-arms"], ["a drone that lifts 100 kg", "big-arms"],
  ])("%s: %s", (ask, frame) => { expect(read(ask).frame).toBe(frame); });
});
describe("more load means bigger propellers and another way of building it, not just more motors", () => {
  const kg = [0.5, 3, 10, 30, 70, 100], sets = kg.map((x) => read(`a drone that carries a ${x} kg load`)), inches = sets.map((s) => Number(s.prop)), motors = sets.map((s) => eval(String(s.rotors).replace("x", "*")) as number);
  it("grows the propellers", () => { inches.forEach((d, i) => { if (i) expect(d, `${kg[i]} kg`).toBeGreaterThanOrEqual(inches[i - 1]); }); expect(inches.at(-1)! / inches[0]).toBeGreaterThan(6); });
  it("never goes past eight motors", () => { for (const n of motors) expect(n).toBeLessThanOrEqual(8); });
  it("changes the frame on the way", () => { expect(new Set(sets.map((s) => s.frame)).size).toBeGreaterThanOrEqual(3); });
});
describe("a dock is not a drone", () => {
  const what = (ask: string, thing: string) => weigh(ask, { thing, how: "machine" as never, works: "The lid opens, the drone takes off, comes back, lands and charges." }).sure?.way;
  it.each([["a drone in a box that runs remotely around the clock, for public safety and infrastructure", "drone in a box"], ["a drone in a box that runs remotely around the clock, for public safety and infrastructure", "drone"], ["a drone in a box for my building site", "autonomous surveillance drone"], ["a drone dock", "drone dock"], ["a drone dock", "drone"], ["a dock for my drone", "drone"], ["a landing pad that charges my drone", "drone charging pad"]])("%s", (ask, thing) => { expect(said(ask).sort).toBeUndefined(); expect(what(ask, thing)).toBe("dronedock"); });
  it.each([["a drone that flies back to its dock", "drone"], ["a delivery drone", "delivery drone"], ["a drone that inspects a site", "inspection drone"]])("%s", (ask, thing) => { expect(said(ask).sort).toBe("aircraft"); expect(what(ask, thing)).toBe("drone"); });
});
it("doesn't take round the clock for a clock", () => { expect(heard("a drone in a box that runs round the clock")).not.toContain("clock"); expect(heard("a box that runs around the clock")).not.toContain("clock"); expect(heard("a clock for my desk")).toContain("clock"); });
describe("what's said about a drone is true of that drone", () => {
  const says = (frame: string) => { const p = { sort: "aircraft", way: "drone", tune: { frame }, extras: [], locked: [], look: {}, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan; return untrue("A small drone that folds away.", p, truthsOf(p, knobs(p), [], [])); };
  it("only calls it folding when its arms fold", () => { expect(says("folding")).toBeNull(); expect(says("flat-plate")).toBe("folds"); });
});
