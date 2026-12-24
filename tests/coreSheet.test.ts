// What the flat way hands back, held to what anybody can check: that it holds when somebody else cuts it into cubes, that the tools can cut every line of it, that a hand saw only ever gets rectangles, that loose boards are turned down, and that the same question always gets the same answer.
import { readFileSync } from "node:fs";
import type { CrossSection, Manifold } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { share } from "../src/bench/core/cases";
import { carry, faceAt } from "../src/bench/core/pads";
import { bears, cuts, stock } from "../src/bench/core/shop";
import { isNo, type Ask, type Case, type Cut, type Gear, type Hold, type Made, type No, type Piece, type Pose, type Workshop } from "../src/bench/core/types";
import { areaOf, flat, Ink, linedOf, picks, stuffOf, WORK, type Pick } from "../src/bench/core/ways/flat";
import { planned } from "../src/bench/core/ways/panels";
import { sheet } from "../src/bench/core/ways/sheet";
import { eulerOf } from "../src/bench/machine/limbs";
import { plate, put, solidOf, type Solid, type V2 } from "../src/bench/machine/solid";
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
/** A plain board with one corner at nought. */
const oblongOf = (w: number, h: number): V2[] => [[0, 0], [w, 0], [w, h], [0, h]];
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
/** The solver numbers its points row after row, with nothing between the last row of one layer and the first row of the next. So a thin panel that fills its box from front to back looks endlessly thick to it, and reads up to 1.75 times too gentle: 7.5 MPa standing up, and 13.1 lying down, for the same panel and the same push. Six crumbs of a twentieth of a millimetre, a little way off, make that box bigger, and it drops them again. */
function roomy(at0: ArrayLike<number>, tri0: ArrayLike<number>, off: number): { at: number[]; tri: number[] } {
  const at = Array.from(at0), tri = Array.from(tri0), lo = [0, 1, 2].map((k) => at.reduce((m, v, i) => (i % 3 === k ? Math.min(m, v) : m), Infinity)), hi = [0, 1, 2].map((k) => at.reduce((m, v, i) => (i % 3 === k ? Math.max(m, v) : m), -Infinity));
  for (let k = 0; k < 3; k++) for (const end of [lo[k] - off, hi[k] + off]) { const m = [0, 1, 2].map((d) => (d === k ? end : (lo[d] + hi[d]) / 2)), n = at.length / 3; for (const c of [O, [0.05, 0, 0], [0, 0.05, 0], [0, 0, 0.05]]) at.push(m[0] + c[0], m[1] + c[1], m[2] + c[2]); tri.push(n, n + 2, n + 1, n, n + 1, n + 3, n, n + 3, n + 2, n + 1, n + 2, n + 3); }
  return { at, tri };
}
/** The same part tried by somebody else: all of it as one lump, in cubes of another size, in the design's own directions, with each thing pressing where its own rule says it does. In a single sheet the grain runs along the drawing, and it bears less the other way. */
function lump(m: Made, a: Ask, shop: Workshop, cell: number) {
  const l = panels(m), [p] = l, stuff = p.stuff!, layers = Math.max(1, ...m.joins.filter((j) => /-layers$/.test(j.id)).map((j) => j.holds.length)), T = drawing(p).t * layers, q = l.map(body).reduce((x, y) => x.add(y)).getMesh(), b = bears(stuff, { warm: a.warm, wet: a.wet }), days = bears(stuff, { warm: a.warm, wet: a.wet, long: true }), weak = bears(stuff, { warm: a.warm, wet: a.wet, across: true }).ok / b.ok, r = p.pose.turn;
  /* There's nothing solid at an opening. */ const full = a.holds.flatMap((h, i) => (h.kind === "window" ? [] : [i])), cases = a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ ...o, hold: full.indexOf(o.hold) })) }));
  const holds = full.map((i): FeelHold => { const h = a.holds[i], s = got(carry(a, i, stuff, shop, "sheet", { thick: T })).find((x) => x.grip.how === m.grips[i].how && x.grip.says === m.grips[i].says)!; /* What's screwed on holds all of the thickness, so where it's kept still is the middle of that. Kept still at the face at both ends, a strip couldn't tilt there without getting shorter, and it would seem to stand two and a half times what Euler says. */ const through = s.holes.length > 0, at = h.kind === "foot" ? h.at : through ? add(faceAt(s, T), mul(s.out, -T / 2)) : faceAt(s, T); return { at, out: s.out, up: s.up, line: s.line, deep: through ? T / 2 : Math.min(1, T), about: s.from, ...(h.kind === "foot" ? { foot: (h.is as { mu: number }).mu } : {}) }; });
  return { f: feel(g.e, { solid: roomy(q.vertProperties, q.triVerts, 3 * cell), cell, stuff: { e: b.e, nu: b.nu, rho: b.rho, ok: b.ok, long: days.ok, ...(l.length === 1 && weak < 1 ? { across: weak, up: [r[1], r[4], r[7]] as Vec } : {}) }, holds }), days: days.ok, ok: b.ok, T, cases };
}
function other(m: Made, a: Ask, shop: Workshop, cell: number) { const { f, days, ok, cases } = lump(m, a, shop, cell); try { const w = f.worst(cases)[0]; return { mpa: w.mpa, share: w.share, cubes: f.cubes, cell: f.cell, bow: f.bow(w.case), ok: w.case.long ? days : ok }; } finally { f.free(); } }
/** How many times its load it stands before it bows out sideways, in cubes half as big as it's thick: with every place on it kept where it is, and with only hold `by`, or its feet. A weight on top of a post goes wherever the top goes, and then by Euler's sum the post gives way at a quarter of the push. */
function bows(m: Made, a: Ask, shop: Workshop, by: number | "feet"): { all: number; alone: number } { const { f } = lump(m, a, shop, drawing(panels(m)[0]).t / 2); try { return { all: Math.min(...a.cases.map((c) => f.bow(c))), alone: Math.min(...a.cases.map((c) => f.bow(c, by))) }; } finally { f.free(); } }

describe("one flat panel", () => {
  it("makes a web of an L bracket that works no harder than it may, and won't make one that swings out sideways", () => {
    const whole = 80 * 320, a = bracket(), t0 = cpu(), m = got(flat(a, LASER, g, pickOf(LASER, "ply", 3, 1))), ms = cpu() - t0, part = grams(panels(m)) / (whole * 3 * bears("ply").rho * 1e-6), o = other(m, a, LASER, 0.6), h = hardest(m), { alone } = bows(m, a, LASER, 0); sound(m, a, LASER);
    console.log(`bracket in 3 mm birch: ${told(m)}, ${(100 * part).toFixed(1)}% of the L, ${Math.round(ms)} ms. It says ${h.value} of ${h.limit} MPa. On ${o.cubes} cubes of ${o.cell.toFixed(2)} mm: ${o.mpa.toFixed(1)} MPa, and it bows out at ${o.bow.toFixed(2)} times its load, or ${alone.toFixed(2)} with nothing but its wall plate to hold it`);
    expect(part).toBeLessThan(0.42); expect(h.limit).toBeLessThanOrEqual(o.ok + 0.051); expect(o.share).toBeLessThan(1.1); expect(alone).toBeGreaterThan(1.95); expect(o.bow).toBeGreaterThan(alone);
    /* Nobody here sells 2 mm birch. It's tried all the same, at the price of 3 mm, and there's no web to be had. Nothing keeps the hook from swinging out sideways but the bracket. Its upright arm is a strip bent edgeways by the weight times how far out it hangs, and by the book that gives way at pi/2 times root(EI GJ) over its length: 2.3 times this load with all of its 80 mm there, and half of that with half the stuff. */
    const { e, nu } = bears("ply"), limp = (w: number, t: number) => ((Math.PI / 2) * Math.sqrt(((e * 1e3 * w * t ** 3) / 12) * (((e * 1e3) / 2 / (1 + nu)) * ((w * t ** 3) / 3)))) / (183 - 40) / (18 * (192 - 40)), thin = flat(a, LASER, g, pickOf(LASER, "ply", 2, 1, 3)); console.log(`bracket in 2 mm birch: ${isNo(thin) ? `no. ${thin.no}` : told(thin)} By the book its upright arm gives way at ${limp(80, 2).toFixed(2)} times its load, and at ${limp(40, 2).toFixed(2)} with half the stuff. In 3 mm: ${limp(80, 3).toFixed(1)} and ${limp(27, 3).toFixed(1)}`);
    expect(limp(80, 2)).toBeLessThan(2.6); expect(limp(40, 2)).toBeLessThan(1.3); if (isNo(thin)) expect(thin.no).toMatch(/bow out sideways/); else expect(grams(panels(thin))).toBeGreaterThan(0.85 * whole * 2 * bears("ply").rho * 1e-6);
  }, LONG);
  it("turns a stand's side down in one 3 mm layer, and makes it in two for under 100 g", () => {
    // One layer bows out before it carries twice the push, even with nothing cut away: all 370 by 295 mm of it, on cubes of its own.
    const a = side(), one = pickOf(LASER, "laserply", 3, 1), said = flat(a, LASER, g, one), { e, nu, rho, ok, long } = stuffOf(a, one, linedOf([oblongOf(370, 295)])), q = solid(plate(oblongOf(370, 295), 3), { at: O, turn: SQUARE }).getMesh(), hub: FeelHold = { at: [185, 285, 1.5], out: [0, 0, 1], up: [0, 1, 0], line: four(8, 8), deep: 1.5 }, board = feel(g.e, { solid: { at: q.vertProperties, tri: q.triVerts }, cell: 1.5, stuff: { e, nu, rho, ok, long }, holds: [hub, ...[10, 360].map((x): FeelHold => ({ at: [x, 0, 1.5], out: [0, -1, 0], up: [1, 0, 0], line: four(3, 1.5), deep: 1, foot: 0.4 }))] }), stands = board.bow({ ...a.cases[0], on: [{ hold: 0, f: [35, -36, 0], m: O }], own: { g: [0, -9.81, 0], spin: O, spinup: O, about: [185, 100, 0] } }); board.free();
    console.log(`side, one layer: ${isNo(said) ? `no. ${said.no}` : told(said)} The whole board stands ${stands.toFixed(2)} times its load`); expect(stands).toBeLessThan(2); expect(isNo(said)).toBe(true); expect((said as No).no).toMatch(/bow out sideways/);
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
const front = (back: number, push = 5): Ask => { const l = [hold("screen", "window", { line: four(30, 18), for: "seen", back }, [0, 0, 0], OUT), ...([[-50, -32], [50, -32], [50, 32], [-50, 32]] as V2[]).map(([x, z], i) => hold(`post ${i + 1}`, "holes", pack("M3", 3, [[0, 0]], four(5, 5), 6), [x, 0, z], OUT))]; return ask("front", "Front", l, [moment(l, "Somebody pushes on a corner", [{ hold: 1, f: [0, -push, 0] }], [2, 3, 4]), moment(l, "It's twisted", [{ hold: 2, f: [push, 0, 0] }], [1, 3, 4])], { gram: 0.02 }); };
/** A lever on four screws that's pushed up, and then down. */
const lever = (f = 20): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(10, 18), four(18, 26)), [0, 0, 0], OUT), hold("tip", "holes", pack("M4", 4, [[0, 0]], four(8, 8)), [130, 0, 0], OUT)]; return ask("lever", "Lever", l, [moment(l, "It's pushed up", [{ hold: 1, f: [0, 0, f] }], [0]), moment(l, "It's pushed down", [{ hold: 1, f: [0, 0, -f] }], [0])], { gram: 0.02 }); };
/** Two ends to be joined, and a box right between them. */
const link = (): Ask => { const l = [hold("left", "holes", pack("M4", 4, [[0, -12], [0, 12]], four(10, 20)), [0, 0, 0], OUT), hold("right", "holes", pack("M4", 4, [[0, -12], [0, 12]], four(10, 20)), [200, 0, 0], OUT)]; return ask("link", "Link", l, [moment(l, "It's pulled", [{ hold: 1, f: [25, 0, 0] }], [0]), moment(l, "It's pushed down", [{ hold: 1, f: [0, 0, -25 / 3] }], [0])], { gram: 0.02, keep: [{ s: { k: "box", size: [70, 60, 70] }, pose: { at: [100, 0, 0], turn: SQUARE }, says: "A box in the middle" }] }); };
/** A bearing in a round seat, and a motor beside it. */
const pulley = (): Ask => { const l = [hold("bearing", "seat", { d: 22, long: 7, kept: false }, [0, 0, 0], OUT), hold("motor", "holes", pack("M3", 3, four(15.5, 15.5), four(21, 21), 5), [70, 0, 10], OUT)]; return ask("pulley", "Plate", l, [moment(l, "The belt pulls", [{ hold: 0, f: [30, 0, 0] }], [1]), moment(l, "It's knocked", [{ hold: 0, f: [0, 0, -15] }], [1])], { gram: 0.02 }); };
/** Something on top of four feet that stand this far out, pushed these ways. Its screws are this far from its middle. */
const tower = (high: number, x: number, y: number, r: number, ...pushes: Vec[]): Ask => { const l = [hold("load", "holes", pack("M4", 4, four(r, r), four(r + 10, r + 10)), [0, 0, high], [0, 0, 1], [1, 0, 0]), ...([[x, y], [x, -y], [-x, -y], [-x, y]] as V2[]).map(([a, b], i) => foot(`foot.${i + 1}`, [a, b, 0], [1, 0, 0], 5))]; return ask("tower", "Tower", l, pushes.map((f) => moment(l, f[0] || f[1] ? "Somebody leans on it" : "It carries its load", [{ hold: 0, f }], [], FLOOR([0, 0, high / 2]))), { gram: 0.02 }); };
/** A wide top on four feet a long way apart, with most of its load straight down on it. */
const trestle = (): Ask => { const l = [hold("load", "holes", pack("M5", 5, four(40, 40), four(50, 50), 10), [0, 0, 420], [0, 0, 1], [1, 0, 0]), ...([[-210, -110], [210, -110], [210, 110], [-210, 110]] as V2[]).map(([x, y], i) => foot(`foot.${i + 1}`, [x, y, 0], [1, 0, 0], 8))], on = (says: string, f: Vec, more: Partial<Case> = {}) => moment(l, says, [{ hold: 0, f }], [], { ...FLOOR([0, 0, 200]), ...more }); return ask("trestle", "Trestle", l, [on("It carries its load", [0, 0, -60], { from: "always" }), on("Somebody leans on it", [10, 7.5, -60])], { gram: 0.02 }); };
/** Held at the top in the middle, with its load out to one side, and it has to look the same in a mirror. */
const yoke = (more: Partial<Ask> = {}): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(14, 14), four(21, 21)), [0, 0, 120], OUT), hold("hook", "holes", pack("M4", 4, [[0, 0]], four(7, 7)), [70, 0, 10], OUT)]; return ask("yoke", "Yoke", l, [moment(l, "It carries its load", [{ hold: 1, f: [0, 0, -14] }], [0])], { gram: 0.02, mirror: { at: O, out: [1, 0, 0] }, ...more }); };
/** An arm that has to go round a box three millimetres from what holds it. */
const arm = (): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(14, 14), four(21, 21)), O, OUT), hold("far", "holes", pack("M4", 4, [[0, 0]], four(7, 7)), [160, 0, 0], OUT)]; return ask("arm", "Arm", l, [moment(l, "It carries its load", [{ hold: 1, f: [0, 0, -20] }], [0])], { gram: 0.02, keep: [{ s: { k: "box", size: [60, 30, 44] }, pose: { at: [54, 0, 0], turn: SQUARE }, says: "The box by the wall plate" }] }); };
/** A bearing held off to the side of the plate that carries it. */
const crank = (): Ask => { const l = [hold("bearing", "seat", { d: 22, long: 7, kept: false }, [80, 0, 70], [1, 0, 0]), hold("wall", "holes", pack("M5", 5, four(30, 30), four(38, 38), 10), O, [0, 0, -1], [1, 0, 0])]; return ask("crank", "Bearing arm", l, [moment(l, "The belt pulls", [{ hold: 0, f: [0, 30, 0] }], [1]), moment(l, "It pushes up", [{ hold: 0, f: [0, 0, 30] }], [1])], { gram: 0.02 }); };
/** Two bearings that face each other over the plate that carries them, with a wall half a millimetre past each. */
const between = (under: number): Ask => { const l = [...[-1, 1].map((s) => hold(s < 0 ? "left" : "right", "seat", { d: 22, long: 7, kept: false }, [60 * s, 0, 60], [s, 0, 0])), hold("base", "holes", pack("M5", 5, four(35, 25), four(43, 33), 10), O, [0, 0, -1], [1, 0, 0])]; return ask("between", "Yoke", l, [moment(l, "The belt pulls", [{ hold: 0, f: [0, 25, 0] }, { hold: 1, f: [0, 25, 0] }], [2]), moment(l, "It's pulled one side only", [{ hold: 0, f: [0, 0, 25] }], [2])], { gram: 0.02, within: { lo: [-60.5, -48, -under], hi: [60.5, 48, 85] } }); };
/** Three planes that meet in a corner where a box sits, in a room that's hardly bigger. */
const corner = (): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(15, 15), four(22, 22)), [0, 0, 60], [-1, 0, 0]), hold("deck", "holes", pack("M4", 4, [[-15, 0], [15, 0]], four(24, 12)), [95, 0, 120], [0, 0, 1], [1, 0, 0]), hold("side", "holes", pack("M3", 3, [[0, -12], [0, 12]], four(10, 20), 6), [70, 60, 60], [0, 1, 0])]; return ask("corner", "Corner", l, [moment(l, "It carries the deck", [{ hold: 1, f: [0, 0, -12] }], [0]), moment(l, "The side is pulled", [{ hold: 2, f: [0, 6, 0] }], [0])], { gram: 0.02, keep: [{ s: { k: "box", size: [40, 60, 40] }, pose: { at: [32, 0, 88], turn: SQUARE }, says: "The box in the corner" }], within: { lo: [-0.5, -30, 30], hi: [125, 60.5, 120.5] } }); };
/** An arm from a wall plate, with a cupboard this far behind the plate's face, or a room that ends there. */
const backed = (gap: number, room = false): Ask => { const l = [hold("wall", "holes", pack("M4", 4, four(15, 15), four(22, 22)), O, OUT), hold("load", "holes", one("M4", 4), [110, 0, 0], OUT)]; return ask("backed", "Arm", l, [moment(l, "It carries its load", [{ hold: 1, f: [0, 0, -12] }], [0])], { gram: 0.02, ...(room ? { within: { lo: [-40, -gap, -60], hi: [140, 20, 60] } } : { keep: [{ s: { k: "box", size: [60, 40, 60] }, pose: { at: [0, -gap - 20, 0], turn: SQUARE }, says: "The cupboard" }] }) }); };
/** Two things side by side on one panel, with the nearest of their screws this far apart. With `shelf` there's something on top as well, so it takes two panels. */
const packed = (gap: number, shelf = false): Ask => { const l = [hold("wall", "holes", pack("M3", 3, four(15, 15), four(22, 22)), O, OUT), hold("lamp", "holes", pack("M3", 3, four(8, 15), four(13, 22)), [23 + gap, 0, 0], OUT), ...(shelf ? [hold("load", "holes", pack("M4", 4, four(15, 15), four(22, 22)), [20, -70, 45], [0, 0, 1], [1, 0, 0])] : [])]; return ask("packed", "Plate", l, [moment(l, "It carries its load", [{ hold: l.length - 1, f: [0, 0, -12] }], [0])], { gram: 0.02 }); };
/** A lamp on one flat panel, on two feet that may go this much further apart, pushed along the panel. */
const lamp = (roam: number): Ask => { const l = [hold("lamp", "holes", pack("M3", 3, four(12, 12), four(18, 18), 6), [0, 0, 180], OUT), ...[-30, 30].map((x, i): Hold => ({ ...foot(`foot.${i + 1}`, [x, 0, 0], [1, 0, 0], 4), is: { r: 4, mu: 0.6 }, ...(roam ? { roam: { x: [-roam, roam] } } : {}) }))]; return ask("lamp", "Lamp stand", l, [moment(l, "It carries the lamp", [{ hold: 0, f: [0, 0, -8] }], [], { ...FLOOR([0, 0, 90]), from: "always" }), moment(l, "Somebody pushes it along", [{ hold: 0, f: [4, 0, -8] }], [], FLOOR([0, 0, 90]))], { gram: 0.02 }); };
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
    // A name's own capitals stay as they are. It used to be cut with "the cO₂ laser cutter".
    const co2: Workshop = { ...HAND, tools: [...HAND.tools, "co2laser"] }, m = bid(lever(), co2); sound(m, lever(), co2); console.log(`Lever, CO₂ laser: ${told(m)}`); expect(m.says).toContain("CO₂ laser cutter");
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
  it("looks once more, on finer cubes, before it turns down what came nearest", () => {
    // Cubes as big as the sheet is thick get a quarter on top, for what they may miss. That quarter alone put the best of these a tenth over its limit, so there was no panel to be had. Nothing thicker goes in front of this opening.
    const a = front(2, 8), m = bid(a, LASER), s = hardest(m), o = other(m, a, LASER, 0.5); console.log(`8 N on a corner of a thin front: ${told(m)}. It says ${s.value} of ${s.limit} MPa. On ${o.cubes} cubes of ${o.cell.toFixed(2)} mm: ${o.mpa.toFixed(1)} MPa, and it bows out at ${o.bow.toFixed(1)} times its load`); sound(m, a, LASER); expect(o.share).toBeLessThan(1.03); expect(o.bow).toBeGreaterThan(2); expect(m.proof.some((f) => /-bow$/.test(f.id))).toBe(true);
    /* And what's really too much is still turned down. */ const no1 = sheet.bid(front(2, 11), LASER, g); expect(isNo(no1)).toBe(true); console.log(`11 N: ${(no1 as No).no}`); expect((no1 as No).no).toMatch(/times what it may bear/);
  }, LONG);
  it("names the stuff that won't last where it's going, and what would", () => {
    // It used to say "Birch plywood may not carry anything" of a part made of MDF, and nothing about steel.
    const m = bid(lever(), LASER), stuff = m.pieces.find((p) => p.how === "sheet")!.stuff, wet = sheet.prove!(m, { ...lever(), wet: true }, LASER, g).filter((f) => !f.ok).map((f) => f.says); expect(stuff).toBe("mdf"); expect(wet).toEqual(["MDF may not carry anything in the wet."]);
    const hot = { ...lever(), warm: 95 }, no1 = sheet.bid(hot, HAND, g); expect(isNo(no1)).toBe(true); const { no: why, would = [] } = no1 as No; console.log(`At 95 °C by hand: ${why} ${would.map((w) => w.says).join(" ")}`); expect(why).toBe("Nothing flat that you can cut may carry anything when it gets this warm.");
    /* And the tool it names really does it. */ const { tool } = would[0] as { tool: Workshop["tools"][number] }, more: Workshop = { ...HAND, tools: [...HAND.tools, tool] }, made = bid(hot, more); sound(made, hot, more); console.log(`With ${tool} as well: ${told(made)}`);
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
    const m = bid(a, HAND), v = topples(m, a), f = m.proof.find((x) => /-tips$/.test(x.id))!; sound(m, a, HAND); console.log(`Tower: ${told(m)}. Its feet are at ${m.feet!.map((p) => p.map(Math.round).join()).join(" ")}, and it goes over at ${v.toFixed(2)} times its push; it says ${f.value}`); expect(v).toBeGreaterThan(1.24); expect(f.value).toBeGreaterThanOrEqual(0.95 * Math.min(1, 1.25 / v)); expect(f.value).toBeLessThanOrEqual(1);
    // Pushed harder afterwards, the same stand has to say that it would go over.
    const hard = sheet.prove!(m, { ...a, cases: a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ ...o, f: [4 * o.f[0], o.f[1], o.f[2]] as Vec })) })) }, HAND, g).filter((x) => !x.ok); console.log(`Four times as hard: ${hard.map((x) => x.says).join(" ")}`); expect(hard.some((x) => /-tips$/.test(x.id))).toBe(true);
    // Where they may not move, it's heavy enough or there's no part.
    const fixed = sheet.bid(near, HAND, g); console.log(isNo(fixed) ? `Kept close: no. ${fixed.no}` : `Kept close: ${told(fixed[0])}, ${topples(fixed[0], near).toFixed(2)} times`); if (!isNo(fixed)) expect(topples(fixed[0], near)).toBeGreaterThan(1.24); else expect(fixed.no).toMatch(/go over/);
  }, LONG);
  it("looks the same in a mirror, and its tool can still cut it", () => {
    // Two plain rectangles crossed aren't one a saw can cut, and the curves of two halves meet in a corner that a jigsaw can't get into.
    const box = { s: { k: "box", size: [24, 30, 24] } as Solid, pose: { at: [-62, 0, 62] as Vec, turn: SQUARE }, says: "A box on the other side" };
    for (const [name, shop, a] of [["by hand", HAND, yoke()], ["coping saw", COPING, yoke()], ["jigsaw", JIG, yoke()], ["laser", LASER, yoke()], ["laser, something in the way on the other side", LASER, yoke({ keep: [box] })]] as const) { const m = bid(a, shop); sound(m, a, shop); console.log(`Yoke, ${name}: ${told(m)}`); for (const p of panels(m)) { const q = solid(plate(drawing(p).line, drawing(p).t), p.pose); expect(q.subtract(q.mirror([1, 0, 0])).volume(), `${name}: mm³ on one side only`).toBeLessThan(5); } }
  }, LONG);
  it("only draws corners its tool can get into, right beside something in the way too", () => {
    for (const [name, tool] of [["jigsaw", "jigsaw"], ["coping saw", "copingsaw"], ["bandsaw", "bandsaw"], ["laser", "diodelaser"]] as const) { const shop: Workshop = { ...HAND, tools: [...HAND.tools, tool] }, a = arm(), m = bid(a, shop); sound(m, a, shop); console.log(`Arm, ${name}: ${told(m)}`); }
  }, LONG);
  it("keeps what joins its panels out of the holes that hold things", () => {
    // A brace's bolt went through the rim of the bearing's hole once: the two overlapped by 1.13 mm.
    for (const [name, shop] of [["by hand", HAND], ["laser", LASER]] as const) {
      const a = crank(), m = bid(a, shop); sound(m, a, shop); let least = Infinity; for (const p of panels(m)) { const l = [...drawing(p).drill, ...drawing(p).holes.flatMap((h) => { const b = [0, 1].map((k) => [Math.min(...h.map((v) => v[k])), Math.max(...h.map((v) => v[k]))]); return [{ at: [(b[0][0] + b[0][1]) / 2, (b[1][0] + b[1][1]) / 2] as V2, d: Math.max(b[0][1] - b[0][0], b[1][1] - b[1][0]) }]; })]; l.forEach((h, i) => l.slice(0, i).forEach((q) => { least = Math.min(least, Math.hypot(h.at[0] - q.at[0], h.at[1] - q.at[1]) - (h.d + q.d) / 2); })); }
      console.log(`Bearing arm, ${name}: ${told(m)}. The two holes nearest each other have ${least.toFixed(2)} mm between them`); expect(least).toBeGreaterThan(3);
    }
  }, LONG);
  it("stays in the room there is for it, bolts and all, and says so when nothing would", () => {
    // The bolts through its two sides came out 5.5 mm past the walls once.
    const a = between(3), m = bid(a, HAND); sound(m, a, HAND); const { lo, hi } = a.within!; let past = 0, n = 0;
    for (const p of m.pieces.filter((x) => x.how === "buy" && x.id.includes("-joint-"))) for (const b of p.bits) { const q = solidOf(g.k, put(b.s, p.pose.at, eulerOf(p.pose.turn))), x = q.boundingBox(); q.delete(); n++; for (let k = 0; k < 3; k++) past = Math.max(past, lo[k] - x.min[k], x.max[k] - hi[k]); }
    console.log(`Yoke between walls: ${told(m)}. ${n} bits join it, ${past > 0 ? `${past.toFixed(2)} mm out of its room` : "all inside its room"}`); expect(n).toBeGreaterThan(0); expect(past).toBeLessThan(0.35);
    // Nothing that joins panels fits in here. A laser was told that a tool for curves would do once.
    const c = corner(), r = sheet.bid(c, LASER, g); console.log(isNo(r) ? `Corner in a tight room: ${r.no} ${r.would?.map((w) => w.says).join(" ") ?? ""}` : `Corner in a tight room: ${told(r[0])}`); if (!isNo(r)) sound(r[0], c, LASER); else expect(`${r.no} ${r.would?.map((w) => w.says).join(" ") ?? ""}`).not.toMatch(/cuts curves|plain rectangle/);
  }, LONG);
  it("keeps the heads, nuts and washers of one place out of another's, and out of what's behind the panel", () => {
    // Heads sat in the cupboard once, and washers in each other. On one of several panels even the holes of two things ran together.
    const no1 = (what: string, a: Ask, shop: Workshop, says: RegExp) => { const m = sheet.bid(a, shop, g); console.log(`${what}: ${isNo(m) ? `${m.no} ${m.would?.map((w) => w.says).join(" ") ?? ""}` : told(m[0])}`); expect(isNo(m), what).toBe(true); expect((m as No).no).toMatch(says); }, yes = (what: string, a: Ask, shop: Workshop) => { const m = bid(a, shop); console.log(`${what}: ${told(m)}`); sound(m, a, shop); };
    for (const [name, shop] of [["by hand", HAND], ["laser", LASER]] as const) {
      no1(`A cupboard 4 mm behind, ${name}`, backed(4), shop, /run into the cupboard/); yes(`A cupboard 10 mm behind, ${name}`, backed(10), shop); no1(`A room that ends 4 mm behind, ${name}`, backed(4, true), shop, /stick out of the room/); yes(`A room that ends 10 mm behind, ${name}`, backed(10, true), shop);
      no1(`Screws 7.2 mm apart, ${name}`, packed(7.2), shop, /too near each other|would run into what holds/); yes(`Screws 13 mm apart, ${name}`, packed(13), shop); no1(`Screws 4 mm apart on one of two panels, ${name}`, packed(4, true), shop, /too near each other/); yes(`Screws 13 mm apart on one of two panels, ${name}`, packed(13, true), shop); }
  }, LONG);
  it("won't have a panel on two feet that goes over along them, and puts them further apart where it may", () => {
    // 4 N at 180 mm twists it by 0.72 N·m. The lamp's 8 N holds against 0.24 with the feet 30 mm out, and against 0.96 with them 120 mm out.
    for (const shop of [HAND, LASER]) { const q = sheet.bid(lamp(0), shop, g); console.log(isNo(q) ? `Lamp: no. ${q.no}` : `Lamp: ${told(q[0])}`); expect(isNo(q)).toBe(true); expect((q as No).no).toMatch(/go over/); }
    const a = lamp(90), m = bid(a, HAND), far = Math.max(...m.feet!.map((p) => p[0])), times = (far * (8 + 9.81 * sum1(m.pieces.map((p) => p.kg)))) / (4 * 180), f = m.proof.find((x) => /-tips$/.test(x.id))!; sound(m, a, HAND); console.log(`Lamp, with its feet ${far} mm out: ${told(m)}. By levers it holds ${times.toFixed(2)} times that, and it says ${f.value}`); expect(times).toBeGreaterThan(1.24);
    /* On feet that grip better it can't slide away from a push. */ const hard = sheet.prove!(m, { ...a, holds: a.holds.map((h) => (h.kind === "foot" ? { ...h, is: { r: 4, mu: 0.9 } } : h)), cases: a.cases.map((c, i) => (i ? { ...c, on: c.on.map((o) => ({ ...o, f: [4.7, 0, -5] as Vec })) } : c)) }, HAND, g).filter((x) => !x.ok); console.log(`Pushed harder, with less on it and better feet: ${hard.map((x) => x.says).join(" ")}`); expect(hard.some((x) => /-tips$/.test(x.id))).toBe(true);
  }, LONG);
  it("won't have a tall stand that leans over sideways, all of it at once", () => {
    // The sum itself: a strip that's held at its foot gives way at π²EI / 4L².
    const [w, h, t, e] = [30, 300, 3, 6], strip: Pane = { at: [-w / 2, 0, 0], u: [1, 0, 0], v: [0, 0, 1], size: [w, h], t, stuff: { e, nu: 0.3, rho: 600 } }, r = panes(g.e, { panes: [strip], links: [], feet: [], spots: [], cell: 10, base: { on: 0, at: [0, 0, 0], r: w / 2 }, cases: [{ on: [{ spot: { on: 0, at: [0, 0, h], r: w / 2 }, f: [0, 0, -4], m: O }], g: O, spin: O }] }).cases[0], euler = (Math.PI ** 2 * e * 1000 * w * t ** 3) / 12 / (4 * h ** 2) / 4; console.log(`A strip with 4 N on top gives way at ${r.leans.toFixed(2)} times that, and by hand at ${euler.toFixed(2)}`); expect(Math.abs(r.leans / euler - 1)).toBeLessThan(0.08);
    // Three panels held up by nothing but their feet, with corner braces between them, stood only 1.5 times this load. Welded together they'd stand more, so the cubes have to say at least as much as the part does.
    const a = tower(420, 90, 70, 25, [0, 0, -20], [1, 1, -20]); const m = bid(a, HAND), f = m.proof.find((x) => /-lean$/.test(x.id))!, q = lump(m, a, HAND, drawing(panels(m)[0]).t), alone = q.f.bow(a.cases[0], "feet"); q.f.free(); sound(m, a, HAND); console.log(`Tall tower: ${told(m)}. It says ${f.value} times, and in cubes, welded, it's ${alone.toFixed(2)}`); expect(f.value).toBeGreaterThanOrEqual(2); expect(alone).toBeGreaterThan(0.95 * Math.min(f.value, 90));
  }, LONG);
  it("doesn't say that a board bows out when nothing squeezes it", () => {
    // With 60 N straight down on it and nothing along it, the cubes had only rounding to go by, and said that a 6 mm top bows out at 0.015 times that. What the joints of the first sheet would have to pass on says where to look in the second.
    const a = trestle(), l = picks(a, HAND) as Pick[], spend = { work: WORK }, out = (stuff: MaterialId, t: number) => planned(a, HAND, g, l.find((p) => p.n === 1 && p.t === t && p.stuff === stuff)!, spend); expect(isNo(out("ply", 4))).toBe(true);
    const p = got(out("laserply", 6)); try { const m = got(p.draw()), top = panels(m)[0]; sound(m, a, HAND); console.log(`Trestle: ${told(m)}. ${m.proof.filter((f) => /-bow$/.test(f.id)).map((f) => `${f.name} ${f.value}`).join(", ")}`); expect(drawing(top).t).toBe(6); } finally { p.free(); }
  }, LONG);
  it("makes with more tools whatever it makes with fewer", () => {
    // Somebody with a laser has a saw as well. Thin sheets that never held used to eat up the time: the first one came out a fifth dearer with a laser, and the second was refused after 25 seconds.
    for (const a of [tower(320, 90, 70, 25, [0, 0, -60], [4, 3, -60]), tower(272, 86, 78, 25, [0, 0, -18], [3, 0, -18], [0, 2, -18])]) { const few = bid(a, HAND), t0 = cpu(), more = bid(a, LASER), ms = cpu() - t0; sound(few, a, HAND); sound(more, a, LASER); console.log(`Tower by hand: ${told(few)}. With a laser as well: ${told(more)}, ${Math.round(ms)} ms`); expect(ms).toBeLessThan(SOON); expect(more.cost.total).toBeLessThan(1.1 * few.cost.total); }
  }, LONG);
});
