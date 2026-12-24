// What the flat way hands back, held to what anybody can check: that it holds when somebody else cuts it into cubes, that the tools can cut every line of it, that a hand saw only ever gets rectangles, that loose boards are turned down, and that the same question always gets the same answer.
import { readFileSync } from "node:fs";
import type { CrossSection, Manifold } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { share } from "../src/bench/core/cases";
import { carry, faceAt } from "../src/bench/core/pads";
import { bears, cuts, stock } from "../src/bench/core/shop";
import { isNo, type Ask, type Case, type Cut, type Gear, type Hold, type Made, type No, type Piece, type Pose, type Workshop } from "../src/bench/core/types";
import { areaOf, flat, Ink, type Pick } from "../src/bench/core/ways/flat";
import { sheet } from "../src/bench/core/ways/sheet";
import { eulerOf } from "../src/bench/machine/limbs";
import { put, solidOf, type Solid, type V2 } from "../src/bench/machine/solid";
import type { MaterialId } from "../src/bench/materials/main";
import { START } from "../src/bench/materials/tools";
import { add, cross, mul, type Vec } from "../src/bench/sim/engine";
import { feel, type FeelHold } from "../src/bench/sim/feel";
import { panes, type Link, type Pane, type PanesAsk } from "../src/bench/sim/panes";
import { tools } from "./machineKit";

let g: Gear; beforeAll(async () => { g = await tools(); });
/** Hand tools only, and the same with a printer and a small laser as well. */
const HAND: Workshop = { tools: START.filter((t) => t !== "printer"), hour: 15 }, LASER: Workshop = { tools: [...START, "diodelaser"], hour: 15 }, O: Vec = [0, 0, 0], SQUARE: Pose["turn"] = [1, 0, 0, 0, 1, 0, 0, 0, 1], LONG = 240_000;

// ---- questions to ask it ----
const hold = (id: string, kind: Hold["kind"], is: unknown, at: Vec, out: Vec, up: Vec = [0, 0, 1], more: Partial<Hold> = {}): Hold => ({ id, kind, is, at, out, up, thing: id, port: "p", ...more });
/** Pushes on some of the places. What's left over is shared out between the places in `by`, or goes to the floor if there are none. */
const moment = (l: Hold[], says: string, on: { hold: number; f: Vec; m?: Vec }[], by: number[], more: Partial<Case> = {}): Case => {
  const F: Vec = [0, 0, 0], M: Vec = [0, 0, 0]; for (const o of on) { const m = add(o.m ?? O, mul(cross(l[o.hold].at, o.f), 1e-3)); for (let k = 0; k < 3; k++) { F[k] -= o.f[k]; M[k] -= m[k]; } }
  const back = by.length ? share([...F, ...M], by.map((i) => ({ at: mul(l[i].at, 1e-3), far: 0.01 }))) : []; return { says, on: [...on.map((o) => ({ hold: o.hold, f: o.f, m: o.m ?? O })), ...back.map((w, n) => ({ hold: by[n], f: [w[0], w[1], w[2]] as Vec, m: [w[3], w[4], w[5]] as Vec }))], own: { g: O, spin: O, spinup: O, about: O }, times: 1000, from: "life", ...more };
};
const ask = (id: string, name: string, holds: Hold[], cases: Case[], more: Partial<Ask> = {}): Ask => ({ id, name, holds, cases, still: [], keep: [], gram: 0, warm: 30, wet: false, ...more });
const four = (a: number, b: number): V2[] => [[-a, -b], [a, -b], [a, b], [-a, b]], one = (thread: string, d: number, r = 6) => ({ spots: [[0, 0]], thread, d, deep: 6, face: four(r, r) });
const FLOOR = (about: Vec): Partial<Case> => ({ own: { g: [0, 0, -9.81], spin: O, spinup: O, about } }), foot = (id: string, at: Vec, up: Vec, r: number): Hold => hold(id, "foot", { r, mu: 0.4 }, at, [0, 0, -1], up, { thing: "" });
/** An L, 200 mm each way with both arms 80 wide: a plate with four screws at the top of one arm, and a hook at the end of the other with something heavy on it. */
const bracket = (f = 18, gram = 1): Ask => { const l = [hold("wall.plate", "holes", { spots: [[-32, -10], [32, -10], [32, 10], [-32, 10]], thread: "M3", d: 3, deep: 6, face: four(40, 16) }, [40, 0, 183], [0, 1, 0]), hold("tip.hook", "holes", one("M3", 3), [192, 0, 72], [0, 1, 0])]; return ask("bracket", "Bracket", l, [moment(l, "It carries its load", [{ hold: 1, f: [0, 0, -f] }], [0])], { gram, keep: [{ s: { k: "box", size: [140, 40, 140] }, pose: { at: [150, 0, 150], turn: SQUARE }, says: "The corner that isn't there" }], within: { lo: [0, -30, 0], hi: [200, 30, 200] } }); };
/** One side of a stand, 370 by 295 mm: an axle at the top, two feet, and a hand that leans on it with 50 N. */
const side = (): Ask => { const l = [hold("axle.left", "pin", { d: 8, long: 18, nuts: 16 }, [185, 0, 285], [0, -1, 0]), foot("foot.1", [10, 0, 0], [1, 0, 0], 3), foot("foot.2", [360, 0, 0], [1, 0, 0], 3)], push = (says: string, f: Vec) => moment(l, says, [{ hold: 0, f }], [], FLOOR([185, 0, 100])); return ask("side", "Side", l, [push("A hand leans on it, forwards", [35, 0, -36]), push("A hand leans on it, backwards", [-35, 0, -36]), push("A hand leans on top", [0, 0, -50])], { gram: 0.02 }); };
/** An 8 mm rod that goes through two panels 100 mm apart, standing on four feet, and somebody who pushes it about. */
const rodded = (): Ask => { const pin = { d: 8, long: 18, most: 45, nuts: 16 }, l = [hold("rod.left", "pin", pin, [0, 50, 200], [0, 1, 0]), hold("rod.right", "pin", pin, [0, -50, 200], [0, -1, 0]), ...([[80, 50], [80, -50], [-80, 50], [-80, -50]] as V2[]).map(([x, y], i) => foot(`foot.${i + 1}`, [x, y, 0], [0, 1, 0], 5))], both = (says: string, f: Vec) => moment(l, says, [{ hold: 0, f }, { hold: 1, f }], [], FLOOR([0, 0, 100])); return ask("rodded", "Frame", l, [both("Somebody pushes the rod sideways", [0, 5, -50]), both("Somebody pushes the rod forwards", [15, 0, -50]), moment(l, "Somebody leans on one end", [{ hold: 0, f: [0, 0, -80] }], [], FLOOR([0, 0, 100]))]); };
/** Something heavy on a flat top that stands on four feet, with nothing else to hold on to. Knocked from the side, it wants to fold up. */
const table = (high = 130, load = 25): Ask => { const l = [hold("load", "holes", { spots: four(22, 22), d: 4, deep: 6, thread: "M4", face: four(35, 35) }, [0, 0, high], [0, 0, 1], [1, 0, 0]), ...([[80, 50], [80, -50], [-80, -50], [-80, 50]] as V2[]).map(([x, y], i) => foot(`foot.${i + 1}`, [x, y, 0], [1, 0, 0], 5))], on = (says: string, f: Vec) => moment(l, says, [{ hold: 0, f }], [], FLOOR([0, 0, high / 2])); return ask("table", "Table", l, [on("It carries its load", [0, 0, -load]), on("It's knocked forwards", [load / 5, 0, -load]), on("It's knocked sideways", [0, load / 6, -load])]); };
/** One sheet and what cuts it, whatever the shops have. `like` is the thickness its price and its cutting are read off, if nobody sells it this thin. */
const pickOf = (shop: Workshop, stuff: MaterialId, t: number, n: number, like = t): Pick => { const c = cuts(shop, stuff, like, "any"); if (isNo(c)) throw new Error(c.no); return { stuff, t, n, T: t * n, cut: c.find((x) => x.line === "any")!, any: true, sold: stock(shop, { form: "sheet", stuff }).filter((s) => s.t === like) }; };

// ---- what to look at in an answer ----
const got = <T>(m: T | No): T => { if (isNo(m)) throw new Error(m.no); return m; }, bid = (a: Ask, shop: Workshop): Made => got(sheet.bid(a, shop, g))[0];
const sum1 = (l: readonly number[]) => l.reduce((x, y) => x + y, 0), cpu = () => process.cpuUsage().user / 1e3, grams = (l: readonly Piece[]) => l.reduce((s, p) => s + p.kg * 1e3, 0), panels = (m: Made) => m.pieces.filter((p) => p.how === "sheet"), drawing = (p: Piece) => p.blank as Extract<Piece["blank"], { way: "sheet" }>, solid = (s: Solid, p: Pose): Manifold => solidOf(g.k, put(s, p.at, eulerOf(p.turn))) as Manifold, body = (p: Piece): Manifold => p.bits.map((b) => solid(b.s, p.pose)).reduce((a, b) => a.add(b));
const wide = (l: readonly V2[], k: 0 | 1) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k])), hardest = (m: Made) => m.proof.filter((f) => /-strength$/.test(f.id)).reduce((a, b) => (b.value / b.limit > a.value / a.limit ? b : a)), told = (m: Made) => `${m.says}, ${grams(panels(m)).toFixed(1)} g, $${m.cost.total.toFixed(2)}`;
/** Longest a bid may take here, ms. The rule is ten seconds with nothing else going on, and a very busy computer has been seen to take twice as long. */
const SOON = 20_000;
/** Four corners, and all of them square. */
const oblong = (p: Piece): boolean => { const { line } = drawing(p); return line.length === 4 && line.every((a, i) => { const b = line[(i + 1) % 4], c = line[(i + 2) % 4]; return Math.abs((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) < 1e-6 * wide(line, 0) * wide(line, 1); }); };
/** A panel as the tool leaves it, with every hole that's cut and not drilled. A round one runs the same way round as the outline, and the modeller only takes it for a hole once it's turned. */
const asCut = (p: Piece): CrossSection => { const { line, holes } = drawing(p); return new g.k.m.CrossSection([line, ...holes.map((h) => (areaOf(h) > 0 ? [...h].reverse() : h))]) as CrossSection; };
/** Its narrowest strip, mm: how far it can be shaved from both sides before something lets go. Looked at every half millimetre, since once a neck has gone the smaller end can vanish as well, and then it's all one piece again. */
function pinch(p: Piece, most = 40): number { const s = asCut(p), count = (d: number) => { const q = s.offset(-d / 2, "Round", 2, 64); return `${q.decompose().length}/${q.numContour()}`; }, was = count(0.01); let lo = 0.01, hi = 0; for (let d = 0.5; d <= most && !hi; d += 0.5) if (count(d) === was) lo = d; else hi = d; if (!hi) return most; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (count(m) === was) lo = m; else hi = m; } return lo; }
/** Whether this tool can cut that drawing: it goes on the bed, no inside corner is tighter than the tool leaves it, and no strip is narrower than the tool can leave. */
function cuttable(p: Piece, c: Cut): string {
  const { line, holes } = drawing(p), s = asCut(p), sides = [wide(line, 0), wide(line, 1)], open = (q: CrossSection) => `${q.decompose().length} pieces, ${q.numContour()} lines`; if ((!oblong(p) || holes.length) && c.line !== "any") return "it isn't a rectangle with nothing cut out of it";
  if (c.bed && (Math.max(...sides) > Math.max(...c.bed) + 0.1 || Math.min(...sides) > Math.min(...c.bed) + 0.1)) return `it's ${sides.map(Math.round).join(" by ")} and the bed is ${c.bed.join(" by ")}`; if (s.decompose().length !== 1) return "it's in pieces";
  const more = s.offset(c.corner, "Round", 2, 64).offset(-c.corner, "Round", 2, 64).area() - s.area(); if (more > 0.5 + 1e-4 * s.area()) return `its inside corners are too tight, by ${more.toFixed(2)} mm²`; if (open(s.offset(-(c.web / 2 - 0.05), "Round", 2, 64)) !== open(s)) return `it has a strip narrower than ${c.web} mm`; return "";
}
/** Somebody could cut this out and put it together: every check passed, and passes again when the finished part is looked at afresh, every line is one their tools can cut, no hole breaks out of an edge, no two panels are in the same place, and it all reads like a person wrote it. */
function sound(m: Made, a: Ask, shop: Workshop, sold = true) {
  expect(m.way).toBe("sheet"); expect(m.proof.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); expect(m.proof.some((f) => /-strength$/.test(f.id))).toBe(true); expect(m.grips.length).toBe(a.holds.length); expect(m.steps.length).toBeGreaterThan(0); if (sold) expect(sheet.prove!(m, a, shop, g).filter((f) => !f.ok).map((f) => f.says), "proved again").toEqual([]);
  for (const s of [m.says, ...m.steps.flatMap((x) => [x.title, x.text]), ...m.proof.map((f) => f.says)]) expect(s).not.toMatch(/undefined|NaN|Infinity|\u2014/);
  const l = panels(m), all = l.map(body); expect(l.length).toBeGreaterThan(0);
  for (const [i, p] of l.entries()) {
    // One of the tools it names can cut every line of it, and there's a drill, and a step that says so, for what gets drilled.
    const b = drawing(p), can = cuts(shop, p.stuff!, b.t, oblong(p) && !b.holes.length ? "straight" : "any"), why = got(can).filter((c) => m.tools!.some((t) => t.tool === c.tool)).map((c) => cuttable(p, c)); expect(why.some((w) => !w), `${p.name}, with the ${m.tools!.map((t) => t.tool).join(" and ")}: ${why.join("; ")}`).toBe(true); if (b.drill.length) { expect(m.tools!.some((t) => /^drill/.test(t.tool))).toBe(true); expect(m.steps.some((x) => /drill/i.test(x.text) && x.pieces?.includes(p.id)), `${p.name} gets drilled in some step`).toBe(true); } expect(stock(shop, { form: "sheet", stuff: p.stuff }).some((s) => s.t === b.t), `${b.t} mm is sold`).toBe(sold);
    const s = asCut(p); for (const h of b.drill) { const ring = g.k.m.CrossSection.circle(h.d / 2 + 0.9, 32).translate(h.at as [number, number]); expect(ring.subtract(s).area(), `${p.name}, the ${h.d} mm hole at ${h.at.map((v) => v.toFixed(1)).join()}: mm² of it off the panel`).toBeLessThan(0.1); }
    for (const q of m.pieces) if (q.how === "buy") { const w = q.bits.map((x) => solid(x.s, q.pose)), into = w.reduce((v, x) => v + x.intersect(all[i]).volume(), 0), own = w.reduce((v, x) => v + x.volume(), 0); /* A wood screw's thread bites into the wood round its hole. Everything else has to go in without touching. */ expect(into, `${q.name} (${q.id}) in ${p.name}, mm³`).toBeLessThan(/wood ?screw/i.test(q.name) ? 0.8 * own : 3); }
    expect(Math.abs(all[i].volume() * bears(p.stuff!).rho * 1e-9 / p.kg - 1), `${p.name} weighs what it says`).toBeLessThan(0.03); for (let k = 0; k < i; k++) expect(all[i].intersect(all[k]).volume(), `${p.name} in ${l[k].name}, mm³`).toBeLessThan(3);
  }
  // Whatever holds one thing may touch its own nut and washers, and nothing else.
  const sets = [...m.joins, ...m.grips].map((j) => m.pieces.filter((q) => q.how === "buy" && j.parts.includes(q.id)).flatMap((q) => q.bits.map((x) => ({ says: `${q.name} (${q.id})`, m: solid(x.s, q.pose) }))));
  sets.forEach((one, i) => sets.slice(0, i).forEach((two) => { for (const x of one) for (const y of two) if (x.says !== y.says) expect(x.m.intersect(y.m).volume(), `${x.says} in ${y.says}, mm³`).toBeLessThan(3); }));
  // It stands on its feet, and on nothing lower. A bolt's head under a base would lift it.
  const f = a.holds.find((h) => h.kind === "foot"); if (f) for (const x of [...l.map((p, i) => ({ says: p.name, m: all[i] })), ...sets.flat()]) { const at = x.m.getMesh().vertProperties; let far = -Infinity; for (let i = 0; i < at.length; i += 3) far = Math.max(far, (at[i] - f.at[0]) * f.out[0] + (at[i + 1] - f.at[1]) * f.out[1] + (at[i + 2] - f.at[2]) * f.out[2]); expect(far, `${x.says}, mm under the floor`).toBeLessThan(0.11); }
  for (const k of a.keep) { const w = solid(k.s, k.pose); for (const [i, p] of l.entries()) expect(all[i].intersect(w).volume(), `${p.name} in ${k.says}, mm³`).toBeLessThan(3); for (const x of sets.flat()) expect(x.m.intersect(w).volume(), `${x.says} in ${k.says}, mm³`).toBeLessThan(3); }
}
/** The same part tried by somebody else: all of it as one lump, in cubes of another size, in the design's own directions, with each thing pressing where its own rule says it does. In a single sheet the grain runs along the drawing, and it bears less the other way. */
function lump(m: Made, a: Ask, shop: Workshop, cell: number) {
  const l = panels(m), [p] = l, stuff = p.stuff!, layers = Math.max(1, ...m.joins.filter((j) => /-layers$/.test(j.id)).map((j) => j.holds.length)), T = drawing(p).t * layers, q = l.map(body).reduce((x, y) => x.add(y)).getMesh(), b = bears(stuff, { warm: a.warm, wet: a.wet }), days = bears(stuff, { warm: a.warm, wet: a.wet, long: true }), weak = bears(stuff, { warm: a.warm, wet: a.wet, across: true }).ok / b.ok, r = p.pose.turn;
  const holds = a.holds.map((h, i): FeelHold => { const s = got(carry(a, i, stuff, shop, "sheet", { thick: T })).find((x) => x.grip.how === m.grips[i].how && x.grip.says === m.grips[i].says)!; /* What's screwed on holds all of the thickness, so where it's kept still is the middle of that. Kept still at the face at both ends, a strip couldn't tilt there without getting shorter, and it would seem to stand two and a half times what Euler says. */ const through = s.holes.length > 0, at = h.kind === "foot" ? h.at : through ? add(faceAt(s, T), mul(s.out, -T / 2)) : faceAt(s, T); return { at, out: s.out, up: s.up, line: s.line, deep: through ? T / 2 : Math.min(1, T), about: s.from, ...(h.kind === "foot" ? { foot: (h.is as { mu: number }).mu } : {}) }; });
  return { f: feel(g.e, { solid: { at: q.vertProperties, tri: q.triVerts }, cell, stuff: { e: b.e, nu: b.nu, rho: b.rho, ok: b.ok, long: days.ok, ...(l.length === 1 && weak < 1 ? { across: weak, up: [r[1], r[4], r[7]] as Vec } : {}) }, holds }), days: days.ok, ok: b.ok, T };
}
function other(m: Made, a: Ask, shop: Workshop, cell: number) { const { f, days, ok } = lump(m, a, shop, cell); try { const w = f.worst(a.cases)[0]; return { mpa: w.mpa, share: w.share, cubes: f.cubes, cell: f.cell, bow: f.bow(w.case), ok: w.case.long ? days : ok }; } finally { f.free(); } }
/** How many times its load it stands before it bows out sideways, in cubes half as big as it's thick: with every place on it kept where it is, and with only hold `by`, or its feet. A weight on top of a post goes wherever the top goes, and then by Euler's sum the post gives way at a quarter of the push. */
function bows(m: Made, a: Ask, shop: Workshop, by: number | "feet"): { all: number; alone: number } { const { f } = lump(m, a, shop, drawing(panels(m)[0]).t / 2); try { return { all: Math.min(...a.cases.map((c) => f.bow(c))), alone: Math.min(...a.cases.map((c) => f.bow(c, by))) }; } finally { f.free(); } }

describe("one flat panel", () => {
  it("makes a web of an L bracket that works no harder than it may, and bows out no sooner", () => {
    // No shop here sells 2 mm birch. It's tried all the same, at the price of 3 mm.
    const whole = 80 * 320; for (const [t, most, cell] of [[2, 0.7, 0.55], [3, 0.42, 0.6]]) {
      const a = bracket(), t0 = cpu(), m = got(flat(a, LASER, g, pickOf(LASER, "ply", t, 1, 3))), ms = cpu() - t0, part = grams(panels(m)) / (whole * t * bears("ply").rho * 1e-6), o = other(m, a, LASER, cell), h = hardest(m); sound(m, a, LASER, t === 3);
      console.log(`bracket in ${t} mm birch: ${told(m)}, ${(100 * part).toFixed(1)}% of the L, ${Math.round(ms)} ms. It says ${h.value} of ${h.limit} MPa. On ${o.cubes} cubes of ${o.cell.toFixed(2)} mm: ${o.mpa.toFixed(1)} MPa, and it bows out at ${o.bow.toFixed(2)} times its load`);
      expect(part).toBeLessThan(most); expect(h.limit).toBeLessThanOrEqual(o.ok + 0.051); expect(o.share).toBeLessThan(1.1); expect(o.bow).toBeGreaterThan(1.9);
    }
  }, LONG);
  it("won't make a web of a stand's side in one 3 mm layer, and makes it in two for under 100 g", () => {
    // Strips of a single layer bow out before they carry twice the push. All that's left then is a whole board, a good deal heavier.
    const a = side(), thin = got(flat(a, LASER, g, pickOf(LASER, "laserply", 3, 1))); sound(thin, a, LASER); console.log(`side, one layer: ${told(thin)}`); expect(oblong(panels(thin)[0])).toBe(true); expect(grams(panels(thin))).toBeGreaterThan(100);
    const t0 = cpu(), m = got(flat(a, LASER, g, pickOf(LASER, "laserply", 3, 2))), ms = cpu() - t0, l = panels(m); sound(m, a, LASER); expect(l.length).toBe(2); console.log(`side, two layers: ${told(m)}, ${Math.round(ms)} ms, ${l.map((p) => [wide(drawing(p).line, 0), wide(drawing(p).line, 1)].map(Math.round).join(" by ")).join(" and ")} mm`);
    expect(grams(l)).toBeLessThan(100); for (const p of l) { const s = [wide(drawing(p).line, 0), wide(drawing(p).line, 1)]; expect(Math.max(...s)).toBeLessThanOrEqual(381); expect(Math.min(...s)).toBeLessThanOrEqual(305); }
  }, LONG);
  it("cuts nothing but rectangles when there's only a hand saw", () => {
    for (const a of [side(), rodded(), { ...bracket(6, 0), keep: [], within: undefined }]) { const m = sheet.bid(a, HAND, g); if (isNo(m)) { console.log(`${a.name}, by hand: no. ${m.no}`); continue; } sound(m[0], a, HAND); console.log(`${a.name}, by hand: ${told(m[0])}`); for (const p of panels(m[0])) expect(oblong(p) && !drawing(p).holes.length, p.name).toBe(true); expect(m[0].tools?.every((t) => HAND.tools.includes(t.tool))).toBe(true); }
    /* What has to go round a corner can't be a rectangle. */ const l = [hold("left", "holes", one("M4", 4), [20, 0, 185], [0, 1, 0]), hold("right", "holes", one("M4", 4), [60, 0, 185], [0, 1, 0]), hold("hook", "holes", one("M4", 4), [185, 0, 20], [0, 1, 0])], bent = ask("bent", "Corner", l, [moment(l, "It carries its load", [{ hold: 2, f: [0, 0, -3] }], [0, 1])], { keep: [{ s: { k: "box", size: [200, 40, 200] }, pose: { at: [195, 0, 195], turn: SQUARE }, says: "A box in the corner" }] }), saw = sheet.bid(bent, HAND, g), cut = sheet.bid(bent, LASER, g);
    expect(isNo(saw)).toBe(true); expect((saw as No).no).toMatch(/rectangle/); expect(isNo(cut)).toBe(false); sound((cut as Made[])[0], bent, LASER); console.log(`Round a corner, by hand: no. ${(saw as No).no} Laser: ${told((cut as Made[])[0])}`);
  }, LONG);
  it("is done in time however many screws there are", () => {
    // A long rail on ten screws and three things on four screws each, pushed six ways. Looking for a web here once took half a minute.
    const at = (x: number, z: number): Vec => [x, 0, z], out: Vec = [0, 1, 0], l = [hold("rail", "holes", { spots: Array.from({ length: 10 }, (_, i): V2 => [(i - 4.5) * 34, 0]), thread: "M3", d: 3, deep: 6, face: four(165, 6) }, at(0, 45), out, [0, 0, 1]), ...[[-140, -45], [0, -55], [140, -45]].map(([x, z], i) => hold(`thing ${i + 1}`, "holes", { spots: four(15, 12), thread: "M3", d: 3, deep: 6, face: four(22, 18) }, at(x, z), out, [0, 0, 1]))];
    const a = ask("long", "Long plate", l, Array.from({ length: 6 }, (_, k) => { const t = 1 + 1.7 * k; return moment(l, `It's pushed the ${["first", "second", "third", "fourth", "fifth", "sixth"][k]} way`, [{ hold: 1, f: [25 * Math.cos(t), 4 * Math.sin(3 * t), 25 * Math.sin(t)] }, { hold: 2, f: [15 * Math.sin(2 * t), 0, -20 * Math.cos(t)] }, { hold: 3, f: [-10 * Math.cos(2 * t), 3, 15 * Math.sin(t)] }], [0]); }), { gram: 0.3 }), t0 = cpu(), m = bid(a, LASER), ms = cpu() - t0; sound(m, a, LASER); console.log(`long plate: ${told(m)}, ${Math.round(ms)} ms`); expect(ms).toBeLessThan(SOON);
  }, LONG);
  it("says no in plain words when nothing here cuts sheet", () => { const none = sheet.can({ tools: ["screwdrivers"], hour: 15 } as Workshop); expect(isNo(none)).toBe(true); expect((none as No).no).toMatch(/^[A-Z].*\.$/); expect(sheet.can(HAND)).toBe(true); });
});

describe("several panels", () => {
  it("holds two panels square to each other, and turns them down loose", () => {
    for (const [name, shop] of [["by hand", HAND], ["laser", LASER]] as const) {
      const a = rodded(), t0 = cpu(), m = bid(a, shop), ms = cpu() - t0; sound(m, a, shop); expect(ms).toBeLessThan(SOON); const held = new Set([0, 1].flatMap((i) => m.grips[i].holds)), sides = new Set([...held, ...m.joins.filter((j) => /-layers$/.test(j.id) && j.holds.some((id) => held.has(id))).flatMap((j) => j.holds)]), across = panels(m).filter((p) => !sides.has(p.id)); console.log(`frame, ${name}: ${told(m)}, ${Math.round(ms)} ms, ${panels(m).length} pieces, ${across.length} of them across. Hardest-worked: ${m.set[0].says}`); expect(across.length).toBeGreaterThan(0);
      // Without whatever goes across, all that's left is two boards standing side by side.
      const gone = new Set(across.map((p) => p.id)), loose: Made = { ...m, pieces: m.pieces.filter((p) => !gone.has(p.id)), joins: m.joins.filter((j) => !j.holds.some((id) => gone.has(id))) }, said = sheet.prove!(loose, a, shop, g); expect(said.some((f) => !f.ok)).toBe(true); console.log(`  without them: ${said.find((f) => !f.ok)!.says}`);
      const t1 = cpu(), again = sheet.prove!(m, a, shop, g); expect(again.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); console.log(`  proved again in ${Math.round(cpu() - t1)} ms, ${again.length} checks`);
      // Ten times the push is more than it was made for.
      const more = { ...a, cases: a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ ...o, f: mul(o.f, 40), m: mul(o.m, 40) })) })) }; expect(sheet.prove!(m, more, shop, g).some((f) => !f.ok)).toBe(true);
    }
  }, LONG);
  it("stands a load on upright sides with nothing under the floor, and turns the part down once something new is in the way", () => {
    for (const [name, shop] of [["by hand", HAND], ["laser", LASER]] as const) {
      const a = table(), t0 = cpu(), m = bid(a, shop), ms = cpu() - t0, l = panels(m), o = other(m, a, shop, drawing(l[0]).t > 5 ? 3 : 1.5); sound(m, a, shop); console.log(`table, ${name}: ${told(m)}, ${Math.round(ms)} ms, ${l.length} pieces. It says ${hardest(m).value} of ${hardest(m).limit} MPa. On ${o.cubes} cubes of ${o.cell.toFixed(2)} mm: ${o.mpa.toFixed(2)} MPa, ${(100 * o.share).toFixed(0)}% of what it may bear there`); expect(ms).toBeLessThan(SOON);
      // The top lies flat, and something under it stands up on its edge.
      const flat1 = (p: Piece) => Math.abs(p.pose.turn[8]) > 0.99; expect(l.some(flat1)).toBe(true); expect(l.some((p) => !flat1(p))).toBe(true);
      // A peg's put just where one of the joints' own bought parts is, clear of what the part has to hold. Now it can't be made like this any more.
      const mine = new Set(m.joins.flatMap((j) => j.parts)), q = m.pieces.find((p) => p.how === "buy" && mine.has(p.id)); if (!q) continue; const { min, max } = q.bits.map((b) => solid(b.s, q.pose)).reduce((x, y) => x.add(y)).boundingBox(), at = [0, 1, 2].map((k) => (min[k] + max[k]) / 2) as Vec, size = [0, 1, 2].map((k) => Math.max(2, max[k] - min[k])) as Vec;
      const said = sheet.prove!(m, { ...a, keep: [...a.keep, { s: { k: "box", size }, pose: { at, turn: SQUARE }, says: "A new peg" }] }, shop, g).filter((f) => !f.ok).map((f) => f.says); expect(said.join(" ")).toMatch(/new peg/i); console.log(`  with something new where ${q.name} goes: ${said[0]}`);
    }
  }, LONG);
  it("fills loops that overlap, whichever way round they run", () => { const k = new Ink(g.k), a: V2[] = [[0, 0], [10, 0], [10, 10], [0, 10]], b: V2[] = [[5, 0], [15, 0], [15, 10], [5, 10]]; try { for (const l of [[a, b], [a, [...b].reverse()], [[...a].reverse(), b]]) expect(k.fill(l).area()).toBeCloseTo(150, 6); } finally { k.free(); } });
  it("shares a push out between a board's feet, and won't take loose boards", () => {
    const stuff = { e: 8, nu: 0.3, rho: 600 }, board = (z: number): Pane => ({ at: [-100, -100, z], u: [1, 0, 0], v: [0, 1, 0], size: [200, 200], t: 10, stuff }), feet: PanesAsk["feet"] = ([[-90, -90], [90, -90], [90, 90], [-90, 90]] as V2[]).map(([x, y]) => ({ spot: { on: 0, at: [x, y, -5], r: 6 }, mu: 0.4 })), q: PanesAsk = { panes: [board(0)], links: [], feet, spots: [], cell: 20, cases: [{ on: [{ spot: { on: 0, at: [0, 0, 5], r: 10 }, f: [0, 0, -40], m: O }], g: [0, 0, -9.81], spin: O }] };
    const c = panes(g.e, q), each = (40 + 0.2 * 0.2 * 0.01 * 600 * 9.81) / 4; for (const f of c.cases[0].feet) expect(f[2]).toBeCloseTo(each, 3); expect(c.kg).toBeCloseTo(0.24, 6); expect(() => panes(g.e, { ...q, panes: [board(0), board(60)] })).toThrow();
    // Held to each other by a screw in the middle that gives next to nothing, the top one passes on all of its push and its own weight.
    const screw: Link = { a: 0, b: 1, at: [0, 0, 30], x: [1, 0, 0], z: [0, 0, 1], long: 20, slide: 1e7, pull: 1e7, turn: [1e4, 1e4, 1e4] }, two = panes(g.e, { ...q, panes: [board(0), board(60)], links: [screw], cases: [{ on: [{ spot: { on: 1, at: [0, 0, 65], r: 10 }, f: [0, 0, -40], m: O }], g: [0, 0, -9.81], spin: O }] }); expect(two.cases[0].links[0][2]).toBeCloseTo(-(40 + 0.24 * 9.81), 2);
  });
});

describe("ten questions nobody picked", () => {
  /** The same numbers every time, but nobody chose them. */
  let n = 1; const next = () => (n = (n * 48271) % 2147483647) / 2147483647, between = (a: number, b: number) => a + (b - a) * next();
  /** Bolts in one flat face. Something pushes on the first, and the others hold on. */
  const plate = (i: number): Ask => { const w = between(90, 170), h = between(50, 130), at: V2[] = []; for (let go = 0; go < 400 && at.length < 3 + (i % 2); go++) { const p: V2 = [between(0, w), between(0, h)]; if (at.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 38)) at.push(p); } const l = at.map(([x, z], k) => hold(`part ${k + 1}`, "holes", one("M4", 4), [x, 0, z], [0, 1, 0])), F = between(8, 22), way = between(0, 6.28), aside = i % 3 === 2 ? between(-3, 3) : 0; return ask(`q${i}`, "Plate", l, [moment(l, "It's pushed one way", [{ hold: 0, f: [F * Math.cos(way), aside, F * Math.sin(way)] }], l.map((_, k) => k).slice(1)), moment(l, "It's pushed the other way", [{ hold: 0, f: [-0.6 * F * Math.cos(way), 0, -0.6 * F * Math.sin(way)] }], l.map((_, k) => k).slice(1))], { gram: i % 2 ? 0.02 : 0.2 }); };
  /** Something heavy on a flat top, held up by screws in a wall. One flat panel can't do both. */
  const shelf = (i: number): Ask => { const reach = between(50, 110), half = between(25, 50), up = between(60, 110), F = between(10, 40), l = [hold("wall", "holes", { spots: [[-half, -20], [half, -20], [half, 20], [-half, 20]], d: 4, deep: 8, thread: "M4", face: four(half + 15, 35) }, [0, 0, up], [-1, 0, 0]), hold("load", "holes", { spots: [[-15, -15], [15, 15]], d: 4, deep: 6, thread: "M4", face: four(25, 25) }, [reach, 0, up + 60], [0, 0, 1], [1, 0, 0])]; return ask(`q${i}`, "Shelf", l, [moment(l, "It's loaded", [{ hold: 1, f: [0, 0, -F] }], [0]), moment(l, "It's knocked", [{ hold: 1, f: [0, F / 4, -F] }], [0])], { gram: 0 }); };
  it("makes each one so that somebody else finds it strong enough, or says why not", () => {
    let made = 0; for (let i = 0; i < 10; i++) { n = 1 + 7919 * (i + 1); for (let k = 0; k < 5; k++) next(); const many = i % 3 === 1, a = many ? shelf(i) : plate(i), shop = i % 4 < 2 ? LASER : HAND, t0 = cpu(), q = sheet.guess(a, shop), t1 = cpu(), m = sheet.bid(a, shop, g), t2 = cpu(), name = `${i + 1}. ${a.name}, ${a.holds.length} places, ${shop === HAND ? "by hand" : "laser"}`;
      if (isNo(m)) { console.log(`${name}: no. ${m.no}`); expect(m.no).toMatch(/^[A-Z].*\.$/); continue; }
      const p = panels(m[0])[0], T = drawing(p).t, h = hardest(m[0]), o = other(m[0], a, shop, many ? Math.min(3, T / 2) : T > 5 ? T / 6 : 0.6); made++; sound(m[0], a, shop); expect(isNo(q)).toBe(false);
      console.log(`${name}: ${told(m[0])}, guessed at $${(q as { total: number }).total.toFixed(2)}, ${Math.round(t1 - t0)} and ${Math.round(t2 - t1)} ms. It says ${h.value} of ${h.limit} MPa. On ${o.cubes} cubes of ${o.cell.toFixed(2)} mm: ${o.mpa.toFixed(2)} MPa, ${(100 * o.share).toFixed(0)}% of what it may bear there`); expect(o.share, name).toBeLessThan(1.1); /* It's told to one decimal. */ expect(h.limit).toBeLessThanOrEqual(o.ok + 0.051); expect(t2 - t1).toBeLessThan(15_000);
    }
    expect(made).toBeGreaterThanOrEqual(7);
  }, LONG);
});

describe("the two kept questions", () => {
  it("answers each with a sound part, or with a plain no", () => {
    for (const a of JSON.parse(readFileSync(new URL("./coreAsks.json", import.meta.url), "utf8")) as Ask[]) for (const [name, shop] of [["by hand", HAND], ["laser", LASER]] as const) {
      const t0 = cpu(), q = sheet.guess(a, shop), t1 = cpu(), m = sheet.bid(a, shop, g), ms = cpu() - t1; if (isNo(m)) { console.log(`${a.name}, ${name}: no. ${m.no} ${m.would?.map((w) => w.says).join(" ") ?? ""} (${Math.round(ms)} ms)`); expect(m.no).toMatch(/^[A-Z].*\.$/); continue; }
      const again = sheet.prove!(m[0], a, shop, g); expect(m[0].proof.filter((f) => !f.ok)).toEqual([]); expect(again.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); console.log(`${a.name}, ${name}: ${told(m[0])}, guessed at $${(q as { total: number }).total.toFixed(2)} in ${Math.round(t1 - t0)} ms, ${Math.round(ms)} ms, ${again.length} checks passed twice`); expect(ms).toBeLessThan(SOON); if (shop === HAND) for (const p of panels(m[0])) expect(oblong(p) && !drawing(p).holes.length, p.name).toBe(true);
    }
  }, LONG);
  it("gives the same answer to the same question", () => { for (const [a, b, shop] of [[side(), side(), LASER], [rodded(), rodded(), HAND]] as const) expect(JSON.stringify(bid(b, shop))).toBe(JSON.stringify(bid(a, shop))); }, LONG);
});

// Everything below was asked afterwards by somebody who hadn't written it, to catch it out. Each of these went wrong once.
const pack = (thread: string, d: number, spots: V2[], face: V2[], deep = 8) => ({ spots, thread, d, deep, face }), OUT: Vec = [0, 1, 0], COPING: Workshop = { ...HAND, tools: [...HAND.tools, "copingsaw"] }, JIG: Workshop = { ...HAND, tools: [...HAND.tools, "jigsaw"] };
/** Screwed down at its foot, with something heavy on top and nothing else that touches it. */
const post = (f = 40, high = 250): Ask => { const l = [hold("base", "holes", pack("M4", 4, four(18, 10), four(26, 18)), [0, 0, 20], OUT), hold("load", "holes", pack("M4", 4, [[0, 0]], four(8, 8)), [0, 0, high], OUT)]; return ask("post", "Post", l, [moment(l, "It carries its load", [{ hold: 1, f: [0, 0, -f] }], [0])], { gram: 0.05 }); };
/** Longer than the laser's bed, with something leaning on its middle. */
const beam = (): Ask => { const L = 520, l = [hold("left", "holes", pack("M5", 5, [[0, 0]], four(10, 10), 10), [0, 0, 0], OUT), hold("right", "holes", pack("M5", 5, [[0, 0]], four(10, 10), 10), [L, 0, 0], OUT), hold("middle", "holes", pack("M4", 4, [[0, 0]], four(8, 8)), [L / 2, 0, 30], OUT)]; return ask("beam", "Beam", l, [moment(l, "Somebody leans on the middle", [{ hold: 2, f: [0, 0, -20] }], [0, 1])], { gram: 0.02 }); };
/** Something to look at in the middle, `back` mm behind the front at most, and a screw at each corner. */
const front = (back: number): Ask => { const l = [hold("screen", "window", { line: four(30, 18), for: "seen", back }, [0, 0, 0], OUT), ...([[-50, -32], [50, -32], [50, 32], [-50, 32]] as V2[]).map(([x, z], i) => hold(`post ${i + 1}`, "holes", pack("M3", 3, [[0, 0]], four(5, 5), 6), [x, 0, z], OUT))]; return ask("front", "Front", l, [moment(l, "Somebody pushes on a corner", [{ hold: 1, f: [0, -5, 0] }], [2, 3, 4]), moment(l, "It's twisted", [{ hold: 2, f: [5, 0, 0] }], [1, 3, 4])], { gram: 0.02 }); };
/** A lever on four screws that's pushed up, and then down. */
const lever = (f = 20): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(10, 18), four(18, 26)), [0, 0, 0], OUT), hold("tip", "holes", pack("M4", 4, [[0, 0]], four(8, 8)), [130, 0, 0], OUT)]; return ask("lever", "Lever", l, [moment(l, "It's pushed up", [{ hold: 1, f: [0, 0, f] }], [0]), moment(l, "It's pushed down", [{ hold: 1, f: [0, 0, -f] }], [0])], { gram: 0.02 }); };
/** Two ends to be joined, and a box right between them. */
const link = (): Ask => { const l = [hold("left", "holes", pack("M4", 4, [[0, -12], [0, 12]], four(10, 20)), [0, 0, 0], OUT), hold("right", "holes", pack("M4", 4, [[0, -12], [0, 12]], four(10, 20)), [200, 0, 0], OUT)]; return ask("link", "Link", l, [moment(l, "It's pulled", [{ hold: 1, f: [25, 0, 0] }], [0]), moment(l, "It's pushed down", [{ hold: 1, f: [0, 0, -25 / 3] }], [0])], { gram: 0.02, keep: [{ s: { k: "box", size: [70, 60, 70] }, pose: { at: [100, 0, 0], turn: SQUARE }, says: "A box in the middle" }] }); };
/** A bearing in a round seat, and a motor beside it. */
const pulley = (): Ask => { const l = [hold("bearing", "seat", { d: 22, long: 7, kept: false }, [0, 0, 0], OUT), hold("motor", "holes", pack("M3", 3, four(15.5, 15.5), four(21, 21), 5), [70, 0, 10], OUT)]; return ask("pulley", "Plate", l, [moment(l, "The belt pulls", [{ hold: 0, f: [30, 0, 0] }], [1]), moment(l, "It's knocked", [{ hold: 0, f: [0, 0, -15] }], [1])], { gram: 0.02 }); };
/** Something on top of four feet that stand this far out, pushed these ways. Its screws are this far from its middle. */
const tower = (high: number, x: number, y: number, r: number, ...pushes: Vec[]): Ask => { const l = [hold("load", "holes", pack("M4", 4, four(r, r), four(r + 10, r + 10)), [0, 0, high], [0, 0, 1], [1, 0, 0]), ...([[x, y], [x, -y], [-x, -y], [-x, y]] as V2[]).map(([a, b], i) => foot(`foot.${i + 1}`, [a, b, 0], [1, 0, 0], 5))]; return ask("tower", "Tower", l, pushes.map((f) => moment(l, f[0] || f[1] ? "Somebody leans on it" : "It carries its load", [{ hold: 0, f }], [], FLOOR([0, 0, high / 2]))), { gram: 0.02 }); };
/** How many times bigger its pushes could get before it goes over the line between two of its feet, by levers: what it weighs, times how far inside that line it does, against how far over it the pushes twist it. */
function topples(m: Made, a: Ask): number {
  const feet = m.feet!, all = m.pieces.map((p) => { const b = p.how === "sheet" ? body(p).boundingBox() : null; return { kg: p.kg, at: b ? b.min.map((v, k) => (v + b.max[k]) / 2) : p.pose.at }; }), kg = sum1(all.map((x) => x.kg)), mid = [0, 1].map((k) => sum1(all.map((x) => x.kg * x.at[k])) / kg); let least = Infinity;
  for (const p of feet) for (const q of feet) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) continue; const n = [(q[1] - p[1]) / L, (p[0] - q[0]) / L], out = (x: readonly number[]) => (x[0] - p[0]) * n[0] + (x[1] - p[1]) * n[1]; if (feet.some((x) => out(x) > 0.01)) continue; for (const c of a.cases) { const over = sum1(c.on.map((o) => { const h = a.holds[o.hold].at; return (h[2] - p[2]) * (o.f[0] * n[0] + o.f[1] * n[1]) - o.f[2] * out(h) + 1000 * (o.m[1] * n[0] - o.m[0] * n[1]); })); if (over > 1e-6) least = Math.min(least, (-out(mid) * kg * 9.81) / over); } }
  return least;
}

describe("what went wrong when somebody else asked", () => {
  it("cuts and drills with what it says it does, however many tools there are", () => {
    // This one is too long for the laser, so it's sawn. The laser can't do its holes either then.
    for (const [a, shop] of [[beam(), LASER], [lever(), LASER], [pulley(), LASER], [link(), LASER]] as const) { const m = bid(a, shop); sound(m, a, shop); console.log(`${a.name}: ${told(m)}, with ${m.tools!.map((t) => t.tool).join(", ")}`); }
  }, LONG);
  it("never covers an opening, and won't let one get too deep", () => {
    for (const back of [2, 3, 6]) for (const [name, shop] of [["by hand", HAND], ["coping saw", COPING], ["laser", LASER]] as const) {
      const a = front(back), q = sheet.bid(a, shop, g); if (isNo(q)) { console.log(`Front, ${back} mm deep, ${name}: no. ${q.no}`); expect(shop).toBe(HAND); continue; } const [m] = q, l = panels(m), hole = new g.k.m.CrossSection([four(29.9, 17.9)]).extrude(200, 0, 0, [1, 1], true).rotate([90, 0, 0]); sound(m, a, shop); console.log(`Front, ${back} mm deep, ${name}: ${told(m)}`); expect(sum1(l.map((p) => body(p).intersect(hole).volume())), `mm³ in front of the screen, ${name}`).toBeLessThan(1); expect(sum1(l.map((p) => drawing(p).t)), "mm of stuff in front of the screen").toBeLessThanOrEqual(back);
    }
    // Nothing there can take a push.
    const a = front(3), pressed = sheet.bid({ ...a, cases: [...a.cases, { ...a.cases[0], says: "Somebody presses it", on: [{ hold: 0, f: [0, -5, 0], m: O }] }] }, LASER, g); expect(isNo(pressed)).toBe(true); expect((pressed as No).no).toMatch(/opening/);
  }, LONG);
  it("tells how narrow it gets, screw holes, necks and all", () => {
    for (const [a, shop, name] of [[pulley(), LASER, "laser"], [lever(), JIG, "jigsaw"], [lever(), LASER, "laser"], [post(), COPING, "coping saw"]] as const) { const m = bid({ ...a, gram: 1 }, shop), f = m.proof.find((x) => /-narrow$/.test(x.id))!, real = Math.min(...panels(m).map((p) => pinch(p))); sound(m, a, shop); console.log(`${a.name}, ${name}: ${told(m)}. It says ${f.value} mm, and it is ${real.toFixed(2)}`); expect(f.value).toBeLessThan(real + 0.3); }
  }, LONG);
  it("draws a strip a little wider than the tool needs, so nothing gets turned down for a hair", () => { const a = link(), m = bid(a, JIG); sound(m, a, JIG); console.log(`Link, jigsaw: ${told(m)}`); }, LONG);
  it("looks again when a screw is swapped, or the floor is turned over", () => {
    const a = lever(), m = bid(a, HAND), b: Ask = { ...a, holds: a.holds.map((h, i) => (i ? { ...h, is: pack("M3", 3, [[0, 0]], four(8, 8)) } : h)) }, q = bid(b, HAND), fresh = bid({ ...b, cases: [...b.cases] }, HAND); expect(q.cost.total).toBeCloseTo(fresh.cost.total, 6); expect(JSON.stringify(q)).toBe(JSON.stringify(fresh)); expect(JSON.stringify(q)).not.toBe(JSON.stringify(m)); expect(q.grips[1].says).toMatch(/M3/);
  }, LONG);
  it("draws the same web out of a sheet, whichever sheet it tried before", () => {
    const a = { ...lever(), gram: 1 }, one = got(flat(a, LASER, g, pickOf(LASER, "ply", 4, 1))), spend = { work: 160000 }; flat(a, LASER, g, pickOf(LASER, "ply", 3, 1), spend); const two = got(flat(a, LASER, g, pickOf(LASER, "ply", 4, 1), spend)); console.log(`alone ${told(one)}. After a thinner sheet: ${told(two)}`); expect(grams(panels(two))).toBeLessThan(1.02 * grams(panels(one)));
  }, LONG);
  it("stands up under a weight that nothing else holds", () => {
    for (const [a, name, shop] of [[post(), "by hand", HAND], [post(), "laser", LASER], [post(15), "laser", LASER], [bracket(), "laser", LASER]] as const) { const m = bid(a, shop), s = bows(m, a, shop, 0), f = m.proof.find((x) => /-bow$/.test(x.id))!; sound(m, a, shop); console.log(`${a.name}, ${name}: ${told(m)}. It says ${f.value} times. Kept still everywhere ${s.all.toFixed(2)}, only at its foot ${s.alone.toFixed(2)}`); expect(s.alone).toBeGreaterThan(1.9); expect(s.all).toBeGreaterThan(1.9); expect(f.value).toBeLessThan(1.1 * Math.min(s.alone, s.all) + 0.05); }
    // By Euler's sum for a post that only its foot holds: π²EI / 4L², with L from the middle of its foot to its load.
    const m = bid(post(), HAND), [p] = panels(m), b = drawing(p), T = sum1(panels(m).map((x) => drawing(x).t)), stiff = bears(p.stuff!, { warm: 30 }).e * 1000, narrow = Math.min(wide(b.line, 0), wide(b.line, 1)), F = (Math.PI ** 2 * stiff * narrow * T ** 3) / 12 / (4 * 230 ** 2); console.log(`By hand, ${narrow.toFixed(0)} by ${T} mm of ${p.stuff} takes ${F.toFixed(0)} N`); expect(F).toBeGreaterThan(1.9 * 40);
  }, LONG);
  it("won't have what tips over, and says so", () => {
    // 6 N at 260 mm is 1.56 N·m. Half a kilo with its feet 30 mm out holds against 0.15.
    for (const shop of [HAND, LASER]) { const q = sheet.bid(tower(260, 30, 30, 20, [6, 0, -5]), shop, g); expect(isNo(q)).toBe(true); console.log(`Tower: no. ${(q as No).no}`); expect((q as No).no).toMatch(/go over|tip/); }
  }, LONG);
  it("puts its feet further apart where it may, and stays up when it's pushed", () => {
    const near = tower(260, 30, 30, 20, [1.5, 0, -5]), a: Ask = { ...near, holds: near.holds.map((h) => (h.kind === "foot" ? { ...h, roam: { x: [-70, 70], y: [-70, 70] } } : h)) };
    for (const [q, shop, name] of [[a, HAND, "by hand"], [a, LASER, "laser"]] as const) { const m = bid(q, shop), v = topples(m, q), f = m.proof.find((x) => /-tips$/.test(x.id))!; sound(m, q, shop); console.log(`Tower, ${name}: ${told(m)}. Its feet are at ${m.feet!.map((p) => p.map(Math.round).join()).join(" ")}, and it goes over at ${v.toFixed(2)} times its push; it says ${f.value}`); expect(v).toBeGreaterThan(1.24); expect(f.value).toBeGreaterThanOrEqual(0.95 * Math.min(1, 1.25 / v)); expect(f.value).toBeLessThanOrEqual(1); }
    // Pushed harder afterwards, the same stand has to say that it would go over.
    const m = bid(a, HAND), hard = sheet.prove!(m, { ...a, cases: a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ ...o, f: [4 * o.f[0], o.f[1], o.f[2]] as Vec })) })) }, HAND, g).filter((x) => !x.ok); console.log(`Four times as hard: ${hard.map((x) => x.says).join(" ")}`); expect(hard.some((x) => /-tips$/.test(x.id))).toBe(true);
    // Where they may not move, it's heavy enough or there's no part.
    const fixed = sheet.bid(near, HAND, g); console.log(isNo(fixed) ? `Kept close: no. ${fixed.no}` : `Kept close: ${told(fixed[0])}, ${topples(fixed[0], near).toFixed(2)} times`); if (!isNo(fixed)) expect(topples(fixed[0], near)).toBeGreaterThan(1.24); else expect(fixed.no).toMatch(/go over/);
  }, LONG);
  it("won't have a tall stand that leans over sideways, all of it at once", () => {
    // The sum itself: a strip that's held at its foot gives way at π²EI / 4L².
    const [w, h, t, e] = [30, 300, 3, 6], strip: Pane = { at: [-w / 2, 0, 0], u: [1, 0, 0], v: [0, 0, 1], size: [w, h], t, stuff: { e, nu: 0.3, rho: 600 } }, r = panes(g.e, { panes: [strip], links: [], feet: [], spots: [], cell: 10, base: { on: 0, at: [0, 0, 0], r: w / 2 }, cases: [{ on: [{ spot: { on: 0, at: [0, 0, h], r: w / 2 }, f: [0, 0, -4], m: O }], g: O, spin: O }] }).cases[0], euler = (Math.PI ** 2 * e * 1000 * w * t ** 3) / 12 / (4 * h ** 2) / 4; console.log(`A strip with 4 N on top gives way at ${r.leans.toFixed(2)} times that, and by hand at ${euler.toFixed(2)}`); expect(Math.abs(r.leans / euler - 1)).toBeLessThan(0.08);
    // Three panels held up by nothing but their feet, with corner braces between them, stood only 1.5 times this load. Welded together they'd stand more, so the cubes have to say at least as much as the part does.
    const a = tower(420, 90, 70, 25, [0, 0, -20], [1, 1, -20]); const m = bid(a, HAND), f = m.proof.find((x) => /-lean$/.test(x.id))!, q = lump(m, a, HAND, drawing(panels(m)[0]).t), alone = q.f.bow(a.cases[0], "feet"); q.f.free(); sound(m, a, HAND); console.log(`Tall tower: ${told(m)}. It says ${f.value} times, and in cubes, welded, it's ${alone.toFixed(2)}`); expect(f.value).toBeGreaterThanOrEqual(2); expect(alone).toBeGreaterThan(0.95 * Math.min(f.value, 90));
  }, LONG);
  it("makes with more tools whatever it makes with fewer", () => {
    const a = tower(320, 90, 70, 25, [0, 0, -60], [4, 3, -60]), few = bid(a, HAND), t0 = cpu(), more = bid(a, LASER), ms = cpu() - t0; sound(few, a, HAND); sound(more, a, LASER); console.log(`Tower by hand: ${told(few)}. With a laser as well: ${told(more)}, ${Math.round(ms)} ms`); expect(ms).toBeLessThan(SOON); expect(more.cost.total).toBeLessThan(1.1 * few.cost.total);
  }, LONG);
});
