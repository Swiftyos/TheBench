// Paper, optics and instruments: the shared sums against known answers, then every kind of every recipe crossed with every other choice.
// ONLY=regex picks recipes and KIND=regex kinds, NAME=regex the crossed versions, OUT=file keeps what went wrong, PICS=folder saves pictures (WAYS=1 for all of them), CROSS=1 runs the crossing.
import { STUFF } from "../src/bench/machine/stuff";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { settle, type Set } from "../src/bench/machine/family";
import { assemble, cost, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { Engine, euler, turned, unit, type Vec } from "../src/bench/sim/engine";
import type { V2 } from "../src/bench/machine/solid";
import type { Recipe } from "../src/bench/things/thing";
import { PAPER } from "../src/bench/things/recipes/paper";
import { areaOf, crumples, cents, folding, hz, inside, noteName, overlap, scale, turnOf, unfold } from "../src/bench/things/recipes/paper-parts";
import { head, prism, regular } from "../src/bench/things/recipes/giftbox";
import { pleated, strips, swung } from "../src/bench/things/recipes/card";
import { apart, balanced, cutout, decor, flake } from "../src/bench/things/recipes/decor";
import { plane } from "../src/bench/things/recipes/papertoy";
import { corner, fills } from "../src/bench/things/recipes/photokit";
import { swing } from "../src/bench/things/recipes/camrig";
import { colour, pinhole, wedge } from "../src/bench/things/recipes/scope";
import { behind, mirrored, rolled } from "../src/bench/things/recipes/show";
import { beam, fretAt, KGM, PLAIN, pull } from "../src/bench/things/recipes/strings";
import { wind, ahead, j1, pierce, plays, type Air } from "../src/bench/things/recipes/wind";
import { barNote, pipeNote, roars, STILL, tineNote } from "../src/bench/things/recipes/percussion";
let k: Kernel, e: Engine; beforeAll(async () => { k = await loadKernel(); e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); });
const { PICS, CROSS, WAYS, OUT, ONLY, KIND, NAME } = process.env, LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, files = import.meta.glob("../src/bench/things/recipes/*.ts") as Record<string, () => Promise<Record<string, Recipe>>>, also = await Promise.all((process.env.ALSO ?? "").split(",").filter(Boolean).map(async (id) => (await files[`../src/bench/things/recipes/${id}.ts`]())[id])), list = [...PAPER, ...also.filter((t) => !PAPER.includes(t))].filter((t) => !ONLY || new RegExp(ONLY).test(t.id)); if (PICS) mkdirSync(PICS, { recursive: true });
/** Builds one version and says everything that's wrong with it: parts through each other, parts in bits, its own checks, and whether it stays up when somebody brushes past. */
function tried(t: Recipe, raw: Set, look = LOOK): { b?: Built; wrong: string[] } {
  const wrong: string[] = [], say = (x: string) => wrong.push(x); try {
    const m = t.build(settle(t, raw), look, e); m.name = t.name; const b = assemble(k, e, m); for (const c of crowded(k, b)) say(`${m.items[c.a].key} in ${m.items[c.b].key}, ${c.mm3.toFixed(0)} mm3, ${c.deep.toFixed(2)} deep, ${JSON.stringify(c.lo.map(Math.round))} to ${JSON.stringify(c.hi.map(Math.round))}`); for (const c of shattered(k, b)) say(`${m.items[c.i].key} in ${c.bits.length + 1} bits, ${c.bits.map((x) => x.mm3.toFixed(0)).slice(0, 4)} mm3 loose, ${JSON.stringify(c.bits[0].lo.map(Math.round))}`);
    for (const f of m.finds?.(b, e) ?? []) if (!f.ok) say(`${f.name}: ${f.says} (${f.value.toPrecision(3)} against ${f.limit.toPrecision(3)} ${f.unit})`); for (const x of m.notes) if (x.level === "stop") say(`stop: ${x.title}`); if (!(b.kg > 0) || !(cost(b) >= 0) || !m.steps.length) say(`weighs ${b.kg}, costs ${cost(b)}, ${m.steps.length} steps`); m.items.forEach((i, n) => { if (!(b.bulk[n].kg > 0)) say(`${i.key} weighs nothing`); if (!i.own && i.how !== "buy" && !i.fix && m.items.length > 1 && n > 0) say(`${i.key}: nothing says how it's held`); });
    for (const i of m.items) if (!i.own && !m.steps.some((s) => s.items?.includes(i.type))) say(`${i.name} (${i.type}) isn't in any step`);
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
    /* An animal's head has 37 facets and 58 edges, so 22 of them to glue. */ for (const who of ["fox", "deer", "bear", "cat"]) { const m = head(who, 170), f = unfold(m, { tab: 12, root: { fox: 22, deer: 8, bear: 15, cat: 15 }[who] }); expect(m.faces.length).toBe(37); expect(f.joins).toBe(22); expect(f.gap).toBeLessThan(1e-6); expect(f.over).toBeLessThan(1e-3); }
    const open = unfold(prism([[-50, -50], [50, -50], [50, 50], [-50, 50]], 0, 80, false)); expect(open.joins).toBe(4); expect(open.gap).toBeLessThan(1e-6);
  });
  it("knows when two shapes overlap", () => { expect(overlap([[0, 0], [10, 0], [10, 10], [0, 10]], [[5, 5], [15, 5], [15, 15], [5, 15]])).toBeCloseTo(25, 6); expect(overlap([[0, 0], [10, 0], [10, 10], [0, 10]], [[10, 0], [20, 0], [20, 10], [10, 10]])).toBeCloseTo(0, 6); /* An L with a square in its notch. */ expect(overlap([[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]], [[10, 10], [20, 10], [20, 20], [10, 20]])).toBeCloseTo(0, 6); });
  it("folds a square in quarters without tearing it", () => { const f = folding([[0, 0], [100, 0], [100, 100], [0, 100]]).fold([50, 100], [50, 0]).fold([100, 50], [0, 50]); expect(f.ply.length).toBe(4); expect(f.torn()).toBeLessThan(1e-9); expect(f.deep()).toBe(4); /* Two mountains or valleys more than the other kind at the middle: Maekawa's rule. */ const ways = [f.creases[0], ...f.creases].map((c) => c.way); /* The first fold runs right through the middle, so it counts twice. */ expect(Math.abs(ways.filter((w) => w === "up").length - ways.filter((w) => w === "down").length)).toBe(2); });
  it("has the notes right", () => { expect(hz(69)).toBe(440); expect(hz(60)).toBeCloseTo(261.626, 3); expect(cents(880, 440)).toBeCloseTo(1200, 9); });
  it("names every note of a scale with its own letter", () => { for (const from of [60, 62, 64, 67, 69]) for (const kind of ["major", "minor"] as const) { const names = scale(from, kind, 7).map((n) => noteName(n, kind === "major")); expect(new globalThis.Set(names.map((x) => x[0])).size, names.join(" ")).toBe(7); } expect(scale(69, "major", 7).map((n) => noteName(n, true)).join(" ")).toBe("A4 B4 C#5 D5 E5 F#5 G#5"); expect(scale(60, "minor", 7).map((n) => noteName(n)).join(" ")).toBe("C4 D4 Eb4 F4 G4 Ab4 Bb4"); });
  it("crushes a box where McKee's formula says", () => { /* 32 pounds an inch, 4 mm board, a box 1,600 mm round: 5.87 x 5.6 x root(4 x 1600) = 2,630 N. */ expect(5.87 * 5.6 * Math.sqrt(6400)).toBeCloseTo(2630, 0); expect(crumples(3, 1600)).toBeCloseTo(5.87 * 5.6 * Math.sqrt(4800), 6); });
  it("keeps every strip of a pop-up card the length it was cut", () => { const list = strips(100, 70, [{ a: -20, b: 20, at: [0, 0], d: 30, h: 30 }, { a: -10, b: 10, at: [30, 0], d: 15, h: 15 }]); expect(list.length).toBe(5); expect(pleated(list, 70, 0.3, [0, 0]).off).toBeLessThan(1e-9); });
  it("swings a pop-up lip without bending it", () => { for (const lean of [30, 45, 60]) for (const open of [0, 60, 90, 150, 180]) { const L = (lean * Math.PI) / 180, o = (open * Math.PI) / 360, a = (swung(lean, open) * Math.PI) / 180, lip: Vec = [Math.cos(a), 0, Math.sin(a)], fold: Vec = [Math.cos(L), Math.sin(L) * Math.sin(o), Math.sin(L) * Math.cos(o)]; /* The lip's middle stays the same angle from its fold on the page. */ expect(lip[0] * fold[0] + lip[2] * fold[2]).toBeCloseTo(Math.cos(L), 9); } });
  it("balances every arm of a mobile", () => { for (const a of balanced(6, 80, 0.004)) { const bar = Math.PI * 0.64 * a.L * 7.85e-6; expect(a.under * a.b + bar * (a.b - a.L / 2)).toBeCloseTo(0.004 * a.a, 9); } expect(apart([[0, 0], [10, 0], [10, 10], [0, 10]], [[25, 0], [30, 0], [30, 10], [25, 10]])).toBe(15); });
  it("cuts a snowflake along one line that never crosses itself", () => {
    const side = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const id of ["plain", "star", "heart", "leaf"] as const) { const f = flake(100, id), l = f.wedge; let crossed = 0; for (let i = 0; i < l.length; i++) for (let j = i + 2; j < l.length; j++) { if (!i && j === l.length - 1) continue; const [a, b, c, d] = [l[i], l[(i + 1) % l.length], l[j], l[(j + 1) % l.length]]; if (side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9) crossed++; } expect(crossed, id).toBe(0); expect(f.thin, id).toBeGreaterThan(2);
      /* Opened out, the hole is the shape that was asked for: the same area and as far round. */ if (id !== "plain") { const want = cutout(id, id === "leaf" ? 17 : 28), round = (l: V2[]) => l.reduce((s, p, i) => s + Math.hypot(l[(i + 1) % l.length][0] - p[0], l[(i + 1) % l.length][1] - p[1]), 0); expect(areaOf(f.holes[6]) / areaOf(want), id).toBeCloseTo(1, 2); expect(Math.abs(round(f.holes[6]) / round(want) - 1), id).toBeLessThan(0.03); } }
  });
  it("leaves card all round every hole, and hangs shapes from above their middle", () => {
    const middle = (l: V2[]) => { let a = 0, y = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length], c = p[0] * q[1] - q[0] * p[1]; a += c; y += (p[1] + q[1]) * c; }); return y / (3 * a); };
    for (const kind of ["garland", "mobile"]) for (const shape of ["star", "heart", "leaf", "bat", "bird"]) for (const size of [500, 2000]) { const f = decor.build(settle(decor, { kind, shape, size }), LOOK, e).flats!.find((x) => x.id === "shape")!; for (const h of f.holes!) { const at = [0, 1].map((i) => h.reduce((s, p) => s + p[i], 0) / h.length) as V2, name = `${kind} ${shape} ${size}`; expect(inside(at, f.line), name).toBe(true); expect(apart(h, f.line), name).toBeGreaterThan(2.5); expect(at[1] - middle(f.line), name).toBeGreaterThan(3); } }
  });
  it("folds both paper planes without tearing them", () => { for (const kind of ["dart", "glider"] as const) expect(plane(kind, 210, 297).torn).toBeLessThan(1e-6); });
  it("sees light the way textbooks do", () => {
    /* A square twice as wide as it's far away fills 55.4% of the view. A 50 mm lens sees 46.8 degrees. */ expect(fills(2, 2, 1)).toBeCloseTo(0.5541, 4); expect((corner(50) * 360) / Math.PI).toBeCloseTo(46.8, 1);
    /* Rayleigh's pinhole for a 100 mm box; green light off a CD hit square on; three mirrors in a circle. */ expect(pinhole(100)).toBeCloseTo(0.446, 3); expect(colour(1.6, 90, 0.55)).toBeCloseTo(20.1, 1); for (const x of wedge(10, 60)) expect(x).toBeCloseTo(17.32, 2);
    /* A 100 mm lens and a wall 2 m off; clear plastic at 45 degrees throws back 5% from each face. */ expect(behind(100, 2000)).toBeCloseTo(105.26, 2); expect(mirrored(1.5)).toBeCloseTo(0.0926, 3); /* 10 m of 0.1 mm paper on a 20 mm stick. */ expect(rolled(10, 10000, 0.1)).toBeCloseTo(20.45, 2); /* A kilo a metre from its pivot. */ expect(swing(1, 1, 1)).toBeCloseTo(2.006, 3);
  });
  it("tightens strings to what their maker says", () => { /* A .010 plain string at E4 on a 25.5 inch guitar: 16.2 pounds, and at 10 pounds it gives 259 Hz. */ expect(pull(PLAIN[10] * KGM, 647.7, hz(64)) / 4.44822).toBeCloseTo(16.2, 1); expect(pull(PLAIN[10] * KGM, 647.7, 259.04) / 4.44822).toBeCloseTo(10, 1); expect(fretAt(648, 12)).toBeCloseTo(324, 9); expect(fretAt(648, 1)).toBeCloseTo(648 / 17.817, 2); expect(beam([{ a: 200, z: 5, h: 10 }, { a: 200, z: 15, h: 10 }])).toEqual({ mid: 10, i: (20 * 20 ** 3) / 12 }); });
  it("finds the notes of three measured flutes to within a third of a semitone", () => {
    // Three plastic flutes as they were made, in inches from the far end, and what they measured: University of Rhode Island, ELE 369. One mouth correction each.
    const flutes: [number, number, [number, number][], number[]][] = [[59, 14.85, [[3.063, 5 / 16], [4.5, 3 / 8], [5.25, 5 / 16], [7, 5 / 16], [8.063, 3 / 8], [9.125, 5 / 16]], [388.8, 437.5, 490.8, 520, 584.9, 655.4, 742.1]], [54, 16.973, [[3.375, 5 / 16], [4.938, 3 / 8], [5.75, 5 / 16], [7.75, 5 / 16], [8.938, 3 / 8], [10.125, 5 / 16]], [353, 396.2, 444.1, 469.1, 529.2, 590.6, 664.8]], [59, 12.955, [[2.813, 5 / 16], [3.875, 7 / 16], [4.688, 5 / 16], [6.313, 5 / 16], [7.25, 3 / 8], [8.188, 5 / 16]], [436.4, 489.2, 552.1, 582.2, 653.3, 732, 827.2]]], IN = 25.4, bore = 0.78125 * IN;
    for (const [mouth, long, holes, heard] of flutes) heard.forEach((want, open) => { const air: Air[] = holes.map(([x, d], i) => ({ long: (x - (i ? holes[i - 1][0] : 0)) * IN, bore, hole: { d: d * IN, deep: 0.13 * IN, open: i < open } })); expect(Math.abs(cents(plays([...air, { long: (long - holes[5][0]) * IN, bore }], 1, want, mouth), want))).toBeLessThan(30); });
    const g = [67, 69, 71, 72, 74, 76, 78], made = pierce(g, { bore: 20.9, wall: 2.9, mouth: 52 }, [8, 9, 8, 8, 9, 8]); made.f.forEach((f, i) => expect(Math.abs(cents(f, hz(g[i])))).toBeLessThan(5)); expect(j1(1)).toBeCloseTo(0.44005, 5); expect(j1(3.83171)).toBeCloseTo(0, 5); /* A small horn sends its sound everywhere in front of it, and a big one in a beam. */ expect(ahead(1, 100)).toBeCloseTo(2, 2);
  });
  it("puts a tin whistle's holes where makers put them", () => {
    /* Reiswig's published D whistle: 45, 52, 61, 69, 75 and 85% of the way from the window's edge to the foot. Mine come from the sums alone. */ const m = wind.build(settle(wind, { kind: "whistle", key: "d" }), LOOK, e), f = m.flats!.find((x) => x.id === "strip")!, xs = f.holes!.map((h) => h.map((p) => p[0])), lip = Math.max(...xs[0]), foot = Math.max(...f.line.map((p) => p[0])), at = xs.slice(1).map((h) => ((Math.min(...h) + Math.max(...h)) / 2 - lip) / (foot - lip)).sort((a, b) => a - b); [0.45, 0.52, 0.61, 0.69, 0.75, 0.85].forEach((q, i) => expect(Math.abs(at[i] - q)).toBeLessThan(0.025));
    /* A published low D whistle in 25 mm conduit, holes measured from the window's edge. Its bore isn't given: 21.4 mm is a guess, which is why this one is allowed 40 cents. */ const holes = [[445, 9], [404, 11], [372, 7.5], [317, 10], [278, 10], [242, 7.5]], bore = 21.4, mouth = ((Math.PI * bore * bore) / 480) * (1.8 + 0.75 * Math.sqrt(480 / Math.PI)); [62, 64, 66, 67, 69, 71, 73].forEach((n, open) => { let from = 550; const air: Air[] = holes.map(([x, d], i) => { const long = from - x; from = x; return { long, bore, hole: { d, deep: 1.8, open: i < open } }; }); expect(Math.abs(cents(plays([...air, { long: from + 5, bore }], 1, hz(n), mouth), hz(n)))).toBeLessThan(40); });
  });
  it("cuts pipes and bars to published lengths", () => {
    // Lee Hite's chime tables: half-inch steel conduit, 0.706 and 0.622 inches across, and half-inch aluminium tube. A glockenspiel bar from Tony Koop's design packet.
    for (const [od, id, long, m, want] of [[17.93, 15.8, 456.8, "steel", 523.3], [17.93, 15.8, 372.8, "steel", 784], [17.93, 15.8, 323.6, "steel", 1046.5], [12.7, 9.398, 368, "al", 523.3]] as const) expect(Math.abs(cents(pipeNote(od, id, long, m), want))).toBeLessThan(20); expect(Math.abs(cents(barNote(6.35, 177.5, "al"), 1046.5))).toBeLessThan(10);
    /* The numbers in the sums come from the beam equation: 4.730 and 1.875, squared. */ const k = 2 * Math.PI * Math.sqrt(12), v = Math.sqrt(STUFF.steel.e / STUFF.steel.rho); expect(tineNote(1, 100)).toBeCloseTo((((1.875104 ** 2) / k) * 0.001 * v) / 0.01, 1); expect(pipeNote(20, 16, 400, "steel")).toBeCloseTo((((4.730041 ** 2) / (2 * Math.PI)) * v * (Math.hypot(20, 16) / 4000)) / 0.16, 0); expect(STILL).toBeCloseTo(0.2242, 4);
    /* A 60 mm bullroarer swung at 90 turns a minute was recorded at about 70 Hz. */ expect(roars(1.5, 60)).toBeCloseTo(70, 9);
  });
});

/** The usual one, each other choice and both ends of each number. */
const ways = (t: Recipe): [string, Set, typeof LOOK][] => [["usual", {}, t.ready[0]?.look ?? LOOK], ...t.slots.flatMap((s): [string, Set, typeof LOOK][] => ("pick" in s ? Object.keys(s.pick).filter((x) => x !== s.usual) : "yes" in s ? [!s.usual] : [s.min, s.max]).map((x) => [`${s.id}-${x}`, { [s.id]: x }, LOOK])), ...t.ready.map((r, i): [string, Set, typeof LOOK] => [`ready-${i + 1}`, r.set, r.look])];
/** Every kind, and every sort of den, whistle, noise, animal's head, present or quick fold, with each other choice and three places along each number. Versions that settle to one already here are left out. */
const cross = (t: Recipe): [string, Set, typeof LOOK][] => {
  const [first, ...rest] = t.slots, seen = new globalThis.Set<string>(), out: [string, Set, typeof LOOK][] = [], split = ["den", "way", "noise", "animal", "gift", "quick"], of = (s: Recipe["slots"][number]) => ("pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, (s.min + s.max) / 2, s.max]), kinds = "pick" in first ? Object.keys(first.pick).filter((x) => !KIND || new RegExp(KIND).test(x)) : [""];
  const put = (name: string, set: Set) => { const got = settle(t, set), id = JSON.stringify(got); if (seen.has(id) || t.slots.some((s) => "pick" in s && s.id in set && got[s.id] !== set[s.id])) return; seen.add(id); out.push([name, set, LOOK]); };
  for (const kind of kinds) { const base: Set = kind ? { [first.id]: kind } : {}, starts: [string, Set][] = [[kind, base], ...rest.filter((s) => split.includes(s.id)).flatMap((s) => of(s).map((x): [string, Set] => [`${kind} ${s.id}-${x}`, { ...base, [s.id]: x }]))]; for (const [n, from] of starts) { put(`${n} usual`, from); for (const s of rest) if (!(s.id in from)) for (const x of of(s)) put(`${n} ${s.id}-${x}`, { ...from, [s.id]: x }); } }
  return out;
};
describe.skipIf(!CROSS && !PICS)("every way", () => {
  it.each(list.map((t) => [t.id, t] as const))("%s", (_, t) => {
    const wrong: string[] = [], all = CROSS ? cross(t).filter(([n]) => !NAME || new RegExp(NAME).test(n)) : WAYS ? ways(t) : ways(t).filter(([n]) => /^(usual|kind-|ready)/.test(n) && (!KIND || new RegExp(KIND).test(n))); for (const [name, set, look] of all) { const r = tried(t, set, look); wrong.push(...r.wrong.map((x) => `${name}: ${x}`)); if (PICS && r.b) snap(r.b, `${t.id}-${name.replace(/ /g, "-")}`); }
    if (OUT) writeFileSync(`${OUT}-${t.id}.txt`, `${all.length} ways, ${wrong.length} wrong\n${wrong.join("\n")}\n`); expect(wrong).toEqual([]);
  }, 600000);
});
