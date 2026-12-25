// Every way of getting about on the ground, with every part that can go on it: does the wiring hold up on the board checker?
import { describe, expect, it } from "vitest";
import { faults, robot, tools } from "./machineKit";
import { SORTS, type Extra } from "../src/bench/machine/blocks/interview";

await tools(); const ways = Object.keys(SORTS.robot.ways), all = SORTS.robot.extras as Extra[], legs = (w: string) => /legs/.test(w);
describe("bare", () => { for (const w of ways) it(w, () => expect(faults(robot(w, []))).toEqual([]), 60000); });
describe("one part at a time", () => { all.forEach((x, i) => { const w = ways[i % ways.length]; it(`${w}, ${x}`, () => expect(faults(robot(w, [x]))).toEqual([]), 60000); }); });
describe("loaded up", () => {
  const sets: [string, Extra[]][] = [["two wheels", ["brush", "mop", "map", "bump", "speaker", "microphone"]], ["two wheels", ["arm", "camera", "ai", "speaker", "microphone", "face"]], ["four wheels", ["mower", "gps", "camera", "solar"]], ["four wheels", ["arm", "camera", "gps", "ai", "lights", "remote"]], ["tracks", ["arm", "camera", "lights", "speaker", "remote", "gps"]], ["two legs", ["camera", "ai", "speaker", "microphone", "face", "lights"]], ["four legs", ["tray", "camera", "map", "gps", "speaker"]], ["six legs", ["tray", "camera", "lights", "tail"]], ["balance", ["tray", "camera", "speaker"]]];
  for (const [w, x] of sets) it(`${w} with ${x.join(", ")}`, () => expect(faults(robot(w, x))).toEqual([]), 60000);
});
describe("other sizes", () => { const sets: [string, Record<string, number | string | boolean>][] = [["two wheels", { "wheels.size": 160, "wheels.speed": 1.5 }], ["four wheels", { "body.long": 600, "body.wide": 400, "wheels.size": 200, load: 15 }], ["tracks", { "body.long": 480, load: 6 }], ["two legs", { "legs.tall": 260 }], ["two legs", { "legs.servo": "hobby" }], ["four legs", { "legs.servo": "hobby" }], ["four legs", { "legs.tall": 260, load: 3 }], ["six legs", { "legs.servo": "hobby" }]]; for (const [w, t] of sets) it(`${w} ${JSON.stringify(t)}`, () => expect(faults(robot(w, legs(w) ? [] : ["camera"], t))).toEqual([]), 60000); });
