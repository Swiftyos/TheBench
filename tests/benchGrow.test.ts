// Parts that grow to suit the forces in them. The sums underneath are held to known answers in /engine/tests/field.rs.
import { beforeAll, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { grow, lightest, type Growth, type Grown, type Loads } from "../src/bench/machine/grow";
import { fitOf, limb } from "../src/bench/machine/limbs";
import { SERVOS } from "../src/bench/machine/shelf";
import { box, cut, disc, join, plate, put, rod, shapeOf, slot, type Solid, type V2 } from "../src/bench/machine/solid";
import { STUFF, type Mat } from "../src/bench/machine/stuff";
import { Tape, World, type Engine, type Tris, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";
let e: Engine, k: Kernel;
beforeAll(async () => { ({ e, k } = await tools()); });

type Part = { s: Solid; mat: Mat; loads: Loads };
const B = 1e3, LONG = 60000;
/** An L-bracket on two 5 mm bolts with 5 kg on its lip. It leans on the wall at its foot. */
const bracket: Part = { mat: "petg", s: cut(join(box(8, 40, 60, [4, 0, 30]), box(60, 40, 8, [30, 0, 4])), rod(2.7, 30, "x", [4, 10, 45]), rod(2.7, 30, "x", [4, -10, 45])), loads: { held: [...[10, -10].map((y) => ({ lo: [-1, y - 5, 40] as Vec, hi: [9, y + 5, 50] as Vec })), { lo: [-1, -B, -1], hi: [0.1, B, 5], ways: 1 }], push: [{ lo: [56, -B, 6], hi: [60, B, 8.5], force: [0, 0, -50] }] } };
/** An arm of a 7-inch drone, clamped in its frame, with a motor pulling 12 N. */
const arm: Part = { mat: "nylon", s: plate(slot([11.5, 0], [97, 0], 7, 15.4), 5, [disc(3.2, 14, 97, 0), ...[45, 135, 225, 315].map((q): V2[] => disc(1.6, 12, 97 + 8 * Math.cos((q * Math.PI) / 180), 8 * Math.sin((q * Math.PI) / 180))), disc(1.6, 12, 20.7, 0), disc(1.6, 12, 36.8, 0)]), loads: { held: [{ lo: [-B, -B, -B], hi: [39, B, B] }], push: [{ lo: [87, -10, 4.4], hi: [107, 10, 6], force: [0, 0, 12] }] } };
/** A robot leg link between two servos, held at its horns, with the foot's push coming in at the far end. */
const leg = (): Part => { const f = fitOf(SERVOS.sts3215); return { mat: "petg", s: limb(SERVOS.sts3215, 100), loads: { held: [1, -1].map((s) => ({ lo: [-f.r, s > 0 ? f.gap - 0.5 : -f.gap - f.t - 0.5, -f.r] as Vec, hi: [f.r, s > 0 ? f.gap + f.t + 0.5 : -f.gap + 0.5, f.r] as Vec })), push: [{ lo: [-B, -B, -B], hi: [B, B, 1 - 100 - f.r], force: [8, 3, 25] }] } }; };
/** A solid 180 mm shelf bracket against a wall, with 20 kg along its top. */
const shelf: Part = { mat: "pla", s: cut(join(put(plate([[0, 0], [0, -150], [16, -150], [180, -16], [180, 0]], 24), [0, 12, 0], [90, 0, 0])), ...[-20, -75, -130].map((z) => rod(2.7, 60, "x", [4, 0, z]))), loads: { held: [{ lo: [-1, -B, -B], hi: [0.1, B, B] }], push: [{ lo: [10, -B, -0.5], hi: [180, B, 0.5], force: [0, 0, -200] }] } };
const go = (p: Part, how: Grown, o = {}, by = grow) => by(e, k, p.s, p.mat, p.loads, how, o), M = () => k.m as any, solid = (s: Tris) => new (M().Manifold)(new (M().Mesh)({ numProp: 3, vertProperties: Float32Array.from(s.positions), triVerts: Uint32Array.from(s.triangles) }));
/** A closed skin with the right way out, all in one piece, as heavy as it says and under the limit it was given. */
const sound = (g: Growth, p: Part, pieces = 1) => { const m = solid(g.shape); expect(m.status()).toBe("NoError"); expect(m.volume() * STUFF[p.mat].rho * 1e-9).toBeCloseTo(g.kg, 6); expect(m.decompose().filter((b: any) => b.volume() > 0)).toHaveLength(pieces); expect(g.ok, g.says).toBe(true); expect(g.now.worst).toBeLessThanOrEqual(STUFF[p.mat].ok); expect(g.kg).toBeLessThan(g.was.kg); return m; };

it.each<[string, () => Part, number]>([["an L-bracket", () => bracket, 0.52], ["a drone arm", () => arm, 0.77], ["a robot's leg", leg, 0.52], ["a shelf bracket", () => shelf, 0.52]])("takes as much weight out of %s as its material allows, and it still holds", (_, part, most) => {
  // The drone arm is PA-CF nylon: a quarter of a damp printed bar's strength is 13.7 MPa (materials/rules.ts nylonprint), so half of the arm works at 46 MPa and fails. grow falls back to three quarters, 24% lighter at 10.7 MPa. The others still lose about half.
  const p = part(), g = go(p, { how: "lighten", keep: 0.5 }), m = sound(g, p); expect(g.kg / g.was.kg).toBeLessThan(most); expect(g.says).toMatch(most === 0.52 ? /^(49|50|51)% lighter than solid and (still [\d.]+ times stronger than it needs to be|just strong enough)/ : /^24% lighter than solid and still 1\.3 times stronger than it needs to be\.$/); expect(m.genus()).toBeGreaterThan(0);
  const drawn = shapeOf(k, p.s), a = e.bulk(drawn), b = e.bulk(g.shape); expect(m.subtract(solid(drawn)).volume()).toBeLessThan(1e-3); for (let q = 0; q < 3; q++) { expect(b.lo[q]).toBeGreaterThanOrEqual(a.lo[q]); expect(b.hi[q]).toBeLessThanOrEqual(a.hi[q]); } // nothing sticks out of the part as it was drawn
}, LONG);

it("keeps the bolt seats whole, even one that carries nothing", () => {
  const spare = { ...bracket, s: cut(bracket.s, rod(1.6, 30, "x", [4, 0, 56])) }, g = go(spare, { how: "lighten", keep: 0.35 }), m = sound(g, spare), ring = (r: number, long: number, y: number, z: number) => M().Manifold.cylinder(long, r, r, 64, true).rotate([0, 90, 0]).translate([4, y, z]);
  for (const [y, z, r] of [[10, 45, 2.7], [-10, 45, 2.7], [0, 56, 1.6]]) { expect(m.intersect(ring(r - 0.1, 20, y, z)).volume()).toBe(0); expect(ring(r + 1.5, 7.9, y, z).subtract(ring(r + 0.05, 9, y, z)).subtract(m).volume()).toBeLessThan(0.01); } expect(g.notes.join(" ")).toMatch(/One hole or pad carries none of this load/);
}, LONG);

it("gets the same answer from the older solver", () => { // whole cubes of 1 mm and a separate piece of code (solid.rs). It moves 1.8% farther
  const p = bracket, g = go(p, { how: "lighten", keep: 0.5 }), c = e.cubes(g.shape, 1), at = (v: Vec) => v.map((x, q) => (x - c.lo[q]) / 1000) as Vec, r = e.block({ ...c, h: 0.001, lo: [0, 0, 0] }, { held: p.loads.held.map((x) => ({ ...x, lo: at(x.lo), hi: at(x.hi) })), push: p.loads.push.map((x) => ({ ...x, lo: at(x.lo), hi: at(x.hi) })), e: STUFF.petg.e, nu: STUFF.petg.nu });
  expect(Math.abs((r.move * 1000) / g.now.move - 1)).toBeLessThan(0.06);
}, LONG);

it.each<[string, Part, Grown]>([["a gyroid", bracket, { how: "lattice" }], ["a honeycomb", bracket, { how: "lattice", kind: "honeycomb" }], ["nothing at all", shelf, { how: "shell" }]])("fills a part with %s, and the saved recipe makes the very same one", (_, p, how) => {
  const g = go(p, how), m = sound(g, p), again = go(p, JSON.parse(JSON.stringify(g.used))); expect(again.tries).toBe(1); expect(again.shape.positions).toEqual(g.shape.positions); expect(again.shape.triangles).toEqual(g.shape.triangles); expect(m.subtract(solid(shapeOf(k, p.s))).volume()).toBeLessThan(1e-3);
  if (how.kind !== "honeycomb") expect(g.notes.join(" ")).toMatch(how.how === "shell" ? /A gyroid needs none/ : /needs no support/);
}, LONG);

it("leaves room for a tool that has to get through", () => { const tool = rod(6, 60, "z", [35, 0, 0]), way = M().Manifold.cylinder(60, 5.95, 5.95, 48, true).translate([35, 0, 0]); for (const how of ["lighten", "shell"] as const) { const g = go(bracket, { how }, { clear: [tool] }); expect(sound(g, bracket).intersect(way).volume()).toBe(0); } }, LONG);

it("stops at how far it may bend, and says so when it can't", () => {
  const g = go(bracket, { how: "lighten" }, { sag: 1.2 }); expect(g.ok).toBe(true); expect(g.now.move).toBeLessThanOrEqual(1.2); expect(g.used.keep).toBeGreaterThan(0.5);
  const no = (p: Part, how: Grown, o = {}) => { const g = go(p, how, o); expect(g.ok).toBe(false); expect(g.tries).toBe(0); expect(g.kg).toBe(g.was.kg); expect(g.shape.positions).toEqual(shapeOf(k, p.s).positions); return g.says; }, hard = (n: number): Part => ({ ...bracket, loads: { ...bracket.loads, push: bracket.loads.push.map((x) => ({ ...x, force: x.force.map((f) => f * n) as Vec })) } });
  expect(no(bracket, { how: "lighten" }, { sag: 0.5 })).toBe("Even solid it bends 1 mm and may bend 0.5 mm, so there is nothing to take away. Make it thicker first."); expect(no(hard(5), { how: "lattice" })).toBe("Even solid it works at 33 MPa and PETG may have 14, so there is nothing to take away. Make it thicker first."); expect(no(arm, { how: "shell" })).toBe("At about 5 mm thick there is no room in it for a hollow between two 1.2 mm skins.");
  const stick: Part = { mat: "pla", s: box(6, 6, 200, [0, 0, 100]), loads: { held: [{ lo: [-4, -4, -1], hi: [4, 4, 1] }], push: [{ lo: [-4, -4, 199], hi: [4, 4, 201], force: [0, 0, -100] }] } }; expect(no(stick, { how: "lighten" })).toMatch(/^Even solid it would buckle at 0.2 times the load/); // Euler: pi^2 E I / 4 L^2 = 16 N
  expect(() => go(bracket, { how: "melt" as never })).toThrow("Use lighten, lattice or shell."); expect(() => go(bracket, { how: "lattice", kind: "foam" as never })).toThrow("Use gyroid, honeycomb or struts."); expect(go(bracket, { how: "lighten", keep: 1 }).says).toBe("It comes out no lighter than solid. Keep less of it.");
  expect(() => go({ ...bracket, loads: { ...bracket.loads, push: [{ lo: [500, 0, 0], hi: [510, 9, 9], force: [0, 0, 1] }] } }, { how: "lighten" })).toThrow("Nothing solid joins where the part is held to where it is pushed.");
}, LONG);

it("finds the lightest one that passes", () => { // its struts are thin for its size: checked with cubes much over 0.8 mm it seems half as hard-worked as it is. Keep 0.135 of it and one strut is pinched to 0.03 square mm, which works at 140 MPa, so 0.143 is as light as it gets
  const g = go(shelf, { how: "lighten", keep: 0.5 }), l = go(shelf, { how: "lighten" }, {}, lightest); sound(l, shelf); expect(l.kg).toBeLessThan(g.kg * 0.4); expect(go(shelf, { how: "lighten", keep: l.used.keep! * 0.94 }).kg, "a little less and it has to go back to a heavier one").toBeGreaterThan(l.kg); expect(l.tries).toBeGreaterThan(2); expect(go(shelf, l.used).kg).toBe(l.kg);
}, LONG);

it("pushes a hinge with plain torque, so it gathers speed at T t / I", () => {
  const I = 0.02, T = 0.3, spin = (start: number, wish?: number) => { const t = new Tape(); t.env({ ground: false }); const b = t.body({ kind: "hinge", axis: [0, 0, 1], kg: 1, spin: [I, I, I] }), m = t.motor({ body: b, mode: "push", max: 1, target: start }), w = new World(e, t); if (wish !== undefined) w.motor(m, wish); w.step(0.001, 250); w.step(0.001, 250); const j = w.joint(m); w.free(); return j; };
  const j = spin(0, T); expect(j.v).toBeCloseTo((T * 0.5) / I, 6); expect(j.push).toBeCloseTo(T, 9); expect(j.q).toBeCloseTo(((T / I) * 0.25) / 2, 1);
  expect(spin(T).v).toBeCloseTo((T * 0.5) / I, 6); // a wish given at the start holds until it's changed
  expect(spin(0, 5).v).toBeCloseTo(0.5 / I, 6); // and never more than the motor has
});
