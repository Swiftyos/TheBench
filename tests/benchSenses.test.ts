// What a design's sensors see in the test flight, from what each thing is made of. The physics has its own tests in engine/tests/senses.rs, against the makers' tables.
import { describe, expect, it } from "vitest";
import { Eye } from "../src/bench/machine/eyes";
import { block, person, type Place, type Thing } from "../src/bench/machine/place";
import { brightness, madeOf, Senses } from "../src/bench/machine/senses";
import type { Sim } from "../src/bench/machine/play";
import { recordPlace } from "../src/bench/machine/place";
import { Tape, World, type Vec } from "../src/bench/sim/engine";
import { senseOf } from "../src/bench/materials/sensed";
import { tools } from "./machineKit";

const { e } = await tools();
const place = (things: Thing[], o: Partial<Place> = {}): Place => ({ id: "test", name: "A test", ground: "concrete", size: [50, 50], sky: "indoors", things, spots: {}, ...o });
/** Just enough of a test for a sensor to look round in: a place, and nothing flying. */
function stand(p: Place, weather?: { wind: number; fog?: number }) {
  const t = new Tape();
  recordPlace(p, t, { weather });
  return { place: p, own: 0, o: { weather }, w: new World(e, t) } as unknown as Sim;
}
const eye = (type: string, kind: "range" | "camera" | "scan", far?: number) => new Eye({ type, name: type, turn: [0, 0, 0], at: [0, 0, 0], link: -1, sees: { kind, at: [0, 0, 0], way: [1, 0, 0], up: [0, 0, 1], wide: 45, tall: 45, far } } as unknown as ConstructorParameters<typeof Eye>[0]);
const slab = (id: string, x: number, mat?: string) => block(id, [40, 4000, 4000], [x, 0, 0], "#fff", { name: id, mat }),
  FROM: Vec = [0, 0, 1],
  /** Not quite square on, which is how things are usually met. */ SLANT: Vec = [Math.cos(0.15), Math.sin(0.15), 0];
const first = (p: Place, x: Eye, far: number, d: Vec = SLANT, weather?: { wind: number; fog?: number }) => {
  const s = new Senses(stand(p, weather));
  return { b: s.look(x, FROM, [d], far)[0], s };
};

describe("what each sensor sees", () => {
  it("a window: a laser and a pair of cameras look straight through it, and radar doesn't", () => {
    const p = place([slab("the window", 2, "glass"), slab("the wall", 5, "plaster")]),
      laser = first(p, eye("lidar-ahead", "range", 8), 8),
      pair = first(p, eye("cam-pair", "camera", 20), 20),
      radar = first(p, eye("radar-side", "range", 30), 30);
    expect(laser.b.d).toBeGreaterThan(4.9);
    expect(pair.b.d).toBeGreaterThan(4.9);
    expect(radar.b.d).toBeLessThan(2.1);
    expect(laser.s.says(eye("other", "range", 4))).toBe("");
  });
  it("a pair of cameras is no use by moonlight, says so, and a laser doesn't mind", () => {
    const p = place([slab("the wall", 5, "plaster")], { sky: "night" }),
      x = eye("cam-pair", "camera", 20),
      pair = first(p, x, 20),
      laser = first(p, eye("lidar-ahead", "range", 8), 8);
    expect(pair.b.d).toBe(Infinity);
    expect(pair.s.says(x)).toMatch(/dark/);
    expect(laser.b.d).toBeLessThan(5.2);
    expect(first({ ...p, sky: "dusk" }, x, 20).b.d).toBeLessThan(5.2);
  });
  it("says what it missed, by name", () => {
    const x = eye("lidar-ahead", "range", 8),
      r = first(place([slab("the window", 2, "glass")]), x, 8);
    expect(r.b.d).toBe(Infinity);
    expect(r.s.says(x)).toContain("the window");
    const both = first(place([slab("the window", 2, "glass"), slab("the wall", 5, "plaster")]), x, 8);
    expect(both.s.says(x)).toMatch(/window/);
    expect(both.s.says(x)).not.toMatch(/wall/);
  });
  it("sunshine drowns a small laser sensor, and a room doesn't", () => {
    const x = eye("range-dot", "range", 4),
      at = (d: number, sky: Place["sky"]) => first(place([slab("the wall", d, "plaster")], { sky }), x, 4).b.d;
    expect(at(2, "indoors")).toBeCloseTo(1.98 / SLANT[0], 1);
    expect(at(2, "day")).toBe(Infinity);
    expect(at(0.4, "day")).toBeLessThan(0.5);
  });
  it("Benewake's TFmini Plus figures come out as printed: 12 m off 90% and 4 m off 10%", () => {
    const s = new Senses(stand(place([])));
    const x = eye("lidar-ahead", "range", 8); /* 8 m off 90% is 3.48 m off 17%, by the square root of one over the other. */
    expect(s.reach(x, 8)).toBeCloseTo(8 * Math.sqrt(0.17 / 0.9), 2);
  });
  it("fog shortens a laser and leaves radar alone", () => {
    const p = place([slab("the wall", 6, "concrete")], { sky: "day", fog: 5 }),
      w = { wind: 0, fog: 5 };
    expect(first(p, eye("lidar-ahead", "range", 25), 25, SLANT, w).b.d).toBe(Infinity);
    expect(first(p, eye("radar-side", "range", 30), 30, SLANT, w).b.d).toBeLessThan(6.5);
  });
  it("something nobody has a figure for is taken as seen, and says so", () => {
    const x = eye("lidar-ahead", "range", 8),
      r = first(place([slab("the painted box", 2)]), x, 8);
    expect(r.b.d).toBeLessThan(2.1);
    expect(r.b.unsure).toBe(true);
    expect(r.s.says(x)).toMatch(/Not known how well it sees the painted box/);
  });
  it("a heat camera sees the cold sky mirrored in polished metal", () => {
    const s = new Senses(stand(place([slab("the plate", 2, "copper"), slab("the wall", -2, "plaster")], { sky: "day" }))),
      x = eye("cam-heat", "camera"),
      up: Vec = [Math.cos(0.3), 0, Math.sin(0.3)],
      [metal, wall, sky] = s.heat(x, FROM, [up, [-1, 0, 0], [0, 0, 1]]);
    // Plaster gives off 0.91 of its own and sends back 0.09 of what it faces, which for an upright wall is half cold sky: (0.91 x 293.15^4 + 0.09 x (293.15^4 + 277.06^4) / 2)^(1/4) = 292.48 K.
    expect(wall).toBeCloseTo(19.33, 1);
    expect(sky).toBeLessThan(5);
    expect(metal).toBeLessThan(6);
  });
});
describe("somebody lost", () => {
  it("stands out from the wood behind them, by the warmth of their coat", () => {
    const s = new Senses(stand(place([person("lost", "somebody lost", [4, 0, 0]), slab("the fence", 6, "pine")], { sky: "dusk" }))),
      [them, fence] = s.heat(eye("cam-heat", "camera"), FROM, [
        [1, 0, 0],
        [Math.cos(0.3), Math.sin(0.3), 0],
      ]);
    expect(them).toBeGreaterThan(25);
    expect(fence).toBeLessThan(21);
  });
});
describe("what things are made of", () => {
  it("goes by what it says, then by what it looks like, and never guesses paint", () => {
    expect(madeOf(slab("a", 1, "glass"))).toBe("glass");
    expect(madeOf(slab("a", 1))).toBeUndefined();
    expect(madeOf({ ...slab("a", 1), as: "brick" })).toBe("brick");
    expect(madeOf({ ...slab("a", 1), as: "tree" }, 1)).toBe("leaves");
  });
  it("leaves out what isn't published", () => {
    expect(senseOf("grass", "laser")).toBeNaN();
    expect(senseOf("leaves", "laser")).toBe(60);
    expect(senseOf("pine", "through")).toBe(0);
  });
  it("is brightest at noon", () => {
    expect(brightness(place([], { sky: "day" }))).toBeGreaterThan(brightness(place([], { sky: "day", rain: 5 })));
    expect(brightness(place([]))).toBeLessThan(1);
  });
});
