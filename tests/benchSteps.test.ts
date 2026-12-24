// The steps a part is made in: cuts, pockets, holes, bosses, rounds, bevels, hollows, sweeps, lofts and copies, against volumes worked out by hand.
import { beforeAll, describe, expect, test } from "vitest";
import { exactly } from "../src/bench/draw/build";
import { draw } from "../src/bench/draw/shape";
import type { Kernel } from "../src/bench/geometry";
import { saidOf, solidOf } from "../src/bench/machine/solid";
import { tools } from "./machineKit";

let k: Kernel; beforeAll(async () => { ({ k } = await tools()); });
type Got = { v: number; size: number[]; said: string[]; notes: string[] };
/** The first piece a program draws: how much there is of it, and how big it is as you face it: across, deep and high. */
const made = (prog: string, at = 0): Got => { const d = draw(prog), p = d.pieces[at], m = solidOf(k, p.s), b = m.boundingBox(), v = m.volume() as number; m.delete(); return { v, size: [1, 0, 2].map((i) => b.max[i] - b.min[i]), said: saidOf(p.s), notes: d.notes ?? [] }; };
const vol = (steps: string, base = "cube([60, 40, 20]);") => made(`piece("a", "wood") { ${base} ${steps} }`).v, took = (steps: string, base = "cube([60, 40, 20]);") => vol("", base) - vol(steps, base);
const near = (got: number, want: number, share = 0.02) => { expect(got).toBeGreaterThan(want - Math.abs(want) * share - 1e-6); expect(got).toBeLessThan(want + Math.abs(want) * share + 1e-6); }, round = (d: number, h: number) => (Math.PI * d * d * h) / 4, exact = 1e-5;
/** A hole is drawn with flats, so it takes a little less than a true circle would: at most 1.2% less with 24 sides, and never more. */
const bored = (got: number, want: number, least = 0.988) => { expect(got).toBeGreaterThan(want * least); expect(got).toBeLessThan(want * 1.0001); };

describe("holes", () => {
  test("right through, or to a depth", () => { bored(took("hole(8, [30, 20]);"), round(8, 20), 0.95); bored(took("hole(8, [30, 20], depth = 5);"), round(8, 5), 0.95); bored(took('hole(8, [30, 10], from = "front");'), round(8, 40), 0.95); bored(took('hole(5, [20, 10], from = "left", depth = 7);'), round(5, 7)); });
  test("several at once, in a list, in a row, round a ring or in a loop", () => { const one = round(4, 20); bored(took("hole(4, [[10, 10], [20, 10], [30, 10]]);"), 3 * one); bored(took("row(5, 10) hole(4, [10, 20]);"), 5 * one); bored(took("translate([30, 20]) ring(6, 12) hole(4);"), 6 * one); bored(took("for (x = [10 : 10 : 50]) hole(4, [x, 20]);"), 5 * one); bored(took("translate([10, 10]) grid([3, 2], [10, 15]) hole(4);"), 6 * one); });
  test("a hole starts at the surface under it, however high that is", () => { const step = "cube([60, 40, 10]); cube([20, 40, 30]);"; bored(took("hole(6, [10, 20], depth = 4); hole(6, [40, 20], depth = 4);", step), 2 * round(6, 4)); });
  test("a bolt's own sizes: clear of it, tapped for it, or for a brass insert", () => { bored(took('hole("M4", [30, 20]);'), round(4.5, 20)); bored(took('hole("M4", [30, 20], depth = 10, thread = true);'), round(3.3, 10)); bored(took('hole("M3", [30, 20], depth = 7, insert = true);'), round(4, 7)); bored(took('hole("M7", [30, 20]);'), round(7.7, 20), 0.95); });
  test("room for the head: sunk, flat-bottomed, or for a nut", () => {
    const cone = (d: number, w: number) => { const h = (w - d) / 2; return (Math.PI * h * (w * w + w * d + d * d)) / 12 - round(d, h); }; near(took('hole("M4", [30, 20], head = "flat");'), round(4.5, 20) + cone(4.5, 8.96), 0.05);
    near(took('hole("M4", [30, 20], head = "round");'), round(4.5, 20) + round(8, 4.6) - round(4.5, 4.6)); near(took('hole("M4", [30, 20], head = "hex");'), round(4.5, 20) + (Math.sqrt(3) / 2) * 7.2 ** 2 * 3.4 - round(4.5, 3.4));
  });
  test("only through the near wall of something hollow", () => near(took('shell(2, open = "top"); hole(6, [30, 10], from = "front", depth = "wall");') - took('shell(2, open = "top");'), round(6, 2), 0.012));
  test("in the direction somebody points", () => near(took("hole(6, [0, 0, 20], from = [1, 0, 1], depth = 10);", "cube([40, 40, 40], center = true);"), round(6, 10 - 3), 0.02)); // into a face at 45°, so its middle is 3 less deep than its deepest side
});

describe("cuts and what's built on", () => {
  test("a pocket, a slot right through, and a solid taken away", () => { near(took('cut(5, "top") translate([10, 10]) square([20, 10]);'), 1000, exact); near(took("cut() translate([10, 10]) square([20, 10]);"), 4000, exact); near(took("cut() translate([-1, -1, 10]) cube([10, 100, 100]);"), 9 * 40 * 10, exact); near(took('cut(4, "left") translate([10, 5]) square([20, 10]);'), 800, exact); });
  test("the same cut from both sides", () => near(took('cut(3, "front, back") translate([10, 5]) square([20, 10]);'), 1200, exact));
  test("a shape with a hole in it leaves the middle standing", () => near(took('cut(5, "top") translate([30, 20]) difference() { square(20, center = true); square(10, center = true); }'), 1500, exact));
  test("a pocket with sloping sides is smaller at the bottom", () => { const top = 20, low = 20 - 2 * 5 * Math.tan((10 * Math.PI) / 180); near(took('cut(5, "top", draft = 10) translate([30, 20]) square(20, center = true);'), (5 * (top * top + top * low + low * low)) / 3, 1e-3); });
  test("a boss on a side, and the piece's size with it", () => { const a = made('piece("a", "wood") { cube([60, 40, 20]); extrude(8, "right") translate([20, 10]) circle(d = 10); }'); near(a.v, 48000 + round(10, 8), 0.001); expect(a.size.map(Math.round)).toEqual([68, 40, 20]); });
  test("keeping only what's inside an outline", () => near(vol('keep("top") translate([30, 20]) circle(d = 30);'), round(30, 20), 0.01));
  test("a part that's drawn after a step isn't touched by it", () => near(vol("hole(10, [30, 20]); translate([25, 15, 0]) cube([10, 10, 20]);"), 48000 - round(10, 20) + round(10, 20), 0.001));
  test("outside the braces, a step belongs to what's just before it", () => { const a = made('piece("a", "wood") cube([60, 40, 20]); hole(8, [30, 20]);'); near(48000 - a.v, round(8, 20)); const b = made('translate([100, 0, 0]) piece("a", "wood") cube([60, 40, 20]); hole(8, [130, 20]);'); near(48000 - b.v, round(8, 20)); });
  test("a shape that has been moved takes its steps along, on all six sides", () => {
    const at = [7, -9, 30], [L, D, H] = [60, 40, 20], sides: [string, [number, number], [number, number]][] = [["top", [0, 1], [L, D]], ["bottom", [0, 1], [L, D]], ["front", [0, 2], [L, H]], ["back", [0, 2], [L, H]], ["left", [1, 2], [D, H]], ["right", [1, 2], [D, H]]];
    const both_ = (a: string, b: string) => { const [p, q] = [a, b].map((t) => solidOf(k, draw(t).pieces[0].s)), l = p.subtract(q), r = q.subtract(p), v = l.volume() + r.volume(); for (const m of [p, q, l, r]) m.delete(); return v; };
    for (const [side, [i, j], [w, h]] of sides) for (const step of ["pocket", "hole", "sunk", "boss", "wall", "through"]) {
      const says = (dx: number, dy: number) => { const c = `[${w * 0.4 + dx}, ${h * 0.5 + dy}]`, flat = `translate(${c}) square([10, 6], center = true);`; return step === "pocket" ? `cut(5, "${side}") ${flat}` : step === "hole" ? `hole(5, ${c}, from = "${side}", depth = 8);` : step === "sunk" ? `hole("M4", ${c}, from = "${side}", head = "flat");` : step === "boss" ? `extrude(6, "${side}") ${flat}` : step === "wall" ? `shell(2, open = false); cut("wall", "${side}") ${flat}` : `cut(from = "${side}") ${flat}`; };
      const moved = `piece("a", "wood") { translate([${at}]) cube([${L}, ${D}, ${H}]); ${says(at[i], at[j])} }`, within = `piece("a", "wood") translate([${at}]) { cube([${L}, ${D}, ${H}]); ${says(0, 0)} }`, bare = made(`piece("a", "wood") { cube([${L}, ${D}, ${H}]); ${step === "wall" ? "shell(2, open = false);" : ""} }`).v;
      expect(both_(moved, within), `${step} on the ${side}`).toBeLessThan(0.01); expect(Math.abs(made(moved).v - bare), `${step} on the ${side} does something`).toBeGreaterThan(100);
    }
  });
  test("nothing before it", () => { expect(made('piece("a", "wood") { hole(8, [30, 20]); cube([60, 40, 20]); }').notes.join()).toMatch(/goes after/); });
});

describe("rounds, bevels and hollows", () => {
  test("a bevel round the top, by size, by two sizes and by angle", () => { near(took('chamfer(3, "top");'), 200 * 4.5 - 36, exact); near(took('bevel(2, 5, "top");'), 200 * 5 - (4 * 4 * 5) / 3, exact); const b = 2 * Math.tan(Math.PI / 6); near(took('bevel(2, angle = 30, edges = "top");'), 200 * b - (4 * 4 * b) / 3, 1e-4); });
  test("edges by name", () => { near(took('chamfer(2, "top front");'), 60 * 2, exact); near(took('chamfer(2, "upright");'), 4 * 20 * 2, exact); near(took('chamfer(2, "top left, bottom right");'), 2 * 40 * 2, exact); near(took('chamfer(2, "top front, top back");'), 2 * 60 * 2, exact); near(took("chamfer(2, near = [30, 0, 20]);"), 60 * 2, exact); });
  test("a word that isn't an edge is said", () => expect(made('piece("a", "wood") { cube(20); fillet(2, "sideways"); }').notes.join()).toMatch(/"sideways" doesn't name an edge/));
  test("the rims of holes only", () => near(took('hole(10, [30, 20]); chamfer(1, "top holes");') - took("hole(10, [30, 20]);"), Math.PI * (5 + 1 / 3), 0.03));
  test("too big a round says what fits", () => { const a = made('piece("a", "wood") { cube(10); fillet(8); }'); expect(a.said[0]).toMatch(/^Only 4\.9 mm fits/); });
  test("a hollow box, open at the top, closed, or open at both ends", () => { near(vol('shell(2, open = "top");'), 48000 - 56 * 36 * 18, exact); near(vol("shell(2, open = false);"), 48000 - 56 * 36 * 16, exact); near(vol('shell(2, open = "left, right");'), 48000 - 60 * 36 * 16, exact); near(vol('shell(2);'), 48000 - 56 * 36 * 18, exact); });
  test("around the shape, the way OpenSCAD writes it", () => { near(made('piece("a", "wood") chamfer(3, "top") cube([60, 40, 20]);').v, 48000 - 200 * 4.5 + 36, exact); near(made('piece("a", "wood") shell(2, open = "top") cube([60, 40, 20]);').v, 48000 - 56 * 36 * 18, exact); });
  test("on a flat shape, a fillet rounds its corners and a shell leaves its outline", () => { const h = (s: string) => made(`piece("a", "wood") linear_extrude(10) ${s}`).v; near(h("fillet(5) square([40, 30]);"), (1200 - 25 * (4 - Math.PI)) * 10, 1e-3); near(h("chamfer(5) square([40, 30]);"), (1200 - 4 * 12.5) * 10, exact); near(h("shell(3) square([40, 30]);"), (1200 - 34 * 24) * 10, exact); near(h("{ square([40, 30]); fillet(5); }"), (1200 - 25 * (4 - Math.PI)) * 10, 1e-3); near(h("slot(40, 10);"), (300 + 25 * Math.PI) * 10, 0.01); });
  test("points on a scalloped knob are rounded right down", () => { const a = made('piece("a", "wood") { cylinder(h = 20, d = 40); ring(8, 20) cut() cylinder(h = 60, d = 8, center = true); fillet(3, "top"); }'), b = made('piece("a", "wood") { cylinder(h = 20, d = 40); ring(8, 20) cut() cylinder(h = 60, d = 8, center = true); }'); expect(a.said).toEqual([]); expect(b.v - a.v).toBeGreaterThan(200); const d = draw('piece("a", "wood") { cylinder(h = 20, d = 40); ring(8, 20) cut() cylinder(h = 60, d = 8, center = true); fillet(3, "top"); }'), m = solidOf(k, d.pieces[0].s), top = m.slice(9.9), out = top.bounds(); expect(Math.max(...out.max)).toBeLessThan(18.6); top.delete(); m.delete(); });
});

describe("sweeps, lofts and turned shapes", () => {
  test("a round bar along a bent line", () => { const L = 80 + 60 - 2 * 12 + (Math.PI / 2) * 12; near(made('piece("a", "steel") sweep([[0, 0, 0], [80, 0, 0], [80, 60, 0]], d = 12);').v, round(12, L), 0.03); });
  test("a flat shape round a closed frame, with mitred corners", () => near(made('piece("a", "wood") sweep([[0, 0, 0], [100, 0, 0], [100, 80, 0], [0, 80, 0]], closed = true) square([10, 6], center = true);').v, 60 * 360, exact));
  test("a coil keeps its thickness all the way", () => { const a = made('piece("a", "steel") sweep([for (i = [0 : 72]) [20 * cos(i * 10), 20 * sin(i * 10), i / 3]], d = 3);'); near(a.v, round(3, 2 * Math.hypot(2 * Math.PI * 20, 12)), 0.05); });
  test("a loft from a big square to a small one, and from a round to a square", () => { near(made('piece("a", "wood") loft([0, 30]) { square(40, center = true); square(20, center = true); }').v, (30 * (1600 + 800 + 400)) / 3, 1e-4); const a = made('piece("a", "wood") loft([0, 40]) { circle(d = 60); square(20, center = true); }').v; expect(a).toBeGreaterThan(45000); expect(a).toBeLessThan(65000); });
  test("extruded with sloping sides, and turned", () => { const lean = 10 * Math.tan((5 * Math.PI) / 180), a = 40, b = 40 - 2 * lean; near(made('piece("a", "wood") extrude(10, draft = 5) square(40, center = true);').v, (10 * (a * a + a * b + b * b)) / 3, 1e-4); near(made('piece("a", "wood") revolve() translate([10, 0]) square([5, 20]);').v, Math.PI * (225 - 100) * 20, 0.02); });
});

describe("in a whole design", () => {
  test("a hollow plywood box is still cut as boards, and a boss changes its size", () => { const w = exactly(k, draw('place("floor"); piece("crate", "plywood") { cube([400, 300, 250]); shell(12, open = "top"); hole(30, [200, 180], from = "left, right", depth = "wall"); }')); expect(w.exact.faults).toEqual([]); expect(w.exact.forms[0].map((f) => f.name).sort()).toEqual(["back", "bottom", "front", "left side", "right side"]); });
  test("what didn't fit is passed on in plain words", () => { const w = exactly(k, draw('place("desk"); piece("dice", "wood") { cube(16); fillet(12); }')); expect(w.fixed.join()).toMatch(/dice: only 7\.\d mm fits/i); });
  test("a piece that's cut down to less is as big as what's left", () => { const w = exactly(k, draw('place("desk"); piece("half", "wood") { cylinder(h = 20, d = 40); cut() translate([0, -50, -1]) cube(100); }')); expect(w.pieces[0].size[1]).toBeCloseTo(20, 0); });
});
