// Taking hold of what moves: which joint a part hangs on, what goes with it, and holding it in a running test. Answers worked out by hand.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { dragged, jointOf, joints, moved, placesOf, span, spotOn } from "../src/bench/machine/hand";
import { assemble, Maker, restOf } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { box } from "../src/bench/machine/solid";
import type { Engine } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
/** A base with a lid on a hinge, a knob on the lid, two geared wheels, and a drawer that a crank leads. */
const toy = () => {
  const m = new Maker("test", "Toy", "#ff501d", "#ceff35", { places: ["bench"], start: () => ({ at: [0, 0, 0], held: true }), dt: 0.001, every: 2, sticks: [], skills: [], hint: "", self: [], brain: () => ({ tick() {} }) }),
    body = m.link("body");
  const hinge = (name: string, on: number, lo: number, hi: number) => m.link(name, { on, joint: "hinge", axis: [0, 0, 1], at: [0, 0, 20], lo, hi });
  const lid = hinge("lid", body, 0, 2),
    knob = m.link("knob", { on: lid, at: [50, 0, 0] }),
    a = hinge("a", body, -10, 10),
    b = hinge("b", body, -10, 10),
    crank = hinge("crank", body, -5e-5, 5e-5),
    drawer = m.link("drawer", { on: body, joint: "slide", axis: [1, 0, 0], at: [0, 40, 0], lo: -5e-5, hi: 5e-5 });
  m.m.links[crank].span = [-3, 3];
  m.m.leads = [{ link: drawer, by: crank, ratio: 0.5 }];
  m.m.trains = [
    {
      name: "gears",
      of: [
        [a, 2],
        [b, 1],
      ],
    },
  ];
  [body, lid, knob, a, b, crank, drawer].forEach((l, i) => m.made(l, `part-${i}`, `Part ${i}`, box(10, 10, 4), "petg"));
  return { m: m.m, body, lid, knob, a, b, crank, drawer };
};

describe("taking hold of what moves", () => {
  it("works the joint a part hangs on, and nothing on the frame", () => {
    const t = toy();
    expect(jointOf(t.m, t.body)).toBeUndefined();
    expect(jointOf(t.m, t.lid)).toBe(t.lid);
    expect(jointOf(t.m, t.knob)).toBe(t.lid);
    expect(jointOf(t.m, t.drawer)).toBe(t.crank);
    expect(span(t.m, t.crank)).toEqual([-3, 3]);
    expect(joints(t.m, () => 1).map((j) => j.joint)).toEqual([t.lid, t.a, t.b, t.crank]);
  });
  it("takes geared and led parts with it", () => {
    const t = toy(),
      q = t.m.links.map((l) => l.q);
    // Twice a's turn and once b's add to nothing.
    expect(moved(t.m, q, t.a, 0.3)[t.b]).toBeCloseTo(-0.6, 9);
    // The drawer goes 0.5 mm for each degree of the crank: 90 degrees is 45 mm, 0.045 m.
    expect(moved(t.m, q, t.crank, Math.PI / 2)[t.drawer]).toBeCloseTo(0.045, 9);
  });
  it("reads each joint back from where the links stand", () => {
    const t = toy(),
      q = t.m.links.map((l) => l.q);
    q[t.lid] = 1.2;
    q[t.drawer] = 0.03;
    const back = placesOf(t.m, restOf(t.m.links.map((l, i) => ({ ...l, q: q[i] }))));
    expect(back[t.lid]).toBeCloseTo(1.2, 9);
    expect(back[t.drawer]).toBeCloseTo(0.03, 9);
  });
  it("turns a part the way it's dragged, and stops at its stops", () => {
    const t = toy(),
      rest = t.m.links.map((l) => l.q);
    // Looked at from above, one screen dot to a millimetre, the knob 50 mm out along x.
    const seen = (q: number): [number, number] => {
      const p = spotOn(restOf(t.m.links.map((l, i) => ({ ...l, q: moved(t.m, rest, t.lid, q)[i] }))), t.knob, [0, 0, 0]);
      return [p[0], -p[1]];
    };
    let q = 0;
    for (let i = 0; i < 5; i++) q = dragged(t.m, t.lid, q, [0, -6], seen);
    expect(q).toBeGreaterThan(0.3);
    expect(q).toBeLessThan(0.7);
    for (let i = 0; i < 50; i++) q = dragged(t.m, t.lid, q, [-40, -40], seen);
    expect(q).toBeLessThanOrEqual(2); // From shut, dragging it the wrong way goes nowhere.
    for (let i = 0; i < 10; i++) expect(dragged(t.m, t.lid, 0, [0, 60], seen)).toBe(0);
  });
  it("stays where the hand holds it in a running test", () => {
    const s = new Sim(e, assemble(k, e, toy().m)),
      lid = s.b.m.links.findIndex((l) => l.name === "lid");
    s.handled = { joint: lid, q: 1.1 };
    s.go(0.2);
    expect(
      placesOf(
        s.b.m,
        s.b.m.links.map((_, i) => ({ at: s.w.place(i).map((v) => v * 1000) as [number, number, number], turn: s.w.turn(i) })),
      )[lid],
    ).toBeCloseTo(1.1, 2);
    expect(s.broke).toBe("");
    s.free();
  });
});
