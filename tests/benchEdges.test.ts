// Rounds, bevels and hollows, against volumes worked out by hand.
import { beforeAll, expect, test } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Trim, Which } from "../src/bench/machine/edges";
import { ball, box, cut, join, plate, put, rect, rod, saidOf, settled, solidOf, type Solid } from "../src/bench/machine/solid";
import type { Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let k: Kernel; beforeAll(async () => { ({ k } = await tools()); });
const UP: Vec = [0, 0, 1], TOP: Which = { on: [UP] }, volume = (s: Solid) => { const m = solidOf(k, s), v = m.volume() as number; m.delete(); return v; };
const trim = (of: Solid, how: Trim["how"], r: number, pick: Which[] = [{}], b?: number): Solid => ({ k: "edge", of: [of], how, r, pick, ...(b === undefined ? {} : { b }) }), off = (of: Solid, how: Trim["how"], r: number, pick?: Which[], b?: number) => volume(of) - volume(trim(of, how, r, pick, b));
/** What a round takes off a right-angled edge, for each millimetre of it, and the second sum that corners need. */
const A1 = (r: number) => r * r * (1 - Math.PI / 4), A2 = (r: number) => r ** 3 * (5 / 3 - Math.PI / 2), near = (got: number, want: number, share = 0.04) => { expect(got).toBeGreaterThan(want * (1 - share)); expect(got).toBeLessThan(want * (1 + share)); };
/** A round made of flats takes a little more than a true one, and never less. */
const facets = (got: number, want: number) => { expect(got).toBeGreaterThan(want * 0.985); expect(got).toBeLessThan(want * 1.08); };
const block = box(60, 40, 20);

test("a bevel round the top of a block", () => near(off(block, "bevel", 3, [TOP]), 200 * 4.5 - 4 * 9, 1e-4));
test("a bevel that's deeper than it's wide", () => near(off(block, "bevel", 2, [TOP], 5), 200 * 5 - 4 * (4 * 5) / 3, 1e-4)); // 2 in from the edge, 5 down
test("a round along the top of a block", () => facets(off(block, "round", 4, [TOP]), 200 * A1(4) - 4 * A2(4)));
test("a round on the upright edges", () => facets(off(block, "round", 6, [{ along: UP }]), 4 * 20 * A1(6)));
test("a block rounded all over", () => facets(off(block, "round", 4), 48000 - (52 * 32 * 12 + 8 * (52 * 32 + 52 * 12 + 32 * 12) + Math.PI * 16 * (52 + 32 + 12) + (4 / 3) * Math.PI * 64)));
test("one edge only, found by where it is or by its two faces", () => { near(off(block, "bevel", 2, [{ near: [30, 0, 10] }]), 40 * 2, 1e-4); near(off(block, "bevel", 2, [{ on: [UP, [1, 0, 0]] }]), 40 * 2, 1e-4); });
test("the rim of a hole, or everything but", () => { const p = cut(box(40, 40, 10), rod(5, 20)); near(off(p, "bevel", 1, [{ ...TOP, rim: "holes" }]), (Math.PI * (36 + 30 + 25)) / 3 - 25 * Math.PI, 0.02); near(off(p, "bevel", 1, [{ ...TOP, rim: "outline" }]), 160 * 0.5 - 4 / 3, 1e-3); near(off(p, "bevel", 1, [TOP]), 160 * 0.5 - 4 / 3 + 16.755, 0.01); });
test("the inside of a bevel that's there already isn't a hole", () => { for (const r of [0, 12]) { const p = trim(cut(plate(rect(160, 100, r), 18), rod(14, 60)), "bevel", 2, [{ ...TOP, rim: "outline" }]); near(off(p, "bevel", 1, [{ ...TOP, rim: "holes" }]), Math.PI * (14 + 1 / 3), 0.02); } });
test("an inside corner is filled", () => { const ell = plate([[0, 0], [60, 0], [60, 20], [20, 20], [20, 50], [0, 50]], 30); facets(-off(ell, "round", 5, [{ bend: "inside" }]), 30 * A1(5)); near(-off(ell, "bevel", 5, [{ bend: "inside" }]), 30 * 12.5, 1e-3); });
test("a round bar's end", () => facets(off(rod(20, 40, "z", [0, 0, 0], 48), "round", 3, [TOP]), Math.PI * (40 * A1(3) - A2(3))));
test("the foot of a post on a plate", () => facets(-off(join(box(60, 60, 10), rod(10, 30, "z", [0, 0, 20], 48)), "round", 3, [{ bend: "inside" }]), Math.PI * (20 * A1(3) + A2(3))));
test("a plate rounded on both sides ends in a full half round", () => { const p = plate(rect(80, 50, 10), 6), left = volume(trim(p, "round", 3)); near(left, volume(p) - 2 * (volume(p) / 6 * 3 - volume(trim(plate(rect(80, 50, 10), 3), "round", 2.99, [TOP]))), 0.02); });

test("a round that's too big is made as big as it can be, and it says so", () => { const s = trim(box(10, 10, 10), "round", 8), v = volume(s); near(v, (4 / 3) * Math.PI * 125, 0.06); expect(saidOf(s)[0]).toBe("Only 4.9 mm fits on that edge, not 8 mm."); });
test("a round bigger than the corner it goes round still closes", () => { for (const r of [2, 3, 4, 7]) { const p = plate(rect(60, 40, 3), 12), q = off(p, "round", r, [TOP]); expect(q).toBeGreaterThan(150 * A1(r)); expect(q).toBeLessThan(200 * A1(r) * 1.08); } });
test("edges that aren't there are said", () => { const s = trim(ball(20), "round", 2); near(volume(s), volume(ball(20)), 1e-9); expect(saidOf(s)).toEqual(["There's no edge there to round."]); });
test("curved faces: crossing pipes, a dome's foot, a flat on a shaft", () => {
  const pipes = join(rod(12, 80, "x"), rod(10, 40, "z", [0, 0, 20])), filled = -off(pipes, "round", 3, [{ bend: "inside" }]); expect(filled).toBeGreaterThan(50); expect(filled).toBeLessThan(400);
  const dome: Solid = { k: "spin", line: [[0, 0], ...Array.from({ length: 41 }, (_, i): [number, number] => [25 * Math.cos((i * Math.PI) / 80), 25 * Math.sin((i * Math.PI) / 80)])], n: 96 }; facets(off(dome, "round", 2, [{ on: [[0, 0, -1]] }]), 1.0455 * 2 * Math.PI * 24.5); // worked out from the slice: the ball sits 22.91 out and 2 up, and its curve is five flats
  const shaft = cut(rod(10, 40, "z", [0, 0, 0], 48), box(10, 30, 60, [12, 0, 0])); const took = off(shaft, "round", 1, [{ along: UP }]); expect(took).toBeGreaterThan(1); expect(took).toBeLessThan(80 * A1(1) * 3);
});
test("every edge of an awkward shape", () => { const s = cut(join(box(80, 50, 12), box(30, 50, 30, [-25, 0, 15]), rod(12, 40, "z", [20, 0, 20], 40)), rod(6, 100, "z", [20, 0, 0], 32), box(10, 60, 10, [-25, 0, 28])); for (const how of ["round", "bevel"] as const) { const v = volume(trim(s, how, 1.5)); near(v, volume(s), 0.03); expect(saidOf(trim(s, how, 1.5))).toEqual([]); } });

test("a box hollowed out from the top", () => near(volume({ k: "shell", of: [block], t: 2, open: [UP] }), 48000 - 56 * 36 * 18, 1e-6));
test("a closed hollow box, a hollow ball and an open cone", () => { near(volume({ k: "shell", of: [block], t: 2, open: [] }), 48000 - 56 * 36 * 16, 1e-6); near(volume({ k: "shell", of: [ball(20)], t: 2, open: [] }), volume(ball(20)) - volume(ball(18)), 0.03); const cone: Solid = { k: "rod", r: 20, r2: 30, len: 40, n: 40 }, wall = 2 * Math.hypot(1, 0.25); near(volume({ k: "shell", of: [cone], t: 2, open: [UP] }), volume(cone) - volume({ k: "rod", r: 20 + 0.5 - wall, r2: 30 - wall, len: 38, n: 40 }), 0.01); });
test("rounded edges are rounded inside too, by the thickness less", () => { const s: Solid = { k: "shell", of: [trim(block, "round", 6, [{ along: UP }])], t: 2, open: [UP] }; near(volume(s), (2400 - 4 * A1(6)) * 20 - (56 * 36 - 4 * A1(4)) * 18, 0.01); const all: Solid = { k: "shell", of: [trim(block, "round", 3, [{ bend: "outside" }])], t: 4, open: [UP] }; expect(volume(all)).toBeLessThan(48000 - 52 * 32 * 16); expect(volume(all)).toBeGreaterThan(48000 - 52 * 32 * 16 - 1100); });
test("walls too thick to leave any room", () => { const s: Solid = { k: "shell", of: [block], t: 20, open: [UP] }; near(volume(s), 48000, 1e-9); expect(saidOf(s)[0]).toMatch(/can't be hollowed/); });

test("a pocket is as deep as asked under wherever it's drawn", () => {
  const step = join(box(60, 40, 10, [0, 0, 5]), box(20, 40, 30, [-20, 0, 15])), tool = box(10, 10, 5, [0, 0, -2.5]), s: Solid = { k: "face", of: [step, put(tool, [15, 0, 0]), put(tool, [-20, 0, 0])], out: UP, spots: [[[15, 0, 0]], [[-20, 0, 0]]] }; near(volume(step) - volume(s), 1000, 1e-4);
  const plain = settled(k, s); expect(JSON.stringify(plain)).not.toMatch(/"face"/); near(volume(plain), volume(s), 1e-9); const miss: Solid = { ...s, spots: [[[15, 0, 0]], [[200, 0, 0]]] }; near(volume(step) - volume(miss), 500, 1e-4); expect(saidOf(miss)[0]).toMatch(/misses/);
});
