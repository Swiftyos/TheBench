// Scratch, papers: how long the first sheet takes, part by part.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { papersOf } from "../src/bench/machine/papers";
import { sceneOf, FRONT, ISO, SIDE, TOP } from "../src/bench/machine/papers/scene";
import { see } from "../src/bench/machine/papers/see";
import { FAMILIES } from "../src/bench/machine"; import { SORTS } from "../src/bench/machine/blocks/interview";
import { tools, make } from "./machineKit";
const { k, e } = await tools(), LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };
const mk = (sort: string, way: string, extras: string[] = []) => construct(k, e, compose({ look: LOOK, name: way, ask: way, sort, way, extras } as never)) as never;
const fine = (s: any) => { const p: number[] = [...s.positions], t: number[] = [], mid = new Map<string, number>(), m = (a: number, b: number) => { const key = a < b ? `${a},${b}` : `${b},${a}`; let i = mid.get(key); if (i === undefined) { i = p.length / 3; mid.set(key, i); for (let q = 0; q < 3; q++) p.push((p[a * 3 + q] + p[b * 3 + q]) / 2); } return i; }; for (let i = 0; i < s.triangles.length; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => s.triangles[i + q]), x = m(a, b), y = m(b, c), z = m(c, a); t.push(a, x, z, x, b, y, z, y, c, x, y, z); } return { positions: Float32Array.from(p), triangles: Uint32Array.from(t) }; };
it("times", () => {
  const out: string[] = [], list: [string, () => never][] = process.env.ALLK ? [...Object.entries(FAMILIES).map(([n, f]) => [n, () => make(f) as never] as [string, () => never]), ...Object.entries(SORTS).filter(([x]) => x !== "aircraft").flatMap(([sort, x]) => Object.keys(x.ways).map((way) => [`${sort}-${way.replace(/ /g, "-")}`, () => mk(sort, way, x.extras.slice(0, 3))] as [string, () => never]))] : [["kart", () => mk("ride", "kart", ["lights"])], ["jet", () => make(FAMILIES.jet) as never], ["worn-back", () => mk("worn", "back")], ["dog", () => construct(k, e, compose({ look: LOOK, name: "Robot dog", ask: "a robot dog", sort: "robot", way: "four legs", extras: ["camera", "tail"], like: "dog" } as never)) as never], ["drone", () => make(FAMILIES.drone) as never], ["mill", () => mk("bedmachine", "mill")]];
  for (let round = 0; round < (process.env.ALLK ? 1 : 3); round++) for (const [n, f] of list) { const b = f() as any; if (process.env.BIG) b.shapes = b.shapes.map((q: any) => q.map(fine)); const t0 = performance.now(), p = papersOf(b, { kernel: k, engine: e, ask: n, date: "2026-12-22" }), t1 = performance.now(), l = p.drawings(), t2 = performance.now(); if (p.only) continue; l[0].draw(); const t3 = performance.now();
    const s = sceneOf(k, b), t4 = performance.now(), cross = s.cross(), t5 = performance.now(), ts = [FRONT, SIDE, TOP, ISO].map((v) => { const t = performance.now(); see(s.bodies, v, { least: 1, cross }); return Math.round(performance.now() - t); }); const tris = b.shapes.reduce((a: number, q: any) => a + q.reduce((x: number, y: any) => x + y.triangles.length / 3, 0), 0);
    out.push(`${round} ${n}: papersOf ${Math.round(t1 - t0)}, list ${Math.round(t2 - t1)}, first ${Math.round(t3 - t2)}, total ${Math.round(t3 - t0)} | scene ${Math.round(t4 - t3)}, cross ${Math.round(t5 - t4)}, see ${ts.join("/")} | ${b.m.items.length} items, ${tris} triangles`); }
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/times.txt", out.join("\n"));
}, 200_000);
