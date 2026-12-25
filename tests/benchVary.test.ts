// Searches where somebody says what may change, what should get better and what has to hold. The best answers here were worked out by hand first.
import { beforeAll, describe, expect, it } from "vitest";
import { drawnOf, slotsOf } from "../src/bench/draw/idea";
import { draw } from "../src/bench/draw/shape";
import type { Kernel } from "../src/bench/geometry";
import type { Slot } from "../src/bench/machine/family";
import { MATERIALS } from "../src/bench/materials";
import type { Engine } from "../src/bench/sim/engine";
import { worst } from "../src/bench/studio/checks";
import { unfinished } from "../src/bench/studio/fixes";
import { borne, improve, laden, ranges, varying, type Better, type Search } from "../src/bench/studio/improve";
import { drewOf } from "../src/bench/studio/pieces";
import { cleanIdea } from "../src/bench/things/any/family";
import { build, knobs, measures, turn, type Plan } from "../src/bench/studio/plan";
import { decodePlan, encodePlan, sanitizePlan } from "../src/bench/studio/keep";
import { opened, reprogrammed } from "../src/bench/studio/redraw";
import { memory, toolbox } from "../src/bench/studio/tools";
import { tools } from "./machineKit";

/** A pine shelf 900 mm long and 250 deep between two ends, with 40 kg of books on it. */
const SHELF = `place("floor");
long = 900;    // how long the shelf is
deep = 250;    // how deep the shelf is
thick = 40;    // how thick the shelf is [6:60]
high = 700;    // how high the ends are
holds(40, "books", "shelf");
for (s = [-1, 1]) piece("end", "pine") translate([s*(long/2 + 12.5) - 12.5, -deep/2, 0]) cube([25, deep, high]);
piece("shelf", "pine") translate([-long/2, -deep/2, high - 200]) cube([long, deep, thick]);
piece("base", "pine") translate([-long/2, -deep/2, 50]) cube([long, deep, 25]);
`;
/** The same with the shelf at a height of its own, so ends that are too low leave it in the air. */
const FLOATS = SHELF.replace("high - 200]", "500]").replace("// how high the ends are", "// how high the ends are [300:900]");
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 60000);
const plan = (prog = SHELF) => opened(prog, "shelf.scad").plan, num = (p: Plan, key: string) => Number(knobs(p).find((x) => x.key === key)!.now), of = (p: Plan, id: string) => measures(build(k, e, p)).find((m) => m.id === id)!.value;
const seek = (p: Plan, o: Search): Better => improve(k, e, p, { made: build(k, e, p) }, { wall: 60000, tries: 80, goals: [{ id: "kg", better: "less" }], ...o });

/** The thinnest a shelf resting on both ends can be, by the sum in every data book: it sags 5WL³ / 384EI, and may sag a 300th of its length. */
function byHand(kg: number, L: number, wide: number): number {
  const E = MATERIALS.pine.e![0] * 1000, rho = MATERIALS.pine.rho[0]; let t = 20; for (let i = 0; i < 20; i++) { const W = (kg + L * wide * t * 1e-9 * rho) * 9.81, I = (5 * W * L ** 3) / (384 * E * (L / 300)); t = Math.cbrt((12 * I) / wide); } return t;
}

describe("a search somebody sets up", () => {
  it("finds the thinnest shelf that still holds its books, and that's the one the sum gives", () => {
    const need = byHand(40, 900, 250); expect(need).toBeCloseTo(18.6, 1); const r = seek(plan(), { vary: [{ key: "thick" }] }), best = r.list[0]; expect(num(best.plan, "s-thick")).toBe(Math.ceil(need)); expect(worst(best.checks)).not.toBe("stop"); expect(best.checks.find((c) => c.id === "bears-shelf")?.state).toBe("ok");
    /* One step thinner is lighter, and it's the load that rules it out. */ const thin = turn(plan(), { "s-thick": Math.ceil(need) - 1 }); expect(of(thin, "kg")).toBeLessThan(of(best.plan, "kg")); expect(borne(build(k, e, thin))[0]).toMatchObject({ state: "stop" }); expect(borne(build(k, e, thin))[0].says).toContain("sags too far");
    for (const key of ["s-long", "s-deep", "s-high"]) expect(num(best.plan, key)).toBe(num(plan(), key));
  }, 120000);
  it("never moves a size the person asked for, even when it's told to", () => {
    const p: Plan = { ...plan(), locked: ["s-thick"] }, v = [{ key: "thick" }, { key: "deep" }]; expect(varying(p, v)).toMatchObject({ held: ["Shelf thickness"], wrong: [] }); expect(varying(p, v).ks.map((x) => x.key)).toEqual(["s-deep"]); expect(ranges(p).some((x) => x.key === "s-thick")).toBe(false);
    const r = seek(p, { vary: v, tries: 40 }); expect(r.list.length).toBeGreaterThan(0); for (const x of r.list) { expect(num(x.plan, "s-thick")).toBe(40); expect(x.plan.locked).toEqual(["s-thick"]); expect(num(x.plan, "s-deep")).toBeLessThan(250); } expect(seek(p, { vary: [{ key: "thick" }] })).toMatchObject({ list: [], tried: 0 });
  }, 120000);
  it("keeps to the numbers it was told to hold, for that search only", () => {
    /* It's 50 mm wider than its shelf, so 800 wide is a shelf of 750, and shorter is always lighter. */ const p = plan(), r = seek(p, { vary: [{ key: "long", low: 500, high: 900 }], keep: [{ id: "wide", op: ">=", value: 800 }] }), best = r.list[0]; expect(num(best.plan, "s-long")).toBe(750); expect(of(best.plan, "wide")).toBeCloseTo(800, 0); expect(best.checks.find((c) => c.id === "ask-wide")?.state).toBe("ok"); expect(best.plan.brief).toEqual(p.brief);
  }, 120000);
  it("never hands back a drawing with a piece in the air", () => {
    /* The shelf is at 500 whatever the ends do. The bench lowers it on to ends that stop less than 40 mm short of it, and any lower leaves it in the air. */ const p = plan(FLOATS), r = seek(p, { vary: [{ key: "high" }] }), at = num(r.list[0].plan, "s-high"); expect(r.worked).toBeLessThan(r.tried); expect(at).toBe(465); for (const x of r.list) expect(unfinished(k, x.plan)).toEqual([]);
    const low = turn(p, { "s-high": at - 5 }); expect(of(low, "kg")).toBeLessThan(of(r.list[0].plan, "kg")); expect(unfinished(k, low)[0].says).toContain("The shelf touches nothing");
  }, 120000);
  it("says how near it came, and what was wrong, when nothing would do", () => {
    const r = seek(plan(), { vary: [{ key: "Shelf thickness", low: 6, high: 14 }], tries: 30 }); expect(r.list).toEqual([]); expect(r.nearest!.says).toContain("14 mm"); expect(r.nearest!.wrong.join()).toContain("sags too far");
  }, 120000);
  it("mends one that's too weak as it's drawn, though that makes it heavier", () => {
    const p = plan(SHELF.replace("thick = 40", "thick = 10")), r = seek(p, { vary: [{ key: "thick" }] }); expect(num(r.list[0].plan, "s-thick")).toBe(Math.ceil(byHand(40, 900, 250)));
  }, 120000);
  it("knows which settings there are, and says what's wrong with the rest", () => {
    const p = plan(), all = ranges(p), at = (key: string) => all.find((x) => x.key === key)!; expect(at("s-thick")).toMatchObject({ low: 6, high: 60, step: 1, unit: "mm", now: 40 }); /* Nobody gave this one a range. */ expect(at("s-long").low).toBeGreaterThanOrEqual(585); expect(at("s-long").high).toBeLessThanOrEqual(1350); expect(all.some((x) => x.key === "load")).toBe(false);
    const wrong = (v: Parameters<typeof varying>[1][number]) => varying(p, [v]).wrong.join(); expect(wrong({ key: "colour" })).toBe('There\'s no setting called "colour".'); expect(wrong({ key: "load" })).toContain("part of the job"); expect(wrong({ key: "thick", low: 30, high: 20 })).toContain("The first has to be the smaller"); expect(wrong({ key: "thick", low: 100, high: 200 })).toContain("It can be 6 to 60 mm"); expect(wrong({ key: "of", among: ["cheese"] })).toContain("can't be \"cheese\"");
  });
});
describe("a search whose best ones don't last when they're run", () => {
  /** A side table on one post. The lightest that the sums allow stands on so small a foot that it tips as soon as it's let go. */
  const TABLE = `place("floor");\ntop = 300; // how wide the top is\nfoot = 300; // how wide the foot is\npiece("top", "pine") translate([0, 0, 631]) cube([top, top, 18], center = true);\npiece("post", "pine") translate([0, 0, 320]) cube([40, 40, 604], center = true);\npiece("foot", "pine") translate([0, 0, 9]) cube([foot, foot, 18], center = true);`;
  const both = [{ key: "top", low: 100, high: 400 }, { key: "foot", low: 100, high: 400 }];
  it("goes on to the next best till one stands, and gives that", () => {
    const p = plan(TABLE), r = seek(p, { vary: both, keep: [{ id: "wide", op: "<=", value: 250 }], tries: 150 }), best = r.list[0]; expect(best).toBeDefined(); expect(best.checks.find((c) => c.id === "works")?.state).toBe("ok"); expect(of(best.plan, "wide")).toBeLessThanOrEqual(250);
    /* One of 150 by 150 stands, so nothing heavier than that will do. */ expect(of(best.plan, "kg")).toBeLessThan(of(turn(p, { "s-top": 150, "s-foot": 150 }), "kg"));
  }, 60000);
  it("says that they fell over when none of them stands, and not that what's there is better", async () => {
    const vary = [{ key: "top", low: 100, high: 105 }, { key: "foot", low: 100, high: 115 }], r = seek(plan(TABLE), { vary, tries: 40 }); expect(r.list).toEqual([]); expect(r.worked).toBeGreaterThan(1); expect(r.nearest!.wrong.join()).toContain("fell over"); expect(r.nearest!.ran).toBeGreaterThan(0);
    const store = memory(), box = toolbox(async () => ({ k, e, store, site: "" })), run = (name: string, a: Record<string, unknown>) => box.find((t) => t.name === name)!.run(a, { signal: new AbortController().signal } as never), { id } = (await run("draw_design", { words: "a side table", thing: "side table", program: TABLE })).data as { id: string };
    const said = (await run("improve_design", { id, seconds: 3, vary: vary.map((v) => ({ setting: v.key, low: v.low, high: v.high })), goals: [{ measure: "kg", better: "less" }] })).say; expect(said).toMatch(/none of the \d+ that were run in the simulator got through it/); expect(said).toContain("fell over"); expect(said).not.toContain("clearly better");
  }, 60000);
});
describe("the range a drawing gives a size", () => {
  it("sets how far its slider goes, and isn't part of the words", () => {
    const s = (line: string) => slotsOf(`${line}\npiece("a", "pine") cube([a, a, a]);`)[0] as Slot & { min: number }; expect(s("a = 40; // how wide it is [20:80]")).toMatchObject({ says: "how wide it is", min: 20, max: 80, step: 1, usual: 40 }); expect(s("a = 40; // how wide it is [20:5:80]")).toMatchObject({ min: 20, max: 80, step: 5 });
    /* It always reaches what was drawn, and counts from there. */ expect(s("a = 43; // how wide it is [20:5:80]")).toMatchObject({ min: 23, max: 78, usual: 43 }); expect(s("a = 90; // how wide it is [20:80]")).toMatchObject({ max: 90 });
    /* Anything else in brackets is just words. */ expect(s("a = 40; // how wide it is [80:20]").says).toBe("how wide it is [80:20]"); expect(s("a = 40; // how wide it is").min).toBe(12); expect(draw('a = 40; // how wide it is [20:80]\npiece("a", "pine") cube(a);').knobs[0]).toMatchObject({ says: "how wide it is", range: { lo: 20, hi: 80 } });
  });
  it("never pulls in a size that was saved when the slider went further", () => {
    const box = (words: string) => plan(`place("table");\nw = 120; // ${words}\npiece("box", "pine") translate([-w/2, -40, 0]) cube([w, 80, 20]);`), saved = (words: string, w: number) => { const p = box(words); return JSON.parse(JSON.stringify({ ...p, tune: { ...p.tune, "s-w": w }, locked: ["s-w"] })) as Plan; }, now = (p: Plan) => { const x = knobs(p).find((y) => y.key === "s-w") as { min: number; max: number; now: number }; return [x.now, x.min, x.max]; }, said = "how wide it is [60:200]";
    /* With nothing in the words it goes from 40 to 360, which is how far it went for everything once. */ expect(now(sanitizePlan(saved("how wide it is", 300))!)).toEqual([300, 40, 360]); expect(now(sanitizePlan(saved(said, 150))!)).toEqual([150, 60, 200]);
    for (const w of [300, 45]) for (const open of [(p: Plan) => sanitizePlan(p)!, (p: Plan) => decodePlan(encodePlan(p))!]) { const p = open(saved(said, w)); expect(now(p)).toEqual([w, Math.min(60, w), Math.max(200, w)]); expect(p.locked).toEqual(["s-w"]); expect(of(p, "wide")).toBe(w); expect(p.made!.draw!.prog).toContain(said); /* And the next time it's opened. */ expect(now(open(p))).toEqual(now(p)); expect(now(turn(p, { "s-w": 200 }))).toEqual([200, Math.min(60, w), Math.max(200, w)]); }
    /* A step in the words doesn't move it either. It goes 70, 120, 170 now. */ expect(now(box("how wide it is [60:50:200]"))).toEqual([120, 70, 170]); for (const w of [150, 305]) expect(now(sanitizePlan(saved("how wide it is [60:50:200]", w))!)[0]).toBe(w);
    /* Nobody could ever have set this one, so a link doesn't get to either. */ expect(now(sanitizePlan(saved(said, 99999))!)).toEqual([360, 60, 360]); expect(now(sanitizePlan(saved("how wide it is [60:1000]", 99999))!)[0]).toBe(1000);
  });
});
describe("a drawing that's drawn again with another load", () => {
  const says = (kg?: number, what = "books") => SHELF.replace(/^holds.*\n/m, kg ? `holds(${kg}, "${what}", "shelf");\n` : ""), held = (p: Plan) => [p.made?.bears?.kg, drawnOf(drewOf(p)!).holds.map((h) => [h.kg, h.says, h.on])], redrawn = (p: Plan, prog: string) => reprogrammed(p, prog);
  it("goes by the new one, whether it changed, came or went", () => {
    const p = plan(says(2)); expect(held(redrawn(p, says(40)))).toEqual([40, [[40, "books", "shelf"]]]); expect(held(redrawn(p, says(1, "a vase")))).toEqual([1, [[1, "a vase", "shelf"]]]); expect(held(redrawn(plan(says()), says(40)))).toEqual([40, [[40, "books", "shelf"]]]); expect(held(redrawn(p, says()))).toEqual([undefined, []]);
    /* So the search goes by it too: 6 mm is plenty for 2 kg, and 40 kg needs what the sum gives. */ expect(num(seek(redrawn(p, says(40)), { vary: [{ key: "thick" }] }).list[0].plan, "s-thick")).toBe(Math.ceil(byHand(40, 900, 250)));
  }, 60000);
  it("never takes down one the person gave, and only a heavier one takes its place", () => {
    const set: Plan = { ...plan(says(2)), tune: { load: 15 }, locked: ["load"] }, said: Plan = (({ made, ...p }) => ({ ...p, made: { ...made!, bears: { kg: 15, says: "a record player" } } }))(plan(says(2)));
    for (const p of [set, said]) { /* Nothing about the load changed, so theirs stays. */ expect(num(redrawn(p, says(2).replace("deep = 250", "deep = 300")), "load")).toBe(15); expect(num(redrawn(p, says(5)), "load")).toBe(15); expect(num(redrawn(p, says()), "load")).toBe(15); expect(num(redrawn(p, says(60)), "load")).toBe(60); }
  });
  it("brings theirs back once the script has gone above it and come down again, saved in between or not", () => {
    const set: Plan = { ...plan(says(10)), tune: { load: 25 }, locked: ["load"] }, said: Plan = (({ made, ...p }) => ({ ...p, made: { ...made!, bears: { kg: 25, says: "a record player" } } }))(plan(says(10))), same = (p: Plan) => p, saved = (p: Plan) => sanitizePlan(JSON.parse(JSON.stringify(p)))!, sent = (p: Plan) => decodePlan(encodePlan(p))!;
    for (const p of [set, said]) for (const keep of [same, saved, sent]) { const up = keep(redrawn(p, says(40))), more = keep(redrawn(up, says(60))), down = keep(redrawn(more, says(8))); expect([up, more, down].map((x) => num(x, "load"))).toEqual([40, 60, 25]); expect(num(redrawn(more, says()), "load")).toBe(25); expect(num(redrawn(down, says(30)), "load")).toBe(30); /* It's theirs again, so nothing takes it for a guess. */ expect(down.made!.bears!.guess).toBeUndefined(); }
    /* One they gave since then counts, and one that nobody gave leaves nothing behind. */ const up = redrawn(said, says(40)); expect(num(redrawn({ ...up, tune: { load: 12 } }, says(8)), "load")).toBe(12); expect(num(redrawn(redrawn(plan(says(10)), says(40)), says(8)), "load")).toBe(8);
  });
});
describe("the piece that takes the load", () => {
  const read = (prog: string) => { const p = plan(prog); return laden(build(k, e, p), { e, p }).map((c) => [c.state, c.says]); }, thick = (t: number, kg = 40) => SHELF.replace("thick = 40", `thick = ${t}`).replace("holds(40", `holds(${kg}`), need = Math.ceil(byHand(40, 900, 250));
  it("is said to hold, or not to, just where the sum says", () => { expect(read(thick(need))).toEqual([["ok", expect.stringMatching(/^It carries the 40 kg/)]]); expect(read(thick(need - 1))).toEqual([["stop", expect.stringContaining("sags too far")]]); /* Far too thin, on brackets 600 mm apart: 5WL³ / 384EI is 10 mm, and a 300th of 600 is 2. */ const far = `place("wall");\nholds(400, "books", "shelf");\npiece("shelf", "pine") translate([-450, 0, 0]) cube([900, 200, 18]);\nfor (s = [-1, 1]) piece("bracket", "steel") translate([s*300 - 15, 0, -4]) cube([30, 200, 4]);`; expect(read(far)).toEqual([["stop", "At 18 mm it isn't strong or stiff enough, so draw it 60 mm thick."]]); });
  it("says so when nothing was worked out for it, and never stops one over a push nobody said there is", () => {
    expect(read(SHELF.replace('piece("shelf", "pine")', 'piece("shelf", "bought")'))).toEqual([["note", expect.stringContaining("Nothing here has worked out whether it holds the 40 kg")]]); expect(read(SHELF.replace(', "shelf");', ");"))).toEqual([["note", expect.stringContaining("which part takes the 40 kg")]]); expect(read(SHELF.replace(/^holds.*$/m, ""))).toEqual([]);
    /* A bent hook isn't the straight bar that the sums take it for. A board with rounded corners and a hole in it still is a board. */ const wall = (s: string) => read(`place("wall");\nholds(2, "a coat", "hook");\npiece("hook", "steel") ${s}`); expect(wall("rotate([90, 0, 0]) rotate_extrude(angle = 180) translate([60, 0]) circle(d = 6);")).toEqual([["note", expect.stringContaining("It's another shape, so load the real thing bit by bit")]]); expect(wall("difference() { hull() for (x = [20, 280], y = [20, 80]) translate([x, y, 0]) cylinder(h = 6, r = 20); translate([150, 50, -1]) cylinder(h = 8, d = 10); }")).toEqual([["ok", expect.stringMatching(/^It carries the 2 kg/)]]);
    /* A thin post that carries nothing. The Bench guesses at a push on it, says it would bow, and that's no reason to stop the shelf. */ const post = `${SHELF}piece("post", "pine") translate([-5, -5, 0]) cube([10, 10, 900]);`.replace("-long/2, -deep/2, 50", "-long/2, 10, 50").replace("-long/2, -deep/2, high - 200", "-long/2, 10, high - 200"); expect(borne(build(k, e, plan(post))).map((c) => [c.id, c.state])).toContainEqual(["bears-post", "stop"]); expect(read(post).map((x) => x[0])).toEqual(["ok"]);
  });
  const LOADS = /^holds.*$/m, HOLE = SHELF.replace("thick = 40; ", "hole = 20;    // how wide the hole is [10:200]\nthick = 24; ").replace("deep = 250", "deep = 200").replace('piece("shelf", "pine") translate([-long/2, -deep/2, high - 200]) cube([long, deep, thick]);', 'piece("shelf", "pine") difference() { translate([-long/2, -deep/2, high - 200]) cube([long, deep, thick]); translate([0, 0, high - 201]) cylinder(h = thick + 2, d = hole); }');
  it("never says a thin sheet holds what a thicker one doesn't", () => {
    /* A sheet lying across its ends bends, however thin it is. 1 mm of steel would sag 5WL³ / 384EI = 5 × 392 × 900³ / (384 × 210000 × 21) = 840 mm. */ for (const of of ["steel", "aluminium", "plywood", "mdf", "paper", "pine"]) { const got = [0.2, 0.5, 1, 2, 4, 8, 12, 24].map((t) => read(thick(t).replace('piece("shelf", "pine")', `piece("shelf", "${of}")`).replace("[6:60]", "[0.2:60]"))[0]); expect(got.slice(0, 5).map((x) => x[0]), of).toEqual(Array(5).fill("stop")); const ok = got.findIndex((x) => x[0] === "ok"); if (ok >= 0) expect(got.slice(ok).map((x) => x[0]), of).not.toContain("stop"); }
    const p = plan(thick(8).replace('piece("shelf", "pine")', 'piece("shelf", "steel")').replace("[6:60]", "[0.4:20]")), E = MATERIALS.steel.e![0] * 1000, least = Math.cbrt((12 * 5 * 40 * 9.81 * 900 ** 3) / (384 * E * 3 * 250)); for (const v of seek(p, { vary: [{ key: "thick" }], tries: 40 }).list) expect(num(v.plan, "s-thick")).toBeGreaterThan(0.95 * least);
  }, 60000);
  it("adds up what rests on the same part, and looks at every part with something on it", () => {
    const loads = (prog: string, ...l: string[]) => prog.replace(LOADS, l.map((x) => `holds(${x});`).join("\n")), at = thick(20), one = read(at.replace("holds(40", "holds(45")), three = read(loads(at, '15, "books", "shelf"', '15, "a vase", "Shelf"', '15, "a television", "shelf"')); expect(three[0]).toEqual(one[0]); expect(read(loads(thick(18), '20, "books", "shelf"', '20, "a vase", "shelf"'))[0]).toEqual(read(thick(18))[0]);
    /* Two shelves with one name: each gets one, and it says so, because the drawing doesn't say which. */ const pair = read(loads(`${SHELF}piece("shelf", "pine") translate([-long/2, -deep/2, 250]) cube([long, deep, thick]);`, '30, "books", "shelf"', '25, "tins", "shelf"')); expect(pair).toEqual([["ok", expect.stringMatching(/^It carries the 30 kg.*There are 2 of them.*shared out/)]]);
    const low = (t: number) => `${SHELF}piece("low shelf", "pine") translate([-long/2, -deep/2, 250]) cube([long, deep, ${t}]);`, two = (t: number) => ['40, "books", "shelf"', '30, "tins", "low shelf"'].map((_, i, l) => read(loads(low(t), l[i], l[1 - i]))); /* Whichever comes first. */ for (const l of two(6)) expect(l).toEqual([["ok", expect.stringMatching(/^It carries the 40 kg/)], ["stop", expect.stringContaining("At 6 mm it")]]); for (const l of two(30)) expect(l.map((x) => x[0])).toEqual(["ok", "ok"]);
    /* The other one names no part. */ expect(read(loads(SHELF, '40, "books", "shelf"', '10, "a cat"'))).toEqual([["ok", expect.anything()], ["note", expect.stringContaining("Nothing says which part takes the 10 kg, a cat")]]); expect(read(SHELF.replace("holds(40", "holds(6000")).at(-1)![1]).toContain("5,000 kg at the most");
  });
  it("says plainly when the quick sums don't fit, and that doesn't stop anything", () => {
    const big = (d: number, kg = 40) => read(HOLE.replace("hole = 20", `hole = ${d}`).replace("holds(40", `holds(${kg}`)); expect(big(20)[0][0]).toBe("ok"); for (const kg of [40, 60]) expect(big(176, kg)).toEqual([["note", expect.stringMatching(new RegExp(`^The ${kg} kg on it wasn't checked.*big hole or cut`))]]);
    const post = `place("floor");\nholds(40, "books", "shelf");\npiece("foot", "pine") translate([-450, -100, 0]) cube([900, 200, 25]);\npiece("post", "pine") translate([-450, -100, 25]) cube([50, 200, 475]);\npiece("shelf", "pine") translate([-450, -100, 500]) cube([900, 200, 24]);`; expect(read(post)).toEqual([["note", expect.stringContaining("held at one end only")]]);
    /* As a plate on four sides 12 mm of MDF sags 0.0443qa⁴ / Et³ = 0.7 mm, where a 300th of 440 is 1.5. The sum for a board on two supports says it's too weak. */ const frame = (t: number) => read(`place("floor");\nholds(40, "a television", "top");\nfor (x = [-1, 1], y = [-1, 1]) piece("leg", "pine") translate([x*230 - 20, y*230 - 20, 0]) cube([40, 40, 450]);\nfor (s = [-1, 1]) { piece("side rail", "pine") translate([s*240 - 10, -210, 390]) cube([20, 420, 60]); piece("end rail", "pine") translate([-210, s*240 - 10, 390]) cube([420, 20, 60]); }\npiece("top", "mdf") translate([-250, -250, 450]) cube([500, 500, ${t}]);`); expect(frame(12)).toEqual([["note", expect.stringContaining("held along all four sides")]]); expect(frame(25)[0][0]).toBe("ok");
  });
  it("keeps a search away from what nobody has worked out, unless it's like that already", () => {
    const from = (d: number, key: string) => seek(plan(HOLE.replace("hole = 20", `hole = ${d}`).replace("thick = 24", "thick = 40").replace(/^piece\("base.*$/m, "")), { vary: [{ key }], tries: 40 }).list; /* The widest hole is the lightest shelf. */ for (const v of from(20, "hole")) { expect(num(v.plan, "s-hole")).toBeLessThan(60); expect(v.checks.find((c) => c.id === "bears-shelf")?.state).toBe("ok"); }
    /* It has a big hole to start with. A thinner one can be offered, but only with that said, and never one that's too weak even with no hole in it. */ const cut = from(150, "thick"); expect(cut.length).toBeGreaterThan(0); for (const v of cut) { expect(v.says).toContain("What's on it wasn't checked, on this one or on the one you have"); expect(num(v.plan, "s-thick")).toBeGreaterThanOrEqual(Math.floor(byHand(40, 900, 200))); }
  }, 60000);
});
describe("the tool", () => {
  it("only offers a design that was never drawn what it can really turn, and lets it be made after that", async () => {
    const made = cleanIdea({ name: "Low shelves", ask: "low steel shelves", thing: "low shelves", works: "shelves between two sides hold books", way: "unit", of: "steel", W: [350, 900, 700], where: "floor", bears: { kg: 20, says: "books", guess: true }, parts: [{ name: "side", count: 2 }, { name: "shelf", count: 3 }, { name: "back" }] })!, { tune: _, ...rest } = plan(), low: Plan = { ...rest, tune: {}, name: made.name, ask: made.ask, works: made.works, made };
    const store = memory(), saved: string[] = [], box = toolbox(async () => ({ k, e, store, site: "", save: (name: string) => (saved.push(name), "/there") })), call = (name: string, a: Record<string, unknown>) => box.find((t) => t.name === name)!.run(a, { signal: new AbortController().signal } as never);
    const { id } = (await call("open_shared", { link: `x#m=${encodePlan(low)}` })).data as { id: string }, r = await call("check_design", { id }), { fixes } = r.data as { fixes: { change: { id: string; set: Record<string, unknown> } }[] }; expect(r.say).toContain("FAILS. Shelf, under its load"); expect(r.say).not.toContain("draw_design"); expect(fixes.length).toBeGreaterThan(1); for (const f of fixes) expect(knobs(low).map((x) => x.key)).toContain(Object.keys(f.change.set)[0]);
    expect((await call("change_design", fixes[0].change)).data).toMatchObject({ finished: true }); expect((await call("make_files", { id })).failed).toBeFalsy(); expect(saved).toEqual(["Low shelves"]);
    /* With all of that held where they want it there's nothing to turn, and it doesn't send anyone to a drawing that isn't there. */ store.write(id, { ...low, locked: ["wide", "deep", "tall", "of", "load"] }, () => new Uint8Array()); const none = await call("find_fixes", { id }); expect(none.say).toContain("too weak"); expect(none.say).not.toContain("draw_design with this id");
    /* Asked for far more than one shelf was worked out for. */ store.write(id, { ...low, made: { ...made, of: "wood", bears: { kg: 200, says: "books" } } }, () => new Uint8Array()); const much = await call("check_design", { id }); expect(much.say).toContain("The whole 200 kg, books, wasn't checked"); expect(much.say).not.toContain("Everything checked is met.");
  }, 60000);
  it("never calls a drawing finished when its load is too much for it, and finds how thick it has to be", async () => {
    const store = memory(), saved: string[] = [], box = toolbox(async () => ({ k, e, store, site: "", save: (name: string) => (saved.push(name), "/there") })), call = (name: string, a: Record<string, unknown>) => box.find((t) => t.name === name)!.run(a, { signal: new AbortController().signal } as never), need = Math.ceil(byHand(40, 900, 250));
    const r = await call("draw_design", { words: "a shelf for my books", thing: "shelf", program: SHELF.replace("thick = 40", "thick = 10") }), d = r.data as { id: string; finished: boolean; checks: { id: string; state: string }[]; fixes: { change: Record<string, unknown> }[] }; expect(d.finished).toBe(false); expect(d.checks.find((c) => c.id === "bears-shelf")?.state).toBe("stop"); expect(r.say).toContain("FAILS. Shelf, under its load"); expect(r.say).not.toContain("Everything checked is met");
    const { id } = d; expect((await call("check_design", { id })).say).toContain("isn't right yet"); const files = await call("make_files", { id }); expect(files.failed).toBe(true); expect(files.say).toContain("At 10 mm it isn't strong enough, so draw it 20 mm thick."); expect(saved).toEqual([]);
    const fix = await call("find_fixes", { id }), change = (fix.data as typeof d).fixes[0].change; /* Pine is sold 20 mm thick, which is the next above what the sum gives. */ expect(change).toEqual({ id, set: { "s-thick": 20 } }); expect(d.fixes[0].change).toEqual(change); const now = await call("change_design", change); expect(now.data).toMatchObject({ finished: true }); expect(now.say).toMatch(/OK\. Shelf, under its load: It carries the 40 kg/);
    /* Lighter is only offered while it still holds. */ const less = await call("find_fixes", { id, measure: "kg", better: "less" }); for (const f of (less.data as typeof d).fixes) expect((f.change as { set: Record<string, number> }).set["s-thick"] ?? need).toBeGreaterThanOrEqual(need);
  }, 60000);
  it("mends two that are too weak one after the other", async () => {
    const store = memory(), box = toolbox(async () => ({ k, e, store, site: "" })), call = (name: string, a: Record<string, unknown>) => box.find((t) => t.name === name)!.run(a, { signal: new AbortController().signal } as never), prog = SHELF.replace("thick = 40", "low = 8;      // how thick the low shelf is [6:60]\nthick = 10").replace(/^(holds.*)$/m, '$1\nholds(30, "tins", "low shelf");') + 'piece("low shelf", "pine") translate([-long/2, -deep/2, 250]) cube([long, deep, low]);';
    type D = { id: string; finished: boolean; fixes: { cures: boolean; change: { id: string; set: Record<string, number> } }[] }; const r = await call("draw_design", { words: "two shelves for my books", thing: "shelves", program: prog }), d = r.data as D; expect(d.finished).toBe(false); expect(d.fixes.map((f) => [Object.keys(f.change.set)[0], f.cures]).sort()).toEqual([["s-low", false], ["s-thick", false]]); expect(r.say).toContain("It helps but doesn't cure it.");
    const next = (await call("change_design", d.fixes[0].change)).data as D; expect(next.finished).toBe(false); expect(next.fixes[0].cures).toBe(true); expect((await call("change_design", next.fixes[0].change)).data).toMatchObject({ finished: true });
  }, 60000);
  it("does the same for a connected model, down to the change that makes it so", async () => {
    const store = memory(), box = toolbox(async () => ({ k, e, store, site: "http://localhost/bench.html" })), call = (name: string, a: Record<string, unknown>) => box.find((t) => t.name === name)!.run(a, { signal: new AbortController().signal } as never); const { words, thing, works } = { words: "a shelf for my books", thing: "shelf", works: "It holds books." };
    const made = await call("draw_design", { words, thing, works, program: SHELF }); expect(made.data, made.say.slice(0, 600)).toMatchObject({ finished: true }); const id = (made.data as { id: string }).id;
    const r = await call("improve_design", { id, seconds: 5, vary: [{ setting: "thick" }], goals: [{ measure: "weight", better: "less" }], keep: [{ measure: "wide", is: "about", value: 950 }] }), v = (r.data as { versions: { change: { id: string; set: Record<string, number> } }[] }).versions; expect(v[0].change).toMatchObject({ id, set: { "s-thick": 19 } });
    const now = await call("change_design", v[0].change); expect(now.failed, now.say.slice(0, 400)).toBeFalsy(); expect(drawnOf(drewOf(store.read(id) as Plan)!).knobs.find((x) => x.name === "thick")!.value).toBe(19);
    /* The connected model chose it, so it stays till somebody says otherwise. */ const held = await call("improve_design", { id, vary: [{ setting: "thick" }] }); expect(held.failed).toBe(true); expect(held.say).toContain("Shelf thickness stays as the person asked"); expect(held.say).toContain("- deep = 250 mm");
    expect((await call("improve_design", { id, vary: [{ setting: "height" }] })).say).toContain('no setting called "height"'); expect((await call("improve_design", { id, goals: [{ measure: "speed", better: "more" }] })).say).toContain('Nothing measures "speed"');
  }, 120000);
});
