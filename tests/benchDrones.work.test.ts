// Types in the goals of DJI's farm and cargo drones and checks that the Bench comes back with that kind of drone, at about the real weight, passing every check. OUT=file writes down what it made. Also that their big plates can be cut from sheet a shop sells.
import { expect, it } from "vitest";
import { FAMILIES } from "../src/bench/machine";
import { papersOf } from "../src/bench/machine/papers";
import { group, WORK } from "./droneGoals";
import { make, tools } from "./machineKit";
group("farm and cargo drones from the primer", WORK);
it.each([["34", "4"], ["43", "4x2"], ["48", "4x2"], ["56", "4x2"], ["63", "4"]])("cuts the plates of a %s inch drone from sheet a shop sells", async (prop, rotors) => {
  const { k, e } = await tools(), b = make(FAMILIES.drone, { ...FAMILIES.drone.ready[0].set, frame: "big-arms", prop, rotors, kit: "spray-tank", payload: 30000 } as never), l = papersOf(b, { kernel: k, engine: e, ask: "a farm drone" }).cutting().map((q) => q.draw());
  expect(l.length).toBeGreaterThan(0); expect(l.filter((d) => /bigger than any stock/.test(d.svg)).map((d) => d.title)).toEqual([]);
}, 180000);
