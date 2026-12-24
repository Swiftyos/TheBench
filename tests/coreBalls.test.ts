// What gets thrown: how hard it hits, and what whoever builds a thrower has to buy and be told.
import { describe, expect, it } from "vitest";
import { ballIn, ballOf, beware, foamy, hits, hurts } from "../src/bench/core/balls";

describe("what gets thrown", () => {
  it("knows each ball by what people call it", () => {
    for (const [ask, id] of [["ping pong balls", "pingpong"], ["table tennis balls", "pingpong"], ["a tennis ball for the dog", "tennis"], ["golf balls", "golf"], ["foam golf balls", "foam"], ["soft foam practice golf balls", "foam"], ["a squash ball", "squash"], ["marbles", "marble"]]) expect(ballIn(ask)?.id, ask).toBe(id); expect(ballIn("a sweet")).toBeUndefined();
  });
  it("squeezes a ball as far as a spring would, and never flatter than flat", () => {
    /* By hand, for a squash ball at 8 m/s: 24 g on 3,200 N/m stops in 8 × √(0.024 / 3200) = 21.9 mm. π × 20 × 21.9 = 1,376 mm² is flat by then, but there's only π × 20² = 1,257 of it. 0.768 J over that is 611 J/m². */ expect(hits(ballOf({ what: "squash", d: 40, g: 24 }), 8).per).toBeCloseTo(611, 0);
    /* A golf ball: 8 × √(0.0459 / 500,000) = 2.42 mm, π × 21.35 × 2.42 = 162.6 mm², 1.469 J: 9,034 J/m². */ const golf = hits(ballOf({ what: "golf", d: 42.7, g: 45.9 }), 8); expect(golf.j).toBeCloseTo(1.469, 3); expect(golf.per / 9034).toBeCloseTo(1, 2);
  });
  it("lets soft balls through and calls a hard one no toy, without blaming the machine for it", () => {
    const soft = hurts(ballOf({}), 8.5), stone = hurts(ballOf({ what: "golf", d: 42.7, g: 45.9 }), 8.5); expect(soft.ok).toBe(true); expect(soft.advice).toBeUndefined(); expect(soft.says).toMatch(/foam ball leaves at 8\.5 m\/s with 0\.16 J/); expect(stone.ok).toBe(false); expect(stone.advice).toBe(true); expect(stone.says).toMatch(/9,600 J.*no toy/);
    /* The rule leaves out whatever carries less than 0.08 J. */ expect(hurts(ballOf({}), 5.9).says).toMatch(/Toys may shoot anything with that little/); expect(beware(ballOf({}))[0].so).toMatch(/^Never point it at people/); expect(beware(ballOf({ what: "golf", d: 42.7, g: 45.9 }))[0].what).toMatch(/no toy/);
  });
  it("takes one with no name for foam only when it's as light as foam", () => {
    expect(foamy(42)).toBe(4.5); expect(ballOf({ d: 30, g: 1.6 }).name).toBe("Foam ball"); const heavy = ballOf({ d: 30, g: 20 }); expect(heavy.name).toBe("Ball"); expect(hurts(heavy, 8).ok).toBe(false); expect(heavy.pack).toBe("Balls, 30 mm and 20 g each");
  });
});
