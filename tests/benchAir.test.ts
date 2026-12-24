// The six kinds of aircraft. At its usual size and at both ends of every setting: do the parts really go together, does anything touch as it moves, is the wiring sound, is it strong enough, does it balance, and does it take off, do its job and land?
// Set AIR_TABLE to a path to have weights, minutes, prices and flights written out. One kind at a time: pnpm exec vitest run tests/benchAir.test.ts -t Helicopter
import { appendFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clashes, recorded } from "../src/bench/lab/clash";
import { fits } from "../src/bench/lab/stack";
import { strength } from "../src/bench/lab/strength";
import { DRONE } from "../src/bench/machine/families/drone";
import { bed, bore, carve, channel, heft, laid } from "../src/bench/machine/families/foam";
import { HELI } from "../src/bench/machine/families/heli";
import { JET } from "../src/bench/machine/families/jet";
import { JETPACK } from "../src/bench/machine/families/jetpack";
import { PLANE } from "../src/bench/machine/families/plane";
import { VTOL } from "../src/bench/machine/families/vtol";
import { shape, sparFor, spot, TUBES, wallOf, type Surface } from "../src/bench/machine/families/wings";
import type { Family, Set } from "../src/bench/machine/family";
import { assemble, cost, Maker, type Built, type Item } from "../src/bench/machine/model";
import { PLACES } from "../src/bench/machine/place";
import { Sim, type Play } from "../src/bench/machine/play";
import { bit, part } from "../src/bench/machine/shelf";
import { box, hull, pod, put, rod, shapeOf, wing, type Solid } from "../src/bench/machine/solid";
import type { Vec } from "../src/bench/sim/engine";
import { faults, make, play, spread, tools } from "./machineKit";

const { k, e } = await tools(), OUT = process.env.AIR_TABLE, LONG = 60000, DEG = 180 / Math.PI; if (OUT) writeFileSync(OUT, "");
const wrong = (l: { ok: boolean; name: string; says: string }[]) => l.filter((x) => !x.ok).map((x) => `${x.name}: ${x.says}`);
/** Flies some jobs to the end and stands there for four seconds more. How it finished: metres from where it began, metres a second, and degrees it leans or turned on the ground. */
function flown(b: Built, jobs: Play["self"] = b.m.play.self) {
  const s = play(b), [x, y, z] = s.at, roll = s.roll, pitch = s.pitch; let top = 0, tip = 0, round = 0; s.run(jobs); while (s.left && !s.broke && s.w.t < 260) { s.go(0.05); top = Math.max(top, s.at[2] - z); tip = Math.max(tip, Math.abs(s.roll), Math.abs(s.pitch)); }
  const secs = s.w.t; for (let i = 0; i < 80; i++) { s.go(0.05); round += Math.abs(s.w.spin(0)[2]) * 0.05 * DEG; }
  return { secs, left: s.left, broke: s.broke ?? "", top, tip: tip * DEG, low: Math.abs(s.at[2] - z), away: Math.hypot(s.at[0] - x, s.at[1] - y), fast: Math.hypot(...s.w.speed(0)), lean: Math.max(Math.abs(s.roll - roll), Math.abs(s.pitch - pitch)) * DEG, round };
}
/** Up it went, and now it stands where it can be picked up: jobs done, on the ground, still, upright, and it hasn't spun round on its feet. */
const landed = (f: ReturnType<typeof flown>) => { expect({ left: f.left, broke: f.broke }).toEqual({ left: 0, broke: "" }); expect(f.top, "height it reached, m").toBeGreaterThan(3); expect(f.low, "height it ended at, m").toBeLessThan(0.05); expect(f.fast, "speed at the end, m/s").toBeLessThan(0.05); expect(f.lean, "lean at the end, degrees").toBeLessThan(3); expect(f.round, "turn on the ground, degrees").toBeLessThan(15); };
const HOVERS = [DRONE, VTOL, HELI, JETPACK];

for (const f of [DRONE, PLANE, JET, VTOL, HELI, JETPACK]) describe(f.name, () => {
  for (const [name, set] of spread(f)) it(name, () => {
    const b = make(f, set), aim = b.m.balance; expect(wrong(fits(b)), "do the parts go together").toEqual([]); expect(wrong(clashes(k, b)), "does anything touch").toEqual([]); expect(faults(b), "is the wiring sound").toEqual([]); expect(wrong(strength(e, b)), "is it strong enough").toEqual([]);
    if (aim) expect(Math.abs(b.com[0] * 1000 - aim.x), "millimetres off balance").toBeLessThan(0.5);
    const g = flown(b), mins = b.m.facts.find((x) => x.id === "minutes")?.value ?? 0; if (OUT) appendFileSync(OUT, `${f.name}, ${name}: ${b.m.items.length} items, ${b.kg.toFixed(3)} kg, ${mins.toFixed(1)} min, $${cost(b).toFixed(0)}, flew ${g.secs.toFixed(0)} s to ${g.top.toFixed(1)} m, ends ${g.away.toFixed(1)} m away, leaning ${g.lean.toFixed(1)}°, turned ${g.round.toFixed(0)}° on the ground\n`);
    landed(g); if (HOVERS.includes(f)) expect(g.away, "metres from where it took off").toBeLessThan(1);
  }, LONG);
  for (const r of f.ready) it(`${r.name} touches nothing in a real flight`, () => { const b = make(f, r.set); expect(wrong(clashes(k, b, recorded(e, b)))).toEqual([]); }, LONG);
});

describe("drones that ask for a lot", () => {
  // Four minutes buys a tiny battery. Big drones with one that couldn't feed their motors ran out of push in the turns, and wide ones that hadn't lined up hit the gates. Both ended upside down.
  for (const set of [{ prop: "7", rotors: "6" }, { prop: "7", rotors: "8" }, { prop: "10", rotors: "4" }, { prop: "10", rotors: "6", payload: 500 }, { prop: "10", rotors: "8" }] as Set[]) it(`flies the gates on a four-minute battery: ${JSON.stringify(set)}`, () => { const f = flown(make(DRONE, { ...DRONE.ready[0].set, ...set, minutes: 4 })); landed(f); expect(f.tip, "steepest lean, degrees").toBeLessThan(60); }, LONG);
  it("hardly tips when it lets go of its parcel", () => { for (const set of [{ prop: "5", payload: 500 }, { prop: "7", payload: 1500 }, { prop: "10", rotors: "8", payload: 1500 }] as Set[]) { const b = make(DRONE, { ...DRONE.ready[0].set, ...set }), s = play(b); s.run([{ do: "takeoff" }]); while (s.left && s.w.t < 30) s.go(0.05); s.go(2); s.run([{ do: "drop" }]); let tip = 0; for (let i = 0; i < 60; i++) { s.go(0.05); tip = Math.max(tip, Math.abs(s.roll), Math.abs(s.pitch)); } expect(tip * DEG, JSON.stringify(set)).toBeLessThan(5); } }, LONG);
  it("says so when a parcel is too much for it", () => { const says = (set: Set) => make(DRONE, { ...DRONE.ready[0].set, ...set }).m.notes.filter((n) => n.level === "stop").map((n) => n.title); expect(says({ prop: "3", payload: 1500 })).toContain("Not enough lift to fly safely"); expect(says({ payload: 1500 })).toEqual([]); });
});

describe("hovering", () => {
  // Cutting the lift to come down, but not the push sideways, once tipped them to 64 degrees. The tall figure on a small battery never caught it again.
  it("leans no further than it's allowed to, even as it starts to come down", () => { for (const [f, set, most] of [[DRONE, {}, 34], [JETPACK, { height: 320, minutes: 2 }, 26], [JETPACK, { height: 180, minutes: 6 }, 26]] as [Family, Set, number][]) { const g = flown(make(f, { ...f.ready[0].set, ...set })); landed(g); expect(g.tip, `${f.name} ${JSON.stringify(set)}, steepest lean, degrees`).toBeLessThan(most + 3); } }, LONG);
});

describe("a VTOL landing in the wind", () => {
  // It used to wait for the air going past it to drop before it hovered. Nose into a wind of 3.4 m/s or more, that never happens: it hung over the pad, slowing down, until its battery went flat.
  for (const [name, wind] of [["no wind", [0, 0, 0]], ["a headwind it used to hang in", [-4, 0, 0]], ["a stiff headwind", [-8, 0, 0]], ["a tailwind", [6, 0, 0]], ["a crosswind", [0, 6, 0]]] as [string, Vec][]) it(`comes home and lands on its pad in ${name}`, () => {
    const s = new Sim(e, make(VTOL, VTOL.ready[0].set), { ...PLACES.field(), wind }), [x, y, z] = s.at; let slowing = 0; s.run([{ do: "takeoff" }, { do: "wing" }, { do: "home" }]); while (s.left && !s.broke && s.w.t < 150) { s.go(0.05); if (s.doing === "Slowing to a hover") slowing += 0.05; }
    expect({ left: s.left, broke: s.broke ?? "" }).toEqual({ left: 0, broke: "" }); expect(slowing, "seconds spent slowing to a hover").toBeLessThan(20); s.go(3); expect(Math.abs(s.at[2] - z), "height it ended at, m").toBeLessThan(0.05); expect(Math.hypot(s.at[0] - x, s.at[1] - y), "metres from its pad").toBeLessThan(1); expect(Math.max(Math.abs(s.roll), Math.abs(s.pitch)) * DEG, "lean, degrees").toBeLessThan(3); s.free();
  }, LONG);
});

describe("cutting foam", () => {
  const see = (s: Solid) => e.bulk(shapeOf(k, s)), near = (got: number, want: number, per = 1) => expect(Math.abs(got / want - 1) * 100, `${got} where it should be ${want}`).toBeLessThan(per), all = (got: Vec, want: Vec) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 4));
  const item = (size: Vec, at: Vec, turn: Vec = [0, 0, 0]) => ({ bits: [bit(box(...size), "#fff")], at, turn }) as unknown as Item;
  it("makes a pocket half a millimetre bigger than the part, out to the surface it goes in by", () => {
    const i = item([20, 10, 6], [5, 0, 3]), a = see(laid(i)), b = see(bed(i, [0, 0, 1], 12)); all(a.lo, [-5.25, -5.25, -0.25]); all(a.hi, [15.25, 5.25, 6.25]); all(b.lo, [-5.25, -5.25, -0.25]); all(b.hi, [15.25, 5.25, 18.25]);
    const t = see(bed(item([20, 10, 6], [0, 0, 0], [0, 0, 90]), [0, 0, 1], 0)); all(t.hi, [5.25, 10.25, 3.25]);
  });
  it("drills holes and channels of the size it's told", () => {
    // Round things are drawn with straight sides, corners on the circle, 24 of them at 3 mm and 20 at 2 mm. That's ½·n·r²·sin(2π/n) of area, 1.1% and 1.6% under πr². A channel open on one side is that and a slab 2r wide.
    const area = (r: number, n = r === 3 ? 24 : 20) => (n / 2) * r * r * Math.sin((2 * Math.PI) / n); near(see(bore([0, 0, 0], [30, 40, 0], 3)).volume, area(3) * 50, 0.001); near(see(bore([0, 0, 0], [10, 10, 10], 2)).volume, area(2) * Math.sqrt(300), 0.001); near(see(channel([0, 0, 0], [60, 0, 0], 2, [0, 0, 1], 9)).volume, 60 * (area(2) + 4 * 9), 0.001);
  });
  it("cuts where it's told, however the part was turned", () => {
    const at: Vec = [10, 20, 30], turn: Vec = [15, 25, 35], m = new Maker("t", "T", "#fff", "#fff", DRONE.build(DRONE.ready[0].set, { color: "#fff", accent: "#fff", label: "" }, e).play), body = m.link("body"), i = m.made(body, "block", "Block", box(40, 40, 40), "epp", { at, turn });
    // A corner of the cube, 15 mm out each way as the cube sees it, turned about x, then y, then z.
    const [cx, sx, cy, sy, cz, sz] = turn.flatMap((d) => [Math.cos(d / DEG), Math.sin(d / DEG)]), [x, y, z] = [15, 15, 15], y1 = y * cx - z * sx, z1 = y * sx + z * cx, x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy; carve(i, box(4, 4, 4, [at[0] + x2 * cz - y1 * sz, at[1] + x2 * sz + y1 * cz, at[2] + z2]));
    m.buy(body, part("brick", "Brick", 1, 1, [bit(box(10, 10, 10), "#fff")]), [100, 0, 0]); near(assemble(k, e, m.m).bulk[0].volume, 64000 - 64, 0.001);
  });
  it("weighs a pod from its rings alone", () => {
    // Thirty-two sides round a 50 mm circle is ½·32·50²·sin(2π/32) of area, 200 long, in foam of 28 kg a cubic metre, which is what its makers measured (src/bench/materials/foams.ts). Hollow it out to 40 mm and take that away.
    const ring = (r: number) => 16 * r * r * Math.sin(Math.PI / 16) * 200, of = (r: number, x = 0) => pod([100, 0, -100].map((l): [number, number, number, number, number] => [l + x, r * 2, r * 2, 0, 2])), [kg, x] = heft("epp", of(50, 30)), [thin, x1] = heft("epp", of(50, 30), of(40, 30));
    near(kg, ring(50) * 28e-9, 0.01); expect(x).toBeCloseTo(30, 6); near(thin, (ring(50) - ring(40)) * 28e-9, 0.01); expect(x1).toBeCloseTo(30, 6);
  });
});

describe("what a drone, a plane or a VTOL can carry besides", () => {
  const CARRY = [DRONE, PLANE, VTOL], of = (f: Family, set: Set = {}) => make(f, { ...f.ready[0].set, ...set }), got = (b: Built, t: RegExp) => b.m.items.filter((i) => t.test(i.type)), net = (b: Built, part: RegExp, pin: string) => b.m.comps.find((c) => part.test(c.value))?.pins.find((p) => p.name === pin)?.net, file = (b: Built) => b.m.code["ardupilot.param"];
  it("has none of it aboard unless it's asked for", () => { for (const f of CARRY) { const b = of(f); expect(got(b, /^(cam-ai|pi-zero|bec-|strobe|ledstrip|standoff-m25|ai-tray)/), f.name).toEqual([]); expect(got(b, /^gps$/)).toHaveLength(1); expect(b.m.code["see.py"]).toBeUndefined(); expect(file(b)).not.toMatch(/GPS1_TYPE|SERIAL4/); } });
  it("shows red on its left and green on its right, and flashes once a second", () => { for (const f of CARRY) {
    const b = of(f, { lights: true }), red = got(b, /^ledstrip.*red$/), green = got(b, /^ledstrip.*green$/); expect(red.length, f.name).toBeGreaterThan(0); expect(green).toHaveLength(red.length); expect(red.every((i) => i.at[1] > 0) && green.every((i) => i.at[1] < 0)).toBe(true);
    const s = play(b); let flashes = 0, was = ""; s.go(0.5); for (let i = 0; i < 100; i++) { s.go(0.05); const now = s.lamps.strobe ?? ""; if (now && !was) flashes++; was = now; } expect(flashes, `${f.name}, in five seconds`).toBe(5);
  } });
  it("feeds its computer straight from the battery, and joins it to the flight controller both ways", () => { for (const f of CARRY) {
    const b = of(f, { ai: true }), pi = /^Raspberry Pi Zero 2 W/, conv = /for the computer/, fc = /flight controller/i; expect([net(b, conv, "IN+"), net(b, conv, "OUT+")], f.name).toEqual(["VBAT", net(b, pi, "5V")]); expect(net(b, pi, "5V")).not.toBe(net(b, fc, "5V"));
    // Pin 14 is the one a Raspberry Pi talks on, and pin 15 the one it listens on.
    for (const [a, c] of [["GPIO14", "RX4"], ["GPIO15", "TX4"]]) { expect(net(b, pi, a)).toBeTruthy(); expect(net(b, pi, a), `${f.name}, ${a}`).toBe(net(b, fc, c)); } expect(b.m.code["see.py"]).toContain("IMX500"); expect(file(b)).toMatch(/SERIAL4_PROTOCOL,2\b/);
  } });
  it("gives the computer's camera a clear view", () => {
    // 66° across and 52.3° up and down, from the front of the lens to a metre away. A propeller counts as the whole circle it turns in. All of it is bolted to the body, so nothing needs turning but the parts themselves.
    const { Manifold, Mesh } = k.m as any, solid = (s: { positions: ArrayLike<number>; triangles: ArrayLike<number> }) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }));
    for (const [f, set] of [[DRONE, {}], [DRONE, { prop: "10", rotors: "8" }], [DRONE, { payload: 300 }], [DRONE, { prop: "10", rotors: "6", payload: 300 }], [PLANE, {}], [PLANE, { span: 2.4 }], [PLANE, { style: "sport" }], [PLANE, { style: "glider", span: 0.9 }], [VTOL, {}], [VTOL, { payload: 1000 }]] as [Family, Set][]) {
      const b = of(f, { ...set, ai: true }), [c] = got(b, /^cam-ai$/), look = (turn: Vec) => solid(shapeOf(k, put(hull(box(0.1, 3, 3, [5.6, 0, 0]), box(0.1, 1299, 982, [1005.6, 0, 0])), c.at, turn))), blocks = (view: any, m: any) => { const v = view.intersect(m); return v.isEmpty() ? 0 : v.volume(); }, view = look(c.turn), props = (v: any) => b.m.rotors.filter((r) => Math.abs(r.axis[2]) > 0.9 && blocks(v, solid(shapeOf(k, rod((r.prop.d * 1000) / 2, 6, "z", r.at)))) > 1).map((r) => r.name);
      const seen = b.m.items.filter((i, n) => i !== c && i.link === c.link && b.shapes[n].some((q) => blocks(view, solid(q).rotate(i.turn).translate(i.at)) > 1)).map((i) => i.type); expect({ seen, spun: props(view) }, `${f.name} ${JSON.stringify(set)}`).toEqual({ seen: [], spun: [] });
      // Held level, this one would have propellers in its picture. That's why it's tipped, and it shows the check can see them.
      if (f === DRONE && set.payload && set.prop) expect(props(look([0, 0, 0])).length).toBeGreaterThan(0);
    }
  }, LONG);
  it("holds its place with a GPS, goes where the wind takes it without one, and lands either way", () => { for (const f of [DRONE, VTOL]) for (const gps of [true, false]) {
    const b = of(f, { gps }), s = play(b), w = s.place.wind!, z0 = s.at[2], name = `${f.name}, GPS ${gps}`; s.run([{ do: "takeoff" }]); while (s.left && s.w.t < 40) s.go(0.05); s.go(1); const [x, y, z] = s.at; s.go(10); const dx = s.at[0] - x, dy = s.at[1] - y, far = Math.hypot(dx, dy); expect(Math.abs(s.at[2] - z), `${name}, height it lost`).toBeLessThan(0.4);
    if (gps) expect(far, name).toBeLessThan(0.2); else { expect(far, name).toBeGreaterThan(3); expect((dx * w[0] + dy * w[1]) / far / Math.hypot(...w), `${name}, how nearly downwind`).toBeGreaterThan(0.6); expect(file(b)).toMatch(/GPS1_TYPE,0\b/); expect(file(b)).toMatch(/COMPASS_ENABLE,0\b/); }
    s.run([{ do: "land" }]); while (s.left && s.w.t < 100) s.go(0.05); s.go(3); expect({ left: s.left, broke: s.broke ?? "" }).toEqual({ left: 0, broke: "" }); expect(Math.abs(s.at[2] - z0), `${name}, height it ended at`).toBeLessThan(0.05); expect(Math.hypot(...s.w.speed(0)), name).toBeLessThan(0.12); expect(Math.max(Math.abs(s.roll), Math.abs(s.pitch)) * DEG, name).toBeLessThan(3);
  } }, LONG);
  it("comes down on the sticks without a GPS, stopping over the spot first", () => { const s = play(of(DRONE, { gps: false })), z = s.at[2]; s.want.z = 1; s.go(3); s.want.z = 0; s.go(8); const top = s.at[2], v = s.w.speed(0); expect(top - z).toBeGreaterThan(3); expect(Math.hypot(v[0], v[1]), "drifting, m/s").toBeGreaterThan(0.5); s.want.z = -1; while (s.at[2] - z > 0.03 && s.w.t < 60) s.go(0.05); const t = s.w.speed(0); expect(Math.hypot(t[0], t[1]), "sliding as it touches, m/s").toBeLessThan(0.3); s.go(3); s.want.z = 0; s.go(2); expect(Math.abs(s.at[2] - z)).toBeLessThan(0.05); }, LONG);
});

describe("a twisted wing", () => {
  // Turning about y tips the nose down, so front edge up is a minus. About z, plus turns it to its left.
  const points = (s: Solid) => { const p = shapeOf(k, s).positions; return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]); }, apart = (a: Solid, b: Solid) => { const q = points(b); return Math.max(...points(a).map((p) => Math.min(...q.map((r) => Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]))))); };
  it("is drawn front edge up for more twist, like a flat one turned nose up", () => {
    const lying = (t: number) => wing([[0, 0, 0, 200, t], [0, 500, 0, 200, t]]), standing = (t: number) => wing([[0, 0, 0, 200, t], [0, 0, 500, 200, t]], 0.12, 0.02, true);
    expect(apart(lying(6), put(lying(0), [0, 0, 0], [0, -6, 0]))).toBeLessThan(1e-3); expect(apart(lying(6), put(lying(0), [0, 0, 0], [0, 6, 0]))).toBeGreaterThan(20); expect(apart(standing(6), put(standing(0), [0, 0, 0], [0, 0, 6]))).toBeLessThan(1e-3);
    expect(points(lying(6)).reduce((a, p) => (p[0] < a[0] ? p : a))[2]).toBeCloseTo(-200 * Math.sin(6 / DEG), 0);
  });
  it("lifts in the simulator the way it's drawn: 6° of twist flown level is a flat wing flown nose up by 6°", () => {
    const lift = (twist: number, alpha: number) => e.wing([1, -1].map((s) => ({ in: [0, 0, 0] as Vec, out: [0, s * 0.8, 0] as Vec, chord: [0.2, 0.2] as [number, number], twist: [twist / DEG, twist / DEG] as [number, number], across: 10, along: 4 })), 2, [0, 0, 0], [{ alpha: alpha / DEG }]).runs[0].strips.reduce((a, x) => a + x.lift, 0);
    expect(lift(6, 0) / lift(0, 6)).toBeCloseTo(1, 1); expect(lift(0, 6) * lift(0, -6)).toBeLessThan(0); expect(Math.abs(lift(6, 0) - lift(0, 6))).toBeLessThan(0.02 * Math.abs(lift(0, 6)));
  });
  it("is the same wing in the drawing as in the sums that cut its pockets", () => {
    const s: Surface = { id: "w", name: "Wing", lead: [50, 0, 10], span: 600, chord: [220, 140], sweep: 60, rise: 30, twist: [3, -9], thick: 0.11, camber: 0.03, mat: "eps" as Surface["mat"] };
    for (const side of [1, -1]) { const p = points(shape(s, side)); for (const [f, x] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const q = spot(s, side, f, x); expect(Math.min(...p.map((r) => Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]))), `side ${side}, ${f} out, ${x} back`).toBeLessThan(0.6); } }
  });
});
describe("wing spars", () => {
  it("lists each tube once, so it's weighed with the wall it's sold with", () => { expect(new Set(TUBES.map(([d]) => d)).size).toBe(TUBES.length); expect(wallOf(25)).toBe(1.5); });
  it("picks the tube a sum on paper picks", () => {
    // 2 kg on 2 m at 6 g is 58.9 N a side. Lift spread as an ellipse acts 4/3π of the way out, 0.424 m, so 25.0 N·m at the root. A 12 × 1 tube would see 284 MPa of the 280 allowed and a 14 × 1 sees 201.
    const M = ((2 * 9.81 * 6) / 2) * (4 / (3 * Math.PI)), mpa = (d: number, w: number) => (M * d * 1e-3) / 2 / ((Math.PI / 64) * ((d * 1e-3) ** 4 - ((d - 2 * w) * 1e-3) ** 4)) / 1e6; expect(mpa(12, 1)).toBeCloseTo(284.4, 0); expect(mpa(14, 1)).toBeCloseTo(201.4, 0); expect(sparFor(2, 2000, 6)).toBe(14);
  });
  it("buys the speed controller it wires up", () => { for (const f of [PLANE, VTOL]) for (const [name, set] of spread(f)) { const b = make(f, set), bought = b.m.items.filter((i) => /^esc-\d+$/.test(i.type)).map((i) => Number(i.type.slice(4))).sort(), wired = b.m.comps.map((c) => /^(\d+) A (?:lift )?speed controller/.exec(c.value)?.[1]).filter(Boolean).map(Number).sort(); expect(bought, `${f.name}, ${name}`).toEqual(wired); expect(bought.length).toBeGreaterThan(0); } }, LONG);
});
