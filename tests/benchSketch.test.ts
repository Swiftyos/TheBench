// The outline of a flat piece, pulled about by hand. The new one has the area it ought to have, worked out by hand here, and taking it all back gives the very same design.
import { beforeAll, describe, expect, it } from "vitest";
import THINGS from "../src/bench/draw/things.json";
import { draw } from "../src/bench/draw/shape";
import { solidOf } from "../src/bench/machine/solid";
import { areaOf, canOutline, crosses, faceOf, mostRound, outlined, outlineOf, rounded, roundest, warned, wrong, type Corner, type Hole, type Outline } from "../src/bench/studio/outline";
import { drewOf, piecesOf } from "../src/bench/studio/pieces";
import { build, turn, type Plan } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";
import { READY } from "../src/bench/ready";
import { tools } from "./machineKit";

const SHELF = `place("wall");
width = 400;  // how wide it is
high = 250;   // how high the back is
board = 18;   // how thick the wood is
module block(x, y, z) cube([x, y, z], center = true);
piece("back", "plywood") translate([0, 9, high/2]) block(width, board, high);
piece("shelf", "pine") translate([-width/2, -160, 0]) cube([width, 160, board]);
for (s = [-1, 1]) piece("bracket", "pine") translate([s*150 - board/2, -150, -120]) rotate([90, 0, 90]) linear_extrude(board) polygon([[150, 0], [150, 120], [0, 120]]);
piece("plate", "steel") translate([0, -60, board]) linear_extrude(3) difference() { square([120, 80], center = true); translate([-40, 0]) circle(d = 20); translate([40, 0]) circle(d = 20); for (y = [-1, 1]) translate([0, y*25]) circle(d = 6); }
piece("lid", "pine") translate([100, -60, board]) difference() { cube([60, 60, 12]); translate([30, 20, -1]) cylinder(d = 10, h = 14); translate([10, 40, 6]) cylinder(d = 8, h = 10); }
piece("knob", "steel") translate([0, -100, board]) cylinder(d = 20, h = 20);
piece("tray", "plywood") translate([-120, -60, board]) linear_extrude(6) offset(10) square([80, 60], center = true);
`;
let t: Awaited<ReturnType<typeof tools>>; beforeAll(async () => { t = await tools(); });
const shelf = () => knownPlan({ name: "Shelf", works: "", prog: SHELF } as never), at = (p: Plan, name: string) => [...piecesOf(p).values()].find((s) => s.name === name)!.id, of = (p: Plan, name: string): Outline => { const o = outlineOf(p, at(p, name)); if ("why" in o) throw new Error(`${name}: ${o.why}`); return o; };
const put = (p: Plan, name: string, c: Corner[], h: Hole[] = of(p, name).holes): Plan => { const r = outlined(p, at(p, name), c, h); if ("why" in r) throw new Error(`${name}: ${r.why}`); return r.plan; };
const vol = (p: Plan, name: string) => { const d = drewOf(p)!, x = draw(d.draw.prog, d.draw.set ?? {}).pieces.find((q) => q.name === name)!; return solidOf(t.k, x.s).volume() as number; }, prog = (p: Plan) => p.made!.draw!.prog;
/** How everything but one piece stands, to see that it stays. */
const rest = (p: Plan, but: string) => { const d = drewOf(p)!; return JSON.stringify(draw(d.draw.prog, d.draw.set ?? {}).pieces.filter((q) => q.name !== but)); };
const moved = (c: Corner[], i: number, x: number, y: number) => c.map((q, k): Corner => (k === i ? { ...q, at: [q.at[0] + x, q.at[1] + y] } : q));

describe("reading an outline", () => {
  it("finds the corners of boards, rectangles and lists of corners, however they lie", () => {
    const p = shelf(); expect(of(p, "shelf")).toMatchObject({ thick: 18, n: 1, says: [], corners: [{ at: [0, 0] }, { at: [400, 0] }, { at: [400, 160] }, { at: [0, 160] }] }); expect(of(p, "back")).toMatchObject({ thick: 18, corners: [{ at: [-200, -125] }, { at: [200, -125] }, { at: [200, 125] }, { at: [-200, 125] }] });
    expect(of(p, "bracket")).toMatchObject({ thick: 18, n: 2, corners: [{ at: [150, 0] }, { at: [150, 120] }, { at: [0, 120] }] }); const l = of(p, "tray"); expect(l.corners.map((c) => [...c.at, c.r])).toEqual([[-50, -40, 10], [50, -40, 10], [50, 40, 10], [-50, 40, 10]]);
  });
  it("shows its holes, and says which can be moved and which don't go through", () => {
    const h = of(shelf(), "plate").holes; expect(h.map((x) => [...x.at, x.r, x.id !== undefined])).toEqual([[-40, 0, 10, true], [40, 0, 10, true], [0, -25, 3, false], [0, 25, 3, false]]); expect(of(shelf(), "lid").holes.map((x) => [...x.at, x.r, !!x.part])).toEqual([[30, 20, 5, false], [10, 40, 4, true]]);
    expect(faceOf(of(shelf(), "plate"))).toBeCloseTo(120 * 80 - 2 * Math.PI * 100 - 2 * Math.PI * 9, 3);
  });
  it("isn't offered for what has no corners or isn't drawn, and says why", () => {
    const p = shelf(); expect(outlineOf(p, at(p, "knob"))).toEqual({ why: "It's round, so it has no corners." }); expect(canOutline(p, at(p, "knob"))).toBe(false); expect(outlineOf(p, "nothing")).toEqual({ why: "It isn't in the drawing." }); const dog = structuredClone(READY.find((r) => r.id === "ready:robot-dog")!.plan) as Plan; expect(outlineOf(dog, "limb")).toEqual({ why: "Its shape is worked out from its sizes." });
  });
});
describe("changing one", () => {
  it("has the area it ought to have", () => {
    // The shelf's front right corner cut back 100 along and 60 in: a triangle of 100 × 60 / 2 = 3000 mm² less.
    const p = shelf(), c = of(p, "shelf").corners, cut: Corner[] = [c[0], { at: [300, 0], r: 0 }, { at: [400, 60], r: 0 }, c[2], c[3]], q = put(p, "shelf", cut); expect(areaOf(cut.map((x) => x.at))).toBe(400 * 160 - 3000); expect(vol(p, "shelf")).toBeCloseTo(400 * 160 * 18, 0); expect(vol(q, "shelf")).toBeCloseTo((400 * 160 - 3000) * 18, 0); expect(rest(q, "shelf")).toBe(rest(p, "shelf"));
    // A board that stands up, and the pair of brackets: (150 × 120 + 30 × 120) / 2 once the point is 30 further out.
    expect(vol(put(p, "back", moved(of(p, "back").corners, 2, 0, 50)), "back")).toBeCloseTo((400 * 250 + (400 * 50) / 2) * 18, 0); const b = put(p, "bracket", moved(of(p, "bracket").corners, 2, -30, 0)); expect(vol(b, "bracket")).toBeCloseTo(((180 * 120) / 2) * 18, 0); expect(rest(b, "bracket")).toBe(rest(p, "bracket")); expect(draw(prog(b)).pieces.filter((x) => x.name === "bracket").length).toBe(2);
  });
  it("rounds one corner: what's lost is r² less a quarter of a circle", () => {
    const p = shelf(), c = of(p, "shelf").corners.map((x, k) => (k === 1 ? { ...x, r: 40 } : x)), lost = 40 * 40 * (1 - Math.PI / 4), q = put(p, "shelf", c); expect(Math.abs(areaOf(rounded(c)) - (400 * 160 - lost))).toBeLessThan(0.02 * lost); expect(Math.abs(vol(q, "shelf") - areaOf(rounded(c)) * 18)).toBeLessThan(2); expect(prog(q)).toMatch(/round_corners\(\[/);
    // It's read back as the same four corners, and can be made square again.
    expect(of(q, "shelf").corners.map((x) => x.r)).toEqual([0, 40, 0, 0]); expect(vol(put(q, "shelf", of(q, "shelf").corners.map((x) => ({ ...x, r: 0 }))), "shelf")).toBeCloseTo(400 * 160 * 18, 0); expect(mostRound(c, 1)).toBeCloseTo(0.499 * 160, 6);
  });
  it("moves a hole, and leaves the ones the drawing works out", () => {
    const p = shelf(), o = of(p, "plate"), q = put(p, "plate", o.corners, o.holes.map((h, k) => (k === 1 ? { ...h, at: [30, 12] } : h))); expect(of(q, "plate").holes.map((h) => h.at)).toEqual([[-40, 0], [30, 12], [0, -25], [0, 25]]); expect(vol(q, "plate")).toBeCloseTo(vol(p, "plate"), 1); expect(rest(q, "plate")).toBe(rest(p, "plate"));
    const l = of(p, "lid"), r = put(p, "lid", l.corners, l.holes.map((h, k) => (k ? h : { ...h, at: [35, 25] }))); expect(of(r, "lid").holes.map((h) => h.at)).toEqual([[35, 25], [10, 40]]); expect(vol(r, "lid")).toBeCloseTo(vol(p, "lid"), 1);
  });
  it("moves a hole the way it was pulled, however the piece has been turned", () => {
    // Drawn at (40, 40) and pulled to (60, 50). The turn is in front of the hole's own numbers, so those go 20 along and 10 up whichever way the piece stands.
    const hole = (turn: string) => `piece("b", "plywood") ${turn}linear_extrude(12) difference() { square([200, 80]); translate([40, 40]) circle(d = 10); }\n`, to = (line: string) => { const p = knownPlan({ name: "B", works: "", prog: `place("floor");\n${line}` } as never), o = of(p, "b"), q = put(p, "b", o.corners, [{ ...o.holes[0], at: [60, 50] }]); expect(o.holes[0].at, line).toEqual([40, 40]); expect(of(q, "b").holes[0], line).toEqual({ ...o.holes[0], at: [60, 50] }); expect(vol(q, "b"), line).toBeCloseTo(vol(p, "b"), 1); return prog(q); };
    for (const turn of ["", "rotate([90, 0, 0]) ", "rotate([90, 0, 90]) ", "rotate([0, 0, 90]) ", "translate([5, 6, 7]) rotate([0, 90, 0]) rotate([0, 0, 30]) ", "mirror([1, 0, 0]) rotate([0, 0, 90]) "]) expect(to(hole(turn)), turn).toContain("translate([60, 50]) circle");
    // A hole through a board that stands up still goes right through it.
    expect(to(`piece("b", "plywood") rotate([90, 0, 0]) difference() { cube([200, 80, 12]); translate([40, 40, -1]) cylinder(d = 10, h = 14); }\n`)).toContain("translate([60, 50, -1])"); // The turn's on the shape alone here, so up for the outline is z for the hole.
    expect(to(`piece("b", "plywood") difference() { rotate([90, 0, 0]) cube([200, 80, 12]); translate([40, 1, 40]) rotate([90, 0, 0]) cylinder(d = 10, h = 14); }\n`)).toContain("translate([60, 1, 50])"); expect(to(`piece("b", "plywood") rotate([90, 0, 0]) { cube([200, 80, 12]); hole(d = 10, at = [40, 40]); }\n`)).toContain("at = [60, 50]");
  });
  it("puts a hole where it's asked in what people really draw", () => {
    let n = 0; for (const k of (THINGS as { name: string; works: string; prog: string }[]).filter((x) => /^(?:Hexacopter|Cat tree|Laptop sleeve|Sundial|Rubber stamp|Playhouse|Treehouse|Lumber rack|Padlock and key|Bubble machine|Air hockey table|Key rack|Wheelbarrow|Disc sander|Router table)$/.test(x.name))) { const p = knownPlan(k); for (const s of piecesOf(p).values()) { const o = outlineOf(p, s.id); if ("why" in o) continue; for (const h of o.holes) { if (h.id === undefined) continue; const to: [number, number] = [h.at[0] + 3, h.at[1] + 2], q = put(p, s.name, o.corners, o.holes.map((x) => (x === h ? { ...x, at: to } : x))), now = of(q, s.name).holes.find((x) => x.id === h.id)!; expect(Math.hypot(now.at[0] - to[0], now.at[1] - to[1]), `${k.name}, ${s.name}`).toBeLessThan(0.002); expect(now.part, `${k.name}, ${s.name}`).toBe(h.part); n++; } } } expect(n).toBeGreaterThan(15);
  }, 30000);
  it("keeps the sums of what wasn't moved, so the sliders still work on it", () => {
    const p = shelf(), q = put(p, "shelf", moved(of(p, "shelf").corners, 2, -20, 0)); expect(prog(q)).toContain("[width - 20, 160]"); expect(vol(turn(q, { "s-width": 500 }), "shelf")).toBeCloseTo((500 * 160 - (20 * 160) / 2) * 18, 0); expect(vol(turn(q, { "s-board": 20 }), "shelf")).toBeCloseTo((400 * 160 - 1600) * 20, 0);
    // Moved again, it's one sum and not two.
    expect(prog(put(q, "shelf", moved(of(q, "shelf").corners, 2, -5, 0)))).toContain("[width - 25, 160]");
  });
  it("and undoing it gives the very same design", () => {
    const p = shelf(); for (const n of ["shelf", "back", "bracket", "plate", "lid", "tray"]) { const o = of(p, n); expect(outlined(p, o.id, o.corners, o.holes)).toEqual({ plan: p }); expect((outlined(p, o.id, moved(moved(o.corners, 0, 7, 3), 0, -7, -3), o.holes) as { plan: Plan }).plan, n).toBe(p); }
    const o = of(p, "shelf"), q = put(p, "shelf", moved(o.corners, 1, -50, 0)), back = put(q, "shelf", moved(of(q, "shelf").corners, 1, 50, 0)); expect(vol(back, "shelf")).toBeCloseTo(vol(p, "shelf"), 3); expect(q.made!.draw!.set).toEqual(p.made!.draw!.set); expect(p.log.length).toBe(shelf().log.length); expect(q.log.at(-1)).toMatchObject({ who: "you", what: "Outline of the shelf" });
  });
  it("is built and checked like any other", () => { const p = shelf(), q = put(p, "shelf", moved(of(p, "shelf").corners, 1, -80, 0)), a = build(t.k, t.e, p), b = build(t.k, t.e, q), kg = (m: typeof a) => m.bulk[m.m.items.findIndex((x) => x.name.toLowerCase().startsWith("shelf"))].kg; expect(kg(b) / kg(a)).toBeCloseTo(1 - (80 * 160) / 2 / (400 * 160), 2); });
  it("won't have what can't be made, and says what was wrong", () => {
    const p = shelf(), o = of(p, "shelf"), bow = [o.corners[0], o.corners[2], o.corners[1], o.corners[3]]; expect(crosses(bow.map((c) => c.at))).toBe(true); expect(outlined(p, o.id, bow, [])).toEqual({ why: "Two of its sides cross. Pull them apart." }); expect(wrong({ corners: o.corners.slice(0, 2), holes: [] })).toBe("It needs three corners at least.");
    const fold = [o.corners[0], { at: [450, 0] as [number, number], r: 0 }, ...o.corners.slice(1)]; expect(wrong({ corners: fold, holes: [] })).toBe("A side runs back over the one before it. Pull that corner away."); expect(wrong({ corners: [o.corners[0], ...o.corners], holes: [] })).toBe("Two of its corners are in the same place. Take one out.");
    // An L of 100 by 100 with arms 10 wide. Its outer corner reaches the inner one once it's rounded by 10√2 / (√2 - 1) = 34.1 mm.
    const L = knownPlan({ name: "L", works: "", prog: `place("floor");\npiece("l", "plywood") linear_extrude(10) polygon([[0, 0], [100, 0], [100, 10], [10, 10], [10, 100], [0, 100]]);\n` } as never), c = of(L, "l").corners, turned = (r: number) => c.map((x, k) => (k ? x : { ...x, r })), far = roundest(c, 0); expect(wrong({ corners: turned(33), holes: [] })).toBeUndefined(); expect(outlined(L, at(L, "l"), turned(45), [])).toEqual({ why: "A rounded corner cuts through another side. Round it less, or pull them apart." }); expect(mostRound(c, 0)).toBeCloseTo(49.9, 6); expect(far).toBeGreaterThan(33); expect(far).toBeLessThan(34.3); expect(wrong({ corners: turned(far), holes: [] })).toBeUndefined(); expect(roundest(of(p, "shelf").corners, 1)).toBeCloseTo(0.499 * 160, 6);
    for (const to of [[0, 0], [50, 0], [0, 60]] as [number, number][]) expect(wrong({ corners: c.map((x, k) => (k === 3 ? { ...x, at: to } : x)), holes: [] }), `${to}`).toBe("It touches itself, so it would hang together by a point. Pull that corner away."); expect(wrong({ corners: c.map((x, k) => (k === 3 ? { ...x, at: [50, 1] } : x)), holes: [] })).toBeUndefined();
    const l = of(p, "plate"); expect(warned({ ...l, corners: l.corners.map((c) => (c.at[0] > 0 ? { ...c, at: [20, c.at[1]] } : c)) }, l)).toBe("A hole is off the edge of it now.");
  });
});
it("what people really draw comes out as the same piece when its outline is written again", () => {
  let n = 0; for (const k of (THINGS as { name: string; works: string; prog: string }[]).filter((_, i) => i % 40 === 0)) { const p = knownPlan(k); for (const s of piecesOf(p).values()) { const o = outlineOf(p, s.id); if ("why" in o) continue; const was = vol(p, s.name); /* The same corners, starting from the next one. */ const r = outlined(p, s.id, [...o.corners.slice(1), o.corners[0]], o.holes); expect("plan" in r, `${k.name}, ${s.name}`).toBe(true); const by = Math.abs(vol((r as { plan: Plan }).plan, s.name) / was - 1); /* Rounded corners get a few more sides than the drawing gave them. That's most of the difference on a band 2 mm wide, and next to nothing on the rest. */ expect(by, `${k.name}, ${s.name}`).toBeLessThan(0.03); n++; } } expect(n).toBeGreaterThan(40);
}, 60000);
