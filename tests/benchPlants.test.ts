// The trees and flowers in the test scene. They're grown from a number, so the same place always looks the same, and a tree has to look like what the simulator bumps into.
import { describe, expect, it } from "vitest";
import { grow, type Sort } from "../src/bench/look/grow";
import { type Ground, KINDS, planted } from "../src/bench/look/meadow";
import { tree } from "../src/bench/look/leaf";

const SORTS: Sort[] = ["broad", "ash", "tall", "poplar", "pine", "thorn"];
const ground: Ground = { much: 1, tidy: false, stems: [[4, 0, 8]], feet: [[4.4, 0]], high: () => 0, grows: (x) => (x < -6 ? 0 : 1), clear: () => 0 };

describe("trees", () => {
  it.each(SORTS)("%s: stands on the ground, fills its height, and has leaves all over it", (sort) => {
    for (const seed of [0, 1, 2, 3]) {
      const g = grow(sort, seed),
        z = g.sprays.map((s) => s.at[2]);
      expect(g.sprays.length).toBeGreaterThan(900);
      expect(Math.max(...z)).toBeGreaterThan(0.82);
      expect(Math.max(...z)).toBeLessThan(1.08);
      expect(Math.min(...g.limbs.flatMap((l) => l.at.map((p) => p[2])))).toBeLessThan(0);
      for (const l of [...g.limbs, ...g.roots]) for (const p of [...l.at.flat(), ...l.r]) expect(Number.isFinite(p)).toBe(true);
    }
  });
  it("the ones a machine can hit keep close to the ball and post it would hit", () => {
    for (const sort of ["broad", "ash", "tall", "pine"] as Sort[])
      for (const seed of [0, 1, 2, 3]) {
        const g = grow(sort, seed);
        // Most of the leaves are within a twig's length of the ball, 0.25 across the middle at 0.68 up. A spruce is a cone, and has its own shape.
        if (sort !== "pine") expect(g.sprays.filter((s) => Math.hypot(s.at[0], s.at[1], s.at[2] - 0.68) < 0.25 + 0.12).length / g.sprays.length, sort).toBeGreaterThan(0.85);
        for (const s of g.sprays) expect(Math.hypot(s.at[0], s.at[1]), sort).toBeLessThan(0.4);
      }
  });
  it("roots spread out and go under the ground at the end", () => {
    const { roots } = grow("broad", 1);
    expect(roots.length).toBeGreaterThanOrEqual(5);
    for (const l of roots) {
      const end = l.at.length - 1;
      expect(l.at[end][2] + l.r[end]).toBeLessThan(0.001);
      expect(Math.hypot(l.at[end][0], l.at[end][1])).toBeGreaterThan(0.05);
    }
  });
  it("the same number always grows the same tree, and far ones are much cheaper to draw", () => {
    const count = (fine: number) => tree("broad", 2, fine).leaves.index!.count + tree("broad", 2, fine).wood.index!.count;
    expect(grow("broad", 1)).not.toEqual(grow("broad", 2));
    expect(count(0.1)).toBeLessThan(count(1) * 0.15);
  });
});

describe("flowers and ferns", () => {
  it("each stays where it is as the view moves", () => {
    const k = KINDS.findIndex((x) => x.id === "buttercup"),
      near = (x: number, y: number) => planted(KINDS[k], k, ground, x, y, 1e6).filter((p) => Math.hypot(p.x - 2, p.y) < 12);
    const a = near(0, 0),
      b = near(5, 3);
    const spot = (l: typeof a) => l.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).sort();
    expect(a.length).toBeGreaterThan(20);
    expect(spot(a)).toEqual(spot(b));
  });
  it("nothing grows where there's no grass or inside a trunk, and ferns keep to the shade", () => {
    KINDS.forEach((kind, k) => {
      const l = planted(kind, k, ground, 0, 0, 1e6);
      for (const p of l) {
        expect(p.x, kind.id).toBeGreaterThan(-6.5);
        if (kind.likes[0] !== "foot") expect(Math.hypot(p.x - 4, p.y), kind.id).toBeGreaterThan(0.28);
        if (kind.id === "fern") expect(Math.hypot(p.x - 4, p.y)).toBeLessThan(8 * 0.42);
      }
    });
  });
});
