// The machines in blocks/arms.ts: their sums against known answers, each one at both ends of its settings, and each one doing its job in the simulator.
import { describe, expect, it } from "vitest";
import { clashes, crowded, recorded, shattered } from "../src/bench/lab/clash";
import { fits } from "../src/bench/lab/stack";
import { strength } from "../src/bench/lab/strength";
import { chain, colourOf, gearError, handDown, holding, MOON, poseAt, ramp, reachFor, score, search, SKY, skyAt, TUNES, type Bones, type Six, type Span } from "../src/bench/machine/blocks/arms";
import { compose, construct, type Answers } from "../src/bench/machine/blocks/compose";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { block, setPins } from "../src/bench/machine/blocks/kit";
import type { Set } from "../src/bench/machine/family";
import { about, cost, type Built } from "../src/bench/machine/model";
import { goTo, type Sim } from "../src/bench/machine/play";
import { add, EYE, mul, sub, times, turned, type Mat, type Vec } from "../src/bench/sim/engine";
import { play, tools } from "./machineKit";

setPins(true); // every screw, nut and insert is found and drawn, and so weighed
const DEG = Math.PI / 180, SEC = DEG / 3600, look = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, len = (v: Vec) => Math.hypot(...v), dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Way = { ask: string; way: string; extras: Extra[]; small: Set; big: Set; /** Lightest and heaviest any of them may be. */ kg: [number, number] };
const WAYS: Record<string, Way> = {
  arm: { ask: "a robot arm that sorts my blocks by colour", way: "jointed arm", extras: ["grip", "camera", "screen"], small: { "arm.reach": 200, "arm.lift": 0.02, "arm.joints": 4, "arm.open": 20 }, big: { "arm.reach": 800, "arm.lift": 0.3, "arm.joints": 6, "arm.open": 120 }, kg: [0.4, 2.2] },
  simple: { ask: "a 3-axis robot arm", way: "jointed arm", extras: ["grip", "camera", "lights"], small: { "arm.reach": 200, "arm.lift": 0.02, "arm.open": 20 }, big: { "arm.reach": 800, "arm.lift": 0.05, "arm.open": 120 }, kg: [0.4, 2.2] },
  pointer: { ask: "an arm that points at things", way: "jointed arm", extras: ["gamepad", "screen", "lights"], small: { "arm.tool": "nose", "arm.reach": 200, "arm.lift": 0.02, "arm.joints": 4 }, big: { "arm.tool": "nose", "arm.reach": 700, "arm.lift": 0.1, "arm.joints": 5 }, kg: [0.35, 1.8] },
  head: { ask: "a camera that watches my cat", way: "pan and tilt", extras: ["camera", "motion"], small: { "pantilt.pan": 90, "pantilt.tilt": 30, "pantilt.speed": 5 }, big: { "pantilt.holds": "camera", "pantilt.load": 5, "pantilt.pan": 340, "pantilt.tilt": 180, "pantilt.speed": 180 }, kg: [0.3, 6.5] },
  camera: { ask: "a mount for my camera that follows me", way: "pan and tilt", extras: ["microphone", "dial"], small: { "pantilt.load": 0.05 }, big: { "pantilt.load": 5 }, kg: [0.4, 6.5] },
  phone: { ask: "a stand that turns my phone to follow me", way: "pan and tilt", extras: ["speaker", "card"], small: { "pantilt.load": 0.05 }, big: { "pantilt.load": 2 }, kg: [0.4, 3.2] },
  lamp: { ask: "a desk light that points where I want", way: "pan and tilt", extras: ["lights", "buttons", "camera"], small: { "pantilt.load": 0.05 }, big: { "pantilt.load": 2, "pantilt.speed": 180 }, kg: [0.4, 3.5] },
  telescope: { ask: "a mount that keeps my telescope on the moon", way: "pan and tilt", extras: ["camera"], small: { "pantilt.load": 0.05, "pantilt.eye": true }, big: { "pantilt.load": 5 }, kg: [3, 9.5] },
  turntable: { ask: "a turntable that photographs my pots", way: "turntable", extras: ["camera", "screen", "lights"], small: { "turntable.size": 80, "turntable.load": 0.05, "turntable.speed": 60 }, big: { "turntable.size": 600, "turntable.load": 50, "turntable.speed": 30 }, kg: [0.4, 6.5] },
  xylophone: { ask: "a xylophone robot", way: "beaters", extras: ["speaker", "lights"], small: { "beaters.notes": 1, "beaters.gap": 13, "beaters.stick": 60, "beaters.high": 10 }, big: { "beaters.notes": 15, "beaters.gap": 120, "beaters.stick": 200, "beaters.high": 200 }, kg: [0.1, 4.5] },
  presser: { ask: "something that presses the button on my coffee machine", way: "beaters", extras: ["screen", "gamepad"], small: { "beaters.push": 0.2, "beaters.stick": 60 }, big: { "beaters.push": 12, "beaters.stick": 200 }, kg: [0.1, 1.2] },
};
const build = async (w: { ask: string; way: string }, extras: Extra[] = [], tune: Set = {}) => { const { k, e } = await tools(); return construct(k, e, compose({ ask: w.ask, name: "Test", sort: "arm", way: w.way, extras, look, tune } as Answers)); };
const rover = async (way: string, extras: Extra[] = [], kind = "arm", tune: Set = {}) => { const { k, e } = await tools(), o = compose({ ask: "a robot", name: "Test", sort: "robot", way, extras, look, tune: Object.fromEntries(Object.entries(tune).filter(([x]) => /^body/.test(x))) } as Answers); if (!o.blocks.some((b) => b.kind === kind)) o.blocks.push(block(kind, Object.fromEntries(Object.entries(tune).filter(([x]) => !/^body/.test(x)).map(([x, v]) => [x.split(".")[1], v])), { on: "body" })); return construct(k, e, o); };
const fact = (b: Built, id: string) => b.m.facts.find((f) => f.id === id)!.value;
/** Runs some jobs to the end, or until a line comes up that matches, looking at it as it goes. */
const until = (s: Sim, jobs: object[] | null, says: RegExp | null, most: number, each: () => void = () => {}, every = 0.05) => { if (jobs) s.run(jobs as never); const end = s.w.t + most; while (s.w.t < end && s.left && !s.broke && !(says && says.test(s.doing))) { s.go(every); each(); } expect(s.broke).toBeFalsy(); return s; };
const moved = (s: Sim, id: string): Vec => (s.moved[id]?.at as Vec | undefined) ?? s.thingAt(id);
/** How far the red block is from standing squarely on the blue one, in millimetres. */
const onTop = (s: Sim, tall: number) => { s.go(0.6); const r = s.thingAt("red-block"), u = s.thingAt("blue-block"); return Math.abs(r[2] - u[2] - tall) > 0.004 ? 999 : Math.hypot(r[0] - u[0], r[1] - u[1]) * 1000; };
/** Strews everything loose over the ring the arm can reach, turned any old way, clear of the trays, of each other and of its test weight. */
function strew(s: Sim, b: Awake, rnd: () => number) {
  const p = b.kit.gear.arm.plan, size = b.kit.gear.size as Vec, base = s.w.place(0), side = tallOf(s), ids = s.place.things.filter((t) => t.kg && t.id !== "test-weight").map((t) => t.id), span = handDown(p.bones, p.lim, 0.012 - (size[2] + 5) / 1000, 0.9)!, inner = Math.max(span[0], size[0] / 2000 + 0.042), trays = s.place.things.filter((t) => /tray/.test(t.id)).map((t) => t.at), put: number[][] = [[...s.thingAt("test-weight")]];
  ids.forEach((id, n) => { const h = tallOf(s, id) / 2; let at = [2 + n * 0.2, 2]; for (let i = 0; i < 400; i++) { const a = -1.7 + rnd() * 3, r = inner + rnd() * (span[1] - inner - 0.004), x = base[0] + r * Math.cos(a), y = base[1] + r * Math.sin(a); if (put.some((q, j) => Math.hypot(q[0] - x, q[1] - y) < Math.max(side * 1.9, j ? 0 : p.open / 2000 + 0.035)) || trays.some((q) => Math.hypot(q[0] - x, q[1] - y) < side * 2.8)) continue; at = [x, y]; break; } put.push(at); const w = rnd() * Math.PI; s.w.put_(s.things[id], [at[0], at[1], h, Math.cos(w / 2), 0, 0, Math.sin(w / 2)]); });
  return put[1 + ids.indexOf("blue-block")][0] < 1.9 && put[1 + ids.indexOf("red-block")][0] < 1.9;
}
const tallOf = (s: Sim, id = "red-block") => s.place.things.find((t) => t.id === id)!.hits[0].box![2] / 1000;
type Awake = Built & { kit: { gear: Record<string, any>; needs: { wires: { name: string }[] }; why: { what: string; pick: string; because: string }[] } };

/** What doesn't hold together: parts that nothing holds, parts drawn in the same place on one piece, and parts that would come off the printer in bits. */
const loose = async (b: Built): Promise<string[]> => { const { k } = await tools(), key = (i: number) => b.m.items[i].key; return [...(b.m.slack ?? []).map((x) => `${key(x.i)} is loose: ${x.why}`), ...crowded(k, b).map((x) => `${key(x.a)} and ${key(x.b)} share ${Math.round(x.mm3)} mm³`), ...shattered(k, b).map((x) => `${key(x.i)} is in ${x.bits.length + 1} pieces`)]; };
/** Parts touching nothing that leads to the table, and parts drawn into each other by more than a sixth of a millimetre or so. Two parts that are both `old` were there without this file's help. */
async function fit(b: Awake, old = new globalThis.Set<string>()) {
  const { Manifold, Mesh } = (await tools()).k.m, rest: { at: Vec; turn: Mat }[] = [], eul = (t: Vec): Mat => { const [x, y, z] = mul(t, DEG); return times(about([0, 0, 1], z), times(about([0, 1, 0], y), about([1, 0, 0], x))); };
  for (const l of b.m.links) { const up = l.parent < 0 ? { at: [0, 0, 0] as Vec, turn: EYE } : rest[l.parent], base = times(up.turn, eul(l.turn)), at = add(up.at, turned(up.turn, l.at)); rest.push(l.joint === "slide" ? { at: add(at, turned(base, mul(l.axis, l.q * 1000))), turn: base } : { at, turn: l.joint === "hinge" ? times(base, about(l.axis, l.q)) : base }); }
  const all = b.m.items.map((item, i) => { const l = rest[item.link], R = times(l.turn, eul(item.turn)), at = add(l.at, turned(l.turn, item.at)), parts = b.shapes[i].map((s) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))), m = (parts.length > 1 ? Manifold.union(parts) : parts[0]).transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, at[0], at[1], at[2], 1]); return { key: item.key, type: item.type, m, box: m.boundingBox(), v: m.volume() }; });
  // Meant to share space: a screw and whatever it was put through, a thread in a thread, a toothed belt with its wheels, its last tooth and the clip that grips its ends, a shaft in its pulley, the pinion's pegs in the horn's screw holes, a wood screw or a brass standoff in the hole it cuts for itself, and the four lips of an STS servo's pocket, which go into recesses the drawn servo hasn't got.
  const threads = /^(screw|insert|standoff|nut)-/, mates = /pulley|^nema/, near: number[][] = all.map(() => []), inside: string[] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], c = all[j], known = (old.has(a.type) && old.has(c.type)) || b.m.items[i].through?.includes(j) || b.m.items[j].through?.includes(i); if ([0, 1, 2].some((x) => a.box.min[x] > c.box.max[x] + 0.7 || c.box.min[x] > a.box.max[x] + 0.7)) continue; const both = Manifold.intersection([a.m, c.m]), v = both.volume(), is = (p: RegExp, q = /./) => (p.test(a.type) && q.test(c.type)) || (p.test(c.type) && q.test(a.type)); if (v < 0.5 && a.m.minGap(c.m, 0.7) >= 0.7) continue; near[i].push(j); near[j].push(i); if (!known && v > 2 && (2 * v) / both.surfaceArea() > 0.15 && !is(/^belt/, /pulley|wheel|^level-(idler|end)|^clip-gt2/) && !is(threads, threads) && !is(/^(standoff|screw-35)/, /^(body|lid|corner-block)/) && !is(mates, mates) && !is(/^pinion/, /^servo/) && !(is(/^servo-sts/) && v < 160)) inside.push(`${a.key} in ${c.key}: ${Math.round(v)} mm³`); }
  const held = all.map((x) => x.box.min[2] < 0.7), todo = held.flatMap((h, i) => (h ? [i] : [])); while (todo.length) for (const j of near[todo.pop()!]) if (!held[j]) { held[j] = true; todo.push(j); }
  return { floats: all.filter((x, i) => !held[i]).map((x) => x.key), inside };
}

describe("sums", () => {
  const free: Span[] = Array.from({ length: 6 }, () => [-3, 3]);
  it("finds the joint angles for a place, and they do take the hand there", () => {
    // Two bones of 1 with the wrist level with the elbow and 1 out: the upper one stands straight up, the lower one lies flat, and the hand hangs down.
    for (const joints of [4, 5, 6]) { const b: Bones = { high: 0, up: 1, fore: 1, hand: 0.5, joints }, g = reachFor(b, poseAt(b, [1, 0, 0.5], 0, Math.PI), free, [0, 0, 1, 0, 1, 0]); expect(g.ok).toBe(true); [0, 0, Math.PI / 2, 0, Math.PI / 2, 0].forEach((v, j) => expect(g.q[j], `${joints} joints, joint ${j}`).toBeCloseTo(v, 9)); }
    // Any shape it can take, turned into where its hand is and back again.
    const rnd = dice(5), lim: Span[] = [[-2.8, 2.8], [-1.2, 1.9], [-0.3, 2.05], [-2.8, 2.8], [-1.75, 2], [-2.6, 2.6]]; for (const joints of [4, 5, 6]) { const b: Bones = { high: 0.05, up: 0.12, fore: 0.11, hand: 0.15, joints }; for (let i = 0; i < 300; i++) { const q = lim.map(([lo, hi]) => (lo + (hi - lo) * rnd()) * 0.95) as Six; if (joints < 6) q[3] = 0; if (joints < 5) q[5] = 0; if (Math.abs(q[4]) < 0.05 || q[2] < 0.05) continue; const p = chain(b, q), g = reachFor(b, p, free, q), c = chain(b, g.q); expect(len(sub(c.at, p.at)), `${joints} joints, ${q}`).toBeLessThan(1e-9); expect(len(sub(c.way, p.way))).toBeLessThan(1e-9); } }
  });
  it("gets the same answer by least squares as it does in closed form", () => {
    const b: Bones = { high: 0.05, up: 0.12, fore: 0.11, hand: 0.15, joints: 6 }, q0: Six = [0.4, 0.3, 1.1, 0.5, 0.9, -0.6], p = chain(b, q0), r = search((q) => { const c = chain(b, q); return [...mul(sub(c.at, p.at), 5), ...sub(c.way, p.way), ...sub(c.across, p.across)]; }, q0.map((v, j) => v + (j % 2 ? 0.25 : -0.2)) as Six, free);
    expect(r.left).toBeLessThan(1e-7); q0.forEach((v, j) => expect(r.q[j]).toBeCloseTo(v, 6));
  });
  it("holds a load with the force times the distance", () => {
    // 1 kg held 0.5 m out is 4.905 N·m at the shoulder, 2.4525 at an elbow 0.25 m from it and 0.981 at a wrist 0.1 m from it.
    const b: Bones = { high: 0.1, up: 0.25, fore: 0.15, hand: 0.1, joints: 4 }, t = holding(b, [], [0, Math.PI / 2, 0, 0, 0, 0], 1); [0, 0.5, 0.25, 0, 0.1].forEach((m, j) => expect(Math.abs(t[j])).toBeCloseTo(m * 9.81, 2)); expect(holding(b, [], [0, 0, 0, 0, 0, 0], 1).every((x) => Math.abs(x) < 1e-9)).toBe(true);
  });
  it("turns with the sky", () => {
    // The sky goes round once in 23 h 56 min 4.1 s, 15.041 arcsec a second. The Moon slips back 360° in 27.32 days, so it averages 14.49.
    expect(SKY / SEC).toBeCloseTo((360 * 3600) / 86164.1, 2); expect(MOON / SEC).toBeCloseTo(14.492, 3);
    // A star over the equator is as high as it gets when it's due south. There it doesn't climb at all, and it moves along the horizon at the sky's own rate over the sine of the latitude.
    const lat = 51.5 * DEG, at = (t: number) => { const [x, y, z] = skyAt(lat, 0, SKY * t); return [Math.atan2(y, x), Math.asin(z)]; }, a = at(-1), c = at(1); expect(at(0)[1] / DEG).toBeCloseTo(90 - 51.5, 6); expect((c[1] - a[1]) / 2).toBeCloseTo(0, 9); expect(Math.abs(c[0] - a[0]) / 2 / (SKY / Math.sin(lat))).toBeCloseTo(1, 6);
    expect(Math.max(...Array.from({ length: 5000 }, (_, i) => Math.abs(gearError(i * 0.002 * DEG)))) / SEC).toBeLessThan(22);
  });
  it("starts and stops gently, knows its tunes and tells colours apart", () => {
    const r = ramp(2, 3, 0.4); expect(r.at(0)).toBeCloseTo(0, 9); expect(r.at(r.T)).toBeCloseTo(2, 9); let was = 0, v = 0; for (let t = 0.005; t <= r.T; t += 0.005) { const x = r.at(t); expect(x).toBeGreaterThanOrEqual(was - 1e-12); expect(Math.abs((x - was) / 0.005 - v)).toBeLessThan(0.12); v = (x - was) / 0.005; was = x; }
    expect(score("3 3 4- 5' 1.")).toEqual([[2, 1], [2, 1], [3, 2], [4, 0.5], [0, 1.5]]); expect(TUNES[0][0]).toBe("Ode to Joy"); expect(score(TUNES[0][1]).slice(0, 8).map(([n]) => "CDEFG"[n]).join("")).toBe("EEFGGFED"); for (const [, notes] of TUNES) expect(score(notes).every(([n, b]) => n >= 0 && n < 8 && b > 0)).toBe(true);
    expect(["#d62b1f", "#2f6fe0", "#f2c230", "#3aa655"].map(colourOf)).toEqual(["red", "blue", "yellow", "green"]);
  });
});

describe("shape", () => {
  it("says which ways there are when it's asked for one it doesn't know", () => { expect(() => compose({ ask: "a robot arm", name: "Test", sort: "arm", way: "robot arm", extras: [], look } as Answers)).toThrow(/"robot arm" isn't one of the ways to make this. It can be jointed arm, work arm, pan and tilt, turntable/); });
  for (const [name, w] of Object.entries(WAYS)) for (const [which, extras, tune] of [["at its usual size", [], {}], ["with extras", w.extras, {}], ["at its smallest", [], w.small], ["at its biggest", [], w.big]] as [string, Extra[], Set][]) it(`${name} is sound ${which}`, async () => {
    const { e } = await tools(), b = await build(w, extras, tune), at = `${name}, ${which}`; expect(b.kg, at).toBeGreaterThan(w.kg[0]); expect(b.kg, at).toBeLessThan(w.kg[1]); expect([...b.lo, ...b.hi, cost(b), ...b.m.facts.map((f) => f.value)].every(Number.isFinite), at).toBe(true); expect(Math.abs(b.lo[2]), at).toBeLessThan(0.5);
    expect(strength(e, b).filter((x) => !x.ok).map((x) => x.says), at).toEqual([]); expect(await fit(b as never), at).toEqual({ floats: [], inside: [] }); const says = b.m.notes.map((n) => `${n.title} ${n.detail}`).join(" "); expect(says, at).toMatch(/finger|hurt|hair/); expect(says, at).toMatch(/power goes|when it's off/); expect(says, at).not.toMatch(/needs more hold/); expect(fits(b).filter((x) => !x.ok).map((x) => x.says), at).toEqual([]);
  }, 90000);
  it("picks stronger servos as the job grows, and says so when none will do", async () => {
    const of = async (reach: number, lift: number, open = 60) => { const b = (await build({ ask: "a robot arm that picks things up", way: "jointed arm" }, [], { "arm.reach": reach, "arm.lift": lift, "arm.open": open })) as Awake, p = b.kit.gear.arm.plan; return { b, id: p.v.id as string, n: p.n as [number, number], spring: p.spring as number, share: fact(b, "share"), says: b.m.notes.filter((n) => n.level !== "ok").map((n) => n.title) }; };
    const small = await of(200, 0.02, 20), usual = await of(400, 0.25), long = await of(700, 0.3), much = await of(800, 2); expect(small.id).toBe("xl330"); expect(usual.id).toMatch(/^sts3215/); expect(usual.n[0]).toBe(2); expect(long.spring).toBeGreaterThan(1); for (const x of [small, usual, long]) { expect(x.share).toBeLessThanOrEqual(45.01); expect(x.says).toContain("It drops when the power goes"); expect(x.says.join()).not.toMatch(/Too much/); } expect(much.says.join()).toMatch(/Too much to hold/); expect(fact(much.b, "lift")).toBeLessThan(2);
    expect(usual.b.kit.why.find((x) => x.what === "Shoulder servo")!.because).toMatch(/N·m/);
  }, 30000);
  for (const [reach, lift, open, fewer] of [[200, 0.02, 20, 1], [300, 0.05, 60, 1], [400, 0.25, 60, 1], [600, 0.25, 60, 2]]) it(`costs least with three joints, ${lift} kg at ${reach} mm, and has fewer servos than with four`, async () => {
    const of = async (joints: number) => { const b = await build({ ask: "a robot arm that picks things up", way: "jointed arm" }, [], { "arm.reach": reach, "arm.lift": lift, "arm.open": open, "arm.joints": joints }); return { price: cost(b), servos: b.m.items.filter((i) => /^servo-(xl|sts)\d/.test(i.type)).length, reach: fact(b, "reach"), lift: fact(b, "lift") }; }, [three, four, five] = [await of(3), await of(4), await of(5)], at = `${reach} mm, ${lift} kg`; expect(three.price, at).toBeLessThan(four.price); expect(four.price, at).toBeLessThan(five.price); expect(four.servos - three.servos, at).toBe(fewer); for (const x of [three, four, five]) { expect(x.reach, at).toBeGreaterThanOrEqual(reach - 1); expect(x.lift, at).toBeGreaterThanOrEqual(lift); }
  }, 60000);
  it("stays off robots that can't carry it, and says why", async () => {
    for (const [way, extras, why] of [["two legs", [], /two legs/i], ["balance", [], /rolling/], ["air cushion", [], /fans/], ["four wheels", ["tray"], /tray/]] as [string, Extra[], RegExp][]) { const b = (await rover(way, extras)) as Awake, no = b.m.notes.find((n) => n.level === "stop"); expect(`${no?.title} ${no?.detail}`, way).toMatch(why); expect(b.m.items.some((i) => /^(turret|upper-(\d|foot)|palm)/.test(i.type)), way).toBe(false); expect(b.kit.needs.wires.some((w) => /shoulder|gripper/.test(w.name)), way).toBe(false); }
  }, 30000);
  for (const [way, extras, kind] of [["two wheels", ["camera"], "arm"], ["two wheels", ["map"], "arm"], ["four wheels", [], "arm"], ["tracks", ["map"], "arm"], ["six legs", [], "arm"], ["four legs", ["map"], "arm"], ["two wheels", ["map"], "pantilt"], ["tracks", [], "pantilt"], ["six legs", [], "pantilt"]] as [string, Extra[], string][])
    it(`${kind === "arm" ? "an arm" : "a pan and tilt"} stands clear of everything on a robot with ${[way, ...extras].join(" and a ")}`, async () => {
      const plain = await rover(way, extras, "handle"), b = (await rover(way, extras, kind)) as Awake, at = `${way}, ${extras}, ${kind}`; expect(b.m.items.some((i) => i.type === "cradle"), at).toBe(true); expect(await fit(b, new globalThis.Set(plain.m.items.map((i) => i.type))), at).toEqual({ floats: [], inside: [] });
    }, 90000);
  // Every joint swung through its limits on its own, then a real run of its job followed, and nothing may touch.
  for (const [name, make] of [["arm with 5 joints", () => build(WAYS.arm, ["grip", "camera"])], ["arm with 3", () => build(WAYS.simple, ["grip", "camera"])], ["long arm with 3", () => build(WAYS.simple, ["grip"], { "arm.reach": 600 })], ["arm with 6", () => build(WAYS.arm, [], { "arm.joints": 6 })], ["telescope", () => build(WAYS.telescope, ["camera"])], ["phone stand", () => build({ ask: "a stand that turns my phone to follow me", way: "pan and tilt" }, ["camera"])], ["xylophone", () => build(WAYS.xylophone)], ["rover", () => rover("four wheels", ["map"])], ["dog", () => rover("four legs")]] as [string, () => Promise<Built>][])
    it(`${name}: nothing hits anything as it moves`, async () => { const { k, e } = await tools(), b = await make(); expect(clashes(k, b, recorded(e, b)).filter((x) => !x.ok).map((x) => x.says)).toEqual([]); }, 90000);
});

/** Every screw is found and drawn, so whatever isn't held, shares space with something or falls apart shows up here. Each with nothing extra, with several extras, at both ends of its settings and on a wooden body. */
describe("holds together", () => {
  const some: Extra[] = ["camera", "screen", "speaker", "lights"], all = async (list: [string, () => Promise<Built>][]) => { const bad: string[] = []; for (const [name, make] of list) bad.push(...(await loose(await make())).map((x) => `${name}: ${x}`)); expect(bad).toEqual([]); };
  for (const joints of [3, 4, 5, 6]) it(`an arm with ${joints} joints`, async () => { const of = (extras: Extra[], tune: Set = {}) => () => build({ ask: "a robot arm", way: "jointed arm" }, extras, { "arm.joints": joints, ...tune }); await all([["usual", of(["grip"])], ["extras", of(["grip", ...some])], ["small", of(["grip"], { "arm.reach": 200, "arm.lift": 0.02, "arm.open": 20 })], ["big", of(["grip"], { "arm.reach": 800, "arm.lift": 0.3, "arm.open": 120 })], ["wooden", of(["grip", "lights"], { "body.of": "ply" })], ["pointer", of([], { "arm.tool": "nose" })], ["pointer with an eye", of([], { "arm.tool": "nose", "arm.eye": true, "arm.reach": 300, "arm.lift": 0.05 })]]); }, 90000);
  for (const [holds, light, heavy] of [["cam", 0.05, 0.05], ["camera", 0.05, 5], ["phone", 0.05, 2], ["light", 0.05, 5], ["scope", 0.5, 5]] as [string, number, number][]) it(`a pan and tilt that holds a ${holds}`, async () => { const of = (extras: Extra[], tune: Set = {}) => () => build({ ask: "a thing that turns", way: "pan and tilt" }, extras, { "pantilt.holds": holds, ...tune }); await all([["usual", of([])], ["extras", of(holds === "scope" ? ["camera"] : some)], ["light", of([], { "pantilt.load": light, "pantilt.pan": 90, "pantilt.tilt": 30 })], ["heavy", of([], { "pantilt.load": heavy, "pantilt.pan": 340, "pantilt.tilt": 180 })], ["wooden", of([], { "body.of": "ply" })]]); }, 90000);
  it("a turntable", async () => { const of = (extras: Extra[], size: number, load: number, tune: Set = {}) => () => build(WAYS.turntable, extras, { "turntable.size": size, "turntable.load": load, ...tune }); await all([["usual", of([], 250, 2)], ["extras", of(["camera", "screen", "lights"], 250, 2)], ["small", of([], 80, 0.05)], ["small with a camera", of(["camera"], 80, 0.05)], ["middling", of(["camera"], 160, 1, { "body.shape": "drum" })], ["heavy", of([], 400, 20)], ["big", of(["camera"], 600, 50)], ["wooden", of(["camera"], 250, 3, { "body.of": "ply" })], ["small and wooden", of([], 150, 1, { "body.of": "ply" })]]); }, 90000);
  for (const what of ["bars", "pads", "keys"]) it(`sticks that tap ${what}`, async () => { const of = (extras: Extra[], notes: number, gap: number, tune: Set = {}) => () => build({ ask: "a thing that taps", way: "beaters" }, extras, { "beaters.what": what, "beaters.notes": notes, "beaters.gap": gap, ...tune }); await all([["one", of([], 1, 30)], ["two", of([], 2, 60, { "beaters.push": 3 })], ["usual", of([], 8, 30)], ["extras", of(["speaker", "lights"], 8, 30)], ["close together", of([], 15, 13.5)], ["far apart", of([], 4, 120, { "beaters.stick": 200, "beaters.high": 200 })], ["hard", of([], 1, 30, { "beaters.push": 12 })], ["wooden", of([], 8, 30, { "body.of": "ply" })], ["one, wooden", of([], 1, 30, { "body.of": "ply", "beaters.push": 3 })]]); }, 90000);
  // One robot at a time, as a walking one takes a while. Its body is always printed, because its hips are part of it.
  for (const way of ["two wheels", "four wheels", "tracks", "four legs", "six legs"]) {
    const many: Extra[] = ["camera", "map", "lights", "speaker", "screen"], wooden: [string, string, Extra[], Set][] = [["an arm in plywood", "arm", ["lights"], { "body.of": "ply" }], ["an arm with 3 joints in MDF", "arm", ["camera"], { "body.of": "mdf", "arm.joints": 3 }], ["a pan and tilt in plywood", "pantilt", ["lights"], { "body.of": "ply" }]];
    for (const [name, kind, extras, tune] of [["an arm", "arm", [], {}], ["an arm and much else", "arm", many, {}], ["an arm with 3 joints", "arm", [], { "arm.joints": 3 }], ["an arm with 6 joints", "arm", ["camera"], { "arm.joints": 6 }], ["a pan and tilt", "pantilt", [], {}], ["a pan and tilt and much else", "pantilt", many, {}], ["a pan and tilt with a camera on it", "pantilt", [], { "pantilt.holds": "camera", "pantilt.load": 0.5 }], ...(/legs/.test(way) ? [] : wooden)] as [string, string, Extra[], Set][])
      it(`a robot with ${way} that has ${name}`, async () => { expect(await loose(await rover(way, extras, kind, tune))).toEqual([]); }, 90000);
  }
});

describe("work", () => {
  // No glue: only the friction of two rubber pads holds the block. Every layout is different, and a block may lie at any angle.
  for (const [joints, tries, close] of [[5, 12, 6], [3, 4, 6], [4, 4, 6], [6, 4, 6]]) it(`puts the red block on the blue one, ${tries} layouts out of ${tries}, with ${joints} joints`, async () => {
    const b = (await build(WAYS.arm, [], { "arm.joints": joints })) as Awake, rnd = dice(11), off: number[] = []; for (let n = 0; n < tries; n++) { const s = play(b); if (!strew(s, b, rnd)) { n--; s.free(); continue; } s.go(0.03); until(s, [{ do: "pick", at: "red-block" }, { do: "place", at: "blue-block" }], null, 60, undefined, 0.1); off.push(onTop(s, tallOf(s))); s.free(); }
    expect(off.filter((x) => x > close).map(Math.round)).toEqual([]); expect(off.reduce((a, x) => a + x, 0) / off.length).toBeLessThan(2.5);
  }, 110000);
  it("sorts every block onto the tray of its colour, going by what its camera sees", async () => {
    const s = play(await build(WAYS.arm, ["grip", "camera"])); until(s, [{ do: "sort" }], null, 120, undefined, 0.1); for (const t of s.place.things.filter((x) => x.kg && x.id !== "test-weight")) { const at = s.thingAt(t.id), tray = s.place.things.find((x) => x.id === `${t.id.replace(/small-|-block/g, "")}-tray`)!; expect(Math.hypot(at[0] - tray.at[0], at[1] - tray.at[1]) * 1000, t.id).toBeLessThan(40); } s.free();
  }, 60000);
  it("fetches a block that's knocked out of its hand, and leaves a tower standing", async () => {
    const s = play(await build(WAYS.arm, ["grip", "camera"])), from = s.thingAt("red-block"); until(s, [{ do: "pick", at: "red-block" }, { do: "place", at: "blue-block" }], /^Putting the red block on/, 30); s.go(0.4); s.w.put_(s.things["red-block"], [from[0], from[1], from[2], 1, 0, 0, 0]); let said = false; until(s, null, null, 60, () => { said ||= /Dropped the red block/.test(s.doing); }); expect(said).toBe(true); expect(onTop(s, tallOf(s))).toBeLessThan(6);
    until(s, [{ do: "stack" }], null, 90, undefined, 0.1); s.go(1); const z = s.place.things.filter((x) => x.kg && x.id !== "test-weight").map((t) => s.thingAt(t.id)[2]).sort((x, y) => x - y); z.slice(1).forEach((h, i) => expect(h, `block ${i + 2}`).toBeGreaterThan(z[i] + 0.012)); s.free();
  }, 90000);
  for (const [joints, reach] of [[5, 400], [3, 400], [3, 600]]) it(`holds its load ${reach} mm straight out with ${joints} joints, and works as hard as the sums say`, async () => {
    const b = (await build(WAYS.arm, [], { "arm.joints": joints, "arm.reach": reach })) as Awake, s = play(b), p = b.kit.gear.arm.plan, now = b.kit.gear.arm.now, push: number[] = [], away: number[] = []; until(s, [{ do: "stretch" }], null, 40, () => { if (/straight out/.test(s.doing)) { push.push(Math.abs(s.joint("arm-shoulder").push)); away.push(now().off * 1000); } });
    expect(away.length).toBeGreaterThan(20); expect(Math.max(...away)).toBeLessThan(8); const held = push.slice(-20).reduce((a, x) => a + x, 0) / 20, due = b.kit.gear.armFacts.share[0] * p.v.stall * p.n[0] + p.spring; /* the shoulder's push is its servos' and its spring's together */ expect(p.spring > 0, "has a spring").toBe(reach > 500); expect(held / due).toBeGreaterThan(0.88); expect(held / due).toBeLessThan(1.05); s.free();
  }, 30000);
  it("keeps a hand with three joints level all the way", async () => {
    // Two belts hold it, so nothing drives its wrist. The angle is between the way the hand points and straight down.
    const b = (await build(WAYS.simple, ["grip", "camera"])) as Awake, s = play(b), tip = b.kit.gear.arm.tip, off: number[] = []; until(s, [{ do: "pick", at: "red-block" }, { do: "place", at: "blue-block" }, { do: "stretch" }], null, 90, () => { off.push(Math.acos(Math.min(1, -s.w.turn(tip.link)[8])) / DEG); }); expect(off.length).toBeGreaterThan(200); expect(Math.max(...off)).toBeLessThan(0.5); s.free();
  }, 40000);
  it("points, follows and draws where it's told", async () => {
    const b = (await build(WAYS.pointer)) as Awake, s = play(b), arm = b.kit.gear.arm, off = (id: string) => { const t = s.point(arm.tip.link, arm.tip.at), R = s.w.turn(arm.tip.link), g = moved(s, id), d = sub(id === "ladybird" ? [g[0], g[1], g[2] + 0.007] : g, t); /* the ladybird's back is 7 mm up */ return Math.acos(Math.min(1, (d[0] * R[2] + d[1] * R[5] + d[2] * R[8]) / len(d))) / DEG; };
    until(s, [{ do: "point", at: "yellow-block" }], null, 20); expect(off("yellow-block")).toBeLessThan(2); const miss: number[] = []; until(s, [{ do: "follow", at: "ladybird", n: 10 }], null, 20, () => { if (/Following/.test(s.doing)) miss.push(off("ladybird")); }); expect(Math.max(...miss.slice(60))).toBeLessThan(5);
    for (const n of [1, 5]) { let most = 0; until(s, [{ do: "draw", n }], null, 20, () => { most = Math.max(most, arm.now().off * 1000); }); expect(most, `shape ${n}`).toBeLessThan(4); } s.free();
  }, 40000);
  it("can be driven by hand without getting stuck or hitting the table", async () => {
    const b = (await build(WAYS.arm)) as Awake, s = play(b), now = b.kit.gear.arm.now, rnd = dice(11), still = { x: 0, y: 0, z: 0, r: 0 }; s.go(0.5); let low = 9, worst = 0; for (let i = 0; i < 24; i++) { Object.assign(s.want, still, [{ x: 1 }, { x: -1 }, { r: 1 }, { r: -1 }, { z: 1 }, { z: -1 }][Math.floor(rnd() * 6)]); for (let t = 0; t < 1.2; t += 0.05) { s.go(0.05); low = Math.min(low, now().tip[2]); worst = Math.max(worst, now().off); } if (i % 6 === 5) { const z = now().tip[2]; Object.assign(s.want, still, { z: 1 }); s.go(0.8); if (z < 0.12) expect(now().tip[2]).toBeGreaterThan(z + 0.03); } } expect(low).toBeGreaterThan(-0.001); expect(worst).toBeLessThan(0.03); s.free();
    // From where it stands when it's switched on: down to the table, out to full stretch, and back in close.
    const t = play(b), push = (w: object, secs: number) => { Object.assign(t.want, still, w); t.go(0.05); for (let i = 0; i < secs * 20; i++) t.go(0.05); Object.assign(t.want, still); t.go(0.3); const q = b.kit.gear.arm.now().tip as Vec; return { r: Math.hypot(q[0], q[1]), z: q[2] + (b.kit.gear.size[2] + 5) / 1000 }; }; t.place.things.filter((x) => x.kg).forEach((x, i) => t.w.put_(t.things[x.id], [3 + i * 0.3, 2, 0.05, 1, 0, 0, 0])); t.go(0.5);
    expect(push({ z: -1 }, 4).z).toBeLessThan(0.03); expect(push({ x: 1 }, 3).r).toBeGreaterThan(0.38); const near = push({ x: -1 }, 4); expect(near.r).toBeLessThan(0.12); t.free();
  }, 30000);
  for (const [way, extras] of [["two wheels", []], ["four wheels", ["map"]], ["four legs", []]] as [string, Extra[]][]) it(`works from the top of a robot with ${way}`, async () => {
    const s = play(await rover(way, extras)); until(s, [{ do: "pick", at: "red-block" }, { do: "place", at: "blue-block" }], null, 90, undefined, 0.1); expect(onTop(s, tallOf(s)), way).toBeLessThan(9); s.free();
  }, 90000);
  it("drives right up to a spot beside it", async () => {
    // The arm's weight moves the point a robot turns about well off its middle. Steering by its middle, it circled a spot this close for ever.
    const b = await rover("four wheels"), far: number[] = []; for (let i = 0; i < 6; i++) { const s = play(b); s.stop(); s.go(0.3); s.place.things.forEach((t, n) => { if (t.kg) s.w.put_(s.things[t.id], [3 + n * 0.3, 4, 0.1, 1, 0, 0, 0]); }); const a = i * 2.4 + 0.3, r = 0.06 + 0.1 * i, to = add(s.at, [r * Math.cos(a), r * Math.sin(a), 0]), job = goTo(s, to, { near: 0.02 }), end = s.w.t + 25; while (s.w.t < end && !job.next().done) s.go(0.02); far.push(Math.round(s.toward(to).far * 1000)); s.free(); } expect(far.filter((x) => x > 20)).toEqual([]);
  }, 40000);
  it("keeps a head on something that moves", async () => {
    const b = (await build(WAYS.head, ["camera"])) as Awake, s = play(b), now = b.kit.gear.aim.now, off: number[] = []; until(s, [{ do: "follow", at: "ladybird", n: 10 }], null, 20, () => { if (/^Following/.test(s.doing)) off.push(now().off / DEG); }); expect(off.length).toBeGreaterThan(100); expect(Math.max(...off.slice(50))).toBeLessThan(1.5); s.free();
  }, 30000);
  it("keeps the Moon still in a telescope", async () => {
    // The Moon is half a degree across. A heavy tube sags a steady hundredth of a degree, which lining it up takes out. What makes the picture wander is how much that changes, and that has to be far smaller.
    for (const load of [0.5, 5]) { const b = (await build(WAYS.telescope, [], { "pantilt.load": load })) as Awake, s = play(b), now = b.kit.gear.aim.now, miss: number[][] = [], off: number[] = []; until(s, [{ do: "point", at: "moon" }, { do: "follow", at: "moon", n: 6 }], null, 40, () => { if (/^Following/.test(s.doing)) { const m = now(); off.push(m.off / DEG); miss.push([0, 1].map((i) => (m.q[i] - m.aim[i]) / DEG)); } }); expect(off.length, `${load} kg`).toBeGreaterThan(80); expect(Math.max(...off), `${load} kg`).toBeLessThan(0.012); for (const i of [0, 1]) { const x = miss.map((m) => m[i]); expect(Math.max(...x) - Math.min(...x), `${load} kg, axis ${i}`).toBeLessThan(0.002); } s.free(); }
  }, 60000);
  it("turns a pot to each mark and takes the pot with it", async () => {
    const b = (await build(WAYS.turntable, ["camera"])) as Awake, s = play(b), id = b.m.play.things!.find((t) => t.kg)!.id, q = () => s.joint("platter").q, on = () => { const p = s.thingAt(id), a = q(); return [p[0] * Math.cos(a) + p[1] * Math.sin(a), p[1] * Math.cos(a) - p[0] * Math.sin(a)]; }, was = on(), marks: number[] = []; until(s, [{ do: "photos", n: 8 }], null, 60, () => { if (/^Holding still/.test(s.doing)) marks.push(q() / DEG / 45); }); expect(marks.length).toBeGreaterThan(50); expect(Math.max(...marks.map((x) => Math.abs(x - Math.round(x)))) * 45).toBeLessThan(0.3); expect(new globalThis.Set(marks.map(Math.round)).size).toBeGreaterThanOrEqual(8); const at = on(); expect(Math.hypot(at[0] - was[0], at[1] - was[1]) * 1000).toBeLessThan(1); s.free();
  }, 40000);
  it("plays Ode to Joy, every note once, in order and in time", async () => {
    const b = (await build(WAYS.xylophone)) as Awake, s = play(b), B = b.kit.gear.beat as { log: { i: number; t: number; due: number }[] }; until(s, [{ do: "play", n: 1 }], null, 40, undefined, 0.01); expect(B.log.map((x) => x.i)).toEqual(score(TUNES[0][1]).map(([n]) => n)); expect(Math.max(...B.log.map((x) => Math.abs(x.t - x.due))) * 1000).toBeLessThan(3); s.free();
  }, 30000);
  it("presses a button as hard as it was asked to, and lets go", async () => {
    const b = (await build(WAYS.presser, [], { "beaters.push": 3 })) as Awake, s = play(b), load = () => b.kit.gear.beat.load(0) as number, seen: number[] = []; until(s, [{ do: "hold", n: 1 }], null, 10, () => { if (/^Holding/.test(s.doing)) seen.push(load()); }, 0.01); const firm = seen.slice(Math.floor(seen.length * 0.6), Math.floor(seen.length * 0.9)); expect(Math.min(...firm)).toBeGreaterThan(2.5); expect(Math.max(...firm)).toBeLessThan(3.1); s.go(0.5); expect(load()).toBeLessThan(0.01); s.free();
  }, 20000);
});
