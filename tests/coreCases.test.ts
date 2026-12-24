// What each part has to carry, read out of the simulator, against sums done by hand.
import { describe, expect, it } from "vitest";
import { tools } from "./machineKit";
import { caseOf, few, listen, middleOf, share, type Moment } from "../src/bench/core/cases";
import { lay, plan } from "../src/bench/core/lay";
import { HOME, rig, type Draft, type Rig } from "../src/bench/core/rig";
import { run } from "../src/bench/core/runs";
import { isNo, type Job, type Made, type Member, type Piece, type Port, type Six, type Thing } from "../src/bench/core/types";
import { assemble, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { box, rod, type Solid } from "../src/bench/machine/solid";
import { START } from "../src/bench/materials/tools";
import { add, cross, len, mul, sub, type Vec } from "../src/bench/sim/engine";

const { k, e } = await tools(), g = { k, e }, G = 9.80665;
const piece = (s: Solid, kg: number, how: "buy" | "rod" = "buy"): Piece => ({ id: "x", name: "Something", bits: [{ s, c: "#888888" }], pose: HOME, kg, price: 0, how });
const thing = (id: string, s: Solid, kg: number, ports: Port[], more: Partial<Thing> = {}): Thing => ({ id, name: id, from: "bought", ports, pieces: [{ ...piece(s, kg), id }], ...more });
const pin = (id: string, at: Vec, out: Vec, up: Vec, body?: string): Port => ({ id, kind: "shaft", is: { d: 8, long: 6 }, at, out, up, body });
const made = (id: string, s: Solid, kg: number): Made => ({ way: "rod", says: "", pieces: [{ ...piece(s, kg, "rod"), id }], joins: [], grips: [], cost: { buy: 0, hands: 0, machine: 0, kg, total: 0 }, proof: [], steps: [], set: [] });
/** Runs a design for so long, and hands back every moment of every member. */
function hear(d: Draft, seconds: number, o: { like?: number; each?: (s: Sim, r: Rig) => void } = {}) { const r = rig(d) as Rig; if (isNo(r)) throw new Error((r as { no: string }).no); const b = assemble(k, e, r.m, { rough: true }), s = new Sim(e, b), ear = listen(r, b, { like: o.like ?? 0 }), dt = r.m.play.dt; ear.hear(s, 0); for (let i = 0; i < Math.round(seconds / dt); i++) { s.go(dt); ear.hear(s, 0); o.each?.(s, r); } s.free(); return { ear, r, b }; }
const push = (m: Moment, hold: number): Vec => [m.v[hold * 6], m.v[hold * 6 + 1], m.v[hold * 6 + 2]], twist = (m: Moment, hold: number): Vec => [m.v[hold * 6 + 3], m.v[hold * 6 + 4], m.v[hold * 6 + 5]];
/** How far a member's pushes are from adding up to nothing, against its biggest push. */
function balance(m: Moment, member: Member, r: Rig, b: Built, at: Vec[]): number {
  const mid = middleOf(r, b, member.id), L = b.links[r.bone(`#${member.id}`).link], n = member.holds.length, own = (i: number): Vec => [m.v[n * 6 + i], m.v[n * 6 + i + 1], m.v[n * 6 + i + 2]], I = (v: Vec): Vec => [L.spin[0] * v[0] + L.spin[3] * v[1] + L.spin[4] * v[2], L.spin[3] * v[0] + L.spin[1] * v[1] + L.spin[5] * v[2], L.spin[4] * v[0] + L.spin[5] * v[1] + L.spin[2] * v[2]];
  let f: Vec = mul(own(0), L.kg), t: Vec = mul(add(I(own(6)), cross(own(3), I(own(3)))), -1), big = len(f); for (let h = 0; h < n; h++) { const p = push(m, h); f = add(f, p); t = add(t, add(twist(m, h), cross(mul(sub(at[h], mid), 1e-3), p))); big = Math.max(big, len(p)); }
  return Math.max(len(f), len(t) / 0.1) / big;
}

describe("one hinge", () => {
  // A 1 m rod, 20 mm thick and 2 kg, hinged at its end and let go from level.
  const pivot = thing("pivot", rod(4, 30, "y"), 0.02, [pin("mid", [0, 0, 0], [0, 1, 0], [0, 0, 1])]), d: Draft = { name: "t", things: [{ thing: pivot, pose: HOME }], mates: [], held: true, dt: 1e-4, members: [{ id: "base", name: "Base", holds: [{ port: ["pivot", "mid"] }] }, { id: "bar", name: "Bar", holds: [{ port: ["pivot", "mid"], joint: { how: "turns" } }] }], made: { bar: made("bar", rod(10, 1000, "x", [500, 0, 0]), 2) } };
  const { ear, r, b } = hear(d, 0.75), M = 2, h = 0.5, Io = M * (1 / 12 + 0.01 ** 2 / 4 + h * h), bar = ear.moments.bar;
  it("a rod let go from level leans on its hinge with a quarter of its weight", () => { const want = M * G * (1 - (M * h * h) / Io), f = push(bar[0], 0); expect(want).toBeCloseTo(4.903, 2); expect(f[2]).toBeCloseTo(want, 2); expect(Math.hypot(f[0], f[1])).toBeLessThan(0.02); });
  it("and with two and a half times its weight as it swings through the bottom", () => { const want = M * G * (1 + (2 * M * h * h) / Io), top = bar.reduce((a, m) => (len(push(m, 0)) > len(push(a, 0)) ? m : a)), f = push(top, 0); expect(want / (M * G)).toBeCloseTo(2.5, 3); expect(f[0]).toBeCloseTo(-want, 1); expect(Math.abs(f[2])).toBeLessThan(0.2); const c = caseOf(top, 1, middleOf(r, b, "bar"), { says: "", times: 1, from: "run" }); expect(Math.abs(c.own.spin[1])).toBeCloseTo(Math.sqrt((2 * M * G * h) / Io), 2); expect(c.own.about[0]).toBeCloseTo(500, 3); expect(c.own.g[0]).toBeCloseTo(want / M, 1); });
  it("whatever holds the hinge feels the same push the other way, turned back into its own directions", () => { const top = ear.moments.base.reduce((a, m) => (len(push(m, 0)) > len(push(a, 0)) ? m : a)), f = push(top, 0); expect(f[2]).toBeCloseTo(-(M * G * (1 + (2 * M * h * h) / Io) + 0.02 * G), 1); });
  it("adds up to nothing at every moment", () => { expect(ear.loose).toBeLessThan(1e-6); expect(Math.max(...bar.map((m) => balance(m, d.members[1], r, b, [[0, 0, 0]])))).toBeLessThan(1e-6); });
});

describe("two bearings", () => {
  // A shaft on two bearings 100 mm apart, with 1.0197 kg (10 N) hung 25 mm from one of them.
  const kg = 10 / G, shaft = thing("shaft", rod(4, 120, "y", [0, 50, 0]), 0.0001, [pin("l", [0, 0, 0], [0, -1, 0], [0, 0, 1]), pin("r", [0, 100, 0], [0, 1, 0], [0, 0, 1]), pin("load", [0, 25, 0], [0, 1, 0], [0, 0, 1])]), load = thing("load", rod(20, 10, "y"), kg, [{ id: "in", kind: "bore", is: { d: 8, long: 10, grip: "press" }, at: [0, 0, 0], out: [0, 1, 0], up: [0, 0, 1] }]);
  const d: Draft = { name: "t", things: [{ thing: shaft, pose: HOME }, { thing: load, pose: { at: [0, 25, 0], turn: HOME.turn } }], mates: [{ a: ["shaft", "load"], b: ["load", "in"], join: null }], held: true, made: {}, members: [{ id: "base", name: "Base", holds: [{ port: ["shaft", "l"], joint: { how: "turns" } }, { port: ["shaft", "r"], joint: { how: "turns" } }] }] };
  it("a load near one of them leans on that one more: 7.5 N and 2.5 N", () => { const { ear } = hear(d, 0.05), m = ear.moments.base.at(-1)!; expect(push(m, 0)[2]).toBeCloseTo(-7.5, 1); expect(push(m, 1)[2]).toBeCloseTo(-2.5, 1); expect(len(twist(m, 0))).toBeLessThan(0.01); });
  it("a push along the line of the holes only rubs in them, wherever that line is", () => {
    /* Two holes 50 mm apart along y, 100 mm to one side and 300 mm up. */ const c: Vec = [0.1, 0.02, 0.3], places = [-0.025, 0.025].map((y) => ({ at: add(c, [0, y, 0]), far: 0.002 })), on = (f: Vec, m: Vec = [0, 0, 0]): Six => [...f, ...add(cross(c, f), m)] as Six, near = (got: Six[], want: number[][]) => got.forEach((g, i) => g.forEach((v, k) => expect(v, `${i} ${k}`).toBeCloseTo(want[i][k], 3)));
    near(share(on([0, 30, 0]), places, [0, 1, 0], { slides: true, turns: true }), [[0, 15, 0, 0, 0, 0], [0, 15, 0, 0, 0, 0]]);
    /* A push across it at the same time is shared the way it is without. */ near(share(on([20, 30, 0]), places, [0, 1, 0], { slides: true, turns: true }), [[10, 15, 0, 0, 0, 0], [10, 15, 0, 0, 0, 0]]);
    /* Turned about the line, it only rubs too: half of it each. */ near(share(on([0, 0, 0], [0, 0.4, 0]), places, [0, 1, 0], { slides: true, turns: true }), [[0, 0, 0, 0, 0.2, 0], [0, 0, 0, 0, 0.2, 0]]);
    /* And pushed along a line 40 mm above its own, it does pull on the holes: 1.2 N·m over 50 mm is 24 N up on one and down on the other. They hold a little of it by twisting, 4 mm² against 625. */ const off = share(on([0, 30, 0], [-1.2, 0, 0]), places, [0, 1, 0], { slides: true, turns: true }); expect(off[0][2]).toBeCloseTo(24 * (625 / 629), 2); expect(off[1][2]).toBeCloseTo(-24 * (625 / 629), 2); expect(off[0][1]).toBeCloseTo(15, 6);
  });
  it("shares a push the way a beam on two supports does, and what neither can hold goes on as rubbing", () => { const got = share([3, 0, 10, 0, 0, 0], [{ at: [0, -0.025, 0], far: 0.002 }, { at: [0, 0.075, 0], far: 0.002 }], [0, 1, 0], { turns: true }); expect(got[0][2]).toBeCloseTo(7.5, 1); expect(got[1][2]).toBeCloseTo(2.5, 1); expect(got[0][0] + got[1][0]).toBeCloseTo(3, 9); const slip = share([0, 4, 0, 0, 0.1, 0], [{ at: [0, -0.025, 0], far: 0.002 }, { at: [0, 0.075, 0], far: 0.002 }], [0, 1, 0], { turns: true, slides: true }); expect(slip[0][1]).toBeCloseTo(2, 9); expect(slip[1][1]).toBeCloseTo(2, 9); expect(slip[0][4] + slip[1][4]).toBeCloseTo(0.1, 9); });
});

describe("two bolts", () => {
  // A 1 kg weight 200 mm out from a wall, on a part held by two bolts 40 mm apart.
  const bolt = (id: string): Thing => thing(id, rod(3, 20, "x"), 1e-5, [{ id: "in", kind: "holes", is: { spots: [[0, 0]], d: 6, deep: 6, face: [[-6, -6], [6, -6], [6, 6], [-6, 6]] }, at: [0, 0, 0], out: [1, 0, 0], up: [0, 0, 1] }, { id: "wall", kind: "holes", is: { spots: [[0, 0]], d: 6, deep: 6, face: [[-6, -6], [6, -6], [6, 6], [-6, 6]] }, at: [0, 0, 0], out: [-1, 0, 0], up: [0, 0, 1] }]), weight = thing("weight", rod(20, 10, "y"), 1, [pin("in", [0, 0, 0], [0, 1, 0], [0, 0, 1])]);
  const d: Draft = { name: "t", things: [{ thing: bolt("top"), pose: { at: [0, 0, 40], turn: HOME.turn } }, { thing: bolt("low"), pose: HOME }, { thing: weight, pose: { at: [200, 0, 20], turn: HOME.turn } }], mates: [], held: true, members: [{ id: "base", name: "Wall", holds: [{ port: ["top", "wall"] }, { port: ["low", "wall"] }] }, { id: "arm", name: "Arm", holds: [{ port: ["top", "in"] }, { port: ["low", "in"] }, { port: ["weight", "in"] }] }], made: { arm: made("arm", box(1, 1, 1, [0, 0, 20]), 1e-6) } };
  it("pull and push by five times the weight, and carry half of it each", () => { const { ear } = hear(d, 0.02), m = ear.moments.arm.at(-1)!; expect(push(m, 0)[0] / (-5 * G)).toBeCloseTo(1, 1); expect(push(m, 1)[0] / (5 * G)).toBeCloseTo(1, 1); expect(push(m, 0)[2]).toBeCloseTo(G / 2, 1); expect(push(m, 2)[2]).toBeCloseTo(-G, 2); expect(ear.loose).toBeLessThan(1e-6); });
});

describe("a carriage on a belt", () => {
  // 0.5 kg on two bearings 60 mm apart, on a rail. The belt pulls 20 mm above the rail, off a 40 mm pulley with a steady push on it.
  const W = 0.5, H = 0.02, L = 0.06, twistOn = 0.1, rail = thing("rail", rod(4, 600, "x", [200, 0, 0]), 0.2, [pin("end", [-100, 0, 0], [-1, 0, 0], [0, 0, 1]), pin("on", [0, 0, 0], [1, 0, 0], [0, 0, 1])]), bearing = (id: string): Thing => thing(id, rod(7, 24, "x"), 1e-5, [{ id: "in", kind: "bore", is: { d: 8, long: 6, grip: "slides" }, at: [0, 0, 0], out: [1, 0, 0], up: [0, 0, 1] }, { id: "out", kind: "seat", is: { d: 15, long: 6 }, at: [0, 0, 0], out: [1, 0, 0], up: [0, 0, 1] }]);
  const clamp = thing("clamp", box(4, 4, 4), 1e-5, [{ id: "under", kind: "holes", is: { spots: [[0, 0]], d: 3, deep: 3, face: [[-4, -4], [4, -4], [4, 4], [-4, 4]] }, at: [0, 0, 0], out: [0, 0, -1], up: [1, 0, 0] }]);
  const motor: Thing = { id: "motor", name: "motor", from: "bought", ports: [{ ...pin("foot", [0, 0, 0], [0, -1, 0], [0, 0, 1]) }], bodies: [{ id: "can" }, { id: "wheel", joint: { on: "can", how: "turns", at: [0, 0, 0], axis: [0, 1, 0] } }], pieces: [{ ...piece(rod(5, 10, "y"), 0.01), id: "can", body: "can" }, { ...piece(rod(20, 8, "y"), 0.02), id: "wheel", body: "wheel" }] };
  const belt: Thing = { ...thing("belt", box(1, 1, 1), 1e-6, [{ id: "a", kind: "eye", is: { d: 1 }, at: [0, 0, 0], out: [0, 0, 1], up: [1, 0, 0] }, { id: "m", kind: "eye", is: { d: 1 }, at: [-300, 0, 0], out: [0, 0, 1], up: [1, 0, 0] }]) };
  // The carriage is a slide for the engine. The belt says what it pulls on: the clamp, and the wheel's rim the other way.
  const drive: Thing = { ...thing("drive", box(1, 1, 1), 1e-6, [{ id: "wall", kind: "eye", is: { d: 1 }, at: [0, 0, 0], out: [0, 0, 1], up: [1, 0, 0] }]) };
  let car = -1, wheel = -1, on: [number, Vec] = [0, [0, 0, 0]], rim: [number, Vec] = [0, [0, 0, 0]]; clamp.moves = (_, me) => { on = me.port("under"); car = me.joint(""); }; motor.moves = (_, me) => { wheel = me.joint("wheel"); rim = [me.body("wheel"), [0, 0, 0.02]]; };
  drive.moves = (w) => { const m = w.motor(wheel, { mode: "push", max: 5 }), pull = w.drive([[wheel, 0.02], [car, -1]], { k: 1e5, c: 50, pulls: [{ at: on, way: [-1, 0, 0] }, { at: rim, way: [1, 0, 0] }] }); return { step: () => m.set(-twistOn), pull }; };
  const slides = { how: "slides" as const, lo: -400, hi: 400 }, d: Draft = { name: "t", held: true, dt: 1e-4, things: [{ thing: rail, pose: HOME }, { thing: bearing("b1"), pose: { at: [-30, 0, 0], turn: HOME.turn } }, { thing: bearing("b2"), pose: { at: [30, 0, 0], turn: HOME.turn } }, { thing: clamp, pose: { at: [0, 0, 20], turn: HOME.turn } }, { thing: motor, pose: { at: [-300, 0, 0], turn: HOME.turn } }, { thing: belt, pose: HOME }, { thing: drive, pose: { at: [0, 60, 0], turn: HOME.turn } }], mates: [{ a: ["rail", "on"], b: ["b1", "in"], join: null, joint: slides }, { a: ["rail", "on"], b: ["b2", "in"], join: null, joint: slides }],
    members: [{ id: "base", name: "Base", holds: [{ port: ["rail", "end"] }, { port: ["motor", "foot"] }, { port: ["belt", "m"] }, { port: ["drive", "wall"] }] }, { id: "car", name: "Car", holds: [{ port: ["b1", "out"] }, { port: ["b2", "out"] }, { port: ["clamp", "under"] }] }], made: { car: made("car", box(40, 40, 20), W), base: made("base", box(20, 200, 20, [0, 80, 0]), 1) } };
  it("the bearings share its weight, and take turns holding down the end the belt lifts", () => {
    let pull = 0; const { ear, r, b } = hear(d, 0.25, { each: (s, q) => { pull = q.got<{ pull(): { force: number } }>(s, "drive").pull().force; } }), m = ear.moments.car.at(-1)!, F = Math.abs(push(m, 2)[0]), Iw = 0.5 * 0.02 * 0.02 ** 2, a = twistOn / 0.02 / (W + Iw / 0.02 ** 2);
    expect(Math.abs(pull)).toBeCloseTo(W * a, 1); expect(F).toBeCloseTo(W * a, 1); expect(F).toBeGreaterThan(4);
    const lift = (F * H) / L, z = [0, 1].map((h) => push(m, h)[2]); expect(z[0] + z[1]).toBeCloseTo(W * G, 2); expect(Math.abs(z[0] - z[1]) / 2).toBeCloseTo(lift, 1); expect(Math.abs(push(m, 0)[0]) + Math.abs(push(m, 1)[0])).toBeLessThan(0.01);
    expect(ear.loose).toBeLessThan(1e-5); expect(Math.max(...ear.moments.car.map((q) => balance(q, d.members[1], r, b, [[-30, 0, 0], [30, 0, 0], [0, 0, 20]])))).toBeLessThan(1e-5);
  });
});

describe("a throwing arm", () => {
  const job: Job = { id: "j1", says: "", measure: "throws", least: 5, unit: "m", with: { d: 46, g: 4.5 }, set: "said" }, uses = plan([job], { tools: [...START], hour: 15 }, g); if (isNo(uses)) throw new Error(uses.no);
  const d = lay("t", uses, { dt: 5e-4 }); let ear!: ReturnType<typeof listen>, r!: Rig, b!: Built; const got = run(g, d, job, { watch: (s, rr) => { r = rr; b = s.b; ear = listen(rr, s.b); return () => ear.hear(s, 0); } });
  it("throws, and everything on every part adds up to nothing all the way through", () => { if (isNo(got)) throw new Error(got.no); expect(got.got).toBeGreaterThan(5); /* The engine leaves a ten-thousandth of the push over on a body that can go anywhere, however many rounds it takes. A part's strength needs a hundredth. */ expect(ear.loose).toBeLessThan(2e-4); const arm = d.members.find((m) => m.id === "throw.arm")!, at = arm.holds.map((h) => { const t = d.things.find((x) => x.thing.id === h.port[0])!, p = t.thing.ports.find((x) => x.id === h.port[1])!; return add(t.pose.at, [p.at[0] * t.pose.turn[0] + p.at[1] * t.pose.turn[1] + p.at[2] * t.pose.turn[2], p.at[0] * t.pose.turn[3] + p.at[1] * t.pose.turn[4] + p.at[2] * t.pose.turn[5], p.at[0] * t.pose.turn[6] + p.at[1] * t.pose.turn[7] + p.at[2] * t.pose.turn[8]] as Vec); }); expect(ear.moments["throw.arm"].length).toBeGreaterThan(20); void at; });
  it("while it waits, the pin leans on the arm just enough to hold up everything on the short side", () => {
    // Turning about the axle: every weight that hangs on the arm, times how far out it is, over how far out the pin is.
    const arm = d.members.find((m) => m.id === "throw.arm")!, i = arm.holds.findIndex((h) => h.loose), n = uses.find((u) => u.as === "throw")!.sizes as Record<string, number>, first = r.bone("#throw.arm").link, hangs = new Set([first]); for (const x of r.bones) if (hangs.has(x.on)) hangs.add(x.link); let turn = 0; for (const l of hangs) turn += b.links[l].kg * G * (b.rest[l].at[0] / 1000 + b.links[l].com[0]);
    const m = ear.moments["throw.arm"].filter((q) => q.t < 0.35).at(-1)!, want = turn / (n.hold / 1000), said = Number(uses.find((u) => u.as === "latch")!.sizes.push); expect(len(push(m, i)) / want).toBeGreaterThan(0.95); expect(len(push(m, i)) / want).toBeLessThan(1.05); expect(said).toBeGreaterThan(want); });
  it("a few moments stand for all the rest", () => {
    for (const m of d.members) { const all = ear.moments[m.id], n = m.holds.length, kg = b.links[r.bone(`#${m.id}`).link].kg, keep = few(all, n, { kg, size: 500 }); expect(keep.length).toBeLessThanOrEqual(24); if (all.length > 100) expect(keep.length).toBeLessThan(all.length / 3);
      // Any stress anywhere is a weighted sum of these numbers. No left-out moment may beat the kept ones by more than a little, whatever the weights.
      let z = 99; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647, scale = Array.from({ length: n * 6 }, (_, c) => (c % 6 > 2 ? 1 / 0.125 : 1)); let worst = 1; for (let t = 0; t < 1500; t++) { const w = scale.map((s) => s * (rnd() + rnd() + rnd() - 1.5)), at = (q: Moment) => w.reduce((a, x, c) => a + x * q.v[c], 0), top = Math.max(0, ...all.map(at)), big = Math.max(...all.map((q) => Math.abs(at(q)))), got = Math.max(0, ...keep.map(at)); worst = Math.max(worst, 1 + (top - got) / big); } expect(worst, m.id).toBeLessThan(1.1); }
  });
});
