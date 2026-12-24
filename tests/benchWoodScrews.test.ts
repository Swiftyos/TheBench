// Screws and nails that cut their own way into wood need no pocket drawn for them. A bolt still needs its hole.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { fits } from "../src/bench/lab/stack";
import { threadOf } from "../src/bench/lab/stack/shapes";
import type { Item } from "../src/bench/machine/model";
import type { Engine } from "../src/bench/sim/engine";
import { build, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const plan = (way: string): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
/** What won't go together in a ready-made thing at its usual settings. */
const stuck = (way: string) =>
  fits(build(k, e, plan(way)))
    .filter((f) => !f.ok && f.says.startsWith("Won't go"))
    .map((f) => f.says);

describe("screws for wood", () => {
  it("knows one by whatever it's called", () => {
    const of = (type: string, name: string) => threadOf({ type, name } as Item);
    for (const [type, name, d] of [
      ["screw-4x50", "4 × 50 mm wood screw, stainless", 4],
      ["wood-screw-3.5x16", "3.5 × 16 mm wood screw", 3.5],
      ["screw-wall-4x50", "Wood screw, 4 × 50 mm", 4],
      ["screw-round", "Round-head screw, 3.5 × 44 mm, with a rubber washer", 3.5],
    ] as const)
      expect(of(type, name), type).toEqual({ d, wood: true });
    expect(of("screw-m3x10", "M3 × 10 mm screw")).toEqual({ d: 3, wood: false });
    expect(of("pin-6x105", "Steel pin, 6 × 105 mm")).toEqual({ d: 0, wood: false });
  });
  it.each(["rack", "hook", "frame", "mechanism", "launcher", "percussion", "benchhelper", "airrocket"])(
    "doesn't ask for a pocket round the ones in a %s",
    (way) => {
      expect(stuck(way)).toEqual([]);
    },
    60000,
  );
  it("still says so when a bolt has no hole to go through", () => {
    expect(stuck("gardenseat").join(" ")).toMatch(/coach bolt is drawn through 38\.0 mm of solid/);
  }, 60000);
});
