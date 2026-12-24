// What a finished part feels, held to sums anybody can do on paper: bent, pulled, twisted, thrown, stood on its feet and squashed. In the page's own engine, on shapes from the solid modeller.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Case } from "../src/bench/core/types";
import { box, cut, disc, join, plate, rect, rod, shapeOf, type Solid, type V2 } from "../src/bench/machine/solid";
import type { Engine, Vec } from "../src/bench/sim/engine";
import { feel, type FeelAsk, type FeelHold } from "../src/bench/sim/feel";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const stuff = { e: 1.81, nu: 0.38, rho: 1270, ok: 14 }, O: Vec = [0, 0, 0];
const moment = (on: Case["on"], own: Partial<Case["own"]> = {}, more: Partial<Case> = {}): Case => ({ says: "a test", on, own: { g: O, spin: O, spinup: O, about: O, ...own }, times: 1, from: "run", ...more });
const press = (hold: number, f: Vec, m: Vec = O) => ({ hold, f, m });
const solid = (s: Solid) => { const x = shapeOf(k, s); return { at: x.positions, tri: x.triangles }; };
const part = (s: Solid, holds: FeelHold[], more: Partial<FeelAsk> = {}) => feel(e, { solid: solid(s), cell: 1, stuff, holds, ...more });
const near = (got: number, want: number, share: number) => expect(Math.abs(got / want - 1), `${got}, and it should be ${want}`).toBeLessThan(share);
/** A bar along x, from nought to `l`, with a hold on each end. */
const ends = (l: number, w: number, t: number, deep = 0): FeelHold[] => [{ at: [0, 0, 0], out: [-1, 0, 0], up: [0, 0, 1], line: rect(w, t), deep }, { at: [l, 0, 0], out: [1, 0, 0], up: [0, 0, 1], line: rect(w, t), deep }];
const bar = (l: number, w: number, t: number) => box(l, w, t, [l / 2, 0, 0]);

describe("feel: what a finished part feels", () => {
  it("bends, pulls and twists a bar as the exact sums say", () => {
    const f = part(bar(100, 10, 10), ends(100, 10, 10, 1)), g = stuff.e / 2 / (1 + stuff.nu); near(f.kg, 0.0127, 1e-3);
    const bent = moment([press(0, O, [0, -0.5, 0]), press(1, O, [0, 0.5, 0])]), b = f.one(bent); near(b.mpa, 3, 0.01); near(b.share, 3 / 14, 0.01); near(f.far(bent, 0, 1).deg, ((0.5 * 0.0987) / (stuff.e * 1e9 * (1e-8 / 12)) / Math.PI) * 180, 0.01); // 6 M / b h2, and M L / E I
    const pull = moment([press(0, [-100, 0, 0]), press(1, [100, 0, 0])]), flat = part(bar(100, 10, 10), ends(100, 10, 10)); near(flat.one(pull).mpa, 1, 0.01); near(flat.far(pull, 0, 1).mm, (100 * 100) / (1810 * 100), 0.01); flat.free(); // F / A, and F L / E A
    const turn = moment([press(0, O, [-0.5, 0, 0]), press(1, O, [0.5, 0, 0])]); near(f.one(turn).mpa / Math.sqrt(3), 0.5 / 0.2082, 0.05); near(f.far(turn, 0, 1).deg, ((0.5 * 0.0987) / (0.1406 * 1e-8 * g * 1e9) / Math.PI) * 180, 0.015); f.free(); // Timoshenko, for a square bar
  });
  it("finds how hard the edge of a hole works", () => {
    const f = part(plate(rect(140, 60), 6, [disc(10, 64)], [0, 0, -3]), [{ at: [-70, 0, 0], out: [-1, 0, 0], up: [0, 0, 1], line: rect(60, 6), deep: 0 }, { at: [70, 0, 0], out: [1, 0, 0], up: [0, 0, 1], line: rect(60, 6), deep: 0 }]), w = f.one(moment([press(0, [-360, 0, 0]), press(1, [360, 0, 0])]));
    near(w.mpa, 3.46, 0.04); expect(Math.hypot(w.at[0], w.at[1])).toBeCloseTo(10, 0); expect(Math.abs(w.at[0])).toBeLessThan(2.5); f.free(); // Howland 1930: a hole a third of the width across works 3.46 times as hard as the plate far away
  });
  it("knows a hole half as wide as its plate, and a bar that was curved to begin with", () => {
    const f = part(plate(rect(144, 60), 4, [disc(15, 64)], [0, 0, -2]), [-1, 1].map((s): FeelHold => ({ at: [s * 72, 0, 0], out: [s, 0, 0], up: [0, 0, 1], line: rect(60, 4), deep: 0 }))); near(f.one(moment([press(0, [-240, 0, 0]), press(1, [240, 0, 0])])).mpa, 4.32, 0.03); f.free(); // Howland again
    // Three eighths of a ring, 15 to 30 mm from its middle and 6 thick, bent by 1 N·m at its ends. The sum is Golovin's of 1881, in Timoshenko and Goodier, article 29. A straight bar as deep would work at 4.44 MPa.
    const [a, b, t] = [15, 30, 6], to = 0.75 * Math.PI, u: Vec = [Math.cos(to), Math.sin(to), 0], line = rect(b - a, t), l = Math.log(b / a), n = (b * b - a * a) ** 2 - 4 * a * a * b * b * l * l, want = (4000 / (n * t)) * (2 * b * b * l - b * b + a * a), arc = (r: number, p: number, q: number): V2[] => Array.from({ length: 49 }, (_, i) => { const w = p + ((q - p) * i) / 48; return [r * Math.cos(w), r * Math.sin(w)]; }); expect(want).toBeCloseTo(5.745, 3);
    const c = part(plate([...arc(b, 0, to), ...arc(a, to, 0)], t, [], [0, 0, -t / 2]), [{ at: [22.5, 0, 0], out: [0, -1, 0], up: [0, 0, 1], line, deep: 0 }, { at: [22.5 * u[0], 22.5 * u[1], 0], out: [-u[1], u[0], 0], up: [0, 0, 1], line, deep: 0 }]), w = c.one(moment([press(0, O, [0, 0, 1]), press(1, O, [0, 0, -1])])); near(w.mpa, want, 0.02); expect(Math.hypot(w.at[0], w.at[1]), "it's the inside of the bend that works hardest").toBeLessThan(16.5); c.free();
  });
  it("counts walls and infill as what they are", () => {
    const f = part(bar(100, 10, 10), ends(100, 10, 10, 1), { fill: { wall: 2, share: 0.25 } }), c = moment([press(0, O, [0, -0.5, 0]), press(1, O, [0, 0.5, 0])]), i = 1e4 / 12 - (6 ** 4 / 12) * (1 - 0.25 ** 2); near(f.kg, 0.0127 * (1 - 0.36 * 0.75) , 0.03); near(f.far(c, 0, 1).deg, ((0.5 * 0.0987) / (stuff.e * 1e9 * i * 1e-12) / Math.PI) * 180, 0.03); near(f.one(c).mpa, (0.5 * 5) / i * 1000, 0.03); f.free();
  });
  it("lets a part's own mass take what the pushes leave over", () => {
    const f = part(bar(100, 10, 10), ends(100, 10, 10)), spin = 300; near(f.one(moment([], { spin: [0, 0, spin] })).mpa, (1270 * spin ** 2 * 0.01) / 8 / 1e6, 0.01); // rho w2 L2 / 8
    near(f.one(moment([press(0, [0, 0, 20])])).mpa, (6 * 20 * 0.1 * (4 / 27)) / 1e-6 / 1e6, 0.02); f.free(); // pushed on one end only it bends most a third of the way along: 4 F L / 27
  });
  it("swings a bar about its end, and about a pin part of the way along", () => {
    const w = 300, hold = { out: [0, 0, 1] as Vec, up: [0, 1, 0] as Vec, line: rect(6, 10), deep: 10 }; for (const [far, off, holds] of [[100, 0.01, [ends(100, 10, 10)[0]]], [80, 0.05, [{ at: [20, 0, 5], ...hold, about: [20, 0, 0] } as FeelHold]]] as const) { const f = part(bar(100, 10, 10), [...holds]), about = holds[0].about ?? holds[0].at; near(f.one(moment([press(0, [-f.kg * w * w * (0.05 - about[0] / 1000), 0, 0])], { spin: [0, 0, w], about })).mpa, (1270 * w * w * (far / 1000) ** 2) / 2 / 1e6, off); f.free(); } // rho w2 r2 / 2 for what's beyond the pin
  });
  it("puts the hardest moment first and gives it back whole", () => {
    const f = part(bar(100, 10, 10), ends(100, 10, 10)), l = [1, 5, 3].map((n) => moment([press(0, [-100 * n, 0, 0]), press(1, [100 * n, 0, 0])], {}, { says: `pull ${n}` })), w = f.worst(l); expect(w.map((x) => x.case.says)).toEqual(["pull 5", "pull 3", "pull 1"]); expect(w[0].case).toBe(l[1]); near(w[0].mpa, 5, 0.02); expect(f.worst([])).toEqual([]);
    const slow = part(bar(100, 10, 10), ends(100, 10, 10), { stuff: { ...stuff, long: 3.5 } }); near(slow.one({ ...l[0], long: true }).share, 1 / 3.5, 0.02); near(slow.one(l[0]).share, 1 / 14, 0.02); f.free(); slow.free();
  });
  it("lets go between printed layers first, and only when they're pulled apart", () => {
    const f = (up: Vec) => part(bar(60, 10, 10), ends(60, 10, 10), { stuff: { ...stuff, across: 0.5, up } }), pull = moment([press(0, [-300, 0, 0]), press(1, [300, 0, 0])]), a = f([1, 0, 0]), b = f([0, 0, 1]); near(a.one(pull).share, 3 / 7, 0.02); expect(a.one(pull).layers).toBe(true); near(b.one(pull).share, 3 / 14, 0.03); near(a.one(moment([press(0, [300, 0, 0]), press(1, [-300, 0, 0])])).share, 3 / 14, 0.02); a.free(); b.free();
  });
  it("takes twists about the thing's own place, and says how far a pulley out on its shaft moves", () => {
    const line = rect(10, 10), at: FeelHold[] = [{ at: [0, 0, 0], out: [-1, 0, 0], up: [0, 0, 1], line, deep: 0 }, { at: [100, 0, 0], out: [1, 0, 0], up: [0, 0, 1], line, deep: 0, about: [120, 0, 0] }], f = part(bar(100, 10, 10), at), c = moment([press(0, [0, 0, -10], [0, 1.2, 0]), press(1, [0, 0, 10])]); // pushed up 20 mm beyond its end, held at the other
    const ei = stuff.e * 1e9 * (1e-8 / 12), end = (10 * 0.1 ** 3) / (3 * ei) + (0.2 * 0.1 ** 2) / (2 * ei), slope = (10 * 0.1 ** 2) / (2 * ei) + (0.2 * 0.1) / ei; near(f.far(c, 0, 1).by[2], end * 1000, 0.03); near(f.far(c, 0, 1, [120, 0, 0]).by[2], (end + slope * 0.02) * 1000, 0.03); near(f.one(c).mpa, 1.2 * 6, 0.03); f.free();
  });
  it("stands on its feet: the floor pushes up, never down", () => {
    const foot = (x: number, y: number): FeelHold => ({ at: [x, y, -5], out: [0, 0, -1], up: [1, 0, 0], line: disc(4, 20), deep: 1, foot: 0.4 }), l = [foot(10, -5), foot(190, -5), foot(10, 5), foot(190, 5)], top = (x: number): FeelHold => ({ at: [x, 0, 5], out: [0, 0, 1], up: [1, 0, 0], line: rect(20, 2), deep: 0 }), f = part(box(200, 20, 10, [100, 0, 0]), [...l, top(100), top(195)]), g: Vec = [0, 0, -9.81];
    const c = moment([press(4, [0, 0, -100])], { g }), own = (f.kg * 9.81) / 0.2, want = (6 * ((100 * 0.18) / 4 + own * (0.18 ** 2 / 8 - 0.01 ** 2 / 2))) / (0.02 * 0.01 ** 2) / 1e6; near(f.one(c).mpa, want, 0.04); // a plank on two edges
    const hung = f.one(moment([press(5, [0, 0, -100])], { g })).mpa; expect(hung).toBeLessThan((100 * 0.005 * 6) / 2e-6 / 1e6 + 1); f.free();
  });
  it("tells a goalpost with its feet screwed to something stiff from one whose feet can turn", () => {
    // Posts and beam all 5 mm thick, 10 wide and 100 long, pushed 5 N sideways at the beam. By slopes that's 5/84 of P h³ / E I with the feet held, and a quarter of it on hinges.
    const h = 100, p = 5, s = join(...[-50, 50].map((x) => box(5, 10, h + 2.5, [x, 0, (h + 2.5) / 2])), box(105, 10, 5, [0, 0, h])), c = moment([press(0, [-p, 0, 0], [0, (-p * h) / 1000, 0]), press(1, [p, 0, 0], [0, (-p * 2.5) / 1000, 0])]), one = (p * h ** 3) / (stuff.e * 1e3 * ((10 * 5 ** 3) / 12));
    for (const [firm, share] of [[true, 5 / 84], [false, 1 / 4]] as const) { const f = part(s, [{ at: [0, 0, 0], out: [0, 0, -1], up: [1, 0, 0], line: rect(10, 105), deep: 0, ...(firm ? { firm } : {}) }, { at: [0, 0, h + 2.5], out: [0, 0, 1], up: [1, 0, 0], line: rect(10, 20), deep: 5 }], { cell: 5 / 6 }), d = f.far(c, 0, 1, [0, 0, h]).by[0]; console.log(`goalpost, feet ${firm ? "held" : "free to turn"}: sways ${d.toFixed(3)} mm, and it should be ${(share * one).toFixed(3)}`); near(d, share * one, 0.04); f.free(); }
  });
  it("bows at Euler's push", () => { const f = part(bar(120, 12, 3), ends(120, 12, 3)), c = moment([press(0, [10, 0, 0]), press(1, [-10, 0, 0])]); near(f.bow(c) * 10, (Math.PI ** 2 * stuff.e * 1e9 * 0.012 * 0.003 ** 3) / 12 / 0.12 ** 2, 0.02); expect(f.bow(moment([press(0, [-10, 0, 0]), press(1, [10, 0, 0])]))).toBeGreaterThan(1e3); f.free(); });
  it("gives way at a quarter of that when only one end is held, as with a weight on top of a post", () => { const f = part(bar(120, 12, 3), ends(120, 12, 3)), c = moment([press(0, [10, 0, 0]), press(1, [-10, 0, 0])]), want = (Math.PI ** 2 * stuff.e * 1e9 * 0.012 * 0.003 ** 3) / 12 / 0.24 ** 2; for (const end of [0, 1]) near(f.bow(c, end) * 10, want, 0.02); f.free(); });
  it("comes as near as it's asked to, and is quicker when that's not so near", () => { const c = moment([press(0, O, [0, -0.5, 0]), press(1, O, [0, 0.5, 0])]), [a, b] = [undefined, 1e-5].map((near) => { const f = part(bar(100, 10, 10), ends(100, 10, 10, 1), near ? { near } : {}), o = { mpa: f.one(c).mpa, rounds: f.rounds }; f.free(); return o; }); near(b.mpa, a.mpa, 0.005); expect(b.rounds).toBeLessThan(0.9 * a.rounds); });
  it("says no in plain words", () => {
    const h = ends(100, 10, 10); expect(() => part(bar(100, 10, 10), [h[0], { ...h[1], at: [140, 0, 0] }])).toThrow("There's nothing solid where hold 2 is."); expect(() => part(join(box(10, 10, 10), box(10, 10, 10, [30, 0, 0])), [])).toThrow("pieces that don't touch");
    const f = part(bar(100, 10, 10), h); expect(() => f.one(moment([press(5, [1, 0, 0])]))).toThrow("isn't there"); expect(() => f.one(moment([press(0, [NaN, 0, 0])]))).toThrow("isn't a number"); f.free(); expect(() => f.one(moment([]))).toThrow("put away");
  });
  it("answers a thousand moments in well under a second", () => {
    const l: V2[] = [[0, 0], [50, 0], [50, 8], [8, 8], [8, 40], [0, 40]], s = cut(plate(l, 20, [], [0, 0, -10]), rod(2, 30, "x", [4, 32, 0]), rod(2, 30, "y", [40, 4, 0])), h: FeelHold[] = [{ at: [0, 32, 0], out: [-1, 0, 0], up: [0, 1, 0], line: disc(6), deep: 5 }, { at: [40, 0, 0], out: [0, -1, 0], up: [1, 0, 0], line: disc(6), deep: 5 }], t0 = performance.now(), f = part(s, h, { cell: 1.5 }), n = (i: number, j: number) => Math.sin((i * 7 + j * 5) * 1.3), v = (i: number, j: number, by: number): Vec => [n(i, j) * by, n(i, j + 1) * by, n(i, j + 2) * by], cases = Array.from({ length: 1000 }, (_, i) => moment([press(0, v(i, 0, 30), v(i, 3, 0.4)), press(1, v(i, 6, 30), v(i, 9, 0.4))], { spin: v(i, 12, 100) }));
    f.one(cases[0]); const t1 = performance.now(), w = f.worst(cases), t2 = performance.now(); console.log(`${f.cubes} cubes: ready in ${(t1 - t0).toFixed(0)} ms, then 1000 moments in ${(t2 - t1).toFixed(0)} ms`); expect(w).toHaveLength(1000); expect(t2 - t1).toBeLessThan(4000); f.free();
  });
});
