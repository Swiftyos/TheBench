// The workshop recipes built from choices picked at random, the way a small model picks them: whatever it asks for has to come out whole, with its own checks passed or put right by code.
// Then everything with a joint is moved through all it can do and watched at its job, and what the simulator measures is held against what the formula said.
// RAND=how many of each, SEED=where to start, ONLY=regex picks recipes, OUT=file to write what's wrong to, PICS=folder for a picture of each, TRY=files of recipes that aren't in the list yet.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { clashes, crowded, recorded, shattered } from "../src/bench/lab/clash";
import { settle, type Set } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { Sim } from "../src/bench/machine/play";
import type { Engine } from "../src/bench/sim/engine";
import { trial } from "../src/bench/studio/checks";
import { WORKSHOP as LISTED } from "../src/bench/things/recipes/workshop";
import type { Recipe } from "../src/bench/things/thing";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const { RAND, SEED, ONLY, OUT, PICS, TRY } = process.env, WORKSHOP: Recipe[] = [...LISTED, ...(await Promise.all((TRY?.split(",") ?? []).filter((id) => !LISTED.some((t) => t.id === id)).map(async (id) => ((await import(`../src/bench/things/recipes/${id}.ts`)) as Record<string, Recipe>)[id])))], N = Number(RAND ?? 6), LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }; if (PICS) mkdirSync(PICS, { recursive: true });
const dice = (seed: number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Every choice made at random; numbers stay near their usual half the time, as they do when nobody says otherwise. */
const any = (t: Recipe, r: () => number): Set => { const raw: Set = {}; for (const s of t.slots) { if ("pick" in s) { const ids = Object.keys(s.pick); raw[s.id] = ids[Math.floor(r() * ids.length)]; } else if ("yes" in s) raw[s.id] = r() < 0.5; else if (r() < 0.5) raw[s.id] = s.min + (s.max - s.min) * r() ** 1.5; } return settle(t, raw); };
describe.each(WORKSHOP.filter((t) => !ONLY || new RegExp(ONLY).test(t.id)).map((t) => [t.id, t] as const))("%s at random", (id, t) => {
  it("comes out right", () => {
    const wrong: string[] = [], r = dice(Number(SEED ?? 1) * 7919); for (let i = 0; i < N; i++) {
      const set = any(t, r), say = (x: string) => wrong.push(`${x}\n    ${JSON.stringify(set)}`); let b: Built; try { const m = t.build(set, LOOK, e); m.name = t.name; b = assemble(k, e, m); } catch (x) { say(`broke: ${x instanceof Error ? x.message : x}`); continue; }
      if (PICS) writeFileSync(`${PICS}/${id}-rand-${String(i).padStart(2, "0")}.png`, png(shoot(b, { from: FROM.corner, w: 480, h: 480 } as Parameters<typeof shoot>[1])));
      for (const c of crowded(k, b).slice(0, 2)) say(`${b.m.items[c.a].key} and ${b.m.items[c.b].key} share ${c.mm3.toFixed(0)} mm3, ${c.deep.toFixed(2)} deep near ${c.lo.map(Math.round)}`); for (const s of shattered(k, b).slice(0, 2)) say(`${b.m.items[s.i].key} is in ${s.bits.length + 1} pieces`);
      for (const f of b.m.finds?.(b, e) ?? []) if (!f.ok) say(`${f.name}: ${f.says} (${f.value.toPrecision(3)} against ${f.limit.toPrecision(3)} ${f.unit})`); for (const n of b.m.notes) if (n.level === "stop") say(`stop: ${n.title}`); const q = trial(e, b, { seconds: 4 }); if (q.check.state === "stop") say(q.check.says);
    }
    if (OUT) writeFileSync(OUT, wrong.join("\n")); expect(wrong).toEqual([]);
  }, 120000);
});

const made = (t: Recipe, raw: Set): Built => { const m = t.build(settle(t, raw), LOOK, e); m.name = t.name; return assemble(k, e, m); }, list = WORKSHOP.filter((t) => !ONLY || new RegExp(ONLY).test(t.id));
/** The most of each number the page shows while it runs, once it has been told to do something. */
const watch = (b: Built, job: string, seconds: number, until?: (hud: Record<string, string>) => boolean): Record<string, string> => { const s = new Sim(e, b); let hud: Record<string, string> = {}; try { s.run([{ do: job }]); while (s.w.t < seconds && !s.broke) { s.go(0.02); for (const [a, x] of s.brain.hud?.() ?? []) if (!(parseFloat(hud[a]) >= parseFloat(x))) hud[a] = x; if (until?.(hud)) break; if (!s.left) break; } if (s.broke) throw new Error(s.broke); return hud; } finally { s.free(); } };
/** Which recipe, which choices, what to tell it, what the page shows, the number the formula gave, and how far apart they may be. */
const AGREE: [string, Set, string, string, string, number, number?][] = [
  ["launcher", {}, "fire", "Came down after", "far", 0.12], ["launcher", { long: 800, far: 9 }, "fire", "Came down after", "far", 0.12], ["launcher", { kind: "catapult" }, "fire", "Came down after", "far", 0.12], ["launcher", { kind: "band" }, "fire", "Came down after", "far", 0.12], ["launcher", { kind: "tube" }, "fire", "Came down after", "far", 0.12], ["launcher", { kind: "car" }, "fire", "Rolled", "far", 0.12],
  ["mechanism", { kind: "tongs" }, "work", "Reach", "reach", 0.02], ["mechanism", { kind: "hoist" }, "lift", "Push on the handle", "push", 0.12], ["mechanism", { kind: "hoist", size: 600, load: 45, ratio: 8 }, "lift", "Push on the handle", "push", 0.12],
  ["game", { kind: "popper" }, "pop", "Left at", "speed", 0.15], ["game", { kind: "popper", size: 190, dice: 4 }, "pop", "Left at", "speed", 0.15], ["game", { kind: "trick" }, "spin", "Let go at", "spin", 0.1],
  ["airrocket", { kind: "stomp" }, "stomp", "Went up", "high", 0.12], ["airrocket", { kind: "water" }, "launch", "Went up", "high", 0.12], ["airrocket", { kind: "water", bottle: 2, high: 42 }, "launch", "Went up", "high", 0.12], ["airrocket", { kind: "fizz" }, "launch", "Went up", "high", 0.12], ["airrocket", { kind: "fountain" }, "pull", "Highest", "high", 0.1],
  ["spinner", { kind: "top" }, "spin", "Stood for", "time", 0.1, 120], ["spinner", { kind: "top", size: 90, start: "string" }, "spin", "Stood for", "time", 0.1, 260], ["spinner", { kind: "balls" }, "blow", "Settled at", "tilt", 0.1], ["spinner", { kind: "balls", size: 30 }, "blow", "Settled at", "tilt", 0.1], ["spinner", { kind: "yoyo" }, "drop-it", "Fastest", "spin", 0.1], ["spinner", { kind: "yoyo" }, "drop-it", "Took", "time", 0.1], ["spinner", { kind: "fidget" }, "flick", "Lost half its speed in", "half", 0.1, 90],
  ["desktoy", { kind: "pendulum" }, "swing", "One slow swing", "slow", 0.05], ["desktoy", { kind: "cradle" }, "one", "There and back in", "period", 0.06], ["desktoy", { kind: "cradle" }, "one", "Passed on", "pass", 0.06], ["desktoy", { kind: "cradle", size: 300, count: 7 }, "two", "There and back in", "period", 0.08], ["desktoy", { kind: "drawing" }, "draw", "One swing takes", "period", 0.05], ["desktoy", { kind: "balance" }, "tap", "One sway takes", "sway", 0.08], ["desktoy", { kind: "balance", shape: "robot", stuff: "al" }, "tap", "One sway takes", "sway", 0.08], ["desktoy", { kind: "stirling" }, "run", "Running at", "rpm", 0.12, 40], ["desktoy", { kind: "diver" }, "squeeze", "Sank at", "squeeze", 0.1],
  ["toycar", { kind: "racer" }, "roll", "Rolled on", "far", 0.08], ["toycar", { kind: "racer", body: "wedge", size: 150 }, "roll", "Rolled on", "far", 0.08], ["toycar", { kind: "truck" }, "push", "Rolled on", "far", 0.08], ["toycar", { kind: "train" }, "pull", "Pull on the cord", "pull", 0.1], ["toycar", { kind: "trap" }, "go", "Went", "far", 0.1, 90], ["toycar", { kind: "band" }, "go", "Went", "far", 0.1, 60], ["toycar", { kind: "balloon" }, "go", "Went", "far", 0.1, 40], ["toycar", { kind: "boat" }, "steam", "Going", "speed", 0.12, 22],
  ["flyer", { kind: "boomerang" }, "throw", "Flew out", "far", 0.08], ["flyer", { kind: "boomerang", blades: "2" }, "throw", "Flew out", "far", 0.08], ["flyer", { kind: "boomerang", blades: "4", stuff: "eva" }, "throw", "Flew out", "far", 0.08], ["flyer", { kind: "glider" }, "throw", "Flew", "far", 0.12, 40], ["flyer", { kind: "glider", shape: "bird", stuff: "epp", size: 600 }, "throw", "Flew", "far", 0.12, 40], ["flyer", { kind: "copter" }, "fly", "Went up to", "high", 0.12, 40], ["flyer", { kind: "copter", launch: "string", stuff: "pla" }, "fly", "Went up to", "high", 0.12, 40], ["flyer", { kind: "whirligig" }, "blow", "Spinning at", "rpm", 0.1, 30],
  ["puppet", { kind: "jack" }, "pull", "Arms up by", "arms", 0.05], ["puppet", { kind: "jack" }, "pull", "Pull", "pull", 0.15], ["puppet", { kind: "marionette" }, "knee", "Knee up by", "knee", 0.1],
  ["ballrun", { kind: "zigzag" }, "drop-in", "Took", "time", 0.15, 40], ["ballrun", { kind: "maze" }, "solve", "Square", "path", 0.001, 120], ["ballrun", { kind: "pinball" }, "shoot", "Marble left at", "speed", 0.1, 45], ["ballrun", { kind: "race" }, "race", "Lane 1", "time", 0.08],
  ["handtool", { kind: "tamper" }, "press", "Stopped at", "set", 0.05], ["jig", { kind: "trammel" }, "cut", "Circle", "biggest", 0.01, 30], ["jig", { kind: "sector" }, "open", "Across the 10s", "reach", 0.01],
];
describe("moving things", () => {
  // The engine works out one tree of links at a time. A loose link put in the middle of another tree's links spoils the sums for both, without a word.
  for (const t of list) it(`${t.id}: its links come one tree at a time`, () => { const kinds = t.slots.find((s) => s.id === "kind"); for (const id of kinds && "pick" in kinds ? Object.keys(kinds.pick) : [""]) { const { links } = made(t, id ? { kind: id } : {}).m, root = (i: number): number => (links[i].loose || links[i].parent < 0 ? i : root(links[i].parent)), done = new Set<number>(); let last = -1; links.forEach((l, i) => { const r = root(i); if (r !== last) { expect(done.has(r), `${id}: ${l.name} comes after another tree`).toBe(false); done.add(r); last = r; } }); } }, 60000);
  for (const t of list) { const kinds = t.slots.find((s) => s.id === "kind"); for (const id of kinds && "pick" in kinds ? Object.keys(kinds.pick) : [""]) it(`${t.id}${id ? `, ${id}` : ""}: nothing hits anything as it moves`, () => { const b = made(t, id ? { kind: id } : {}); if (!b.m.links.some((l) => l.joint === "hinge" || l.joint === "slide")) return; expect(clashes(k, b, recorded(e, b, 10)).filter((f) => !f.ok).map((f) => f.says)).toEqual([]); }, 60000); }
  if (list.some((t) => t.id === "flyer")) for (const blades of ["2", "3", "4"]) for (const stuff of ["ply", "pla", "eva"]) it(`a ${blades}-bladed boomerang in ${stuff} comes home`, () => { const got = parseFloat(watch(made(list.find((t) => t.id === "flyer")!, { kind: "boomerang", blades, stuff }), "throw", 25)["Came back to"]); if (process.env.AGREED) appendFileSync(process.env.AGREED, `boomerang, ${blades} blades, ${stuff}: back to ${got} m\n`); expect(got).toBeLessThan(5); }, 60000);
  for (const [id, raw, job, hud, fact, within, secs = 25] of AGREE.filter(([id]) => list.some((t) => t.id === id))) it(`${id} ${JSON.stringify(raw)}: the simulator agrees with the formula`, () => {
    const b = made(list.find((t) => t.id === id)!, raw), said = b.m.facts.find((f) => f.id === fact)!.value, got = parseFloat(watch(b, job, secs, (h) => hud === "Came down after" && parseFloat(h[hud]) > 0)[hud]); if (process.env.AGREED) appendFileSync(process.env.AGREED, `${id} ${JSON.stringify(raw)}: formula ${said}, simulator ${got}\n`); expect(Math.abs(got / said - 1), `formula ${said}, simulator ${got}`).toBeLessThan(within);
  }, 60000);
});
