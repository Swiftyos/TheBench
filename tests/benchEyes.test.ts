// What a design sees with while it's tried out: every camera looks out of the machine and not into it, and a gimbal holds its picture level and goes where it's told, no further.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadKernel } from "../src/bench/geometry";
import { FAMILIES } from "../src/bench/machine";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { eyesOf } from "../src/bench/machine/eyes";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { Engine } from "../src/bench/sim/engine";

const DEG = 180 / Math.PI, tools = (async () => ({ k: await loadKernel(), e: await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))) }))();
const flyer = async (set: object): Promise<Built> => { const { k, e } = await tools, f = FAMILIES.drone, r = f.ready[0]; return assemble(k, e, f.build(settle(f, { ...r.set, ...set } as never), { ...r.look }, e)); };
const blocks = async (a: object): Promise<Built> => { const { k, e } = await tools; return construct(k, e, compose({ ask: "", name: "Test", look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, extras: [], ...a } as never)); };

describe("what it sees with", () => {
  it("keeps the picture level on a three-axis gimbal while the drone tips over to fly", async () => {
    const { e } = await tools, b = await flyer({ prop: "9", camera: true, eye: "cam-twin" }), s = new Sim(e, b, "field"), x = s.eyes[0]; expect(x.gimbal?.level).toBe(true); s.run([{ do: "takeoff" }]); for (let i = 0; i < 160 && s.left; i++) s.go(0.05); expect(s.at[2]).toBeGreaterThan(2);
    x.point(0, -30); s.want.x = 1; let tipped = 0, slope = 0, over = 0; for (let i = 0; i < 80; i++) { s.go(0.05); tipped = Math.max(tipped, Math.abs(s.pitch) * DEG); if (i < 20) continue; const { R } = x.stand(s); /* ahead and left, as columns: how far down it looks, and how far its picture leans */ slope = Math.max(slope, Math.abs(Math.asin(R[6]) * DEG + 30)); over = Math.max(over, Math.abs(Math.asin(R[7]) * DEG)); }
    expect(tipped).toBeGreaterThan(8); expect(slope).toBeLessThan(1.5); expect(over).toBeLessThan(1.5); s.free();
  }, 60_000);
  it("goes as far as it's told and no further than it can", async () => {
    const { e } = await tools, b = await flyer({ prop: "9", camera: true, eye: "cam-twin" }), s = new Sim(e, b, "field"), x = s.eyes[0]; x.aim(500, -500); s.go(0.25); expect(x.now.tilt).toBeLessThan(0); expect(x.now.tilt).toBeGreaterThan(-40); for (let i = 0; i < 40; i++) s.go(0.05); expect(x.now).toEqual({ pan: 30, tilt: -90 }); expect(x.stand(s).R[6]).toBeLessThan(-0.999); x.point(0, 0); for (let i = 0; i < 40; i++) s.go(0.05); expect(x.now).toEqual({ pan: 0, tilt: 0 }); s.free();
  }, 60_000);
  it("has every lens clear of its own design, looking out", async () => {
    const { e } = await tools, all: [string, Built, number][] = [["racing drone", await flyer({}), 1], ["camera drone", await flyer({ prop: "6", camera: true, eye: "cam-three" }), 1], ["big drone", await flyer({ prop: "24", camera: true, eye: "cam-heat" }), 1], ["rover", await blocks({ sort: "robot", way: "four wheels", extras: ["camera", "map"] }), 2], ["submarine", await blocks({ sort: "boat", way: "submarine" }), 1]];
    for (const [name, b, least] of all) { const eyes = eyesOf(b.m.items); expect(eyes.length, name).toBeGreaterThanOrEqual(least); const s = new Sim(e, b); for (const x of s.eyes) { const { from, R } = x.stand(s); for (const i of [0, 1, 2]) expect(Math.hypot(R[i], R[3 + i], R[6 + i]), `${name}: ${x.name}`).toBeCloseTo(1, 5); expect(from.every(Number.isFinite)).toBe(true); /* The way it looks leads away from where the machine balances. A tall one's own spot is on the ground between its feet, and a camera looking down is above that. */ const mid = s.at.map((v, q) => v + b.com[q]); if (x.sees.kind === "camera") expect(R[0] * (from[0] - mid[0]) + R[3] * (from[1] - mid[1]) + R[6] * (from[2] - mid[2]), `${name}: ${x.name}`).toBeGreaterThan(-0.01); } s.free(); }
  }, 120_000);
});

describe("a camera on a pan-and-tilt mount", () => {
  it("looks where the mount turns it", async () => { const { e } = await tools, b = await blocks({ sort: "arm", way: "pan and tilt", extras: ["camera"] }), s = new Sim(e, b), x = s.eyes.find((y) => y.sees.kind === "camera")!; expect(x, "it has a camera").toBeDefined(); const was = x.stand(s).R; let far = 0; s.run(b.m.play.self); for (let i = 0; i < 400; i++) { s.go(0.05); const R = x.stand(s).R; far = Math.max(far, Math.acos(Math.min(1, R[0] * was[0] + R[3] * was[3] + R[6] * was[6])) * DEG); } expect(far).toBeGreaterThan(15); s.free(); }, 60_000);
});

describe("what goes round", () => {
  /** The same choice the view makes: pieces marked as turning, on the rotor's own axle. */
  const bare = (b: Built) => b.m.rotors.flatMap((r, n) => { const l = Math.hypot(...r.axis), a = r.axis.map((x) => x / l); return b.m.items.some((i) => { if (i.link !== r.link || !i.bits.some((x) => x.whirls)) return false; const d = i.at.map((x, k) => x - r.at[k]), along = d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; return Math.hypot(...d.map((x, k) => x - along * a[k])) <= 1.5 && Math.abs(along) <= r.prop.d * 500 + 60; }) ? [] : [n]; });
  it.each(["drone", "plane", "vtol", "heli", "jetpack"])("every rotor on a %s has blades to turn", async (id) => { const { k, e } = await tools, f = FAMILIES[id]; let some = 0; /* one of the jetpacks flies on turbines, and has none */ for (const r of f.ready.slice(0, 3)) { const b = assemble(k, e, f.build(settle(f, r.set), { ...r.look }, e)); some += b.m.rotors.length; expect(bare(b), `${id}: ${r.look.label}`).toEqual([]); } expect(some, id).toBeGreaterThan(0); }, 90_000);
  it("and so does a hovercraft", async () => { const b = await blocks({ sort: "robot", way: "air cushion" }); expect(b.m.rotors.length).toBe(2); expect(bare(b)).toEqual([]); }, 60_000);
});
