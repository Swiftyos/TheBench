// Frames whose bars meet at an angle: how much of the buckling sum counts, and what a frame test says when it can't be sure.
import { beforeAll, expect, it } from "vitest";
import { frame } from "../src/bench/lab/strength";
import { angled, stands, TIPS } from "../src/bench/lab/tips";
import { PUSH, rotorPlan } from "../src/bench/machine/blocks/post/common";
import { sizePole } from "../src/bench/machine/blocks/post/pole";
import { sizeRig } from "../src/bench/machine/blocks/ride/frames";
import { spare } from "../src/bench/machine/sized";
import type { Engine, Frame, FrameAnswer, Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let e: Engine;
beforeAll(async () => {
  ({ e } = await tools());
});
const test = (f: Frame, more: object = {}) => ({ kind: "frame" as const, id: "f", name: "The frame", says: "Pushed on", frame: f, ok: f.members.map(() => 7e6), cases: ["The push"], ...more });
/** Nine flat struts cut from a 6 mm sheet: across, up, and which ways each place is held, m. Then which places each strut joins and how wide it is, mm. */
const AT = [
  [0.0, 0.0, 15],
  [0.35, 0.0, 6],
  [0.175, 0.285, 4],
  [0.274984, 0.05722, 0],
  [0.234458, 0.188108, 0],
  [0.306596, 0.069561, 0],
  [0.174368, 0.04893, 0],
  [0.2816, 0.104664, 0],
];
const STRUTS = [
  [2, 4, 15.2121],
  [3, 4, 8.8631],
  [3, 5, 21.6798],
  [1, 5, 19.0229],
  [0, 6, 5.0],
  [3, 6, 5.0],
  [4, 7, 14.1757],
  [5, 7, 14.2026],
  [6, 7, 5.0],
];
const web: Frame = {
  nodes: AT.map(([x, y, held]) => ({ at: [x, y, 0], held })),
  members: STRUTS.map(([a, b, wide]) => ({ a, b, kind: "bar", size: [0.006, wide / 1000], e: 3e9, g: 1.15e9, rho: 450, up: [AT[a][1] - AT[b][1], AT[b][0] - AT[a][0], 0], pieces: 4 })),
  cases: [{ loads: [{ node: 2, force: [35, -36, 0] }] }],
};

it("fails a frame that would really roll over too soon", () => {
  // As a solid plate, loaded bit by bit in CalculiX, this one rolls over sideways at 1.31 times its load. It has to stand 2.
  const plain = e.frame(web).cases[0].buckle,
    f = frame(e, test(web));
  expect(plain).toBeGreaterThan(2);
  expect(f.ok).toBe(false);
  expect(f.unit).toBe("times the load");
  expect(f.value).toBeCloseTo(plain * TIPS, 9);
  expect(f.value).toBeLessThan(1.32);
  expect(f.says).toContain("buckle at 1.3 times");
  expect(f.sums).toContainEqual(["The push, would buckle at", "1.3 times the load"]);
  expect(f.limits).toContain("taken about a third off");
});
it("leaves a frame alone when nothing in it meets at an angle", () => {
  const post = (at: Vec[], held: number[]): Frame => ({
    nodes: at.map((p, i) => ({ at: p, held: held[i] })),
    members: at.slice(1).map((_, i) => ({ a: i, b: i + 1, kind: "bar", size: [0.02, 0.01], e: 9e9, g: 3e9, rho: 500, up: [1, 0, 0], pieces: 4 })),
    cases: [{ loads: [{ node: at.length - 1, force: [0, 0, -40] }] }],
  });
  const one = post(
      [
        [0, 0, 0],
        [0, 0, 0.5],
      ],
      [63, 0],
    ),
    two = post(
      [
        [0, 0, 0],
        [0, 0, 0.2],
        [0, 0, 0.5],
      ],
      [63, 0, 0],
    );
  for (const f of [one, two]) {
    expect(angled(f)).toBe(false);
    const r = frame(e, test(f));
    expect(r.value).toBeCloseTo(e.frame(f).cases[0].buckle, 9);
    expect(r.limits).not.toContain("third");
  }
  // 4 degrees off counts as straight and 6 doesn't. Arms on a hub that's held against turning can't tip it.
  const bent = (deg: number, held: number) =>
    post(
      [
        [0, 0, 0],
        [0, 0, 0.2],
        [0.3 * Math.sin((deg * Math.PI) / 180), 0, 0.2 + 0.3 * Math.cos((deg * Math.PI) / 180)],
      ],
      [63, held, 0],
    );
  expect(angled(bent(4, 0))).toBe(false);
  expect(angled(bent(6, 0))).toBe(true);
  expect(angled(bent(90, 7))).toBe(true);
  expect(angled(bent(90, 63))).toBe(false);
});
/** The slice of tube that the submarine is tested with: 24 bars in a ring, squeezed by the water. `held` is how the joint at one side, the one across from it, and all the others are kept. */
const ring = (held: [number, number, number]): Frame => {
  const n = 24,
    R = 0.063,
    at = (i: number, r: number): Vec => [0, r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n)],
    all = Array.from({ length: n }, (_, i) => i);
  return {
    nodes: all.map((i) => ({ at: at(i, R), held: held[i === 0 ? 0 : i === n / 2 ? 1 : 2] })),
    members: all.map((i) => ({ a: i, b: (i + 1) % n, kind: "bar", size: [0.01, 0.004], e: 3.8234272e9, g: 1.2222222e9, rho: 1190, up: at(i + 0.5, 1) })),
    cases: [{ loads: all.map((node) => ({ node, force: at(node, -16.128311) })) }],
  };
};
it("leaves the submarine's ring alone, because the rest of the tube keeps its joints from tipping", () => {
  // By hand, for a smooth ring: it goes oval by a, slantwise, and swings round by a / 2 so that both held joints stay put. Bending takes 9πa² EI / R³. The push gives back π (2.25 + 0.5) a² for each unit of it. So it folds at 9 / 2.75 EI / R³.
  const f = ring([55, 53, 49]),
    plain = e.frame(f).cases[0].buckle,
    byHand = ((9 / 2.75) * 3.8234272e9 * ((0.01 * 0.004 ** 3) / 12)) / 0.063 ** 3 / ((24 * 16.128311) / (2 * Math.PI * 0.063));
  expect(byHand).toBeCloseTo(2.73, 2);
  expect(Math.abs(plain / byHand - 1)).toBeLessThan(0.01);
  expect(angled(f)).toBe(false);
  const r = frame(e, test(f));
  expect(r.sums).toContainEqual(["The push, would buckle at", `${plain.toFixed(1)} times the load`]);
  expect(r.limits).not.toContain("third");
});
it("lowers the same ring once its joints are free to tip", () => {
  // Kept from moving just as before, but free to turn every way. Then with only one of the two ways to tip let go.
  for (const held of [
    [7, 5, 1],
    [23, 21, 17],
    [39, 37, 33],
  ] as [number, number, number][]) {
    const f = ring(held),
      plain = e.frame(f).cases[0].buckle;
    expect(angled(f)).toBe(true);
    expect(plain).toBeGreaterThan(0);
    const r = frame(e, test(f)),
      low = plain * TIPS;
    expect(r.sums).toContainEqual(["The push, would buckle at", `${low >= 10 ? Math.round(low) : low.toFixed(1)} times the load`]);
    expect(r.limits).toContain("taken about a third off");
  }
});
it("goes by which way a joint can turn, and whether its bars lie flat to that", () => {
  // An L in the plane of x and z, with its corner kept from moving. 8, 16 and 32 stop it turning about x, y and z.
  const corner = (held: number, lean = 0): Frame => {
    const a = (lean * Math.PI) / 180;
    return {
      nodes: [{ at: [0, 0, 0], held: 63 }, { at: [0, 0, 1], held: 7 + held }, { at: [Math.cos(a), Math.sin(a), 1] }],
      members: [
        [0, 1],
        [1, 2],
      ].map(([p, q]) => ({ a: p, b: q, kind: "bar", size: [0.01, 0.01], e: 1e9, g: 4e8, rho: 1000 })),
      cases: [],
    };
  };
  expect(angled(corner(8 + 32))).toBe(false);
  expect(angled(corner(16 + 32))).toBe(true);
  expect(angled(corner(8 + 16))).toBe(true);
  for (const one of [0, 8, 16, 32]) expect(angled(corner(one))).toBe(true);
  expect(angled(corner(8 + 32, 0.5))).toBe(false);
  expect(angled(corner(8 + 32, 1.5))).toBe(true);
  expect(angled(corner(56, 1.5))).toBe(false);
});
it("says when the notes are missing, or may be lower", () => {
  const say = (more: Partial<FrameAnswer>) =>
    frame(
      { frame: () => ({ nodes: [], members: [{ a: 0, b: 1, from: 0 }], kg: 1, cases: [{ move: new Float64Array(12), stress: new Float64Array([1e6]), axial: new Float64Array(1), buckle: 0, holds: [] }], modes: [], ...more }) } as unknown as Engine,
      test({ ...web, members: web.members.slice(0, 1) }, { shakes: [{ hz: 50, from: "the motor" }] }),
    );
  const why = "How it rings hasn't been checked. It weighs nothing, so nothing in it can swing.";
  expect(say({ unheard: why }).sums).toContainEqual(["Rings at", why]);
  const at = (soft: number) => say({ modes: [{ hz: 80, shape: new Float64Array(12), out: 0, soft }] }).limits;
  expect(at(0.05)).toContain("may ring lower than this");
  expect(at(0)).not.toContain("ring lower");
});
/** A steel pole 48 mm across, 6 m tall, with something joined on two thirds of the way up. */
const guyed = (more: Partial<Frame["members"][number]>): Frame => ({
  nodes: [{ at: [0, 0, 0], held: 63 }, { at: [0, 0, 4] }, { at: [0, 0, 6] }, { at: [2.5, 0, 0], held: 63 }],
  members: [
    [0, 1],
    [1, 2],
  ]
    .map(([a, b]): Frame["members"][number] => ({ a, b, kind: "tube", size: [0.048, 0.003], e: 205e9, g: 79e9, rho: 7850, up: [1, 0, 0], pieces: 4 }))
    .concat([{ a: 3, b: 1, kind: "bar", size: [0.002, 0.002], e: 1e11, g: 4e10, rho: 1, up: [0, 1, 0], pieces: 1, ...more }]),
  cases: [{ loads: [{ node: 2, force: [-20, 0, -1500] }] }],
});
it("doesn't count a wire as a bar that a frame could tip round", () => {
  // The wire is 0.13 N·m² to bend, and the pole 22,000: 205e9 × π/64 × (0.048⁴ - 0.042⁴). A strut of the pole's own tube counts, and so does a flat 12 by 3 mm, which is 3 N·m² one way and 43 the other. It goes by its hardest.
  expect(205e9 * (Math.PI / 64) * (0.048 ** 4 - 0.042 ** 4)).toBeCloseTo(22116, -2);
  const wire = guyed({}),
    plain = e.frame(wire).cases[0].buckle;
  expect(angled(wire)).toBe(false);
  expect(stands(wire, plain)).toBe(plain);
  expect(frame(e, test({ ...wire, members: wire.members.map((m) => ({ ...m })) }, { ok: [2e8, 2e8, 1e9] })).limits).not.toContain("third");
  expect(angled(guyed({ kind: "tube", size: [0.048, 0.003], e: 205e9 }))).toBe(true);
  expect(angled(guyed({ size: [0.012, 0.003] }))).toBe(true);
  expect(angled(guyed({ kind: "boxed", size: [0.02, 0.02, 0.002] }))).toBe(true);
  // Two wires and nothing stouter still count each other.
  const two: Frame = {
    nodes: [{ at: [0, 0, 0], held: 63 }, { at: [0, 0, 1] }, { at: [1, 0, 1], held: 63 }],
    members: [
      [0, 1],
      [1, 2],
    ].map(([a, b]) => ({ a, b, kind: "bar", size: [0.002, 0.002], e: 1e11, g: 4e10, rho: 1 })),
    cases: [],
  };
  expect(angled(two)).toBe(true);
});
it("picks a turbine pole that passes its own test, whatever its height", () => {
  // The app's own turbine loads and places for the wires, on poles where the figure came out between 2 and 3.08. A third off would have failed them.
  let least = 1e9;
  for (const [span, from, to] of [
    [1200, 8000, 8900],
    [1500, 6900, 8500],
  ]) {
    const plan = rotorPlan({ span, site: 5 });
    for (let H = from; H <= to; H += 300) {
      const guy = Math.min(H - plan.R * 1000 - 250, H * 0.86),
        p = sizePole(e, H, guy, Math.ceil(Math.max(1100, guy * 0.5) / 50) * 50, plan.crown, [[1150, PUSH * 0.03, 1.2]], 13);
      for (const [k, f] of p.frames.entries()) {
        expect(angled(f)).toBe(false);
        const r = frame(e, test(f, { ok: p.ok[k], cases: [p.cases[k]] }));
        expect(r.ok, `${span} mm blades, ${H} mm pole: ${r.says}`).toBe(true);
        expect(r.limits).not.toContain("third");
      }
      least = Math.min(least, p.buckle);
    }
  }
  expect(least).toBeLessThan(3.08);
  expect(least).toBeGreaterThanOrEqual(2.5);
});
it("picks tubes by the figure its test goes by", () => {
  // Two legs that lean together, pushed down on where they meet. Their joint can tip.
  let near = 0;
  for (let F = 200; F <= 20000; F *= 1.15) {
    const s = sizeRig(
        e,
        [
          {
            at: { a: [-900, 0, 0], b: [900, 0, 0], top: [0, 0, 1500] },
            bars: [
              ["a", "top", 0],
              ["b", "top", 0],
            ],
            hold: { a: 7, b: 7, top: 2 },
            kg: {},
            cases: [{ name: "Pushed down on", g: [0, 0, 0], push: [["top", [0, 0, -F]]] }],
          },
        ],
        { mat: "steel" },
      ),
      f = s.each[0].frame,
      plain = e.frame(f).cases[0].buckle;
    expect(angled(f)).toBe(true);
    expect(s.each[0].buckle, `${F.toFixed(0)} N`).toBeCloseTo(plain * TIPS, 6);
    expect(plain * TIPS).toBeGreaterThanOrEqual(2);
    if (plain * TIPS < 3.08) near++;
    expect(spare(e, f, 1e12)).toBeCloseTo((plain * TIPS) / 2, 6);
  }
  expect(near).toBeGreaterThan(2); /* buckling is what set these */
});
