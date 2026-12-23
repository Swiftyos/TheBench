// The small studio that gadgets and chips stand in, without a browser: nothing floats or sinks, fronts face whoever is looking, everything comes right apart, and a still or a new colour leaves the view alone.
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { build, loadKernel, type Kernel } from "../src/bench/geometry";
import { shared } from "../src/bench/look/skin";
import { Lightbox } from "../src/bench/lightbox";
import { READY } from "../src/bench/projects";
import { sanitize, type Spec } from "../src/bench/spec";
import { Stage } from "../src/bench/stage";
import { READY as MADE } from "../src/bench/ready";
import { isChip, layout, turnChip } from "../src/bench/studio/chips";
import { ChipStage } from "../src/bench/ui/chipStage";

/** A canvas that takes anything and shows nothing. */
const ink = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 100 }) : () => undefined), set: () => true });
beforeAll(() => { (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ink }) }; });
const V = () => new THREE.Vector3(), sees = () => ({ clientWidth: 900, clientHeight: 640 });
/** The stage with everything but the graphics chip. */
const lamps = () => Object.assign(Object.create(Lightbox.prototype), { all: shared(), count: 0, scene: new THREE.Scene(), stand: () => {}, fit: () => {}, still: () => "data:image/webp;base64,AA==" });
const stage = (): any => { const room = lamps(), s = Object.assign(Object.create(Stage.prototype), { room, camera: new THREE.PerspectiveCamera(32, 1.4, 0.01, 60), controls: { target: V(), minDistance: 0, maxDistance: 9 }, host: sees(), yard: new THREE.Group(), root: new THREE.Group(), lid: new THREE.Group(), tails: new THREE.Group(), loose: [], rest: 0, lift: 0, explode: 0, explodeNow: 0, centre: V(), size: 0, apart: { at: V(), r: 0 }, goal: null, kept: [0, 0, 0, 0], outputs: {}, readings: {}, wheels: [], leds: [], until: 0, drawn: "" }); s.yard.scale.setScalar(0.001); s.yard.add(s.root, s.tails); room.scene.add(s.yard); return s; };
const EVERY = ["distance", "climate", "light", "motion", "button", "knob", "screen", "lamp", "lights", "buzzer", "servo", "soil", "pump"], more = (o: object): Spec => sanitize({ ...READY[0].spec, power: "battery", parts: EVERY, ...o });
const SPECS = [...READY.map((r) => r.spec), more({ name: "Everything", form: "desk" }), more({ name: "Everything upright", form: "box" }), more({ name: "Everything on wheels", form: "rover", parts: [...EVERY.filter((p) => p !== "servo"), "wheels"] })];
const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o), whole = (o: THREE.Object3D) => { let bad = 0; o.traverse((m) => { if (m instanceof THREE.Mesh) for (const a of ["position", "normal"]) for (const v of m.geometry.attributes[a].array) if (!Number.isFinite(v)) { bad++; break; } }); return bad; };

describe("a gadget on its stage", () => {
  let k: Kernel; beforeAll(async () => { k = await loadKernel(); }, 60000);
  it("stands on the floor with its front to you, put together and taken apart", () => {
    for (const spec of SPECS) { const s = stage(); s.show(build(k, spec), spec); expect(whole(s.yard), spec.name).toBe(0); for (const v of [0, 0.5, 1]) { s.spread(v); s.yard.updateMatrixWorld(true); expect(boxOf(s.yard).min.z * 1000, `${spec.name} at ${v}`).toBeGreaterThan(-0.05); if (!v) expect(boxOf(s.root).min.z * 1000, spec.name).toBeCloseTo(0, 1); }
      const n = new THREE.Vector3(0, 0, 1).transformDirection(s.root.matrixWorld); if (spec.form === "rover") { expect(n.z).toBeCloseTo(1, 6); expect(new THREE.Vector3(0, 1, 0).transformDirection(s.root.matrixWorld).y).toBeCloseTo(-1, 6); } else expect(-n.y).toBeGreaterThan(Math.cos(0.27)); }
  }, 120000);
  it("comes right apart: nothing is left in the case, and nothing in the lid but its lettering", () => {
    for (const spec of SPECS) { const s = stage(); s.show(build(k, spec), spec); s.spread(1); /* Measured square to the case, or the lean of a desk one would count as touching. */ s.root.rotation.set(0, 0, 0); s.yard.updateMatrixWorld(true); const loose = s.loose.map((l: any) => l.o) as THREE.Object3D[], case_ = boxOf(s.root.children[0]), lid = s.lid.children[0] as THREE.Mesh; expect(lid.isMesh).toBe(true); const front = boxOf(lid);
      for (const o of loose) { const b = o === s.lid ? front : boxOf(o); expect(b.intersectsBox(case_), `${spec.name}: ${loose.indexOf(o)} is still in the case`).toBe(false); if (o !== s.lid) expect(b.intersectsBox(front), `${spec.name}: ${loose.indexOf(o)} is still in the lid`).toBe(false); } expect(loose.length).toBeGreaterThan(7); }
  }, 120000);
  it("leaves the view alone for a new colour and for a still, and the camera sees all of it at both ends", () => {
    const spec = SPECS[0], b = build(k, spec), s = stage(); s.show(b, spec); s.camera.position.multiplyScalar(0.8); s.camera.position.x += 0.03; const eye = s.camera.position.clone(), at = s.controls.target.clone(); s.show(b, { ...spec, look: { ...spec.look, color: "#ff501d" } }); expect(s.camera.position.distanceTo(eye)).toBe(0); s.explode = s.explodeNow = 0.4; expect(s.picture(300, 200, "image/webp")).toMatch(/^data:/); expect(s.camera.position.distanceTo(eye)).toBe(0); expect(s.controls.target.distanceTo(at)).toBe(0); expect([s.explode, s.explodeNow]).toEqual([0.4, 0.4]);
    expect(s.apart.r).toBeGreaterThan(s.size * 1.2); for (const v of [0, 1]) { s.explode = v; s.spread(v); s.aim(s.home()); s.camera.lookAt(s.controls.target); s.camera.updateMatrixWorld(true); s.yard.updateMatrixWorld(true); const q = boxOf(s.yard); for (let i = 0; i < 8; i++) { const p = new THREE.Vector3(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).project(s.camera); expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(1); } }
  }, 60000);
});

describe("a chip on its bench", () => {
  it("has all its boards and screens on the floor, and carries on with what it was doing in another colour", () => {
    const made = MADE.map((r) => r.plan).find(isChip)!; for (const chip of ["gpu", "cpu", "sound", "console"] as const) { const p = turnChip({ ...made, chip, set: {} }, {}), room = lamps(); let blanks = 0; const s: any = Object.assign(Object.create(ChipStage.prototype), { room, camera: new THREE.PerspectiveCamera(30, 1, 0.005, 30), controls: { target: V() }, host: sees(), root: new THREE.Group(), parts: new Map(), lamps: [], inset: { l: 0, t: 0, r: 0, b: 0 }, near: "all", eye: V(), glow: new THREE.PointLight(), shown: new THREE.Texture(), g: ink, faded: [], picked: null, trace: [], until: 0, want: null }); s.blank = () => blanks++; s.root.scale.setScalar(0.01); room.scene.add(s.root); s.show(p, layout(p)); s.root.updateMatrixWorld(true);
      expect(whole(s.root)).toBe(0); expect(boxOf(s.root).min.z).toBeGreaterThan(-1e-4); for (const key of ["board", "chip", "screen"]) expect(s.parts.has(key), key).toBe(true); expect(boxOf(s.parts.get("board")).min.z).toBeLessThan(1e-3); expect(boxOf(s.parts.get("screen")).min.z).toBeLessThan(1e-3); s.show({ ...p, look: { ...p.look, color: "#ff501d" } }, layout(p)); expect(blanks).toBe(1);
      s.pick("chip"); expect(s.faded.length).toBe(s.parts.size - 1); s.pick(null); expect(s.faded).toEqual([]); s.root.traverse((o: any) => { if (o.isMesh && !o.material.userData.clear) expect(o.material.transparent).toBe(false); }); }
  }, 60000);
});
