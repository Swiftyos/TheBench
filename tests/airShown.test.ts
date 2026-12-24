// The airflow picture in the analysis tab: that it's the right way up, that it only answers when the air has settled, and that what it draws is what was worked out.
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { sheetsOf } from "../src/bench/air/flow";
import { airsOf, seen, waysFor, worth } from "../src/bench/air/shown";
import type { Kernel } from "../src/bench/geometry";
import { shared } from "../src/bench/look/skin";
import { Breeze } from "../src/bench/machine/breeze";
import { craftGoal } from "../src/bench/machine/families/craft";
import type { Surface } from "../src/bench/machine/families/wings";
import type { Built } from "../src/bench/machine/model";
import type { Engine } from "../src/bench/sim/engine";
import { build, turn, type Plan } from "../src/bench/studio/plan";
import { studies } from "../src/bench/studio/study";
import { tools } from "./machineKit";

let e: Engine, k: Kernel; beforeAll(async () => { ({ e, k } = await tools()); });
const plan = (way: string, ask = `a ${way}`): Plan => ({ v: 1, ask, name: "Test", blurb: "", sort: "aircraft", way, extras: [], works: "", tune: {}, locked: [], look: { color: "white", accent: "orange", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "test" }) as never as Plan;
/** A camera plane that takes off straight up, with a tail like an upside-down V. The first one the air never settled round. */
const FAR = "Make a camera drone that has wings so it can fly 100km and land vtol all on battery", camera = () => build(k, e, turn(plan("aircraft", FAR), Object.fromEntries(Object.entries(craftGoal(FAR)).map(([id, x]) => [id, x.v])) as never));

describe("a V-tail", () => {
  const vee = (lean: number): Surface => ({ id: "tail", name: "Tail", fin: true, pair: true, vee: true, tail: true, lead: [-800, 300, 0], span: 300, chord: [150, 130], sweep: 30, lean, thick: 0.1, mat: "epp", flap: { from: 0.1, to: 0.9, share: 0.3, channel: 1, throw: 24, name: "Ruddervator" } }) as Surface, wing = { id: "wing", name: "Wing", lead: [0, 0, 0], span: 1000, chord: [200, 200], sweep: 0, thick: 0.12, mat: "epp" } as Surface;
  // A command that lifts one half and pushes down the other holds nothing level. Upside-down Vs had both back to front.
  it("has both tops facing the sky, whichever way up it is", () => { for (const lean of [-60, -47, -30, 30, 47, 60]) { const { sheets, owners } = sheetsOf([wing, vee(lean)], true), tails = sheets.filter((_, i) => owners[i].s.vee); expect(tails).toHaveLength(2); for (const t of tails) { expect(t.up[2], `leaning ${lean}`).toBeCloseTo(Math.abs(Math.sin((lean * Math.PI) / 180)), 6); const d = t.b.map((x, i) => x - t.a[i]); expect(t.up[1] * d[1] + t.up[2] * d[2], "square to its own face").toBeCloseTo(0, 9); expect(t.flap!.way, "both halves move together").toBe(1); } } });
});

describe("whether the air has settled", () => {
  const at = (x: object) => ({ ok: false, left: 0.01, cm: 0, way: { id: "slow", name: "Slow flight", v: 14, high: 0 }, ...x });
  it("takes an answer that has settled, or very nearly", () => { expect(worth(at({ ok: true }), 1)).toBe(true); expect(worth(at({}), 0.98)).toBe(true); });
  it("turns down one that's still moving, holds up the wrong weight, or is still tipping over", () => { expect(worth(at({ left: 0.2 }), 1)).toBe(false); expect(worth(at({}), 5.9), "held up 590%").toBe(false); expect(worth(at({ cm: 0.1 }), 1)).toBe(false); expect(worth(at({ left: NaN }), 1), "ran away").toBe(false); });
  it("doesn't mind it tipping in a side wind, where nobody is holding it level", () => expect(worth(at({ cm: 0.1, way: { id: "side", name: "Side wind", v: 14, high: 0, slip: 0.17 } }), 1)).toBe(true));
});

describe("ways of flying", () => {
  // The list is what somebody can click on. Every one of them has to lead somewhere.
  it("lists only ones it can work out, for every sort of thing with wings", () => { for (const way of ["plane", "jet", "tilt wing"]) { const b = build(k, e, plan(way)), ways = waysFor(b), can = airsOf(e, b)!.ways.map((w) => w.id as string); expect(ways.length, way).toBeGreaterThan(3); for (const w of ways) expect(can, way).toContain(w); expect(studies(b).filter((s) => s.id.startsWith("flow-")).map((s) => s.id), way).toEqual(ways.map((w) => `flow-${w}`)); } }, 120000);
  it("has none for something with no wings", () => { const b = build(k, e, plan("drone")); expect(waysFor(b)).toEqual([]); expect(airsOf(e, b)).toBeNull(); }, 60000);
});

/** Pressure on a part, averaged over the faces that look up, and over those that look down. */
const felt = (s: { face: Float32Array; pa: Float32Array }) => { let up = 0, n = 0, down = 0, m = 0; for (let i = 0; i < s.pa.length; i++) { const z = s.face[i * 3 + 2]; if (z > 0.7) { up += s.pa[i]; n++; } else if (z < -0.7) { down += s.pa[i]; m++; } } return { up: up / n, down: down / m }; };
function right(b: Built, way: string) {
  const { findings, flow } = seen(e, b, way), f = flow!, wings = f.skin.filter((s) => /^wing-[lr]-/.test(s.key)); expect(findings.filter((x) => !x.ok).map((x) => `${x.name}: ${x.says}`)).toEqual([]); expect(findings.length).toBeGreaterThan(0);
  // Few streams, or broken ones, is what a blocked start looked like.
  expect(f.lines.n.length, "streams").toBeGreaterThan(60); expect(f.lines.at.length).toBe(4 * f.lines.n.reduce((p, q) => p + q, 0)); expect(f.lines.at.every(Number.isFinite), "every place on every stream").toBe(true); expect(f.slice.calm).toBeCloseTo(f.v, 6); expect(f.speed.lo).toBeLessThan(f.v); expect(f.speed.hi).toBeGreaterThan(f.v); expect(f.speed.hi, "slow air never goes far past its own speed").toBeLessThan(f.v * 1.9); expect(f.slice.clear[0]).toBeGreaterThan(0);
  // A wing holds a machine up by pulling on its top more than its underside, and does it the same on both sides.
  expect(wings.length).toBeGreaterThan(1); const [l, r] = ["l", "r"].map((s) => felt(wings.find((w) => w.key.startsWith(`wing-${s}-`))!)); for (const w of [l, r]) expect(w.up, "the top pulls more than the bottom").toBeLessThan(w.down); expect(l.up / r.up, "the same on both sides").toBeCloseTo(1, 1); for (const s of f.skin) expect(s.pa.every(Number.isFinite), s.key).toBe(true); return { f, findings };
}
describe("the picture", () => {
  it("settles round a small plane with an upside-down V-tail, level and slow", () => { const b = camera(); right(b, "cruise"); right(b, "slow"); }, 240000);
  it("and pulling hard, where the crease of the V used to blow up", () => { const { findings } = right(camera(), "hard"); expect(findings.some((x) => x.id === "level-hard"), "says how much elevator it takes").toBe(true); for (const x of findings) expect(x.limits, "owns up to the crease").toMatch(/V-shaped tail/); }, 240000);
  it("can show every way of flying it offers", () => { const b = camera(), had = airsOf(e, b)?.ways.map((w) => w.id) ?? []; for (const id of waysFor(b)) expect(had, id).toContain(id); expect(had).toContain("hard"); });
  it("works on a plane whose maker says nothing about its air", () => { right(build(k, e, plan("plane")), "slow"); }, 240000);
});

describe("putting it on the screen", () => {
  // One wing that was measured, with a screw on it, and one propeller that wasn't.
  const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: "orange" })), group = (...m: THREE.Mesh[]) => { const g = new THREE.Group(); g.add(...m); return { group: g }; }, tri = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), face = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const air = { way: "cruise", v: 15, mach: 0.04, lines: { at: new Float32Array([0, 0, 0, 15, 10, 0, 0, 16, 20, 0, 0, 15]), n: [3], step: 0.001 }, skin: [{ key: "wing", at: tri, face, pa: new Float32Array([-10, 0, 10]) }], press: { lo: -10, hi: 10 }, speed: { lo: 14, hi: 16 }, slice: {}, size: 2000 } as never;
  it("greys what wasn't measured, and puts everything back after", () => { const wing = group(mesh(), mesh()), prop = group(mesh()), was = (prop.group.children[0] as THREE.Mesh).material, root = new THREE.Group(), b = new Breeze(air, "press", new Map([["wing", wing], ["prop", prop]]), root, shared(), [0, 0, 0]); expect((prop.group.children[0] as THREE.Mesh).material).not.toBe(was); expect(wing.group.children.filter((c) => c.visible)).toHaveLength(1); expect(root.children).toHaveLength(1); expect(b.tick(0.1)).toBe(true); b.leave(); expect((prop.group.children[0] as THREE.Mesh).material).toBe(was); expect(wing.group.children).toHaveLength(2); expect(wing.group.children.every((c) => c.visible)).toBe(true); expect(root.children).toHaveLength(0); });
  it("leaves the paint alone when it's the speed being shown, and stands still for anybody who asked for that", () => { const prop = group(mesh()), was = (prop.group.children[0] as THREE.Mesh).material, b = new Breeze(air, "speed", new Map([["prop", prop]]), new THREE.Group(), shared(), [0, 0, 0], true); expect((prop.group.children[0] as THREE.Mesh).material).toBe(was); expect(b.tick(0.1)).toBe(false); b.leave(); });
});
