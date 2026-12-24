// Keeps docs/engineering-list.md honest. Every sum, file and test it names has to be there, a topic marked "tested" has to be held to an answer in a test it names, and its tables have to say what src/bench/lab/book/covers.ts says.
// After a change to that list, write its tables into the doc again with: WRITE=1 pnpm exec vitest run tests/benchCovers.test.ts
// Below that is a sample from all over the list: each sum is asked for by its name, and the plain formula is worked out here.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sum, SUMS } from "../src/bench/lab/book";
import { COVERS, counts, pages, type Cover } from "../src/bench/lab/book/covers";
import { STUFF } from "../src/bench/machine/stuff";
import { Engine } from "../src/bench/sim/engine";

const DOC = "docs/engineering-list.md", IDS = new Set(SUMS.map((m) => m.id)), fileOf = (t: string) => (t.endsWith(".rs") ? `engine/tests/${t}` : `tests/${t}.test.ts`);
if (process.env.WRITE) { let doc = readFileSync(DOC, "utf8"); for (const [part, s] of Object.entries(pages())) doc = doc.replace(new RegExp(`(<!-- ${part} -->\\n)[^]*?(<!-- /${part} -->)`), (_, a: string, b: string) => `${a}${s}\n${b}`); writeFileSync(DOC, doc); }

// ---- what makes a line in the list true ----
const kept = new Map<string, unknown>(), once = <T>(key: string, make: () => T): T => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) as T; };
const read = (f: string) => once(f, () => (existsSync(f) ? readFileSync(f, "utf8") : ""));
/** Some tests hold the function that does the work, and not the sum round it. The sum still has to be running it. */
const INSIDE: Record<string, string> = { pressfit: "squeeze", pump: "pumpMeets", pumpspeed: "otherSpeed", drag: "dragOn", order: "plan" };
const runs = (id: string, part: string) => once(`runs ${id}`, () => { const all = ["hand", "life", "book/turning", "book/flow", "book/warm", "book/steam", "book/lasting", "book/schedule"].map((f) => read(`src/bench/lab/${f}.ts`)).join("\n"), row = all.split("\n").find((l) => l.trimStart().startsWith(`row("${id}",`)) ?? "", own = new RegExp(`export function ${id}\\([^]*?\\n}`, "i").exec(all)?.[0] ?? ""; return new RegExp(`\\b${part}\\b`).test(row) || own.includes(`${part}(`); });
/** Whether one single test in that file uses the sum and compares something with an answer from a book, by hand or exact. It can't tell a good answer from a poor one: that takes a person. */
const holds = (t: string, name: string) => once(`holds ${t} ${name}`, () => { const uses = new RegExp(`(?<![\\w.])(?:${name}\\s*[.([]|(?:sum|t)\\("${name}")`, "i"); return once(`tests in ${t}`, () => read(fileOf(t)).split(/\n(?=\s*(?:(?:it|test)[.(]|#\[test\]))/).filter((x) => /\b(held|known)\(/.test(x))).some((x) => uses.test(x)); });
/** Whether a test pulls that file in, by itself or with its folder. Only the engine's own tests count for the engine. */
const pulls = (t: string, file: string) => { const s = read(fileOf(t)), rust = file.endsWith(".rs"); return rust === t.endsWith(".rs") && (rust ? new RegExp(`use engine::[^;]*\\b${file.replace(/^.*\/|\.rs$/g, "")}::`).test(s) : [...s.matchAll(/from "\.\.\/(src\/[^"]+)"/g)].some((m) => file === `${m[1]}.ts` || file.startsWith(`${m[1]}/`))); };

/** Everything that's wrong with a list and its doc, in words. */
function wrong(list = COVERS, doc = read(DOC)): string[] {
  const out: string[] = [], seen = new Set<string>();
  for (const c of list.flatMap((a) => a.topics)) {
    const say = (s: string) => out.push(`${c.topic}: ${s}`), tests = c.tests ?? [], sums = c.by.filter((b) => !b.includes("/")), files = c.by.filter((b) => b.includes("/"));
    if (seen.has(c.topic)) say("is there twice"); seen.add(c.topic); if ([c.topic, c.held, c.note].some((s) => /[|\n]/.test(s ?? ""))) say("would break its table");
    for (const id of sums) if (!IDS.has(id)) say(`there's no sum called ${id}`); for (const f of files) if (!existsSync(f)) say(`there's no ${f}`); for (const t of tests) if (!existsSync(fileOf(t))) say(`there's no test called ${t}`);
    if (c.state === "missing") { if (c.by.length || c.held || tests.length || c.always !== "no") say("is missing, so nothing can work it out"); continue; }
    if (!c.by.length) say("doesn't say what works it out"); if (c.state === "words only") continue; if (!c.held || !tests.length) say("doesn't say what it's held to");
    for (const id of sums.filter((s) => IDS.has(s))) if (!tests.some((t) => holds(t, id) || (INSIDE[id] && runs(id, INSIDE[id]) && holds(t, INSIDE[id])))) say(`no test it names holds ${id} to anything`);
    for (const f of files) if (!tests.some((t) => pulls(t, f))) say(`no test it names uses ${f}`);
  }
  for (const [part, s] of Object.entries(pages(list))) if (doc.split(s).length !== 2) out.push(`the doc's ${part} part isn't what the list says`); return out;
}

describe("the list of what an engineer has to think about", () => {
  it("names sums, files and tests that are there, and says what the doc says", () => { expect(wrong()).toEqual([]); const n = counts(); expect(n.tested + n["one design only"] + n["words only"] + n.missing).toBe(n.all); expect(n.yes + n["only when asked"] + n.no).toBe(n.all); expect(n.all).toBeGreaterThan(100); });
  it("gets caught when it isn't true", () => {
    /** What's wrong once one topic is changed, with the doc made to match. */
    const doc = read(DOC), now = pages(), but = (topic: string, change: Partial<Cover>) => { let hit = 0, d = doc; const list = COVERS.map((a) => ({ ...a, topics: a.topics.map((c) => (c.topic === topic ? (hit++, { ...c, ...change }) : c)) })), then = pages(list); expect(hit, topic).toBe(1); for (const k of ["tally", "tables", "missing"] as const) d = d.replace(now[k], () => then[k]); return wrong(list, d); };
    expect(but("Cams", {})).toEqual([]); expect(but("Cams", { by: ["camshaft"] })).toEqual(["Cams: there's no sum called camshaft"]); expect(but("Cams", { tests: ["benchCams"] })).toEqual(["Cams: there's no test called benchCams", "Cams: no test it names holds cam to anything"]);
    expect(but("Cams", { by: ["src/bench/lab/cams.ts"] })).toEqual(["Cams: there's no src/bench/lab/cams.ts", "Cams: no test it names uses src/bench/lab/cams.ts"]); expect(but("Cams", { by: ["cam", "engine/src/motion.rs"] })).toEqual(["Cams: no test it names uses engine/src/motion.rs"]);
    // One sum that's there but held to nothing, and one that's held to something, but not in the test that's named.
    expect(but("Cams", { by: ["glue"], tests: ["benchLife"] })).toEqual(["Cams: no test it names holds glue to anything"]); expect(but("Gears", { by: ["gear"], tests: ["benchTurning"] })).toEqual(["Gears: no test it names holds gear to anything"]);
    expect(but("Cams", { held: undefined })).toEqual(["Cams: doesn't say what it's held to"]); expect(but("Cams", { topic: "Gears" })).toEqual(["Gears: is there twice"]); expect(but("Cast iron", { by: ["beam"] })).toEqual(["Cast iron: is missing, so nothing can work it out"]); expect(but("Cams", { note: "this | that" })).toEqual(["Cams: would break its table"]);
    // Nor may the doc say anything else.
    for (const [a, b] of [["| Cast iron | Missing |", "| Cast iron | Tested |"], ["| Cams |", "| Cam shafts |"], [`${counts().tested} are tested`, `${counts().tested + 1} are tested`], ["- **Materials**: ", "- **Materials**: tin; "]]) { expect(doc).toContain(a); expect(wrong(COVERS, doc.replace(a, b)), b).toHaveLength(1); }
  });
});

// ---- a sample of it, worked out again ----
type Row = [check: string, published: number, got: number, allow?: number];
/** Each row: what's compared, what the source says, what we get, and how far off it may be in % (1 unless it says). */
const held = (source: string, ...rows: Row[]) => { for (const [check, published, got, allow = 1] of rows) expect.soft(Math.abs(got - published), `${source}: ${check} is ${got}, and ${published} there`).toBeLessThanOrEqual((Math.abs(published) * allow) / 100); };
const { PI, sqrt, exp, log10, sin, cos, tan, atan } = Math, sq = (x: number) => x * x, G = 9.80665, RAD = PI / 180, E = STUFF.steel.e / 1e6, STEEL = { mat: "steel" }, BAR = { ...STEEL, shape: "bar", wide: 20, tall: 20 }, DISC = { ...STEEL, shape: "round", wide: 300, thick: 5, bar: 1 }, PIPE = { ...STEEL, bought: true, ok: 100 }, moving = (v: number) => 0.5 * 1.225 * sq(v);
/** The chance of no more than so many, out of n with a chance p each, and when it comes to so many in the middle. */
const outOf = (n: number, p: number, most: number) => { let one = (1 - p) ** n, all = one; for (let k = 1; k <= most; k++) all += one *= (((n - k + 1) / k) * p) / (1 - p); return all; }, byLuck = (mean: number, most: number) => { let one = exp(-mean), all = one; for (let k = 1; k <= most; k++) all += one *= mean / k; return all; };
/** Sum, what it's given, and what the plain formula comes to. */
const MINE: [string, Record<string, unknown>, Record<string, number>][] = (() => {
  const I = 20 ** 4 / 12, own = STUFF.steel.rho * G * 400e-9 /* N on each mm of a 20 mm square bar */, lead = atan(2 / 22.4), press = 20 * RAD, grip = exp(0.3 * 270 * RAD), rise = 120 * RAD, turn = 10 * PI /* rad/s at 300 rpm */, fast = sq(2.5), units = 500 / ((5 / 60) * 4186), swap = { hotIn: 80, hotFlow: 5, coldIn: 15, coldFlow: 10, area: 0.5, u: 1000 };
  return [
    ["beam", { ...BAR, how: "arm", length: 600, load: 400 }, { bendOnly: (400 * 600 ** 3) / (3 * E * I) + (own * 600 ** 4) / (8 * E * I), stress: ((400 * 600 + (own * 600 ** 2) / 2) * 10) / I }], ["beam", { ...BAR, how: "shelf", length: 600, load: 400 }, { bendOnly: (400 * 600 ** 3) / (48 * E * I) + (5 * own * 600 ** 4) / (384 * E * I) }], ["column", { ...BAR, length: 1500, load: 1000 }, { euler: (PI * PI * E * I) / 1500 ** 2 }],
    ["shaft", { ...STEEL, d: 20, bend: 50, twist: 100, length: 500 }, { sa: (32 * 50e3) / (PI * 20 ** 3), sm: (sqrt(3) * 16 * 100e3) / (PI * 20 ** 3) }], ["key", { d: 20, torque: 50, long: 25 }, { force: 100e3 / 20, shear: 5000 / (6 * 25), crush: 5000 / (3 * 25) }], ["pressfit", { ...STEEL, shaft: "steel", d: 20, outside: 40, long: 20, bite: 0.03 }, { squeeze: (0.03 * E * (40 ** 2 - 20 ** 2)) / (2 * 20 * 40 ** 2) }],
    ["boltgroup", { ...STEEL, size: 10, load: 4000, thick: 8, count: 4, across: 60, up: 80, arm: 150 }, { worst: Math.hypot(1000 + 1800, 2400), least: Math.hypot(1800 - 1000, 2400) }], ["weld", /* It asks how far off the load is now. Shigley's 9-1 pushes straight along the weld, so 0. */ { ...STEEL, leg: 5, shape: "two", long: 100, load: 1e4, arm: 0 }, { stress: 1e4 / (sqrt(2) * 5 * 100) }], ["spring", { wire: 2, outside: 20, coils: 8, free: 60, load: 60 }, { rate: (81000 * 2 ** 4) / (8 * 18 ** 3 * 6), wahl: 35 / 32 + 0.615 / 9 }],
    ["plate", { ...DISC, edge: "held" }, { stress: (0.75 * 0.1 * 150 ** 2) / 25, sag: (3 * 0.91 * 0.1 * 150 ** 4) / (16 * E * 125) }], ["plate", { ...DISC, edge: "resting" }, { stress: (3 * 3.3 * 0.1 * 150 ** 2) / 200, sag: (3 * 0.7 * 5.3 * 0.1 * 150 ** 4) / (16 * E * 125) }], ["tank", { ...PIPE, inside: 300, wall: 3, bar: 1.5, weld: 0.7 }, { wall: (0.15 * 150) / (70 - 0.6 * 0.15) }], ["tank", { ...PIPE, inside: 100, wall: 50, bar: 400, weld: 1 }, { wall: 50 * (sqrt(140 / 60) - 1), most: 1000 * (3 / 5) }],
    ["geartrain", { rpm: 1200, teeth: "20,40,15,45", torque: 2 }, { rpm: 1200 / 6, way: 1 }], ["planetary", { sun: 20, ring: 100, rpm: 1200, planets: 3, torque: 1 }, { ratio: 1 + 100 / 20, planet: (100 - 20) / 2 }], ["worm", { teeth: 40, mod: 2, d: 22.4, rpm: 1500, starts: 1, mu: 0.05 }, { lead: lead / RAD, slide: (PI * 0.0224 * 25) / cos(lead), share: (cos(press) - 0.05 * tan(lead)) / (cos(press) + 0.05 / tan(lead)) }],
    ["chain", { kind: "08B", small: 17, big: 51, centres: 500, torque: 20, rpm: 300 }, { exact: 1000 / 12.7 + 34 + (sq(34 / (2 * PI)) * 12.7) / 500 }], ["capstan", { load: 1000, pull: 20, turns: 3, mu: 0.25 }, { times: exp(0.25 * 6 * PI) }], ["slip", { on: "wood", under: "wood", kg: 10, slope: 20, mu: 0.4 }, { pull: 10 * G * sin(20 * RAD), hold: 4 * G * cos(20 * RAD), at: atan(0.4) / RAD }],
    ["balance", { kg: 5, rpm: 3000, at: 60 }, { may: (5 * 6.3 * 1e3) / (100 * PI) }], ["mounts", { kg: 40, rpm: 1500, feet: 4, sag: 5 }, { hz: sqrt(G / 0.005) / (2 * PI) }], ["cam", { lift: 10, rise: 120, rpm: 300, law: "cycloidal", base: 25, roller: 8, /* it drops away 1.44 times as hard as things fall, so it asks what the follower weighs. That changes neither of these. */ kg: 0.1 }, { speed: (2 * 0.01 * turn) / rise, pull: (2 * PI * 0.01 * sq(turn)) / sq(rise) }],
    ["clutch", { outer: 200, inner: 120, press: 3000, faces: 2, mu: 0.3 }, { low: 2 * 0.3 * 3000 * 0.08 }], ["bandbrake", { across: 250, wrap: 270, want: 50, mu: 0.3 }, { tight: (400 * grip) / (grip - 1), slack: 400 / (grip - 1) }], ["noise", { db: 80, at: 1, many: 2, from: 4 }, { total: 80 + 20 * log10(4) + 10 * log10(2) }], ["ears", { db: 91, hours: 2 }, { dose: 25 * 10 ** 0.6 }],
    ["pipeflow", { bore: 4, long: 3, bar: 0.5, thick: 80, rho: 870 }, { got: ((PI * 0.5e5 * 0.004 ** 4) / (128 * 870 * 80e-6 * 3)) * 6e4 }], ["pumpspeed", { flow: 100, push: 10, watts: 400, rpm: 1450, rpm2: 2900 }, { flow: 200, push: 40, watts: 3200 }], ["wheelkind", { rpm: 1450, flow: 500, head: 20 }, { us: (1450 * sqrt(500 / 3.785411784)) / (20 / 0.3048) ** 0.75 }],
    ["nozzle", { bar: 20, throat: 5, exit: 9 }, { exitK: 293.15 / (1 + 0.2 * sq(2.7187)) }], ["shock", { mach: 2.5, temp: 15 }, { p: 1 + (2.8 / 2.4) * (fast - 1), rho: (2.4 * fast) / (2 + 0.4 * fast), after: sqrt((1 + 0.2 * fast) / (1.4 * fast - 0.2)) }], ["corner", { angle: 10, mach: 1.5 }, { from: (sqrt(6) * atan(sqrt(1.25 / 6)) - atan(sqrt(1.25))) / RAD }], ["fastwing", { chord: 300, span: 600, mach: 2, angle: 3, thick: 12 }, { line: (4 * 3 * RAD) / sqrt(3) }],
    ["windpush", { wide: 1200, tall: 800, wind: 25 }, { push: moving(25) * 0.96 * 1.8 }], ["wing", { span: 1500, chord: 200, mass: 1.2, speed: 14 }, { cl: (1.2 * G) / (moving(14) * 0.3), ar: 7.5 }], ["windpower", { across: 2000, wind: 8 }, { most: (16 / 27) * moving(8) * 8 * PI }],
    ["exchanger", { ...swap, kind: "counter" }, { share: (1 - exp(-units / 2)) / (1 - exp(-units / 2) / 2) }], ["exchanger", { ...swap, kind: "parallel" }, { share: (1 - exp(-units * 1.5)) / 1.5 }], ["warmup", { of: "water", kg: 2, from: 20, to: 100, watts: 2000 }, { minutes: (2 * 4186 * 80) / 2000 / 60 }], ["heats", { of: "ice", kg: 1, from: -10, to: 20 }, { kj: 2.09 * 10 + 334 + 4.186 * 20 }],
    ["squeezegas", { from: 0, to: 7, temp: 20 }, { hot: 293.15 * (8.01325 / 1.01325) ** (0.4 / 1.4) - 273.15 }], ["pistonengine", { cc: 200, rpm: 3000 }, { best: 1 - 8.5 ** -0.4 }],
    ["finish", { way: "turned", use: "slide", feed: 0.2, nose: 0.8 }, { theory: 40 / (32 * 0.8) }], ["units", { sum: "5 kN / (20 mm * 5 mm)", to: "MPa" }, { value: 50 }], ["outside", { mean: 10.02, sd: 0.02, low: 9.95, high: 10.05 }, { over: 6.68072, under: 0.0232629, cp: 0.1 / 0.12, cpk: 0.5 }], ["sure", { tried: 60, passed: 60 }, { low: 100 * 0.05 ** (1 / 60) }],
    ["enough", { need: 20, fails: 10 }, { make: 25, short: 100 * (1 - outOf(25, 0.1, 5)) }], ["spares", { rate: 2, years: 1 }, { keep: 5, short: 100 * (1 - byLuck(2, 5)) }], ["order", { steps: "cut 2h; drill 1h after cut; paint 3h after cut; fit 2h after drill and paint" }, { path: 7 * 60, minutes: 8 * 60 }],
  ];
})();
describe("sums from all over the list", () => {
  it("come to what the plain formula does", () => { const off: string[] = []; for (const [id, given, want] of MINE) { const { n } = sum(id, given); for (const [k, v] of Object.entries(want)) if (!(Math.abs(n[k] - v) <= Math.abs(v) * 1e-3)) off.push(`${id} ${k}: ${n[k]}, and ${v} by hand. It gives ${Object.entries(n).map(([a, b]) => `${a} ${b}`).join(", ")}`); } expect(off).toEqual([]); expect(new Set(MINE.map(([id]) => id)).size).toBeGreaterThan(40); });
  it("never promise more than heat can do", () => {
    const fridge = sum("heatpump", { cold: 4, hot: 25, watts: 100 }).n, steam = sum("steamcycle", { bar: 3, watts: 2000, bought: true }).n, air = sum("stirling", { hot: 350, cold: 40, cc: 30, rpm: 400 }).n;
    held("Carnot's limit, exact", ["heat the best fridge moves for each unit of work, 4 to 25 °C", 277.15 / 21, fridge.best, 1e-6], ["the best steam engine at 3 bar that lets its steam go", 1 - (99.9743 + 273.15) / (steam.at + 273.15), steam.best, 1e-3], ["the best engine between 350 and 40 °C", 1 - 313.15 / 623.15, air.best, 1e-6]); expect(fridge.cop).toBeLessThan(fridge.best); expect(steam.share).toBeLessThan(steam.best);
  });
});

// ---- wings ----
const e = await Engine.load(readFileSync("src/bench/sim/engine.wasm"));
describe("where a wing lifts", () => {
  it("knows how far back along its section", () => {
    const flat = sum("wing", { span: 1500, chord: 200, mass: 0.7, speed: 12, foil: "0012" }).n, level = sum("wing", { span: 1500, chord: 200, mass: (4 * PI * 0.02 * moving(12) * 0.3) / G, speed: 12, foil: "2512" }).n;
    held("Thin wing theory, exact", ["a section with no curve", 0.25, flat.acts, 1e-6], ["a section curved by a fiftieth, lying level", 0.5, level.acts, 0.01], ["how much that one lifts", 4 * PI * 0.02, level.cl, 0.01]);
  });
  it("knows how the lift is spread from one end to the other", () => {
    /** A wing from its half, as [how far out, how deep it is there]. Hands back the lift on each metre over its average, at any place. */
    const spread = (edge: [number, number][], across: number, along: number) => { const last = edge.length - 1, far = edge[last][0], { strips } = e.wing([1, -1].flatMap((side) => edge.slice(1).map(([y1, c1], i) => { const [y0, c0] = edge[i]; return { in: [c0 / 4, side * y0, 0], out: [c1 / 4, side * y1, 0], chord: [c0, c1], across, along, tip: i === last - 1 } as never; })), 2 * last, [0, 0, 0], [{ alpha: 0.05 }]).runs[0], mean = strips.reduce((a, x) => a + x.lift, 0) / (2 * far);
      const between = (pts: number[][]) => (at: number) => { const i = Math.max(1, pts.findIndex(([y]) => y >= at)), [[y0, v0], [y1, v1]] = [pts[i - 1], pts[i]]; return v0 + ((v1 - v0) * (at - y0)) / (y1 - y0); }, deep = between(edge); return between(strips.filter((x) => x.at[1] > 0).map((x) => [x.at[1] / far, ((x.lift / x.area) * deep(x.at[1])) / mean]).sort((p, q) => p[0] - q[0])); };
    const oval = spread(Array.from({ length: 25 }, (_, i) => { const y = sin((PI / 2) * (i / 24)) * 0.99999; return [y, (4 / (PI * 3)) * sqrt(1 - y * y)] as [number, number]; }), 1, 4), taper = (tip: number, slim: number) => { const c = 4 / (slim * (1 + tip)); return spread([[0, c], [1, c * tip]], 24, 6); }, rows = (wing: string, got: (at: number) => number, want: [number, number][]): Row[] => want.map(([at, lift]) => [`${wing}, ${at} of the way out`, lift, got(at), at > 0.85 ? 4 : 2]);
    held("NACA Report 572, Anderson, 1936, tables II and III, lift on each metre over its average", ...rows("an oval wing", oval, [[0.2, 1.248], [0.4, 1.167], [0.6, 1.019], [0.8, 0.764], [0.9, 0.555]]), ...rows("half as deep at its tips, 6 times as long as it's deep", taper(0.5, 6), [[0.2, 1.236], [0.4, 1.138], [0.6, 0.993], [0.8, 0.775], [0.9, 0.595]]),
      ...rows("0.3 as deep at its tips, 10 times as long", taper(0.3, 10), [[0.2, 1.299], [0.4, 1.148], [0.6, 0.947], [0.8, 0.704], [0.9, 0.541]]), ...rows("half as deep at its tips, 12 times as long", taper(0.5, 12), [[0.2, 1.233], [0.4, 1.111], [0.6, 0.972], [0.8, 0.788], [0.9, 0.639]]));
  });
});
