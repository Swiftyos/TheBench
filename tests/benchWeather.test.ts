// The weather a test flight has in it, and whether drones of three sizes can hold still in gusts and find their own way past things with only their own sensors. The wind itself is held to its sources in engine/tests/gale.rs.
import { beforeAll, describe, expect, it } from "vitest";
import { Guard } from "../src/bench/machine/brains/dodge";
import { DRONE } from "../src/bench/machine/families/drone";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built, type Pack } from "../src/bench/machine/model";
import { PLACES } from "../src/bench/machine/place";
import { Sim, type Task } from "../src/bench/machine/play";
import { RINGS, Swing } from "../src/bench/machine/sock";
import type { Vec } from "../src/bench/sim/engine";
import { airIn, chill, reach, SKIES, thick } from "../src/bench/machine/weather";
import { CAMERA, made, POCKET, WORK } from "./droneGoals";
import { tools } from "./machineKit";

describe("the weather", () => {
  it("thins the air with height and warmth", () => {
    /* The standard atmosphere: 1.225 at the sea, 0.9091 at 3000 m. */ expect(thick()).toBeCloseTo(1.225, 3);
    expect(thick(3000)).toBeCloseTo(0.9091, 3); /* Dry air at 0 °C is 1.2929. */
    expect(thick(0, 0)).toBeCloseTo(1.2929, 2);
  });
  it("wanders as the standard says", () => {
    /* EN 1991-1-4 (4.7) on grass, 10 m up: 1 / ln(10 / 0.05) = 0.1887. */ const a = airIn({ wind: 10 }, PLACES.field());
    expect(a.gust / 10).toBeCloseTo(0.1887, 3);
    expect(Math.hypot(...a.wind)).toBeCloseTo(10, 6);
    expect(airIn({ wind: 10, rough: "town" }, PLACES.field()).gust).toBeGreaterThan(a.gust * 2);
  });
  it("has no wind indoors", () => {
    const inside = Object.values(PLACES)
      .map((p) => p())
      .find((p) => p.sky === "indoors")!;
    expect(airIn(SKIES.gusty, inside)).toMatchObject({ gust: 0, jolt: 0 });
    expect(Math.hypot(...airIn(SKIES.gusty, inside).wind)).toBe(0);
  });
  it("takes some of a cold battery away", () => {
    const p = { chem: "liion", ah: 5, ohm: 0.02 } as unknown as Pack; /* What BAK measured on its N21700CG-50E. */
    for (const [t, k] of [
      [0, 0.92],
      [-10, 0.887],
      [-20, 0.807],
    ])
      expect(chill(p, t).ah / 5).toBeCloseTo(k, 1);
    expect(chill(p, 25)).toEqual(p);
    expect(chill(p, -10).ohm).toBeGreaterThan(p.ohm * 2);
  });
  it("blinds cameras in fog, lasers less, and radar not at all", () => {
    const cam = { kind: "camera", wide: 90, tall: 60, far: 20 } as never,
      laser = { kind: "scan", wide: 360, tall: 60, far: 40 } as never,
      w = SKIES.fog;
    expect(reach(cam, false, w)).toBeLessThan(15);
    expect(reach(laser, false, w)).toBeLessThan(25);
    expect(reach(laser, true, w)).toBe(40);
    expect(reach(cam, false, SKIES.breeze)).toBe(20);
  });
});

describe("the wind sock", () => {
  const blown = (air: Vec, secs = 6) => {
      const s = new Swing(2);
      for (let i = 0; i <= secs * 60; i++) s.step(i ? air : [0, 0, 0], i / 60);
      return s;
    },
    deg = 180 / Math.PI;
  it("points the way the wind goes", () => {
    for (const a of [-2.5, -0.4, 0.9, 2.8]) {
      const s = blown([6 * Math.cos(a), 6 * Math.sin(a), 0]);
      expect(Math.cos(s.turn[0] - a)).toBeGreaterThan(0.99);
      expect(Math.cos(s.turn[RINGS - 1] - a)).toBeGreaterThan(0.95);
    }
  });
  it("hangs in still air, lifts with the wind and is straight out by 15 knots", () => {
    const low = [0, 2, 4, 7.7].map((v) => blown([v, 0, 0]).droop[0] * deg);
    expect(low[0]).toBeGreaterThan(75);
    expect(low[1]).toBeLessThan(low[0]);
    expect(low[2]).toBeLessThan(low[1]);
    expect(low[3]).toBeLessThan(12);
  });
  it("lifts in a gust and drops again", () => {
    const s = blown([3, 0, 0]),
      was = s.droop[0];
    for (let i = 0; i < 90; i++) s.step([9, 0, 0], 6 + i / 60);
    expect(s.droop[0]).toBeLessThan(was / 2);
    for (let i = 0; i < 240; i++) s.step([3, 0, 0], 7.5 + i / 60);
    expect(s.droop[0]).toBeCloseTo(was, 1);
  });
  it("feels the simulated air where it stands, gusts and all", () => {
    const e = t.e,
      w = new Sim(e, still(t), "field", { seed: 1, weather: SKIES.gusty }),
      seen: number[] = [];
    for (let i = 0; i < 600; i++) {
      w.go(0.05);
      seen.push(Math.hypot(...w.w.airAt([-8, 12, 3.85])));
    }
    const mean = seen.reduce((a, x) => a + x, 0) / seen.length;
    expect(mean).toBeGreaterThan(SKIES.gusty.wind * 0.6);
    expect(mean).toBeLessThan(SKIES.gusty.wind * 1.2);
    expect(Math.max(...seen)).toBeGreaterThan(mean * 1.25);
  }, 60000);
});

let t: Awaited<ReturnType<typeof tools>>;
beforeAll(async () => {
  t = await tools();
}, 60000);
/** Anything at all that can stand on the ground. */ const still = (x: Awaited<ReturnType<typeof tools>>) => assemble(x.k, x.e, DRONE.build(settle(DRONE, {} as never), { color: "#888", accent: "#f60", label: "" }, x.e));
type Flight = { said: string; hits: number; left: number; fell: string; far: number; lean: number };
/** Flies it and watches from outside. `blind` takes away what it sees, but not the job. */
function fly(b: Built, place: string, weather: keyof typeof SKIES, jobs: Task[], most: number, blind = false): Flight {
  const s = new Sim(t.e, b, place, { seed: 1, weather: SKIES[weather] }),
    steer = Guard.prototype.steer;
  if (blind) Guard.prototype.steer = (v) => ({ v });
  try {
    s.run(jobs);
    let hits = 0,
      lean = 0,
      far = 0;
    const said: string[] = [],
      at0 = s.at;
    while (s.auto && s.w.t < most && !s.broke) {
      s.go(0.05);
      if (s.doing && said.at(-1) !== s.doing) said.push(s.doing);
      if (s.at[2] - at0[2] > 0.5 && s.w.touching) hits++;
      lean = Math.max(lean, s.turn[8]);
      far = Math.max(far, s.at[0]);
    }
    return { said: said.join("\n"), hits, left: s.left, fell: s.broke || (s.brain.down?.() ?? ""), far, lean };
  } finally {
    Guard.prototype.steer = steer;
    s.free();
  }
}
const ROUND: Task[] = [
  { do: "seek", at: "far" },
  { do: "seek", at: "pad" },
];
describe("drones in the weather", () => {
  describe.each([
    ["a pocket one", POCKET[1].ask],
    ["a camera one", CAMERA[0].ask],
    ["one that works", WORK[0].ask],
  ])("%s", (_, ask) => {
    let b: Built;
    beforeAll(async () => {
      b = (await made(t, ask)).b as unknown as Built;
    }, 120000);
    it("holds still in 10 m/s of gusty wind", () => {
      const f = fly(b, "field", "windy", [{ do: "blow" }], 270),
        held = Number(/held still in (\d+)/.exec(f.said)?.[1] ?? 0);
      expect(f.fell).toBe("");
      expect(held, f.said.split("\n").at(-1)).toBeGreaterThanOrEqual(10);
    }, 60000);
    it("finds its way there and back through sudden gusts without touching anything", () => {
      const f = fly(b, "grove", "gusty", ROUND, 160);
      expect(f).toMatchObject({ hits: 0, left: 0, fell: "" });
      expect(f.said).not.toContain("couldn't");
      expect(f.far).toBeGreaterThan(46);
    }, 90000);
    it("hits something if it can't see, so it's the sensors that do it", () => {
      const f = fly(b, "grove", "calm", ROUND, 60, true);
      expect(f.hits > 0 || f.said.includes("couldn't") || f.left > 0).toBe(true);
    }, 60000);
    it("finds its way in thick fog, or stops rather than hit anything", () => {
      expect(fly(b, "grove", "fog", ROUND, 160).hits).toBe(0);
    }, 90000);
  });
});
