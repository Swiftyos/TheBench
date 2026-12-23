// Full-size arms, held against the published numbers of the arms people already know.
import { execFileSync } from "node:child_process"; import { mkdtempSync, rmSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { describe, expect, it } from "vitest";
import { crowded, shattered, travels } from "../src/bench/lab/clash";
import { loopsOf } from "../src/bench/lab/control";
import { fmea, hazards } from "../src/bench/lab/risk";
import { said } from "../src/bench/machine/blocks/interview";
import { IDS } from "../src/bench/machine/brains/cobot";
import { askOf, COBOT, LIKE, loaded, sizeArm } from "../src/bench/machine/families/cobot";
import { again, cobotGoal, partsOf } from "../src/bench/machine/families/cobot-goal";
import { settle, type Set as Settings } from "../src/bench/machine/family";
import { papersOf } from "../src/bench/machine/papers";
import { faults, make, play, tools } from "./machineKit";
import { chain, holding, nearest, OUT, reachOf, solve, type Load, type Q, type Six } from "../src/bench/machine/sixaxis";

const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const UR5: Six = { d1: 0.1625, a2: 0.425, a3: 0.3922, d4: 0.1333, d5: 0.0997, d6: 0.0996 };

describe("where a stepped wrist puts the tool", () => {
  it("matches the published table worked through by hand", () => {
    // All joints at zero: straight out along minus x, the wrist stepped to minus y. x = a2 + a3, y = -d4 - d6, z = d1 - d5, from the published table.
    const t = chain(UR5, [0, 0, 0, 0, 0, 0]).tool; expect(t.at[0]).toBeCloseTo(-0.8172, 6); expect(t.at[1]).toBeCloseTo(-0.2329, 6); expect(t.at[2]).toBeCloseTo(0.0628, 6);
    expect(reachOf(UR5)).toBeCloseTo(0.917, 3);
  });
  it("finds every way back to a pose, and every one is right", () => {
    let ways = 0; for (let n = 0; n < 400; n++) { const q = Array.from({ length: 6 }, () => (rnd() - 0.5) * 2 * Math.PI) as Q, p = chain(UR5, q).tool, all = solve(UR5, p); ways = Math.max(ways, all.length);
      for (const s of all) { const r = chain(UR5, s).tool; for (let k = 0; k < 3; k++) expect(Math.abs(r.at[k] - p.at[k])).toBeLessThan(1e-6); for (let k = 0; k < 9; k++) expect(Math.abs(r.R[k] - p.R[k])).toBeLessThan(1e-6); }
      expect(all.some((s) => nearest(s, q).every((v, i) => Math.abs(v - q[i]) < 1e-4)), `lost the way it started, ${q}`).toBe(true); }
    expect(ways).toBe(8);
  });
  it("holds a weight the way a lever says it should", () => {
    const l: Load[] = [{ j: 5, kg: 2, at: [0, 0, UR5.d6] }], t = holding(UR5, l, OUT), c = chain(UR5, OUT), far = Math.hypot(c.tool.at[0], 0);
    expect(Math.abs(t[1])).toBeCloseTo(2 * 9.80665 * far, 3); expect(t[0]).toBeCloseTo(0, 6); expect(far).toBeGreaterThan(reachOf(UR5) - 1e-3);
  });
});

describe("seeing things", async () => {
  const { tools } = await import("./machineKit"), { Tape, World } = await import("../src/bench/sim/engine"), { recordPlace, toy } = await import("../src/bench/machine/place"), { EYES, dice, holds, lookAt, lumps, owners, shoot } = await import("../src/bench/machine/sight"), { e } = await tools();
  const at = (yaw: number) => ({ ...toy("red-block", "the red block", [0.4, 0.1, 0.02], "#d8402f", { size: [60, 40, 40], kg: 0.2 }), yaw }), other = toy("blue-block", "the blue block", [0.4, -0.12, 0.03], "#3f7cff", { size: [50, 50, 60], kg: 0.2 });
  const see = (yaw: number, seed = 5, eye: keyof typeof EYES = "hand", from: [number, number, number] = [0.4, 0, 0.35]) => { const place = { id: "t", name: "", ground: "bench" as const, size: [2, 2] as [number, number], sky: "indoors" as const, things: [at(yaw), other], spots: {} }, t = new Tape(); recordPlace(place, t); const w = new World(e, t); w.look(); const stand = { from, R: lookAt(from, [0.4, 0, 0.02]) }; const c = shoot(w, EYES[eye], stand, stand, 0, dice(seed)); const l = lumps(c, owners(place, 0), { apart: false }); w.free(); return l; };
  it("measures a block from its picture alone, to a few millimetres", () => {
    for (const [i, yaw] of [0, 0.3, 0.7, 1.2].entries()) { const all = see(yaw, 5 + i), l = all.find((x) => x.who === "red-block")!; expect(all.length).toBe(2); expect(Math.hypot(l.at[0] - 0.4, l.at[1] - 0.1), `yaw ${yaw}`).toBeLessThan(0.005); const [a, b] = [...l.wide].sort((p, q) => q - p); expect(Math.abs(a - 0.06)).toBeLessThan(0.009); expect(Math.abs(b - 0.04)).toBeLessThan(0.009); expect(Math.abs(l.top - 0.04)).toBeLessThan(0.005); const long = l.wide[0] > l.wide[1] ? l.yaw : l.yaw + Math.PI / 2; expect(Math.abs(Math.sin(long - yaw)), `yaw ${yaw}`).toBeLessThan(0.09); } });
  it("is rougher from a post further off, but still finds both", () => { const l = see(0.3, 3, "post", [1.1, 0.5, 1]), r = l.find((x) => x.who === "red-block")!; expect(l.length).toBe(2); expect(Math.hypot(r.at[0] - 0.4, r.at[1] - 0.1)).toBeLessThan(0.02); });
  it("takes hold across the narrow side, or says why it can't", () => { const l = see(0.3), r = l.find((x) => x.who === "red-block")!, h = holds(r, l, { open: 0.085, deep: 0.05, thick: 0.012, broad: 0.022 }); expect(typeof h).toBe("object"); if (typeof h === "string") return; expect(Math.abs(Math.cos(h[0].way - 0.3))).toBeLessThan(0.15); expect(h[0].width).toBeLessThan(0.05); expect(holds(r, l, { open: 0.03, deep: 0.05, thick: 0.012, broad: 0.022 })).toMatch(/across/); });
});

const FULL: Settings = { like: "ur7e", camera: true, ai: true, watch: 2, swap: "auto" }, { k, e } = await tools(), LONG = 120_000;
/** A real build, its plan, and what each of its joints has to hold. */
const planOf = (set: Settings) => sizeArm(askOf(settle(COBOT, set)));

describe("every size Universal Robots sells", () => {
  it.each(Object.keys(LIKE))("%s: lifts as much as far, and no joint is asked for more than its gearbox, motor and brake give", (like) => {
    const b = make(COBOT, { like, tool: "flange" }), known = LIKE[like], fact = (id: string) => Number(b.m.facts.find((f) => f.id === id)!.value), finds = b.m.finds!(b, e);
    expect(finds.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); expect(finds.filter((f) => /gearbox, motor and brake/.test(f.name)).length).toBe(6); expect(b.m.notes.filter((n) => n.level === "stop").map((n) => n.title)).toEqual([]);
    expect(planOf({ like }).payload).toBe(known.lift); expect(fact("reach")).toBeGreaterThanOrEqual(known.reach); expect(fact("reach")).toBeLessThan(known.reach * 1.1); expect(fact("arm")).toBeLessThan(known.kg * 1.05); expect(fact("arm")).toBeGreaterThan(known.kg * 0.6); expect(fact("hardest")).toBeLessThan(100);
  }, LONG);
  it("knows each by name, the ones they've stopped selling too", () => {
    for (const [name, like, lift] of [["UR3e", "ur3e"], ["UR5e", "ur7e", 5], ["UR7e", "ur7e"], ["UR10e", "ur12e"], ["UR12e", "ur12e"], ["UR16e", "ur16e"], ["UR8 Long", "ur8"], ["UR15", "ur15"], ["UR18", "ur18"], ["UR20", "ur20"], ["UR30", "ur30"], ["UR10g-1750", "ur8", 10], ["UR17g-1300", "ur15", 17.5], ["UR18g-950", "ur18"]] as [string, string, number?][]) for (const ask of [`a robot arm like a ${name}`, `something similar to a ${name}`]) { const w = said(ask), h = cobotGoal(ask); expect(`${w.sort}/${w.way}`, ask).toBe("arm/work arm"); expect(h.like?.v, ask).toBe(like); if (lift) expect(h.payload?.v, ask).toBe(lift); }
  });
  it("takes one as a start and changes what they ask for", () => {
    const h = cobotGoal("an arm like a UR5e but it should lift 8 kg, with a camera in its hand and two overhead cameras, and AI so it can pick things up by name"); expect(h.like?.v).toBe("ur7e"); expect(h.payload?.v).toBe(8); expect(h.camera?.v).toBe(true); expect(h.watch?.v).toBe(2); expect(partsOf("a cobot with a camera in its hand and AI", [])).toEqual(["camera", "ai"]);
    expect(cobotGoal(again("swap the gripper for suction cups"), true).tool?.v).toBe("suction"); expect(cobotGoal(again("let it change its own hands"), true).swap?.v).toBe("auto"); expect(cobotGoal(again("make it lift 12 kg"), true).payload?.v).toBe(12);
  });
  it("leaves the small ones, and things that only mention an arm, alone", () => { for (const ask of ["a robot arm", "a 3-axis robot arm", "a stand for my UR5e", "a monitor arm that holds 8 kg", "a robot arm that lifts 500 g"]) expect(said(ask).way, ask).not.toBe("work arm"); });
  it("gives a heavier load bigger gearboxes, and says so when nothing it can buy is strong enough", () => {
    const a = planOf({ like: "ur7e", payload: 5 }), z = planOf({ like: "ur7e", payload: 20 }); expect(z.joints[1].gear.size).toBeGreaterThan(a.joints[1].gear.size); expect(z.joints[1].can).toBeGreaterThan(a.joints[1].can);
    const pay = COBOT.slots.find((q) => q.id === "payload") as unknown as { max: number }, far = COBOT.slots.find((q) => q.id === "reach") as unknown as { max: number }, b = make(COBOT, { payload: pay.max, reach: far.max, speed: 1 }), p = planOf({ payload: pay.max, reach: far.max }), bad = b.m.finds!(b, e).filter((f) => !f.ok);
    if (p.joints.some((j) => j.weak.length)) expect(bad.length).toBeGreaterThan(0); else expect(bad.map((f) => f.says)).toEqual([]);
  }, LONG);
});

describe("putting it together", () => {
  it.each([["everything on it", FULL], ["plain and small", { like: "ur3e" }], ["cups on a quick change", { like: "ur16e", tool: "suction", swap: "quick" }], ["big, with no hand", { like: "ur20", tool: "flange", camera: true }]] as [string, Settings][])("%s: nothing overlaps, nothing is loose, and the wiring is right", (_, set) => {
    const b = make(COBOT, set), key = (i: number) => b.m.items[i].key; expect(crowded(k, b).map((c) => `${key(c.a)} into ${key(c.b)}, ${c.mm3.toFixed(0)} mm3`)).toEqual([]); expect(shattered(k, b).map((l) => key(l.i))).toEqual([]); expect(faults(b)).toEqual([]);
    const brakes = b.m.comps.filter((c) => /brake,/.test(c.value)); expect(brakes.length).toBe(6); for (const c of brakes) expect(c.pins.find((p) => p.name === "VCC")!.net, "a brake lets go only through its relay").toBe("24V_BRAKES");
  }, LONG);
  it.each(Object.keys(LIKE).filter((x) => x !== "none"))("%s: joints bolt together with nothing in the same place, turn freely where they work, and settle", (like) => {
    const b = make(COBOT, { like, ...(like === "ur20" || like === "ur12e" ? { tool: "flange" } : {}) }), key = (i: number) => b.m.items[i].key, { still, joints } = travels(k, b); expect(still.map((h) => `${key(h.a)} into ${key(h.b)}, ${h.mm3.toFixed(0)} mm3`)).toEqual([]);
    for (const t of joints) { const l = b.m.links[t.joint]; expect(t.set, `${t.name} is allowed more than a turn, and that isn't the same as going round for ever`).toEqual([l.lo, l.hi]); expect(t.free[0], t.name).toBeLessThanOrEqual(l.q); expect(t.free[1], t.name).toBeGreaterThanOrEqual(l.q); }
    expect(joints.find((t) => t.name === "turn")!.free, "nothing in the way of the base").toEqual([-2 * Math.PI, 2 * Math.PI]); expect(loopsOf(b).filter((f) => !f.ok).map((f) => f.says)).toEqual([]);
  }, LONG);
  it("warns about what an arm can really do to somebody, and not about bicycles", () => {
    const ids = (set: Settings) => { const b = make(COBOT, set); return [...hazards(b).map((h) => h.hazard.id), ...fmea(b).map((f) => f.row.id)]; }, all = ids(FULL), bare = ids({ like: "ur3e", tool: "flange" });
    for (const x of ["struck", "trapped", "dropped", "mains", "brake-slips", "grip-slips", "hand-drops", "camera-knocked", "wrong-thing", "cable-twists", "gear-dry"]) expect(all).toContain(x); for (const x of ["crash", "steering", "brakes", "flat-out"]) { expect(all).not.toContain(x); expect(bare).not.toContain(x); }
    for (const x of ["struck", "trapped", "brake-slips"]) expect(bare).toContain(x); for (const x of ["dropped", "grip-slips", "hand-drops", "camera-knocked", "wrong-thing"]) expect(bare).not.toContain(x);
  }, LONG);
  it("carries a part with too much hanging off it on over several circuit sheets", () => {
    const b = make(COBOT, FULL), sheets = papersOf(b as never, { kernel: k, engine: e, ask: "an arm", date: "2026-12-23" }).circuit().map((d) => d.draw()).filter((d) => d.id.startsWith("circuit")), bus = sheets.map((d) => d.words.filter((w) => /^CAN_?[HL]$/.test(w.s))); expect(bus.filter((l) => l.length).length).toBe(2); for (const w of bus.flat()) expect(w.y1).toBeLessThan(222);
    for (let i = 1; i < 7; i++) expect(sheets.filter((d) => d.words.some((w) => w.s === `J${i}_A`)).length, `joint ${i}`).toBe(1);
  }, LONG);
});

describe("at work in the simulator", () => {
  it("lifts all it was made for, and finds things by name, picks them up and changes its own hand to do it", () => {
    const b = make(COBOT, FULL), s = play(b), did = new Set<string>(); s.run(b.m.play.self); for (let i = 0; i < 480 && s.left && !s.broke; i++) { s.go(0.1); did.add(s.doing); } const all = [...did].join("\n");
    expect(s.broke).toBeFalsy(); expect(all).toMatch(/Lifting the red block/); expect(all).toMatch(/Hanging up its (fingers|cups)/); expect(all).toMatch(/Looking from the posts/);
  }, LONG);
});

const numpy = (() => { try { execFileSync("python3", ["-c", "import numpy, cv2"], { stdio: "ignore" }); return true; } catch { return false; } })();
/** The programs that go on its computer, run for real against stand-in motors, brakes, cameras and hands. */
describe.skipIf(!numpy)("the programs it comes with", () => {
  const POSES: Q[] = [[0.3, -1, -1.2, -0.5, 1.4, 0.7], [0, 0, 0, 0, 0, 0], [-2, -2.2, 1.7, -1, -1.2, 3]];
  const run = (set: Settings, job: object) => { const b = make(COBOT, set), dir = mkdtempSync(join(tmpdir(), "bench-arm-")); try { for (const [f, t] of Object.entries(b.m.code)) writeFileSync(join(dir, f), t); const said = execFileSync("python3", ["tests/bench_cobot.py", dir], { input: JSON.stringify({ poses: POSES, load: 0, names: IDS, ...job }), encoding: "utf8", timeout: 100_000 }); return { b, r: JSON.parse(said.slice(said.indexOf("RESULT ") + 7)) }; } finally { rmSync(dir, { recursive: true, force: true }); } };
  it("bend, weigh and push the same as the design does", () => {
    const set = { like: "ur3e" }, { b, r } = run(set, {}), p = planOf(set); expect(r.wrong).toEqual([]); expect(r.brakes).toBe(true); expect(r.clear).toBe(true); expect(r.home).toBeLessThan(1e-9); expect(r.pushed).toBeLessThan(1); expect(Math.max(...r.back)).toBeLessThan(1e-6);
    const load = loaded(p, b).slice(0, -1); POSES.forEach((q, i) => { const t = chain(p.six, q).tool; for (let n = 0; n < 3; n++) { expect(r.chain[i][0][n]).toBeCloseTo(t.at[n], 4); expect(r.urdf[i][0][n]).toBeCloseTo(t.at[n], 4); } holding(p.six, load, q).forEach((v, j) => expect(Math.abs(Math.abs(r.forces[i][0][j]) - Math.abs(v)), `pose ${i}, joint ${j}`).toBeLessThan(0.1 + Math.abs(v) * 0.01)); });
  }, LONG);
  it("find a thing too wide for the fingers, change to the cups at the rack, and put it where they were told", () => {
    const { r } = run(FULL, { thing: { at: [0.5, -0.15], wide: [0.16, 0.12], top: 0.05, yaw: 0.2 }, to: [0.4, 0.3] }); expect(r.wrong).toEqual([]); expect(r.brakes).toBe(true); expect(r.did.map((d: unknown[]) => d[0])).toEqual(["power", "unlock", "lock", "power", "cups close", "cups let go"]); expect(r.did[4][1]).toBe(true); expect(Math.hypot(r.ends[0] - 0.4, r.ends[1] - 0.3)).toBeLessThan(0.005); expect(r.pushed).toBeLessThan(1);
    for (const [word, at] of r.swaps.filter((q: unknown[]) => q[0] !== "power") as [string, number[]][]) expect(Object.values(r.rack as Record<string, number[]>).some((h) => Math.hypot(...h.map((v, n) => v - at[n])) < 0.001), `${word} at ${at}`).toBe(true);
  }, LONG);
  it("pick with only the camera in its hand, or only the ones on posts", () => {
    for (const [set, job] of [[{ like: "ur3e", camera: true, ai: true, watch: 0 }, { thing: { at: [0.3, 0.1], wide: [0.04, 0.04], top: 0.05, yaw: 0.2 }, to: [0.25, -0.2] }], [{ like: "ur20", camera: false, ai: true, watch: 3, tool: "suction" }, { thing: { at: [0.8, 0.3], wide: [0.3, 0.25], top: 0.12, yaw: 0.9 }, to: [0.7, -0.5] }]] as unknown as [Settings, { to: number[] }][]) { const { r } = run(set, job); expect(r.wrong).toEqual([]); expect(Math.hypot(r.ends[0] - job.to[0], r.ends[1] - job.to[1])).toBeLessThan(0.005); }
  }, LONG * 2);
});
