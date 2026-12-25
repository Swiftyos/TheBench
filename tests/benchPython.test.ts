// python/bench.py: a script becomes a drawing, and the drawing is read by the real reader and built by the real modeller. Each size and volume here was worked out by hand. The last part starts the built program, as somebody's own script would. Without python3 on this computer the scripts are left out, and the first test's name says so.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { draw } from "../src/bench/draw/shape";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { solidOf } from "../src/bench/machine/solid";
import { programIn } from "../src/bench/studio/drawn";
import { SCRIPT, scriptTool } from "../src/bench/studio/script";

const python = ["python3", "python"].find((p) => spawnSync(p, ["-c", "import sys; sys.exit(sys.version_info < (3, 9))"]).status === 0), dir = mkdtempSync(join(tmpdir(), "bench-py-")), HERE = resolve("python");
let k: Kernel; beforeAll(async () => { k = await loadKernel(); }); afterAll(() => rmSync(dir, { recursive: true, force: true }));
type Got = { out: string; err: string; code: number | null };
/** Runs a script as somebody would: from a file, so that its lines have numbers. The first line of `lines` is line 3. */
const run = (lines: string, env: Record<string, string> = {}, name = "try.py"): Got => { const file = join(dir, name); writeFileSync(file, `import math, json\nimport bench as b\n${lines}`); const r = spawnSync(python!, [file], { cwd: dir, encoding: "utf8", timeout: 100000, env: { ...process.env, PYTHONPATH: HERE, PYTHONDONTWRITEBYTECODE: "1", ...env } }); return { out: r.stdout, err: r.stderr, code: r.status }; };
const good = (g: Got) => { expect(g.err).toBe(""); expect(g.code).toBe(0); return g.out; };
/** The last line of what went wrong, which is what a person reads first. */
const oops = (lines: string) => { const g = run(lines); expect(g.code).toBe(1); return { says: g.err.trim().split("\n").at(-1)!, line: Number([...g.err.matchAll(/try\.py", line (\d+)/g)].at(-1)?.[1]) }; };
/** How much there is of each piece, in mm³, and how far it reaches: along the drawing's own x, y and z. */
const built = (prog: string, set: Record<string, number> = {}) => { const d = draw(prog, set); return { notes: d.notes, moves: d.moves, holds: d.holds, knobs: d.knobs, pieces: d.pieces.map((p) => { const m = solidOf(k, p.s) as unknown as { volume(): number; delete(): void }, v = m.volume(); m.delete(); return { name: p.name, of: p.of, v, size: [p.size[1], p.size[0], p.size[2]].map((x) => Math.round(x * 100) / 100), at: [p.at[1], -p.at[0], p.at[2]].map((x) => Math.round(x * 100) / 100 + 0), line: p.line }; }) }; };
const one = (shape: string, before = "") => { const l = built(good(run(`${before}\nd = b.Design("x", "x", "desk")\nd.part("p", "printed plastic", ${shape})\nprint(d.program())`))); expect(l.notes).toEqual([]); expect(l.pieces).toHaveLength(1); return l.pieces[0]; };

describe("a program in what a model wrote", () => {
  const BOX = `piece("box", "wood") cube(9);`, LEGS = `legs();\npiece("lid", "wood") translate([0, 0, 100]) cube([100, 50, 5]);\nmodule legs() { for (x = [0, 90]) piece("leg", "wood") translate([x, 0, 0]) cube([10, 50, 100]); }`;
  it("keeps everything at the top of one that can be read as it is", () => { for (const p of [LEGS, `{ piece("a", "wood") cube(5); }\n${BOX}`, `{\npiece("a", "wood") cube(5);\n}\n${BOX}`, `# piece("a", "wood") cube(5);\n${BOX}`, `cube(5);\n${BOX}`]) { expect(programIn(p), p).toBe(p); expect(programIn(`Here is your box (in wood):\n\n${p}`), p).toBe(p); } /* A slip in its first line is for the reader to name, not to lose. */ const slip = `leggs();\npiece("lid", "wood") cube(9;`; expect(() => draw(slip)).toThrow(); expect(programIn(slip)).toBe(slip); });
  it("takes a sentence for chat, whatever word it starts with", () => { for (const c of ["Color (walnut) is up to you.", "For (a) and (b) see below.", "If (as you say) it's for a child, sand it.", "Scale (1:2) works too.", "Function follows form.", "# Your box"]) { expect(programIn(`${c}\n\n${BOX}`), c).toBe(BOX); const broken = BOX.replace("9)", "9"); expect(programIn(`${c}\n\n${broken}`), c).toBe(broken); } });
});
describe("what the drawing language gained for it", () => {
  const read = (shape: string) => { const l = built(`place("desk");\npiece("p", "printed plastic") ${shape}`); expect(l.notes).toEqual([]); return l.pieces[0]; };
  it("takes a skin's outlines out of a loop", () => { /* A square that goes from 10 to 20 across over 30: h/3 (A + B + √AB) = 10 × (100 + 400 + 200). */ const p = read(`loft() for (i = [0 : 1]) translate([0, 0, 30*i]) square(10 + 10*i, center = true);`); expect(p.v).toBeCloseTo(7000, 3); expect(p.size).toEqual([20, 20, 30]); });
  it("moves an outline that has been worked on with everything that was done to it", () => { /* The corners cut off by 1: 4 × ½ mm² less. */ const p = read(`loft() for (i = [0 : 1]) translate([0, 0, 30*i]) { square(10, center = true); chamfer(1); }`); expect(p.size).toEqual([10, 10, 30]); expect(p.v).toBeCloseTo(98 * 30, 2); });
  it("joins outlines point to point when it's told to", () => { /* An L, which measured out afresh would lose its corner: 75 mm² × 10. */ const L = "polygon([[0,0],[10,0],[10,5],[5,5],[5,10],[0,10]])"; expect(read(`loft([0, 10], match = true) { ${L}; ${L}; }`).v).toBeCloseTo(750, 4); });
});

it.skipIf(!!python)("python3 isn't on this computer, or it's older than 3.9, so nothing that runs a script was tested", () => {});

describe.skipIf(!python)("a script becomes a drawing", () => {
  it("comes out as big as it was worked out to be", () => {
    const box = one(`b.box(30, 20, 10)`); expect(box).toMatchObject({ size: [30, 20, 10], at: [0, 0, 5] }); expect(box.v).toBeCloseTo(6000, 3);
    expect(one(`b.box(30, 20, 10, center=False)`).at).toEqual([15, 10, 5]); expect(one(`b.box(30, 20, 10, center=True)`).at).toEqual([0, 0, 0]);
    expect(one(`b.box(30, 20, 10) - b.box(10, 10, 10)`).v).toBeCloseTo(5000, 3); expect(one(`b.box(30, 20, 10) & b.box(10, 40, 10)`).v).toBeCloseTo(2000, 3); expect(one(`b.box(30, 20, 10) + b.box(40, 10, 10)`).v).toBeCloseTo(6000 + 4000 - 3000, 3);
    expect(one(`b.box(30, 20, 10).cut(b.rect(10, 10), 4)`).v).toBeCloseTo(5600, 2); expect(one(`b.box(30, 20, 10).boss(b.rect(10, 10).translate(0, 5), 4, "front")`)).toMatchObject({ size: [30, 24, 10] }); expect(one(`b.box(30, 20, 10).shell(1, open=None)`).v).toBeCloseTo(6000 - 28 * 18 * 8, 2);
    /* Pappus: a 4 × 6 rectangle whose middle is 10 out goes round 2π × 10. */ expect(one(`b.rect(4, 6).translate(10, 0).revolve()`).v / (24 * 20 * Math.PI)).toBeCloseTo(1, 1);
    /* Turned about its own corner, a block's middle goes where a set square says. */ expect(one(`b.box(20, 10, 10, center=False).rotate(0, 0, 90)`).at).toEqual([-5, 10, 5]);
  }, 60000);
  it("draws the surfaces a formula gives", () => {
    /* A NACA 0012's area is 0.0817 of its chord squared: 10 × 0.12 × (0.2969 × 2/3 - 0.126/2 - 0.3516/3 + 0.2843/4 - 0.1036/5). */ const wing = one(`b.skin([b.aerofoil("0012", 100, n=60), b.aerofoil("0012", 100, n=60).translate(0, 0, 50)])`); expect(wing.v / 50 / 1e4).toBeCloseTo(0.0817, 3); expect(wing.size[0]).toBe(100); expect(wing.size[1]).toBeCloseTo(12, 1);
    /* A tail 1 mm thick adds a wedge: ½ × 100 × 1. */ expect(one(`b.skin([b.aerofoil("0012", 100, n=60, edge=1).translate(0, 0, z) for z in (0, 50)])`).v - wing.v).toBeCloseTo(50 * 50, 0);
    /* The mean of 20 + x/10 + y/20 over an even patch is 20. */ expect(one(`b.surface(lambda x, y: 20 + x / 10 + y / 20, (-50, 50), (-30, 30), floor=0)`).v).toBeCloseTo(120000, 0); expect(one(`b.surface(lambda x, y: 20 + x / 10 + y / 20, (-50, 50), (-30, 30), thick=3)`).v).toBeCloseTo(18000, 0);
    /* A pipe: π (6² - 4²) × 100, less the little that 48 flat sides leave out. */ expect(one(`b.tube([(0, 0, 0), (0, 0, 100)], 12, wall=2, smooth=False)`).v / (2000 * Math.PI)).toBeCloseTo(1, 1);
    /* A curve through twelve points of a circle, and one pulled towards them, which runs at (4 + 2 cos 30°)/6 of the way out. */ const RING = `[(50 * b.cos(a), 50 * b.sin(a)) for a in range(0, 360, 30)]`; expect(one(`b.smooth(${RING}).extrude(10)`).size).toEqual([100, 100, 10]); expect(one(`b.spline(${RING}).extrude(10)`).size[0]).toBeCloseTo((100 * (4 + Math.sqrt(3))) / 6, 1);
    /* Through points in a straight line an open curve is that line, from end to end. */ for (const f of ["through", "near"]) expect(one(`b.polygon([b.${f}([(0, 0), (10, 0), (20, 0), (30, 0)]), (30, 5), (0, 5)]).extrude(2)`)).toMatchObject({ size: [30, 5, 2] }); expect(one(`b.polygon([b.through([(0, 0), (10, 0), (20, 0), (30, 0)]), (30, 5), (0, 5)]).extrude(2)`).v).toBeCloseTo(300, 3);
    /* An ellipse from a function: π × 30 × 20 × 10. */ expect(one(`b.polygon([b.curve(lambda t: (30 * b.cos(360 * t), 20 * b.sin(360 * t)), n=90)]).extrude(10)`).v / (6000 * Math.PI)).toBeCloseTo(1, 2);
    /* A cube from its faces, whichever way round they go. */ const CUBE = `P = [(x, y, z) for z in (0, 10) for y in (0, 10) for x in (0, 10)]\nF = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]`; for (const f of ["F", "[q[::-1] for q in F]"]) expect(one(`b.polyhedron(P, ${f})`, CUBE).v).toBeCloseTo(1000, 3);
  }, 60000);
  const BOX = `d = b.Design("box", "a box", "desk")
width = d.size("width", 120, "how wide it is", low=60, high=200)
wall = d.size("wall", 4, "how thick it is", low=2, high=10)
fins = d.size("fins", 5, "how many fins", low=2, high=9, step=1)
inner = d.let("inner", width - 2 * wall, "the room inside")
d.part("body", "wood", b.box(width, 80, 40) - b.box(inner, 80 - 2 * wall, 40).translate(0, 0, wall))
d.part("fin", "steel", b.box(2, 30, b.max(wall, 6)).row(fins, 10).translate(0, 60, 0))
wave = lambda x, y: 10 + wall * b.sin(360 * x / width)
d.part("wave", "clay", b.surface(wave, (0, width), (100, 140), floor=0))
with d.hinge((0, 40, 40), by=100):
    d.part("lid", "wood", b.box(width, 80, wall).translate(0, 0, 40))
d.load(3, 'a "big" book', "lid")
`;
  it("keeps its sizes live: a slider moves all that hangs on it, after the script has finished", () => {
    const prog = good(run(`${BOX}print(d.program())`)), at = (set: Record<string, number>) => { const l = built(prog, set); expect(l.notes).toEqual([]); return l; }, named = (l: ReturnType<typeof built>, n: string) => l.pieces.filter((p) => p.name === n);
    const was = at({}); expect(was.knobs.map((x) => [x.name, x.value, x.says, x.range])).toEqual([["width", 120, "how wide it is", { lo: 60, hi: 200 }], ["wall", 4, "how thick it is", { lo: 2, hi: 10 }], ["fins", 5, "how many fins", { lo: 2, hi: 9, step: 1 }]]);
    expect(named(was, "body")[0].v).toBeCloseTo(120 * 80 * 40 - 112 * 72 * 36, 1); expect(named(was, "fin")).toHaveLength(5); expect(named(was, "fin")[0].size).toEqual([2, 30, 6]); expect(named(was, "lid")[0]).toMatchObject({ size: [120, 80, 4], at: [0, 0, 42] }); expect(was.moves[0]).toMatchObject({ how: "opens", by: 100 }); expect(was.holds).toEqual([{ kg: 3, says: 'a "big" book', on: "lid" }]);
    const now = at({ width: 160, wall: 8, fins: 3 }); expect(named(now, "body")[0].v).toBeCloseTo(160 * 80 * 40 - 144 * 64 * 32, 1); expect(named(now, "fin")).toHaveLength(3); expect(named(now, "fin")[0].size).toEqual([2, 30, 8]); expect(named(now, "lid")[0]).toMatchObject({ size: [160, 80, 8], at: [0, 0, 44] });
    /* One whole wave has a mean of 10, so this much stays in step with the width, and its top goes up with the wall. */ for (const [l, w, h] of [[was, 120, 14], [now, 160, 18]] as const) { expect(named(l, "wave")[0].v / (w * 40 * 10)).toBeCloseTo(1, 3); expect(named(l, "wave")[0].size[2]).toBeCloseTo(h, 0); }
  });
  it("puts parts on joints, one inside another, and gives copies their places", () => {
    const l = built(good(run(`d = b.Design("x", "x")
d.part("plate", "steel", b.box(100, 100, 5).hole("M4", [(40, 40), (-40, 40)]))
with d.slide((0, -2, 0), by=60):
    d.part("cart", "wood", b.box(40, 40, 10).translate(0, 0, 5))
    with d.spin((0, 0, 20), (0, 0, 1)):
        d.part("peg", "steel", b.cylinder(20, d=4).ring(6, 15).translate(0, 0, 15))
d.part("foot", "rubber", b.box(5, 5, 5, center=True).grid(2, 2, 80, 60, center=True).mirrored(0, 0, 1))
print(d.program())`))); expect(l.notes).toEqual([]);
    expect(l.moves).toEqual([{ how: "slides", at: [0, 0, 0], axis: [1, 0, 0], by: 60 }, { how: "turns", at: [0, 0, 20], axis: [0, 0, 1], up: 0 }]); const pegs = l.pieces.filter((p) => p.name === "peg"); expect(pegs).toHaveLength(6); for (const p of pegs) expect(Math.hypot(p.at[0], p.at[1])).toBeCloseTo(15, 1);
    /* Two holes 4.5 across, which is what an M4 bolt goes through, by 5 deep. */ expect(l.pieces[0].v / (50000 - 2 * Math.PI * 2.25 ** 2 * 5)).toBeCloseTo(1, 4);
  });
  it("puts formulas in the drawing, and points only when it has to", () => {
    const l = good(run(`import random
def size(f):
    d = b.Design("x", "x"); d.part("p", "clay", f()); return len(d.program())
print(size(lambda: b.surface(lambda x, y: 20 + 5 * b.sin(x * 4) * b.cos(y * 4), thick=3, nx=60, ny=60)), size(lambda: b.surface(lambda x, y: 20 + 5 * math.sin(x / 15) * math.cos(y / 15), thick=3)))`)).trim().split(" ").map(Number);
    expect(l[0]).toBeLessThan(500); expect(l[1]).toBeGreaterThan(3000); expect(l[1]).toBeLessThan(8000);
    /* A choice by a plain if can't be a formula either. A step from 10 to 20 halfway along, over 100 × 100. The strip before it, one of 24, is the slope up. */ expect(one(`b.surface(lambda x, y: 10 if x < 50 else 20, floor=0)`).v).toBeCloseTo(1e4 * 15 + (1e4 * 10) / 48, 0); expect(one(`b.surface(lambda x, y: b.when(x < 50, 10, 20), floor=0)`).v).toBeCloseTo(1e4 * 15 + (1e4 * 10) / 48, 0);
  });
  it("writes sums so they're read back the same", () => {
    const S = ["w - (h - 2)", "w / (h * 2)", "w * (h % 7)", "(w % 50) * 2", "-(w - h) ** 2", "(-w) ** 2", "2 ** -(h / 8)", "w - -3", "(w + 1) // 7", "abs(h - w)", "round(w / 7, 2)", "b.when((w > h) & ~(h > 20), w, h)", "b.when(w > h, 1, 2) * 3", "b.min(w, h, 9) + b.max([w, h])", "b.sqrt(w * h) - b.atan2(h, w)", "b.sin(30) * w", "1 - (w - h) / (w + h)", "b.hypot(w, h)"], out = JSON.parse(good(run(`d = b.Design("x", "x")
w, h = d.size("w", 120, "w"), d.size("h", 15.5, "h")
l = [${S.join(", ")}]
for i, x in enumerate(l): d.let(f"k{i}", x)
d.part("p", "wood", b.polygon([(0, 0), (1, 0), (0, 1)]).extrude(1))
import re
print(json.dumps({"now": [x.now for x in l], "prog": d.program()}))`))) as { now: number[]; prog: string };
    /* Each sum is made the height of a block, 1000 up so that none is less than nought, and measured there. */ const tall = built(`${out.prog.split("\n").filter((l) => !l.startsWith("piece")).join("\n")}\n${S.map((_, i) => `piece("p${i}", "wood") cube([1, 1, 20000 + k${i}]);`).join("\n")}`).pieces.map((p) => p.v - 20000); S.forEach((s, i) => expect(tall[i], s).toBeCloseTo(out.now[i], 2));
  });
  it("says which line of the script a mistake is in, in plain words", () => {
    expect(oops(`d = b.Design("x", "x")\nd.part("lid", "wood", b.rect(10, 10))`)).toEqual({ says: "bench.Wrong: The part 'lid' is flat. Give it a thickness first, with .extrude(h).", line: 4 });
    expect(oops(`d = b.Design("x", "x")\nw = d.size("w", 5, "w")\n\ns = b.box(w - 5, 10, 10)`)).toEqual({ says: "bench.Wrong: A box has to have some size, and x is 0 now.", line: 6 });
    expect(oops(`b.Design("x", "x").size("w", 5, "w", low=10, high=20)`).says).toContain("The size w starts at 5, which isn't between 10 and 20."); expect(oops(`b.cylinder(10)`).says).toContain("d for right across it, or r for half of that"); expect(oops(`b.box(1, 1, 1) + b.rect(1, 1)`).says).toContain("Give the flat one a thickness first");
    expect(oops(`b.polyhedron([(0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)], [[0, 1, 2], [0, 1, 3], [1, 2, 3]])`).says).toContain("These faces don't close."); expect(oops(`d = b.Design("x", "x")\nd.part("p", "wood", b.box(1, 1, 1), colour="mauvish")`).says).toContain("isn't a colour the Bench knows");
    const long = oops(`d = b.Design("x", "x")\nl = [(math.cos(i / 500) * 50, math.sin(i / 500) * 50) for i in range(3000)]\nd.part("p", "wood", b.polygon(l).extrude(3))\nd.program()`); expect(long.line).toBe(6); const err = run(`d = b.Design("x", "x")\nd.part("p", "wood", b.polygon([(math.cos(i / 500) * 50, math.sin(i / 500) * 50) for i in range(3000)]).extrude(3))\nd.program()`).err; expect(err).toContain("and the Bench reads 24000"); expect(err).toContain("  line 4: ");
  }, 60000);
  it("loses nothing on the way over, whatever it begins with", () => {
    const LID = `with d.hinge((0, 50, 60), by=90):\n    d.part("lid", "steel", b.cylinder(2, d=100).translate(0, 0, 60))`, TIN = `d.part("tin", "steel", b.cylinder(60, d=100).shell(2, open="top"))`, LOAD = `d.load(100, "a person", "tin")`;
    for (const [first, then] of [[LID, TIN], [TIN, LOAD], [`d.part("peg", "steel", b.cylinder(20, d=4).ring(6, 15))`, TIN]]) { const prog = good(run(`d = b.Design("tin", "a tin")\n${first}\n${then}\nprint(d.program())`)).trim(); expect(programIn(prog)).toBe(prog); }
    /* And one written by hand, with a word from the model in front of it. */ for (const l of [`holds(100, "a person", "tin");`, `opens([0, 50, 60], [1, 0, 0]) cube(1);`, `slides([1, 0, 0]) cube(1);`, `turns([0, 0, 0], [0, 0, 1]) cube(1);`, `for (i = [0 : 1]) cube(i);`, `translate([0, 0, 1]) cube(1);`, `/* A tin. */`]) { const prog = `${l}\npiece("tin", "steel") cube(100);`; expect(programIn(prog), l).toBe(prog); expect(programIn(`Here is your tin (in steel):\n\n${prog}`), l).toBe(prog); }
  });
  it("finds its own design again by the name the Bench keeps, which is cut as JavaScript cuts it", () => {
    const names = ["Kids' step stool \u{1FA91} for the bathroom", "Kids' nice step shelve \u{1FA91} up", "\u{1FA91}".repeat(30), "Shelf number one for the hall", "Stool"], other = "Shelf number one for the hallway", out = JSON.parse(good(run(`def ids(name, kept, first):\n    b.call = lambda tool, **a: type("A", (), {"data": {"designs": [{"id": "it", "name": kept, "says": "a thing"}]}, "text": "1: // " + first})()\n    d = b.Design(name, "a thing"); d._kept(); return d.id\nprint(json.dumps([ids(*x) for x in json.loads(${JSON.stringify(JSON.stringify([...names.map((n) => [n, n.slice(0, 24), n]), [other, other.slice(0, 24), names[3]]].map(([n, kept, first]) => [n, kept, first.replace(/[^\w '&.,+-]+/g, " ").trim()])))})]))`))); expect(out).toEqual([...names.map(() => "it"), null]);
  });
  it("says truly why it's held to another weight than the script's", () => {
    const notes = (drawing: number, held: number) => JSON.parse(good(run(`b.call = lambda tool, **a: type("A", (), {"data": {"designs": [], "id": "it", "checks": [], "load": {"drawing": ${drawing}, "held": ${held}, "most": 5000}}, "text": "", "pictures": [], "failed": False})()\nd = b.Design("x", "x")\nd.load(${drawing}, "bricks", d.part("p", "pine", b.box(9, 9, 9)))\nprint(json.dumps(d.build().notes))`))) as string[];
    expect(notes(40, 40)).toEqual([]); expect(notes(5, 15)).toEqual([expect.stringMatching(/held to 15 kg, not the 5 kg.*the person's words or the page say.*"load": 5/)]); const [most] = notes(6000, 5000); expect(most).toContain("5000 kg is the most the Bench can work with"); expect(most).not.toMatch(/person|change_design/);
  });
  it("needs nothing but Python 3.9, and never goes near a network", () => {
    const src = readFileSync(join(HERE, "bench.py"), "utf8"); good(run(`import ast\nast.parse(open(${JSON.stringify(join(HERE, "bench.py"))}).read(), feature_version=(3, 9))`)); expect(/^import (.+)$/m.exec(src)![1].split(", ")).toEqual(["atexit", "base64", "collections", "json", "linecache", "math", "os", "queue", "re", "shutil", "subprocess", "sys", "threading"]); expect(src).not.toMatch(/\b(?:eval|exec|socket|urllib|http)\b/);
  });
  it("has all that its guide talks of", async () => {
    const said = await scriptTool(async () => "/some/where/bench.py").run({}, {}), t = said.say; expect(t).toContain('sys.path.insert(0, "/some/where")'); expect(t.length).toBeLessThan(9000); expect((await scriptTool(async () => undefined).run({}, {})).say).toContain("look for it, or ask the person");
    const all = (re: RegExp) => [...new Set([...t.matchAll(re)].map((m) => m[1]))]; good(run(`for n in ${JSON.stringify(all(/\bb\.([a-z]\w*)/g))}: getattr(b, n)\nfor n in ${JSON.stringify(all(/\bd\.([a-z]\w*)/g))}: getattr(b.Design("x", "x"), n)\nfor n in ${JSON.stringify(all(/(?:^|[\s(,])\.([a-z]\w*)/g))}: getattr(b.Shape, n)`));
  });
});

describe.skipIf(!python)("a script and the built program", () => {
  const app = join(dir, "app"), env = { BENCH_HOME: join(dir, "home"), PYTHONPATH: app };
  /* Built from the same folders that a release is, so one that's missing there shows here. */
  beforeAll(() => {
    const from = join(dir, "from"), list = /rsync -a (?:--exclude \S+ )*(.+?) "\$from\/"/.exec(readFileSync("scripts/release.sh", "utf8"))![1].split(" ").filter((n) => !n.includes("*")); mkdirSync(app); mkdirSync(from); expect(list).toContain("src"); for (const n of [...list, "node_modules"]) if (n === "scripts") cpSync(n, join(from, n), { recursive: true }); else symlinkSync(resolve(n), join(from, n));
    execFileSync("sh", ["scripts/build-mcp.sh", app], { cwd: from, stdio: "pipe" }); expect(existsSync(join(app, "bench.py"))).toBe(true);
  }, 120000);
  it("builds the guide's own example, looks at it, and finds a lighter one", () => {
    const out = good(run(`${SCRIPT}\nfound = d.optimise(vary=[wall], goals={"kg": "less"}, seconds=5)\nkg = made.measures["kg"]\nprint("NOW", json.dumps([made.ok, made.id, made.notes, made.failing, kg, found.versions[0]["change"]["set"], d.take(found.versions[0]).measures["kg"]]))`, env)), now = JSON.parse(out.split("NOW ")[1]);
    /* Nothing holds it back but the walls' own low of 2. */ expect(now.slice(0, 4)).toEqual([true, "pen-tray", [], []]); expect(now[5]).toEqual({ "s-wall": 2 }); expect(now[6]).toBeLessThan(now[4]); expect([...readFileSync(join(dir, "tray.png")).subarray(1, 4)]).toEqual([80, 78, 71]);
  }, 60000);
  it("names the line of the script that's wrong, goes on with the same design, and says what it put back", () => {
    const S = (z: string, w = 300) => `d = b.Design("stool", "a stool to stand on", "floor")\nw = d.size("w", ${w}, "how wide", low=200, high=400)\nspare = d.size("spare", 5, "nothing")\nd.part("seat", "wood", b.box(w, 300, 30).translate(0, 0, ${z}))\nfor x in (-1, 1):\n    d.part("side", "wood", b.box(20, 300, 200).translate(x * (w / 2 - 10), 0, 0))\nif float(w) > 1: pass\nm = d.build()\nprint(json.dumps([m.ok, d.id, [[p.line, p.code, p.says, p.move] for p in m.problems], m.notes]))`, go = (s: string) => JSON.parse(good(run(s, env)));
    const bad = go(S("400")); expect(bad[0]).toBe(false); expect(bad[2][0][0]).toBe("line 8"); expect(bad[2][0][1]).toContain('d.part("side"'); expect(bad[2][0][2]).toContain("2 of the sides touch nothing"); expect(bad[2][0][3]).toEqual([0, 0, 200]); expect(bad[3].join(" ")).toMatch(/Line 9: A size is turned into a plain number.*Line 5: Nothing uses the size spare/);
    const ok = go(S("200")); expect(ok[0]).toBe(true); const more = go(S("200", 320)); expect(more[1]).toBe(ok[1]); expect(more[3].join(" ")).toContain("w was 300 in the design, and the script has made it 320.");
    /* Somebody else's words make another design, even under the same name. */ expect(go(S("200").replace("to stand on", "for the bath"))[1]).not.toBe(ok[1]);
  }, 60000);
  it("holds a stool to the weight on it with no place and no sizes, names the right line, and goes on with the same one however long its name is", () => {
    const [bad, ok, other, again] = JSON.parse(good(run(`out = []\nfor room, z in (("room", 500), ("room", 400), ("house", 400), ("room", 400)):\n    d = b.Design("round stool for the guest " + room, "a stool to sit on")\n    d.load(100, "a person", "seat")\n    d.part("seat", "pine", b.cylinder(30, d=300).translate(0, 0, z))\n    d.part("foot", "pine", b.cylinder(400, d=200))\n    m = d.build()\n    out.append([m.ok, [[p.line, p.says] for p in m.problems], m.ok and "holds(100" in b.call("draw_design", id=d.id).text, d.id])\nprint(json.dumps(out))`, env)));
    expect(bad[0]).toBe(false); expect(bad[1][0][0]).toBe("line 7"); expect(bad[1][0][1]).toContain("seat touches nothing"); expect(ok.slice(0, 3)).toEqual([true, [], true]); /* Both names begin with the same 24 letters, which is all that the Bench keeps of one. */ expect(again).toEqual(ok); expect(other[3]).not.toBe(ok[3]);
  }, 60000);
  it("isn't true for a shelf too thin for its books, goes by a load that's changed, and says when the person's own counts instead", () => {
    const out = JSON.parse(good(run(`out = []\nfor t0, kg, words in ((10, 2, "a shelf for my books"), (12, 40, "a shelf for my books"), (30, 10, "a shelf that holds 30 kg of books")):\n    d = b.Design("shelf", words, "wall")\n    t = d.size("t", t0, "how thick the shelf is", low=6, high=60)\n    s = d.part("shelf", "pine", b.box(900, 250, t))\n    for x in (-1, 1): d.part("end", "pine", b.box(25, 250, 300, center=True).translate(x * 462.5, 0, 0))\n    d.load(kg, "books", s)\n    m = d.build()\n    out.append([bool(m), m.together, [c["id"] for c in m.failing], m.notes, d.optimise(vary=[t], goals={"kg": "less"}, seconds=3).versions[0]["change"]["set"] if not m else 0])\nprint(json.dumps(out))`, env)));
    /* 5WL³ / 384EI, held to a 300th of 900 mm, gives 18.6 mm for 40 kg. */ expect(out.slice(0, 2)).toEqual([[true, true, [], [], 0], [false, true, ["bears-shelf"], ["t was 10 in the design, and the script has made it 12."], { "s-t": 19 }]]); expect(out[2][3].join()).toContain("It's held to 30 kg, not the 10 kg in the script");
  }, 60000);
  it("reaches every tool, and passes on what the Bench refuses", () => {
    const out = JSON.parse(good(run(`l = b.tools()\ndef no(f):\n    try: f()\n    except b.Wrong as e: return str(e)\nprint(json.dumps([len(l), "study_design" in l, list(b.tools("study_design")["inputSchema"]["properties"]), no(lambda: b.call("nope")), no(lambda: b.tools("nope")), no(lambda: b.call("check_design", id="nope")), no(lambda: b.Design("x", "x").optimise(keep="wide 600"))]))`, env))); expect(out[0]).toBeGreaterThan(15); expect(out[1]).toBe(true); expect(out[2]).toEqual(["id", "study"]); expect(out[3]).toContain("nope"); expect(out[4]).toContain("There's no tool called nope."); expect(out[5]).toContain("nope");
    const gone = run(`b.tools()`, { ...env, BENCH_MCP: "/not/there.mjs" }); expect(gone.code).toBe(1); expect(gone.err.trim().split("\n").at(-1)).toBe("bench.Wrong: The Bench's tools aren't there. BENCH_MCP says /not/there.mjs, and there is no such file.");
  }, 60000);
  it("builds the lamp in python/examples, and it passes every check", () => {
    const out = JSON.parse(good(run(`import sys; sys.path.insert(0, ${JSON.stringify(join(HERE, "examples"))})\nimport reading_lamp as l\nm = l.d.build()\nprint(json.dumps([m.ok, m.notes, m.failing, m.measures["kg"], len(l.d.program())]))`, env))); expect(out.slice(0, 3)).toEqual([true, [], []]);
    /* The steel plate is most of it: π/4 × 170² × 8 mm at 7.85 g/cm³ is 1.43 kg. */ expect(out[3]).toBeGreaterThan(1.43); expect(out[3]).toBeLessThan(2.5); expect(out[4]).toBeLessThan(4000);
  }, 60000);
});
