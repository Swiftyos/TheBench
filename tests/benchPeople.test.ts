// The people in the test scene: how they stand, hold the controller and walk, and being one of them while something's driven.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { droneGoal } from "../src/bench/machine/families/goal";
import { DRONE } from "../src/bench/machine/families/drone";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { block, type Place, type Thing } from "../src/bench/machine/place";
import { Sim } from "../src/bench/machine/play";
import { roomFor, type You } from "../src/bench/machine/stand";
import { Pose, type Doing } from "../src/bench/look/pose";
import { PLACES } from "../src/bench/machine/place";
import { robot, tools } from "./machineKit";

const { k, e } = await tools();
type Node = { name?: string; children?: number[]; translation?: number[] };
/** Reads the bones out of one of the people's files. */
function bones(who: string) {
  const f = readFileSync(new URL(`../src/bench/look/people/${who}.glb`, import.meta.url));
  const j = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()) as { nodes: Node[]; skins: { joints: number[] }[]; meshes: { name: string }[] };
  const made = j.nodes.map((n) => {
    const b = new THREE.Object3D();
    b.name = n.name ?? "";
    if (n.translation) b.position.fromArray(n.translation);
    return b;
  });
  j.nodes.forEach((n, i) => {
    for (const c of n.children ?? []) made[i].add(made[c]);
  });
  return { size: f.length, meshes: j.meshes.map((m) => m.name), map: new Map(j.skins[0].joints.map((i) => [made[i].name, made[i]])) };
}
const pose = (who: string, doing: Doing) => new Pose(bones(who).map, doing, 0.3, 0.45);
const DEG = Math.PI / 180;

describe("the people", () => {
  it.each(["sam", "robin", "lee"])("%s has a whole body and is small enough to fetch", (who) => {
    const b = bones(who);
    expect(b.size).toBeLessThan(1_300_000);
    expect(b.meshes).toEqual(expect.arrayContaining(["skin", "cloth", "shoes", "hair", "eyes"]));
    for (const n of ["head", "hand_l", "hand_r", "foot_l", "foot_r"]) expect(b.map.has(n), n).toBe(true);
  });
  it.each(["sam", "robin", "lee"])("%s holds the controller with straight wrists and a hand on each side", (who) => {
    const p = pose(who, "flies");
    for (let i = 0; i < 120; i++) p.step(i / 30, 1 / 30, new THREE.Vector3(6, 1, 3));
    for (const s of ["l", "r"] as const) expect(p.bent[s] / DEG, s).toBeLessThan(25);
    const l = p.mine("hand_l"),
      r = p.mine("hand_r");
    expect(l.y).toBeGreaterThan(0.05);
    expect(r.y).toBeLessThan(-0.05);
    for (const h of [l, r]) expect(h.distanceTo(p.held)).toBeLessThan(0.2);
  });
  it("feet stay where they're put until they step, and end up under somebody who's turned round", () => {
    const p = pose("sam", "watches"),
      at = (s: string) => p.where(`foot_${s}`).clone();
    p.step(0, 0, new THREE.Vector3(9, 0, 1));
    let slid = 0;
    for (let i = 1; i < 240; i++) {
      const was = [at("l"), at("r")];
      p.step(i / 60, 1 / 60, new THREE.Vector3(-9, 2, 1));
      [at("l"), at("r")].forEach((f, n) => {
        // A foot that's on the ground before and after hasn't moved.
        if (f.z < 0.1 && was[n].z < 0.1 && Math.abs(f.z - was[n].z) < 1e-4) slid = Math.max(slid, Math.hypot(f.x - was[n].x, f.y - was[n].y));
      });
    }
    expect(slid).toBeLessThan(0.01);
    expect(Math.cos(p.way - Math.atan2(2, -9))).toBeGreaterThan(0.99);
    expect(at("l").distanceTo(at("r"))).toBeLessThan(0.35);
  });
  it("walking, the feet keep up with the body", () => {
    const p = pose("robin", "flies");
    let far = 0;
    for (let i = 0; i < 300; i++) {
      const t = i / 60;
      p.step(t, 1 / 60, undefined, { x: 1.4 * t, y: 0, way: 0, vx: 1.4, vy: 0 });
      if (i > 60) for (const s of ["l", "r"]) far = Math.max(far, Math.abs(p.where(`foot_${s}`).x - 1.4 * t));
    }
    expect(far).toBeLessThan(0.6);
    expect(far).toBeGreaterThan(0.15);
  });
});

const drone = (() => {
  const g = droneGoal("a small camera drone");
  return assemble(k, e, DRONE.build(settle(DRONE, Object.fromEntries(Object.entries(g).map(([id, x]) => [id, x.v])) as never), { color: "#888", accent: "#f60", label: "" }, e));
})();
const field = (more: Thing[] = []): Place => ({ ...PLACES.field(), things: [...PLACES.field().things, ...more] });
const walk = (y: You, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) y.step(1 / 60);
};

describe("being the person with the controller", () => {
  it("walks at walking pace towards what they're looking at, and their solid shape goes too", () => {
    const s = new Sim(e, drone, field()),
      y = s.you!;
    expect(y.at[0]).toBeCloseTo(-4, 5);
    y.push.ahead = 1;
    walk(y, 1);
    expect(y.at[0]).toBeGreaterThan(-2.7);
    expect(y.at[0]).toBeLessThan(-2.5);
    expect(s.thingAt("pilot")).toEqual(y.at);
    // A ray across where they stand now hits them, and one across where they were doesn't.
    const across = (x: number) => s.w.rays([x, -3, 1], [[0, 1, 0]], 6)[0];
    expect(across(y.at[0]).d).toBeCloseTo(2.8, 1);
    expect(across(-4).hit).toBe(-2);
    s.free();
  });
  it("doesn't walk through a wall, and slides along one met at a slant", () => {
    const s = new Sim(e, drone, field([block("the wall", [200, 6000, 2000], [-2, 0, 1], "#fff")])),
      y = s.you!;
    y.push.ahead = 1;
    walk(y, 3);
    expect(y.at[0]).toBeLessThan(-2.1 - 0.2);
    y.turn(0.7, 0);
    const from = y.at[1];
    walk(y, 1.5);
    expect(y.at[0]).toBeLessThan(-2.1 - 0.2);
    expect(y.at[1]).toBeGreaterThan(from + 0.4);
    s.free();
  });
  it("keeps their eyes on it until somebody looks away", () => {
    const s = new Sim(e, drone, field()),
      y = s.you!;
    y.at[1] = 3;
    walk(y, 1);
    expect(y.look.way).toBeCloseTo(Math.atan2(-3, 4), 1);
    expect(y.look.up).toBeLessThan(-0.2);
    y.turn(1, 0);
    const to = y.look.way;
    walk(y, 1);
    expect(y.look.way).toBeCloseTo(to, 5);
    s.free();
  });
  it("somebody can be put in a place that has nobody, clear of everything, and nobody's added unless asked for", () => {
    const b = robot("four wheels", []);
    for (const id of b.m.play.places) {
      const bare = new Sim(e, b, id),
        s = new Sim(e, b, id, { you: true });
      expect(bare.place.things.length - (bare.you?.moved ? 1 : 0), id).toBe(PLACES[id]().things.length + (b.m.play.things?.length ?? 0));
      if (roomFor(s.place)) {
        expect(s.you?.here, id).toBe(true);
        expect(s.blocked(s.you!.at, 0.1) && s.place.things.filter((t) => t !== s.you!.thing).some((t) => t.hits.length && Math.hypot(t.at[0] - s.you!.at[0], t.at[1] - s.you!.at[1]) < 0.2), id).toBe(false);
        for (let i = 0; i < 60; i++) s.go(1 / 60);
        expect(s.broke, id).toBe("");
      }
      bare.free();
      s.free();
    }
  }, 60_000);
});
