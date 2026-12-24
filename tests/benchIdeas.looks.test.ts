// The colours and the likeness a first design starts with, read from the person's own words before any model is listened to.
import { beforeAll, describe, expect, it } from "vitest";
import { dressOf } from "../src/bench/machine/blocks/dress";
import { nameOf, rowsOf } from "../src/bench/machine/paint";
import { COLORS } from "../src/bench/spec";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { BARE, firstLook, likeOf, sizeIn } from "../src/bench/studio/studio";
import { tools } from "./machineKit";

const plan = (sort: string, way: string, more: Partial<Plan> = {}) => ({ v: 1, ask: "", name: "", blurb: "", sort, way, extras: [], works: "", tune: {}, locked: [], look: { ...BARE, label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], ...more }) as Plan;
describe("who a robot is drawn as", () => {
  it.each([["a small humanoid robot", "sprout"], ["a friendly little humanoid for the kitchen", "sprout"], ["a child-sized humanoid", "sprout"], ["a humanoid robot", "person"], ["a tall humanoid that carries small boxes", "person"], ["a robot dog", "dog"], ["a micro duck", "duck"], ["a robot vacuum", undefined]])("%s", (ask, like) => { expect(likeOf(ask)).toBe(like); });
  it.each([["a small humanoid robot", null], ["a very small humanoid robot", "much smaller"], ["a mini humanoid", null], ["a small robot dog", "smaller"], ["a humanoid that's half the size", "much smaller"], ["a big humanoid", "bigger"]])("its size word is used once: %s", (ask, size) => { expect(sizeIn(ask)).toBe(size); });
});
describe("the colours it starts in", () => {
  let dog: Made, bag: Made; const D = plan("robot", "four legs", { like: "dog" }), B = plan("thing", "bag"), model = { color: "lilac", accent: "green" };
  beforeAll(async () => { const { k, e } = await tools(); dog = build(k, e, D); bag = build(k, e, B); }, 120000);
  const of = (m: Made, p: Plan, ask: string) => { const l = firstLook(m, p, ask, model), rows = rowsOf(m, BARE); return { ...l, main: nameOf(l.look.color), trim: nameOf(l.look.accent), own: Object.fromEntries(rows.flatMap((r) => { const c = r.keys.map((k) => l.look.parts?.[k]).find(Boolean); return c ? [[r.name.toLowerCase(), nameOf(c)]] : []; })) }; };
  it("takes a colour for the whole of it once, whatever the model would like", () => {
    expect(of(dog, D, "a blue robot dog")).toMatchObject({ who: "you", main: "Blue", own: {}, lost: [] }); expect(of(bag, B, "a red tote bag with black trim")).toMatchObject({ who: "you", main: "Red", trim: "Black", own: {} }); expect(of(bag, B, "a white and blue bag")).toMatchObject({ main: "White", trim: "Blue" }); expect(of(bag, B, "a bag for my wife, in green")).toMatchObject({ who: "you", main: "Green" }); expect(of(bag, B, "a bag for my desk in green")).toMatchObject({ main: "Green" }); expect(of(bag, B, "a shoulder bag to take camping, bright yellow, with a zip")).toMatchObject({ who: "you", main: "Yellow" });
  });
  it("gives a part its own colour the first time", () => {
    const l = of(dog, D, "a robot dog with blue legs"); expect(l.who).toBe("you"); expect(Object.entries(l.own).filter(([n]) => /legs?$/.test(n)).map(([, c]) => c)).toContain("Blue"); expect(l.own.body).toBeUndefined(); expect(l.main).not.toBe("Blue"); expect(l.lost).toEqual([]);
    const two = of(dog, D, "a red robot dog that has a white head"); expect(two.main).toBe("Red"); expect(two.own.head).toBe("White");
  });
  it("leaves alone a colour that belongs to something else", () => { for (const ask of ["a robot dog that finds red balls", "a robot dog for my pink bedroom", "a bag to carry my green bottles"]) expect([ask, of(ask.includes("bag") ? bag : dog, ask.includes("bag") ? B : D, ask).who]).not.toEqual([ask, "you"]); });
  it("says so when there's no such part to colour", () => { const l = of(bag, B, "a grey bag with purple antlers"); expect(l.main).toBe("Grey"); expect(l.lost).toEqual(["purple antlers"]); });
  it("falls back to the picture it was drawn from, then to the model", () => { const pic = dressOf(dog.kit!)!.look!, l = of(dog, D, "a robot dog"); expect([l.look.color, l.look.accent]).toEqual([pic.color, pic.accent]); expect(l.who).toBe("bench"); expect(of(bag, B, "a bag")).toMatchObject({ who: "model", main: "Lilac", trim: "Green" }); expect(of(dog, D, "a black robot dog").trim).toBe(nameOf(pic.color)); expect(COLORS.bone).not.toBe(BARE.color); });
});
