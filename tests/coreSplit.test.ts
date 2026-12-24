// How a sawn stick is judged round its holes: whether it splits along its grain or breaks across it. Three pins in a row hold a stick, and the middle one is pushed. Every sum here can be done with a calculator, and the ones for the engine itself are in engine/tests/feel.rs.
import { beforeAll, expect, it } from "vitest";
import type { Ask, Case, Gear, Hold, Made, Workshop } from "../src/bench/core/types";
import { one } from "../src/bench/core/ways/stick";
import { START } from "../src/bench/materials/tools";
import type { Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let g: Gear;
beforeAll(async () => {
  g = await tools();
});
const SHOP: Workshop = { tools: [...START], hour: 15 },
  O: Vec = [0, 0, 0],
  still: Case["own"] = { g: O, spin: O, spinup: O, about: O };
/** Three 8 mm pins, 100 mm from one to the next. The middle one is pushed sideways with so many newtons, and the outer two push back with half of that each. */
const lever = (n: number, long = false): Ask => ({
  id: "arm",
  name: "Arm",
  holds: ["left", "middle", "right"].map((id, i): Hold => ({ id: `${id}.pin`, kind: "pin", is: { d: 8, long: 18 }, at: [i * 100, 0, 0], out: [0, 0, 1], up: [0, 1, 0], thing: id, port: "pin", free: ["turns"] })),
  cases: [{ says: "it lifts", on: [-n / 2, n, -n / 2].map((f, hold) => ({ hold, f: [0, f, 0], m: O })), own: still, times: 1000, from: "run", ...(long ? { long } : {}) }],
  still: [],
  keep: [],
  gram: 0.02,
  warm: 23,
  wet: false,
});
/** What the cubes say of a stick of planed pine this wide and thick: how much of what it may bear is used, and in what words. */
const says = (w: number, t: number, a: Ask) => {
  const m = one(a, SHOP, g, (s) => s.w === w && s.t === t, ["pine"]) as Made | { no: { no: string } };
  if (!("proof" in m)) throw new Error(m.no.no);
  const f = m.proof.find((p) => p.id === "arm-solid")!;
  console.log(`${w} × ${t}: ${f.says} ${f.how}`);
  return { made: m, share: f.value / f.limit, says: f.says };
};
const near = (got: number, want: number, off: number) => expect(Math.abs(got / want - 1), `${got} against ${want} by hand`).toBeLessThan(off);
/** What the list lets pine bear, MPa, for a push that's over soon: pulled across its grain, 0.4 × 0.4103, and bent along it, knots and all. */
const ACROSS = 0.1641,
  ALONG = 3.444;

it("breaks a stick across its grain by how hard what's left beside a hole is bent", () => {
  // 100 N in the middle of 200 mm would bend it by 5,000 N·mm. The wood in front of the pin takes that push, out to 8 mm on either side, 3.7 mm off the middle on average, and that takes a 27th off: 4,815. A stick 28 deep and 18 thick with an 8 mm hole through its middle has (28³ - 8³) × 18 / 12 / 14 = 2,297 mm³ against it: 2.096 MPa, or 61% of what it may bear.
  const r = says(28, 18, lever(100));
  expect(r.says).toContain("before it breaks across its grain");
  near(r.share, 4815 / 2297 / ALONG, 0.02);
  near(says(28, 18, lever(50)).share, r.share / 2, 0.01);
});
it("counts a pull along the grain for what pulled wood stands, which is about half of what it stands bent", () => {
  // Two pins pull on a stick 44 × 18 mm with 300 N. Beside their 8 mm holes 36 × 18 mm is left: 0.463 MPa. The weakest softwood stands 7.2 MPa pulled and 14 bent (C14 in EN 338), so that's as bad as bending it with 0.900 MPa: 26% of what it may bear. The frame's own proof still holds the pull to what bent wood stands, and says 13%.
  // The bricks are 4.7 mm long and smear the pins' push over the middle of their holes, which takes 3% off.
  const a = lever(0),
    pull: Ask = { ...a, holds: [a.holds[0], a.holds[2]], cases: [{ ...a.cases[0], says: "it pulls", on: [-300, 300].map((f, hold) => ({ hold, f: [f, 0, 0], m: O })) }] },
    r = says(44, 18, pull);
  expect(r.says).toContain("before it breaks across its grain");
  near(r.share, ((300 / (36 * 18)) * 14) / 7.2 / ALONG, 0.04);
});
it("splits a wide board that's bent across its grain", () => {
  // A board 400 mm wide lies across all three pins, with its grain the short way, 56 mm. 20 N bends it by 1,000 N·mm, and again the wood in front of the pin takes a 27th off: 963. Beside the hole there's (56³ - 8³) × 18 / 12 / 28 = 9,381 mm³ against it: 0.103 MPa, all of it across the grain. That's 63% of what it may bear, so it splits at 32 N. By fifth powers alone it would seem to stand 89 N, but the code gives sawn wood nothing extra for being small (Eurocode 5, 6.4.3).
  const r = says(400, 18, lever(20));
  expect(r.made.says).toContain("56 mm long");
  expect(r.says).toContain("before it splits along its grain");
  near(r.share, 963 / 9381 / ACROSS, 0.02);
  expect(() => says(400, 18, lever(40))).toThrow("before it splits along its grain");
});
it("splits a stick at a pin about where the code's own rule says", () => {
  // Eurocode 5, 8.4, as `splits` has it: a pin with 22 mm of wood in front of it splits a stick 18 mm deep at 10.3 × 18 × √22 × 0.4103 = 357 N if nobody knows how wide it is, and at 505 N if it's known to be 44 mm wide. The cubes never let more through than that, and never less than a third of what the pads do.
  const r = says(44, 18, lever(100));
  expect(r.says).toContain("before it splits along its grain");
  const n = 100 / r.share;
  expect(n).toBeLessThan(505);
  expect(n).toBeGreaterThan(357 * 0.35);
  expect(n).toBeLessThan(357 * 1.2);
});
it("lets a push that stays on do less", () => {
  const [a, b] = [false, true].map((long) => says(28, 18, lever(50, long)).share);
  near(b / a, 5.74 / 4.79, 0.01);
}); // what the list lets it be bent with, for a push that's over soon and for one that stays
