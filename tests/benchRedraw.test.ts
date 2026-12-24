// Designs that were drawn: a card for every piece, only the numbers that change it, and the program itself.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { answerJob } from "../src/bench/studio/work";
import { hear } from "../src/bench/studio/hear";
import { countPiece, drewOf, dropPiece, exactly, leftOf, lineOf, numbers, othersFor, piecesOf, putBack, sizePiece, stuffPiece, unlike } from "../src/bench/studio/pieces";
import { build, knobs, type Plan } from "../src/bench/studio/plan";
import { guess, isProgram, opened, reinsOf, reprogrammed, spanOf, unread, written } from "../src/bench/studio/redraw";
import { tools } from "./machineKit";

const CHEST = `place("floor");
width = 400;   // how wide it is
depth = 350;   // how deep it is
height = 500;  // how high it is
board = 18;    // how thick the boards are
front_h = 140; // how high the drawer's front is
pegs = 3;      // how many pegs there are
gap = 2;       // the gap round the drawer
in = width - 2*board;
holds(10, "books", "top");
piece("top", "pine") translate([-width/2, -depth/2, height - board]) cube([width, depth, board]);
for (s = [0, 1]) piece("side", "pine") translate([s ? width/2 - board : -width/2, -depth/2, 0]) cube([board, depth, height - board]);
piece("back", "plywood") translate([-in/2, depth/2 - 9, 60]) cube([in, 9, height - board - 60]);
z = height - board - gap - front_h;
piece("shelf", "pine") translate([-in/2, -depth/2, z - gap - board]) cube([in, depth - 9, board]);
piece("drawer front", "pine") translate([-in/2 + gap, -depth/2, z]) cube([in - 2*gap, board, front_h]);
for (s = [0, 1]) piece("drawer side", "plywood") translate([s ? in/2 - gap - 9 : -in/2 + gap, -depth/2 + board, z]) cube([9, depth - 60, front_h - 20]);
for (i = [0:pegs - 1]) piece("peg", "oak") translate([-width/2 - 40, -depth/2 + 60 + i*80, height - 80]) rotate([0, 90, 0]) cylinder(d = 14, h = 41);
`;
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 60000);
const plan = () => opened(CHEST, "small chest.scad").plan, size = (p: Plan, id: string) => piecesOf(p).get(id)!.size.map((v) => Math.round(v * 10) / 10), num = (p: Plan, key: string) => Number(knobs(p).find((x) => x.key === key)?.now);
const job = <T>(w: Parameters<typeof answerJob>[1]) => answerJob({ kernel: k, e } as Parameters<typeof answerJob>[0], w, () => {}, () => {}) as Promise<T>;

describe("its pieces", () => {
  it("has one of each sort, with how many there are and what the drawing says it's made of", () => {
    const all = piecesOf(plan()); expect([...all.values()].map((s) => `${s.name} ${s.n} ${s.of}`)).toEqual(["top 1 wood", "side 2 wood", "back 1 plywood", "shelf 1 wood", "drawer front 1 wood", "drawer side 2 plywood", "peg 3 hardwood"]); expect([...all.values()].every((s) => s.drawn)).toBe(true); expect(lineOf(plan(), "drawer-front")).toBe(16);
  });
  it("gives each piece the numbers that change it, its own ones first", () => {
    const r = reinsOf(drewOf(plan())!), of = (id: string) => r.pieces[id].map((x) => x.key.slice(2)); expect(of("drawer-front")[0]).toBe("front_h"); expect(Object.keys(r.pieces).filter((id) => of(id).includes("front_h"))).toEqual(["drawer-front", "drawer-side"]); expect(r.pieces.peg[0]).toMatchObject({ key: "s-pegs", many: true });
    expect(Object.keys(r.whole).map((x) => x.slice(2)).sort()).toEqual(["depth", "height", "width"]); expect(of("top")).not.toContain("front_h");
  });
  it("gets exactly the size that was asked for, and whatever hangs on it follows", () => {
    const p = plan(), t = sizePiece(p, "drawer-front", { tall: 163 }); expect(size(t.plan, "drawer-front")[2]).toBe(163); expect(size(t.plan, "drawer-side")[2]).toBe(143); expect(t.plan.locked).toContain("s-front_h"); expect(size(t.plan, "top")).toEqual(size(p, "top")); expect(written(drewOf(t.plan)!.draw)).toMatch(/front_h = 163;/);
    const r = reinsOf(drewOf(p)!), g = guess(r, "drawer-front", 2, 140, 163, (key) => num(p, key)); expect(g).toEqual({ key: "s-front_h", to: 163 });
  });
  it("says so when no number in the drawing does that, and leaves it as it was", () => { const p = plan(), t = sizePiece(p, "peg", { wide: 30 }); expect(t.plan).toBe(p); expect(t.redraw).toBe(true); expect(t.says).toMatch(/No number in the drawing/); });
  it("can have more of them, be left out, be put back, and be made of something else", () => {
    const p = plan(), more = countPiece(p, "peg", 4); expect(piecesOf(more.plan).get("peg")!.n).toBe(4);
    const out = dropPiece(p, "shelf"); expect(piecesOf(out.plan).has("shelf")).toBe(false); expect(leftOf(out.plan)).toEqual([{ id: "shelf", name: "shelf" }]); const back = putBack(out.plan, "shelf"); expect(drewOf(back.plan)!.draw).toEqual(drewOf(p)!.draw);
    const oak = stuffPiece(p, "top", "hardwood"); expect(piecesOf(oak.plan).get("top")!.of).toBe("hardwood"); expect(drewOf(stuffPiece(oak.plan, "top", "wood").plan)!.draw).toEqual(drewOf(p)!.draw); expect(drewOf(oak.plan)!.draw.prog).toBe(CHEST.trim());
  });
});

describe("said in words", () => {
  /* The pegs stick out 40 mm at one side, so 450 mm over everything leaves 410 for the top. */ it.each([["make the drawer front 200 mm high", "drawer-front", 2, 200], ["it should be 450 mm wide", "top", 1, 410], ["the height is 620 mm", "side", 2, 602]] as const)("does what's said plainly: %s", (words, id, axis, want) => { const t = hear(plan(), words); expect(t && size(t.plan, id)[axis]).toBe(want); });
  it("does it to the piece that's picked", () => { const t = hear(plan(), "make it out of oak", "shelf"); expect(piecesOf(t!.plan).get("shelf")!.of).toBe("hardwood"); expect(hear(plan(), "take it out", "shelf")!.says).toMatch(/shelf/i); });
  it.each(["add another drawer", "make the pegs look like swans", "move the shelf up 40 mm"])("leaves what only a new drawing could do to the model: %s", (words) => expect(hear(plan(), words)).toBeNull());
});

describe("the program itself", () => {
  it("reads with today's numbers in it, and draws the same thing", () => { const p = numbers(plan(), { "s-width": 500, "s-board": 21 }), prog = written(drewOf(p)!.draw); expect(prog).toMatch(/width = 500;.*\n.*\n.*\nboard = 21;/); const q = reprogrammed(p, prog); expect([...piecesOf(q)]).toEqual([...piecesOf(p)]); expect(q.locked).toEqual([]); expect(knobs(q).find((x) => x.key === "s-width")!.now).toBe(500); });
  it("opens plain OpenSCAD, named by its file or its first line", () => { const stool = `// Low stool\nseat = 300; // how wide the seat is\ntranslate([0, 0, 250]) cylinder(d = seat, h = 30);\nfor (a = [0:120:359]) rotate([0, 0, a]) translate([seat/3, 0, 0]) cylinder(d = 30, h = 251);`, { plan: p, left } = opened(stool); expect(p.name).toBe("Low stool"); expect(left).toEqual([]); expect(knobs(p).find((x) => x.key === "s-seat")).toMatchObject({ name: "Seat width", now: 300 }); expect(build(k, e, p).m.items.length).toBeGreaterThan(3); expect(opened(stool, "my_first-stool.scad").plan.name).toBe("My first stool"); });
  it("names the line that can't be read, and never draws nothing", () => { expect(unread("w = 100;\nh = 40;\ncube([w, w, h);")).toMatchObject({ line: 3 }); expect(unread("w = 100;")!.says).toMatch(/draws a shape/); expect(unread(CHEST)).toBeUndefined(); expect(() => opened("w = 100;")).toThrow(/draws a shape/); });
  it("tells a drawing from a sentence about one", () => { expect(isProgram(CHEST)).toBe(true); expect(isProgram("cube([10, 10, 10]);")).toBe(true); for (const t of ["A cube (red) that sits on my desk; and a sphere", "make the cylinder(s) longer", "a lamp; it should have a sphere (glass) on top"]) expect(isProgram(t)).toBe(false); });
});

describe("a piece that touches nothing", () => {
  const loose = () => opened(CHEST.replace("height - board]) cube([width, depth", "height + 42]) cube([width, depth"), "small chest.scad").plan;
  it("is never passed as fine", async () => { const { checks } = await job<{ checks: { id: string; state: string; says: string }[] }>({ do: "check", plan: loose(), run: false }); expect(checks.find((c) => c.id.startsWith("drawn-"))).toMatchObject({ state: "stop" }); expect(checks.find((c) => c.id.startsWith("drawn-"))!.says).toMatch(/^The top touches nothing/); }, 60000);
  it("gets the move that puts it back, and nothing else changes", async () => {
    const p = loose(), { checks } = await job<{ checks: { id: string }[] }>({ do: "check", plan: p, run: false }), { cures } = await job<{ cures: { says: string; plan: Plan }[] }>({ do: "cure", plan: p, checks: checks as never, id: checks.find((c) => c.id.startsWith("drawn-"))!.id }); expect(cures[0].says).toBe("Move the top 60 mm down"); expect(spanOf(drewOf(cures[0].plan)!).map(Math.round)).toEqual(spanOf(drewOf(plan())!).map(Math.round));
  }, 60000);
  it("goes out with the piece it was on, when that one was taken out", async () => {
    const lamp = opened(`place("table");\nw = 200; // how wide it is\npiece("base", "pine") translate([-w/2, -60, 0]) cube([w, 120, 18]);\npiece("post", "pine") translate([-10, -10, 18]) cube([20, 20, 150]);\npiece("ball", "oak") translate([0, 0, 183]) sphere(d = 32);`, "ball stand.scad").plan, p = dropPiece(lamp, "post").plan;
    const { checks } = await job<{ checks: { id: string; says: string }[] }>({ do: "check", plan: p, run: false }), c = checks.find((x) => x.id.startsWith("drawn-"))!; expect(c.says).toMatch(/^The ball touches nothing/); const { cures } = await job<{ cures: { says: string; plan: Plan }[] }>({ do: "cure", plan: p, checks: checks as never, id: c.id }); expect(cures[0].says).toBe("Take out the ball as well"); expect([...piecesOf(cures[0].plan).keys()]).toEqual(["base"]); expect(leftOf(cures[0].plan).map((x) => x.id).sort()).toEqual(["ball", "post"]);
  }, 60000);
  it("puts what would do the same job first, and says what's different about the rest", () => { const p = plan(), l = othersFor(p, "top"), odd = l.map((o) => unlike("wood", o)); expect(l.slice(0, 2)).toEqual(["plywood", "hardwood"]); expect(odd.findIndex(Boolean)).toBeGreaterThan(3); expect(odd.slice(odd.findIndex(Boolean)).every(Boolean)).toBe(true); expect(unlike("wood", "glass")).toBe("Breaks if it's knocked"); expect(unlike("wood", "foam")).toBe("Bends far more easily"); expect(unlike("glass", "stone")).toBeUndefined(); expect(unlike("cork", "steel")).toBe("Far stiffer"); });
  it("shows a number that lies between two marks as it is", () => { const p = sizePiece(plan(), "drawer-front", { tall: 163 }).plan; expect(exactly(p)["s-front_h"]).toBe(163); });
});
