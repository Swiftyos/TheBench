// Finding the part under the pointer, and taking one thing out. The quick way of finding has to give the very same answer as trying every triangle.
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { homeOf } from "../src/bench/look/field";
import { nearest } from "../src/bench/look/near";
import { SCREWS } from "../src/bench/machine/fasten";
import type { Built } from "../src/bench/machine/model";
import { outable, Outing, wayOut } from "../src/bench/machine/out";
import { READY } from "../src/bench/ready";
import { build, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let dog: Built, drone: Built; const plan = (id: string) => READY.find((r) => r.id === id)!.plan as Plan;
beforeAll(async () => { const { k, e } = await tools(); dog = build(k, e, plan("ready:robot-dog")); drone = build(k, e, plan("ready:drone")); }, 120000);
/** Every part where it stands, in metres, as the 3D view has them. */
const stood = (b: Built) => { const root = new THREE.Group(), parts = new Map<string, { group: THREE.Group; home: THREE.Matrix4 }>(); b.m.items.forEach((it, i) => { const hold = new THREE.Group(), group = new THREE.Group(); hold.scale.setScalar(0.001); group.matrixAutoUpdate = false; group.matrix.copy(homeOf(b, i)); b.shapes[i].forEach((s, n) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(s.positions), 3)); g.setIndex(Array.from(s.triangles)); group.add(new THREE.Mesh(n % 2 ? g.toNonIndexed() : g, new THREE.MeshBasicMaterial({ side: i % 7 ? THREE.FrontSide : THREE.DoubleSide }))); }); hold.add(group); root.add(hold); parts.set(it.key, { group, home: group.matrix.clone() }); }); root.updateMatrixWorld(true); return parts; };
const all = (ray: THREE.Raycaster, parts: ReturnType<typeof stood>, keep?: (p: THREE.Vector3) => boolean) => { let best: { key: string; bit: number; far: number } | null = null; for (const [key, p] of parts) { if (!p.group.visible) continue; const h = ray.intersectObject(p.group, true).find((h) => !keep || keep(h.point)); if (h && (!best || h.distance < best.far)) best = { key, bit: p.group.children.indexOf(h.object), far: h.distance }; } return best; };

describe("what's under the pointer", () => {
  it.each(["dog", "drone"])("is the same as trying every triangle on the %s", (which) => {
    const b = which === "dog" ? dog : drone, parts = stood(b); parts.get(b.m.items[3].key)!.group.visible = false; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, mid = b.lo.map((v, k) => (v + b.hi[k]) / 2000), half = Math.hypot(...b.hi.map((v, k) => v - b.lo[k])) / 2000, plane = new THREE.Plane(new THREE.Vector3(0.2, 1, 0.1).normalize(), -mid[1]), ray = new THREE.Raycaster(); let hits = 0;
    for (let q = 0; q < 1000; q++) { const spot = (r: number) => new THREE.Vector3(...mid.map((m) => m + (rnd() * 2 - 1) * r)), a = q % 5 ? new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(half * 3).add(new THREE.Vector3(...mid)) : /* from inside it, too */ spot(half * 0.4), d = spot(half * 0.6).sub(a).normalize(), keep = q % 3 ? undefined : (p: THREE.Vector3) => plane.distanceToPoint(p) > -1e-5; ray.set(a, d); const want = all(ray, parts, keep), got = nearest(ray.ray, parts, keep);
      if (!want) { expect(got).toBeNull(); continue; } hits++; expect(got).not.toBeNull(); expect(Math.abs(got!.far - want.far)).toBeLessThan(1e-7); /* Two parts that touch are as near as each other, so either will do there. */ if (got!.key !== want.key || got!.bit !== want.bit) { const other = nearest(ray.ray, [[want.key, parts.get(want.key)!]], keep); expect(Math.abs(other!.far - got!.far)).toBeLessThan(1e-7); }
      const i = b.m.items.findIndex((x) => x.key === got!.key), on = new THREE.Vector3(...got!.on).applyMatrix4(homeOf(b, i)).divideScalar(1000); expect(on.distanceTo(ray.ray.at(got!.far, new THREE.Vector3()))).toBeLessThan(1e-6); }
    expect(hits).toBeGreaterThan(120);
  }, 60000);
  it("doesn't look further than it's told", () => { const parts = stood(drone), ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1)), h = nearest(ray.ray, parts)!; expect(nearest(ray.ray, parts, undefined, h.far * 0.99)).toBeNull(); expect(nearest(ray.ray, parts, undefined, h.far * 1.01)?.key).toBe(h.key); });
});

describe("taking one thing out", () => {
  const box = (b: Built, i: number, by: number[] = [0, 0, 0]) => { const m = homeOf(b, i), o = new THREE.Box3(); for (const s of b.shapes[i]) for (let j = 0; j < s.positions.length; j += 3) o.expandByPoint(new THREE.Vector3(s.positions[j], s.positions[j + 1], s.positions[j + 2]).applyMatrix4(m)); return o.translate(new THREE.Vector3(...by)); }, at = (b: Built, type: RegExp) => b.m.items.findIndex((x) => type.test(x.type));
  it("offers the battery first, and never a screw", () => { for (const b of [dog, drone]) { const l = outable(b); expect(l[0].name).toBe("Battery"); expect(b.m.packs?.length).toBeGreaterThan(0); for (const o of l) { const it = b.m.items.find((x) => x.key === o.key)!; expect(SCREWS.test(it.type)).toBe(false); expect(it.own).toBeFalsy(); } expect(new Set(l.map((o) => o.name)).size).toBe(l.length); } expect(outable(dog).map((o) => o.name)).toContain("Lid"); });
  it("undoes the dog from the top: the lid's screws, the lid, the tray over the battery, then the battery", () => {
    const l = wayOut(dog, [outable(dog)[0].key]), turn = (type: RegExp) => l.find((t) => type.test(dog.m.items[t.item].type))!.turn, i = at(dog, /^liion/), t = l.find((t) => t.item === i)!; expect(turn(/^screw/)).toBeLessThan(turn(/^lid$/)); expect(turn(/^lid$/)).toBeLessThan(turn(/^shelf-2$/)); expect(turn(/^shelf-2$/)).toBeLessThan(t.turn); expect(l.some((q) => /^(shelf-1|body)$/.test(dog.m.items[q.item].type))).toBe(false);
    /* Straight up, clear of the body, and under the tray that came off before it. */ expect(t.by[0] ** 2 + t.by[1] ** 2).toBeLessThan(1); const out = box(dog, i, t.by), tray = l.find((q) => /^shelf-2$/.test(dog.m.items[q.item].type))!, lid = l.find((q) => dog.m.items[q.item].type === "lid")!; expect(out.max.z).toBeLessThan(box(dog, tray.item, tray.by).min.z); expect(box(dog, tray.item, tray.by).max.z).toBeLessThan(box(dog, lid.item, lid.by).max.z); expect(out.min.z).toBeGreaterThan(box(dog, at(dog, /^shelf-1$/)).max.z);
  });
  it("slides the drone's battery out at the back, case and all, and moves nothing else", () => { const l = wayOut(drone, [outable(drone)[0].key]); expect(l.map((t) => drone.m.items[t.item].type).every((t) => /^(lipo|batt-)/.test(t) && !/socket|dock/.test(t))).toBe(true); expect(l.length).toBeGreaterThan(2); for (const t of l) { expect(t.by[0]).toBeLessThan(-50); expect(Math.hypot(t.by[1], t.by[2])).toBeLessThan(0.01); } });
  it("puts everything back exactly where it was", () => {
    for (const still of [false, true]) { const parts = stood(dog), o = new Outing(dog, parts, [], still), key = outable(dog)[0].key, moved = o.want([key]); expect(moved).toContain(key); let n = 0; while (o.step(1 / 60) && n < 600) n++; if (still) expect(n).toBeLessThan(2); else expect(n).toBeGreaterThan(30); expect(n).toBeLessThan(300); expect(parts.get(key)!.group.matrix.equals(parts.get(key)!.home)).toBe(false); expect(o.step(1 / 60)).toBe(false);
      /* A picture of the whole of it puts everything back for a moment. */ parts.get(key)!.group.matrix.copy(parts.get(key)!.home); expect(o.step(0)).toBe(true); expect(parts.get(key)!.group.matrix.equals(parts.get(key)!.home)).toBe(false);
      o.want(null); for (n = 0; o.step(1 / 60) && n < 600; n++); expect(n).toBeLessThan(300); for (const p of parts.values()) expect(p.group.matrix.equals(p.home)).toBe(true); expect(o.step(1 / 60)).toBe(false); }
  });
  it("takes a screw out by itself when it's asked for by name", () => { const s = drone.m.items.find((x) => SCREWS.test(x.type) && !x.type.startsWith("insert"))!, l = wayOut(drone, [s.key]); expect(new Set(l.map((t) => drone.m.items[t.item].key))).toEqual(new Set([s.key])); });
});
