// Paper, optics and instruments: the shared sums against known answers, then every kind of every recipe crossed with every other choice.
// ONLY=regex picks recipes and KIND=regex kinds, NAME=regex the crossed versions, OUT=file keeps what went wrong, PICS=folder saves pictures (WAYS=1 for all of them), CROSS=1 runs the crossing.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { settle, type Set } from "../src/bench/machine/family";
import { assemble, cost, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { Engine, euler, turned, unit, type Vec } from "../src/bench/sim/engine";
import type { Recipe } from "../src/bench/things/thing";
import { PAPER } from "../src/bench/things/recipes/paper";
import { crumples, cents, folding, hz, overlap, turnOf, unfold } from "../src/bench/things/recipes/paper-parts";
import { prism, regular } from "../src/bench/things/recipes/giftbox";
let k: Kernel, e: Engine; beforeAll(async () => { k = await loadKernel(); e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); });
const { PICS, CROSS, WAYS, OUT, ONLY, KIND, NAME } = process.env, LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, list = PAPER.filter((t) => !ONLY || new RegExp(ONLY).test(t.id)); if (PICS) mkdirSync(PICS, { recursive: true });
/** Builds one version and says everything that's wrong with it: parts through each other, parts in bits, its own checks, and whether it stays up when somebody brushes past. */
function tried(t: Recipe, raw: Set, look = LOOK): { b?: Built; wrong: string[] } {
  const wrong: string[] = [], say = (x: string) => wrong.push(x); try {
    const m = t.build(settle(t, raw), look, e); m.name = t.name; const b = assemble(k, e, m); for (const c of crowded(k, b)) say(`${m.items[c.a].key} in ${m.items[c.b].key}, ${c.mm3.toFixed(0)} mm3, ${c.deep.toFixed(2)} deep, ${JSON.stringify(c.lo.map(Math.round))} to ${JSON.stringify(c.hi.map(Math.round))}`); for (const c of shattered(k, b)) say(`${m.items[c.i].key} in ${c.bits.length + 1} bits, ${c.bits.map((x) => x.mm3.toFixed(0)).slice(0, 4)} mm3 loose, ${JSON.stringify(c.bits[0].lo.map(Math.round))}`);
    for (const f of m.finds?.(b, e) ?? []) if (!f.ok) say(`${f.name}: ${f.says} (${f.value.toPrecision(3)} against ${f.limit.toPrecision(3)} ${f.unit})`); for (const x of m.notes) if (x.level === "stop") say(`stop: ${x.title}`); if (!(b.kg > 0) || !(cost(b) >= 0) || !m.steps.length) say(`weighs ${b.kg}, costs ${cost(b)}, ${m.steps.length} steps`); m.items.forEach((i, n) => { if (!(b.bulk[n].kg > 0)) say(`${i.key} weighs nothing`); if (!i.own && i.how !== "buy" && !i.fix && m.items.length > 1 && n > 0) say(`${i.key}: nothing says how it's held`); });
    for (const x of m.steps) for (const id of x.items ?? []) if (!m.items.some((i) => i.type === id) && !(m.flats ?? []).some((f) => f.type === id || f.id === id)) say(`step "${x.title}" uses ${id}, which isn't there`);
    const s = new Sim(e, b); try { s.run(m.play.self); while (s.w.t < 4 && !s.broke) { s.go(0.05); if (s.brain.down?.()) { say(`fell over at ${s.w.t.toFixed(1)} s while: ${s.doing}`); break; } if (!s.at.every(Number.isFinite)) { say("flew apart"); break; } } if (s.broke) say(s.broke); } finally { s.free(); }
    return { b, wrong };
  } catch (x) { say(x instanceof Error ? x.message : String(x)); return { wrong }; }
}
const snap = (b: Built, name: string) => writeFileSync(`${PICS}/${name}.png`, png(shoot(b, { from: process.env.EYE ? (JSON.parse(process.env.EYE) as Vec) : FROM.corner, w: 640, h: 640 } as Parameters<typeof shoot>[1])));

describe("paper sums", () => {
  it("turns a drawing to lie along any two directions", () => { for (const [u, v] of [[[1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [0, 1, 0]], [unit([1, 2, 3]), unit([3, 0, -1])]] as [Vec, Vec][]) { const t = euler(turnOf(u, v)), a = turned(t, [1, 0, 0]), b = turned(t, [0, 1, 0]); for (let i = 0; i < 3; i++) { expect(a[i]).toBeCloseTo(u[i], 5); expect(b[i]).toBeCloseTo(v[i], 5); } } });
  it("opens out the five regular solids and shuts them again", () => {
    // A solid with F faces and E edges has F - 1 folds and E - F + 1 edges to glue.
    for (const [n, F, E] of [["4", 4, 6], ["6", 6, 12], ["8", 8, 12], ["12", 12, 30], ["20", 20, 30]] as [string, number, number][]) { const m = regular(n, 100), f = unfold(m, { tab: 6 }); expect(m.faces.length).toBe(F); expect(f.faces.length).toBe(F); expect(f.joins).toBe(E - F + 1); expect(f.gap).toBeLessThan(1e-6); expect(f.over).toBeLessThan(1e-3); expect(f.bare).toBe(0); }
    const open = unfold(prism([[-50, -50], [50, -50], [50, 50], [-50, 50]], 0, 80, false)); expect(open.joins).toBe(4); expect(open.gap).toBeLessThan(1e-6);
  });
  it("knows when two shapes overlap", () => { expect(overlap([[0, 0], [10, 0], [10, 10], [0, 10]], [[5, 5], [15, 5], [15, 15], [5, 15]])).toBeCloseTo(25, 6); expect(overlap([[0, 0], [10, 0], [10, 10], [0, 10]], [[10, 0], [20, 0], [20, 10], [10, 10]])).toBeCloseTo(0, 6); /* An L with a square in its notch. */ expect(overlap([[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]], [[10, 10], [20, 10], [20, 20], [10, 20]])).toBeCloseTo(0, 6); });
  it("folds a square in quarters without tearing it", () => { const f = folding([[0, 0], [100, 0], [100, 100], [0, 100]]).fold([50, 100], [50, 0]).fold([100, 50], [0, 50]); expect(f.ply.length).toBe(4); expect(f.torn()).toBeLessThan(1e-9); expect(f.deep()).toBe(4); /* Two mountains or valleys more than the other kind at the middle: Maekawa's rule. */ const ways = [f.creases[0], ...f.creases].map((c) => c.way); /* The first fold runs right through the middle, so it counts twice. */ expect(Math.abs(ways.filter((w) => w === "up").length - ways.filter((w) => w === "down").length)).toBe(2); });
  it("has the notes right", () => { expect(hz(69)).toBe(440); expect(hz(60)).toBeCloseTo(261.626, 3); expect(cents(880, 440)).toBeCloseTo(1200, 9); });
  it("crushes a box where McKee's formula says", () => { /* 32 pounds an inch, 4 mm board, a box 1,600 mm round: 5.87 x 5.6 x root(4 x 1600) = 2,630 N. */ expect(5.87 * 5.6 * Math.sqrt(6400)).toBeCloseTo(2630, 0); expect(crumples(3, 1600)).toBeCloseTo(5.87 * 5.6 * Math.sqrt(4800), 6); });
});

/** The usual one, each other choice and both ends of each number. */
const ways = (t: Recipe): [string, Set, typeof LOOK][] => [["usual", {}, t.ready[0]?.look ?? LOOK], ...t.slots.flatMap((s): [string, Set, typeof LOOK][] => ("pick" in s ? Object.keys(s.pick).filter((x) => x !== s.usual) : "yes" in s ? [!s.usual] : [s.min, s.max]).map((x) => [`${s.id}-${x}`, { [s.id]: x }, LOOK])), ...t.ready.map((r, i): [string, Set, typeof LOOK] => [`ready-${i + 1}`, r.set, r.look])];
/** Every kind with every other choice, and three places along each number. */
const cross = (t: Recipe): [string, Set, typeof LOOK][] => { const [first, ...rest] = t.slots, kinds = "pick" in first ? Object.keys(first.pick).filter((x) => !KIND || new RegExp(KIND).test(x)) : [""]; return kinds.flatMap((kind) => { const base: Set = "pick" in first ? { [first.id]: kind } : {}; return [[`${kind} usual`, base, LOOK], ...rest.flatMap((s) => ("pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, (s.min + s.max) / 2, s.max]).map((x) => [`${kind} ${s.id}-${x}`, { ...base, [s.id]: x }, LOOK]))] as [string, Set, typeof LOOK][]; }); };
describe.skipIf(!CROSS && !PICS)("every way", () => {
  it.each(list.map((t) => [t.id, t] as const))("%s", (_, t) => {
    const wrong: string[] = [], all = CROSS ? cross(t).filter(([n]) => !NAME || new RegExp(NAME).test(n)) : WAYS ? ways(t) : ways(t).filter(([n]) => /^(usual|kind-|ready)/.test(n) && (!KIND || new RegExp(KIND).test(n))); for (const [name, set, look] of all) { const r = tried(t, set, look); wrong.push(...r.wrong.map((x) => `${name}: ${x}`)); if (PICS && r.b) snap(r.b, `${t.id}-${name.replace(/ /g, "-")}`); }
    if (OUT) writeFileSync(`${OUT}-${t.id}.txt`, `${all.length} ways, ${wrong.length} wrong\n${wrong.join("\n")}\n`); expect(wrong).toEqual([]);
  }, 600000);
});
