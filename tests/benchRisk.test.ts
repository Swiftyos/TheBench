// Tolerances, fits, failure modes, fault trees, wear-out and uncertainty, each held to an answer somebody else published or one that can be worked out exactly. Set RISK_TABLE to a path to have the comparison written out.
import { writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { below, dice, fits, FITS, fitUp, general, grade, gradeSum, holds, limits, pair, sizeUp, stack, stackUp, tune, type Chain, type Size } from "../src/bench/lab/stack";
import { actionPriority, checkRows, fall, faultTree, fmea, hazards, look, medianRank, METHODS, often, outing, parts, rank, riskLevel, rowSchema, SCALE, solve, spread, sumOf, trees, wearOut, weibull, weibullFit, type Priority, type Tree } from "../src/bench/lab/risk";
import { FAMILIES } from "../src/bench/machine";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { assemble, Maker, type Built } from "../src/bench/machine/model";
import { holdTo } from "../src/bench/machine/power";
import { bearing, button, servo, SERVOS } from "../src/bench/machine/shelf";
import { box, cut, join, rod, tube, type Solid } from "../src/bench/machine/solid";
import { make, tools } from "./machineKit";

/** What it says, what we get, and how many per cent apart they may be. */
type Row = [check: string, published: number, got: number, allow?: number, why?: string];
const table: Record<string, unknown>[] = [];
const held = (source: string, ...rows: Row[]) => { for (const [check, published, got, allow = 1, why] of rows) { const off = published ? (got / published - 1) * 100 : got; table.push({ source, check, published, got: Number(got.toPrecision(5)), off: Number(off.toFixed(2)), allow, why }); expect.soft(Math.abs(off), `${source}, ${check}: ${got} where it says ${published}`).toBeLessThanOrEqual(allow); } };
afterAll(() => { if (process.env.RISK_TABLE) writeFileSync(process.env.RISK_TABLE, JSON.stringify(table, null, 1)); });

// ---- sizes and fits ----
describe("limits and fits", () => {
  // Upper and lower limits in micrometres for the steps 3 to 6 up to 315 to 400 mm, as listed by simplybearings.co.uk.
  const AT = [5, 8, 14, 25, 40, 65, 100, 150, 220, 280, 350], LISTED: Record<string, string> = {
    f7: "-10/-22 -13/-28 -16/-34 -20/-41 -25/-50 -30/-60 -36/-71 -43/-83 -50/-96 -56/-108 -62/-119", g6: "-4/-12 -5/-14 -6/-17 -7/-20 -9/-25 -10/-29 -12/-34 -14/-39 -15/-44 -17/-49 -18/-54", h6: "0/-8 0/-9 0/-11 0/-13 0/-16 0/-19 0/-22 0/-25 0/-29 0/-32 0/-36",
    h7: "0/-12 0/-15 0/-18 0/-21 0/-25 0/-30 0/-35 0/-40 0/-46 0/-52 0/-57", h9: "0/-30 0/-36 0/-43 0/-52 0/-62 0/-74 0/-87 0/-100 0/-115 0/-130 0/-140", k6: "9/1 10/1 12/1 15/2 18/2 21/2 25/3 28/3 33/4 36/4 40/4", n6: "16/8 19/10 23/12 28/15 33/17 39/20 45/23 52/27 60/31 66/34 73/37", p6: "20/12 24/15 29/18 35/22 42/26 51/32 59/37 68/43 79/50 88/56 98/62",
    H7: "12/0 15/0 18/0 21/0 25/0 30/0 35/0 40/0 46/0 52/0 57/0", H8: "18/0 22/0 27/0 33/0 39/0 46/0 54/0 63/0 72/0 81/0 89/0", H9: "30/0 36/0 43/0 52/0 62/0 74/0 87/0 100/0 115/0 130/0 140/0", H11: "75/0 90/0 110/0 130/0 160/0 190/0 220/0 250/0 290/0 320/0 360/0",
  };
  it("gives the listed ISO 286 limits, all 264 of them", () => {
    let n = 0, wrong = 0; for (const [cls, row] of Object.entries(LISTED)) row.split(" ").forEach((t, i) => { const [hi, lo] = t.split("/").map(Number), g = limits(AT[i], cls); n += 2; if (Math.round(g.hi * 1000) !== hi) wrong++; if (Math.round(g.lo * 1000) !== lo) wrong++; });
    expect(n).toBe(264); held("ISO 286 limits, listed by simplybearings.co.uk", ["limits that differ, of 264", 0, wrong, 0]);
    const g6 = pair(25, "H7/g6"), k6 = pair(40, "H7/k6"), p6 = pair(65, "H7/p6"); held("ISO 286 limits, listed by simplybearings.co.uk", ["25 mm H7/g6, least room, µm", 7, g6.least * 1000], ["25 mm H7/g6, most room, µm", 41, g6.most * 1000], ["40 mm H7/k6, tightest, µm", -18, k6.least * 1000], ["40 mm H7/k6, loosest, µm", 23, k6.most * 1000], ["65 mm H7/p6, tightest, µm", -51, p6.least * 1000], ["65 mm H7/p6, loosest, µm", -2, p6.most * 1000]);
    expect([g6.kind, k6.kind, p6.kind]).toEqual(["loose", "either", "press"]); held("Grgić and others, Processes 11 (2023) 2810", ["35 mm H9, upper limit, µm", 62, limits(35, "H9").hi * 1000]);
  });
  it("leaves the standard's own formula only where the printed table does", () => {
    // The printed table is the standard. The formula, i = 0.45 ∛D + 0.001 D, is here to catch a slip in typing it in. The table itself departs from it by more than 5% in the cells listed, nearly all of them under 3 mm.
    const far: string[] = []; let most = 0, rest = 0; for (const mm of [2, ...AT]) for (const it of [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) { const off = Math.abs(gradeSum(mm, it) / grade(mm, it) - 1) * 100; most = Math.max(most, off); if (off > 5) far.push(`${mm} mm IT${it}`); else rest = Math.max(rest, off); }
    expect(far).toEqual(["2 mm IT5", "2 mm IT6", "2 mm IT7", "2 mm IT9", "2 mm IT10", "2 mm IT11", "2 mm IT12", "2 mm IT14", "5 mm IT6", "14 mm IT5"]); table.push({ source: "ISO 286-1 formula against its own printed table", check: "furthest a printed grade is from the formula, %", published: 0, got: Number(most.toFixed(2)), off: Number(most.toFixed(2)), allow: "reported, not held", why: `the other ${120 - far.length} of 120 are within ${rest.toFixed(1)}%` });
  });
  it("knows what it can't say", () => { expect(() => limits(500, "H7")).toThrow(/outside the table/); expect(() => limits(20, "Z7")).toThrow(/isn't in this table/); expect(() => pair(20, "H7")).toThrow(); expect(() => grade(20, 3)).toThrow(/no IT3/); });
  it("keeps every fit in its list true to its name", () => { for (const { fit, name } of FITS) for (const mm of [2, 8, 25, 60, 200]) { const { kind } = pair(mm, fit); if (/running|Sliding|Snug/i.test(name)) expect(kind, `${mm} ${fit}`).toBe("loose"); else if (/tap/i.test(name)) expect(kind, `${mm} ${fit}`).toBe("either"); else expect(kind === "press" || mm <= 3, `${mm} ${fit}`).toBe(true); } });
  it("offers a fit that does what was asked", () => { const f = fitUp(40, "H7/k6", "press"); expect(f.ok).toBe(false); const to = String(f.fixes![0].change.fit); expect(fitUp(40, to, "press").ok).toBe(true); const l = fitUp(8, "H7/p6", "loose"); expect(l.ok).toBe(false); expect(fitUp(8, String(l.fixes![0].change.fit), "loose").ok).toBe(true); expect(fitUp(8, "H7/g6").ok).toBe(true); });
  it("reads ISO 2768-1", () => { held("ISO 2768-1:1989, tabled by amesweb.info", ["medium, 20 mm", 0.2, general(20)!], ["fine, 150 mm", 0.2, general(150, "f")!], ["coarse, 500 mm", 2, general(500, "c")!], ["very coarse, 1,500 mm", 6, general(1500, "v")!], ["medium, 3,000 mm", 2, general(3000)!]); expect(general(3000, "f")).toBeUndefined(); expect(general(2, "v")).toBeUndefined(); expect(general(0.4)).toBeUndefined(); });
});

// ---- chains of sizes ----
describe("tolerance stack-up", () => {
  const box5: Chain = { name: "Gap in a housing", sizes: [{ name: "housing", mm: 52.4, plus: 0.2, way: 1 }, { name: "first block", mm: 15, plus: 0.05, way: -1 }, { name: "middle block", mm: 20, plus: 0.1, way: -1 }, { name: "last block", mm: 15, plus: 0.05, way: -1 }, { name: "washer", mm: 2, plus: 0.05, way: -1 }] };
  it("gets the published worst case and root-sum-square", () => {
    const s = stack(box5, { tries: 0 }); held("Wevolver, Tolerance stack-up analysis", ["gap as drawn", 0.4, s.gap], ["worst case, least", -0.05, s.worst[0]], ["worst case, most", 0.85, s.worst[1]], ["RSS, plus or minus", 0.24, (s.rss[1] - s.rss[0]) / 2], ["RSS, least", 0.16, s.rss[0], 1.5, "it rounds 0.2398 to 0.24"], ["RSS, most", 0.64, s.rss[1]], ["housing's share, %", 69.6, s.shares[0].share * 100], ["middle block's share, %", 17.4, s.shares[1].share * 100], ["washer's share, %", 4.3, s.shares.find((x) => x.name === "washer")!.share * 100, 1.5]);
    const t = stack({ ...box5, least: s.rss[0], most: s.rss[1] }, { tries: 0 }); held("Wevolver, Tolerance stack-up analysis", ["inside the RSS limits, %", 99.73, 100 * (1 - t.fails)]);
    const five = stack({ name: "Five plates", least: 123, most: 127, sizes: [1, 2, 3, 4, 5].map((n): Size => ({ name: `plate ${n}`, mm: 25, plus: 0.99, way: 1 })) }, { tries: 0 }); held("Accendo Reliability, Root sum squared tolerance analysis", ["standard deviation of five 25 mm plates", 0.7379, five.sd], ["within 2 mm of 125, %", 99.33, 100 * (1 - five.fails)]);
  });
  it("matches the exact answer for uniform, normal and skewed sizes", () => {
    const run = (n: number, spread: Size["spread"], least: number, lean?: 1 | -1) => stack({ name: "gap", least, sizes: Array.from({ length: n }, (_, i): Size => ({ name: `s${i}`, mm: 0, plus: 1, way: 1, spread, lean })) }, { tries: 300000, seed: 7 }).runs!;
    const u = run(3, "uniform", -2), n = run(4, "normal", -4 / 3), k = run(2, "skewed", 0), k2 = run(2, "skewed", -0.4), l = run(2, "skewed", 0, -1);
    held("Exact: Irwin–Hall", ["three uniform sizes, chance of losing 2 of 3 mm, %", 100 * 0.5 ** 3 / 6, 100 * u.fails, 4], ["their standard deviation", 1, u.sd]); held("Exact: bell curve", ["four normal sizes, chance past 2 sigma, %", 2.27501, 100 * n.fails, 4], ["their standard deviation", 2 / 3, n.sd]);
    held("Exact: two right triangles, s⁴/6", ["two skewed sizes, chance under 0, %", 100 / 6, 100 * k.fails, 2], ["the same, under −0.4 mm, %", (100 * 0.8 ** 4) / 6, 100 * k2.fails, 3], ["leaning the other way, over 0, %", 100 / 6, 100 * (1 - l.fails), 2], ["their average", 2 / 3, k.mean]);
    held("Exact: bell curve", ["Φ(1)", 0.841344746, below(1), 1e-4], ["Φ(−3)", 0.001349898, below(-3), 1e-3]); expect(sizeUp(0.3, "skewed", -1)[0]).toBeCloseTo(-0.1, 12);
  });
  it("offers changes that really reach the target", () => {
    const close: Chain = { ...box5, least: 0.3, most: 0.9 }, f = stackUp(close, { tries: 20000 }); expect(f.ok).toBe(false); expect(f.fixes!.length).toBeGreaterThan(1);
    for (const x of f.fixes!) { const sizes = close.sizes.map((s) => ({ ...s, mm: Number(x.change[s.name] ?? s.mm), plus: Number(x.change[`${s.name}, plus or minus`] ?? s.plus) })), again = stackUp({ ...close, sizes }, { tries: 0 }); expect(again.margin, x.says).toBeGreaterThan(0.995); expect(Math.abs(again.margin - x.margin), x.says).toBeLessThan(0.02 * x.margin + 0.01); }
    const roomy = stackUp({ ...box5, least: -1, most: 3 }, { tries: 0 }); expect(roomy.ok).toBe(true); expect(roomy.fixes!.some((x) => /twice as rough/.test(x.says)) || roomy.fixes!.length === 0).toBe(true); expect(stack(box5, { seed: 3 }).runs!.fails).toBe(stack(box5, { seed: 3 }).runs!.fails);
  });
  it("handles sizes that miss one way, and ones that aren't free to change", () => {
    const s = stack({ name: "Peg in a printed hole", least: 0, sizes: [{ name: "hole", mm: 8, plus: 0.15, off: -0.25, way: 1 }, { name: "peg", mm: 8, plus: 0.05, way: -1, fixed: true }] }, { tries: 0 }); expect(s.gap).toBe(0); expect(s.mean).toBeCloseTo(-0.25, 9); expect(s.fails).toBeGreaterThan(0.99); expect(s.fixes.every((f) => !("peg" in f.change))).toBe(true); expect(s.fixes[0].change.hole).toBeGreaterThan(8.35);
    const one = stack({ name: "Bent flange", least: 9, sizes: [{ name: "flange", mm: 10, plus: 0.5, minus: 1.5, way: 1 }] }, { tries: 0 }); expect(one.worst).toEqual([8.5, 10.5]); expect(one.mean).toBeCloseTo(9.5, 9);
  });
  it("tunes a printer from what was measured", () => { const { printer, says } = tune([{ what: "hole", asked: 5, got: 4.76 }, { what: "hole", asked: 8, got: 7.8 }, { what: "out", asked: 20, got: 20.08 }]); expect(printer.hole![0]).toBeCloseTo(-0.22, 2); expect(says.length).toBeGreaterThan(0); expect(holds("print", 5, "hole", printer).off).toBeCloseTo(-0.22, 2); expect(holds("print", 5, "hole").off).toBe(-0.25); });
});

// ---- scores ----
describe("action priority", () => {
  const ALL = Array.from({ length: 10 }, (_, i) => i + 1), RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2 };
  it("matches published cells, corners and edges", () => {
    // Barsalou (Eng. Proc. 2022, 24, 11) and Anackovski and others print the 2019 AIAG and VDA table, and these are cells where the two agree.
    const cells: [number, number, number, Priority][] = [[8, 1, 5, "low"], [9, 3, 7, "high"], [10, 5, 2, "high"], [2, 10, 4, "low"], [5, 2, 10, "low"], [9, 4, 3, "high"], [9, 2, 2, "low"], [8, 3, 3, "low"], [10, 10, 10, "high"], [1, 1, 1, "low"], [1, 10, 10, "low"], [10, 1, 10, "low"], [10, 10, 1, "high"], [9, 6, 1, "high"], [9, 5, 1, "medium"], [9, 3, 6, "medium"], [9, 3, 5, "medium"], [9, 3, 4, "low"], [8, 8, 1, "high"], [8, 7, 2, "high"], [8, 5, 7, "high"], [8, 5, 6, "medium"], [8, 4, 1, "medium"], [8, 3, 5, "medium"], [8, 2, 4, "low"], [6, 8, 5, "high"], [6, 8, 4, "medium"], [6, 7, 2, "medium"], [6, 7, 1, "low"], [4, 5, 7, "medium"], [4, 5, 6, "low"], [4, 3, 10, "low"], [3, 7, 10, "low"], [3, 10, 4, "low"]];
    const wrong = cells.filter(([s, o, d, p]) => actionPriority(s, o, d) !== p); expect(wrong).toEqual([]); held("AIAG and VDA action priority, 2019, as printed by Barsalou and by Anackovski", [`cells that differ, of ${cells.length} at corners and edges`, 0, wrong.length, 0]);
  });
  it("never eases off when a score gets worse", () => { for (const s of ALL) for (const o of ALL) for (const d of ALL) { const p = RANK[actionPriority(s, o, d)]; if (s < 10) expect(RANK[actionPriority(s + 1, o, d)]).toBeGreaterThanOrEqual(p); if (o < 10) expect(RANK[actionPriority(s, o + 1, d)]).toBeGreaterThanOrEqual(p); if (d < 10) expect(RANK[actionPriority(s, o, d + 1)]).toBeGreaterThanOrEqual(p); } });
  it("isn't the old risk number in disguise", () => { let m = 0, l = 0; for (const s of ALL) for (const o of ALL) for (const d of ALL) { const p = actionPriority(s, o, d); if (p === "medium") m = Math.max(m, s * o * d); if (p === "low") l = Math.max(l, s * o * d); } expect([m, l]).toEqual([420, 210]); expect(actionPriority(10, 4, 2)).toBe("high"); });
  it("refuses scores that aren't scores", () => { for (const bad of [0, 11, 3.5, NaN, -1]) { expect(() => actionPriority(bad, 5, 5)).toThrow(/1 to 10/); expect(() => actionPriority(5, 5, bad)).toThrow(/1 to 10/); } expect(Object.values(SCALE).map((x) => x.length)).toEqual([10, 10, 10]); expect([0, 1e-5, 1 / 4000, 1 / 700, 1 / 200, 1 / 60, 1 / 20, 1 / 8, 0.3, 0.6].map(often)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); });
  it("reads the risk table in MIL-STD-882E", () => { const got = [0.2, 0.02, 0.002, 1e-4, 1e-7].map((p) => ([1, 2, 3, 4] as const).map((h) => riskLevel(h, p)[0]).join("")); held("MIL-STD-882E, table III, as printed in arXiv 1501.00820", ["cells that differ, of 20", 0, [..."hhsmhhsmhsmlsmmlmmml"].filter((c, i) => c !== got.join("")[i]).length, 0]); expect(riskLevel(1, 0)).toBe("none"); });
});

// ---- fault trees ----
describe("fault trees", () => {
  const leaf = (name: string, p: number): Tree => ({ name, p }), any = (name: string, ...x: Tree[]): Tree => ({ name, any: x }), all = (name: string, ...x: Tree[]): Tree => ({ name, all: x });
  const FTH = "NASA Fault Tree Handbook with Aerospace Applications, 2002";
  it("solves NASA's pressure tank", () => {
    const T = leaf("tank", 5e-6), K2 = leaf("K2", 3e-5), S = leaf("S", 1e-4), K1 = leaf("K1", 3e-5), R = leaf("R", 1e-4), S1 = leaf("S1", 3e-5), s = solve(any("Tank bursts", T, any("Pump runs on", K2, all("K2 stays fed", S, any("K1 stays fed", S1, K1, R)))));
    expect(s.sets.map((x) => x.names.sort().join("+"))).toEqual(["K2", "tank", "R+S", "K1+S", "S+S1"].sort((a, b) => s.sets.findIndex((x) => x.names.sort().join("+") === a) - s.sets.findIndex((x) => x.names.sort().join("+") === b))); expect(s.sets).toHaveLength(5);
    held(FTH + ", pressure tank", ["chance it bursts", 3.4e-5, s.chance, 3.1, "its printed terms add up to 3.5016e-5; it rounds down to 3.4"], ["the same, against its terms added up", 3.5016e-5, s.rough, 0.01], ["K2's importance, %", 86, 100 * s.leans.find((x) => x.name === "K2")!.share], ["the tank's importance, %", 14, 100 * s.leans.find((x) => x.name === "tank")!.share, 2.5]);
  });
  it("solves NASA's thruster, which shares a branch", () => {
    const E = Object.fromEntries(Object.entries({ E1: 2e-4, E2: 2e-4, E3: 3e-3, E4: 3e-3, E5: 3e-3, E6: 2e-2, E7: 1e-2, E8: 5e-5 }).map(([k, p]) => [k, leaf(k, p)])), G5 = all("G5", any("G8", E.E7, E.E8), any("G9", E.E5, E.E6)), s = solve(all("Thrust when it isn't wanted", any("G2", any("G4", any("G6", G5, E.E4), E.E3), E.E2), any("G3", G5, E.E1))), of = (...n: string[]) => s.sets.find((x) => x.names.length === n.length && n.every((k) => x.names.includes(k)))?.p ?? 0;
    expect(s.sets).toHaveLength(7); held(FTH + ", thruster", ["chance", 2.3e-4, s.chance, 1.5, "its answer has two figures"], ["set E6 E7", 2e-4, of("E6", "E7")], ["set E5 E7", 3e-5, of("E5", "E7")], ["set E6 E8", 1e-6, of("E6", "E8")], ["set E1 E3", 6e-7, of("E1", "E3")], ["set E1 E4", 6e-7, of("E1", "E4")], ["set E5 E8", 1.5e-7, of("E5", "E8")], ["set E1 E2", 4e-8, of("E1", "E2")]);
  });
  it("counts a shared cause once", () => { const A = leaf("a", 0.5), s = solve(any("top", all("x", A, leaf("b", 0.5)), all("y", A, leaf("c", 0.5)))); held("Exact: a(1 − (1 − b)(1 − c))", ["two sets that share a cause", 0.375, s.chance, 1e-6], ["the same, sets simply added", 0.5, s.rough, 1e-6]); expect(solve(any("t", A, all("u", A, leaf("b", 0.5)))).sets).toHaveLength(1); });
  it("works out what each change would leave", () => {
    const t = any("Water on the floor", leaf("pipe splits", 0.001), all("tank overflows", { ...leaf("valve sticks", 0.01), todo: { says: "Fit a better valve", p: 0.002 } }, leaf("alarm fails", 0.05))), f = faultTree(t, { limit: 1e-3, per: "year" }); expect(f.ok).toBe(false); expect(f.value).toBeCloseTo(0.001 + 0.0005 - 5e-7, 9);
    for (const x of f.fixes!) { const swap = (n: Tree): Tree => ({ ...n, p: n.name in x.change ? Number(x.change[n.name]) : n.p, any: n.any?.map(swap), all: n.all?.map(swap) }); expect(1e-3 / solve(swap(t)).chance, x.says).toBeCloseTo(x.margin, 6); }
    expect(f.fixes!.some((x) => /better valve/.test(x.says))).toBe(true);
  });
  it("refuses trees that can't be solved", () => { expect(() => solve({ name: "nothing" })).toThrow(); expect(() => solve(leaf("a", 1.2))).toThrow(); expect(() => solve(any("t", leaf("a", 0.1), leaf("a", 0.2)))).toThrow(); });
});

// ---- wear-out ----
describe("Weibull life", () => {
  const h = [16, 34, 53, 75, 93, 120], RS = "ReliaSoft, Life data analysis reference, Weibull example";
  it("gets the published fits", () => {
    held(RS, ...[10.91, 26.44, 42.14, 57.86, 73.56, 89.1].map((p, i): Row => [`median rank ${i + 1} of 6, %`, p, 100 * medianRank(i + 1, 6), 0.05])); const y = weibullFit(h, { by: "y" }), x = weibullFit(h, { by: "x" }), m = weibullFit(h, { by: "likelihood" });
    held(RS, ["rank regression on Y, shape", 1.4301, y.shape, 0.3], ["rank regression on Y, scale", 76.318, y.scale, 0.3], ["straightness", 0.9956, y.fit, 0.1], ["rank regression on X, shape", 1.4428, x.shape, 0.3], ["rank regression on X, scale", 76.0811, x.scale, 0.3], ["likelihood, shape", 1.933, m.shape, 0.3], ["likelihood, scale", 73.526, m.scale, 0.3]); held(RS, ["shape 1.4, scale 76: still going at 15 h, %", 90.2, 100 * weibull(1.4, 76).lasts(15), 0.1]);
  });
  it("fits the curve it was given, and counts the ones still going", () => { const c = weibull(2.2, 400), n = 25, made = Array.from({ length: n }, (_, i) => c.life(1 - medianRank(i + 1, n))), f = weibullFit(made, { by: "x" }); held("Exact: points laid on a known curve", ["shape", 2.2, f.shape, 0.01], ["scale", 400, f.scale, 0.01]); held("Exact: shape 1 is a plain mean", ["mean life", 400, weibull(1, 400).mean, 1e-6]); const a = weibullFit([100, 150, 180]), b = weibullFit([100, 150, 180], { still: [200, 200, 200, 200] }); expect(b.scale).toBeGreaterThan(a.scale * 1.2); });
  it("says when to swap them, and refuses too little to go on", () => { const w = wearOut(h, { want: 15, name: "Gearmotors" }); expect(w.value).toBeGreaterThan(85); expect(w.ok).toBe(w.value >= w.limit); const f = wearOut(h, { want: 60 }); expect(f.ok).toBe(false); expect(f.fixes!.length).toBeGreaterThan(0); expect(() => weibullFit([10])).toThrow(); expect(() => weibullFit([10, 0, 5])).toThrow(); });
});

// ---- uncertainty ----
describe("spread", () => {
  it("shares out the blame the way the Ishigami function's published answers do", () => {
    const pi = { mid: 0, give: Math.PI, how: "uniform" as const }, s = spread(({ a, b, c }) => Math.sin(a) + 7 * Math.sin(b) ** 2 + 0.1 * c ** 4 * Math.sin(a), { a: pi, b: pi, c: pi }, { tries: 60000, seed: 4 }).spread, by = (n: string) => s.drives.find((d) => d.name === n)!;
    held("Ishigami function, a = 7, b = 0.1 (OpenTURNS)", ["variance", 13.8446, s.sd ** 2, 2], ["first input alone", 0.3139, by("a").alone, 4], ["second input alone", 0.4424, by("b").alone, 4], ["first input in all", 0.5576, by("a").total, 4], ["second input in all", 0.4424, by("b").total, 4], ["third input in all", 0.2437, by("c").total, 5]); expect(Math.abs(by("c").alone)).toBeLessThan(0.02);
  });
  it("gets a straight sum exactly right", () => { const s = spread(({ a, b }) => 3 * a + 4 * b, { a: { mid: 10, give: 3 }, b: { mid: 5, give: 1.5 } }, { tries: 60000, limit: 60, better: "less" }), sd = Math.hypot(3, 2); held("Exact: 3a + 4b", ["average", 50, s.spread.mean, 0.2], ["standard deviation", sd, s.spread.sd, 1], ["share from a", 9 / 13, s.spread.drives.find((d) => d.name === "a")!.total, 3], ["95 in 100 fall under", 50 + 1.644854 * sd, s.spread.hi, 0.5], ["past the limit, %", 100 * (1 - below(10 / sd)), 100 * (s.spread.over ?? 0), 12, "about 170 of 60,000 tries"]); });
  it("reads a sum written as text, and nothing else", () => {
    const go = (t: string, x: Record<string, number> = {}) => sumOf(t).run(x); expect(go("load * arm / (width * thick^2 / 6)", { load: 20, arm: 40, width: 20, thick: 4 })).toBeCloseTo(15, 12); expect(go("2 + 3 * 4 - 6 / 2")).toBe(11); expect(go("-2^2")).toBe(-4); expect(go("2^3^2")).toBe(512); expect(go("sin(30)")).toBeCloseTo(0.5, 12); expect(go("sqrt(a^2 + b^2)", { a: 3, b: 4 })).toBe(5); expect(sumOf("b * h^3 / 12").names.sort()).toEqual(["b", "h"]);
    for (const bad of ["", "2 +", "(2", "2)", "process.exit()", "a.b", "constructor(1)", "a => a", "x = 2", "alert('x')", "2 2", "`${1}`"]) expect(() => sumOf(bad).run({ a: 1, b: 1, x: 1 }), bad).toThrow();
  });
});

// ---- the list a small model picks from ----
let drone: Built, glider: Built, dog: Built, vacuum: Built;
beforeAll(async () => { const { k, e } = await tools(), look = { color: "#ece5cf", accent: "#ff501d", label: "T" }, bot = (name: string, way: string, extras: string[]) => construct(k, e, compose({ ask: "", name, sort: "robot", way, extras, look } as unknown as Parameters<typeof compose>[0])); drone = make(FAMILIES.drone); glider = make(FAMILIES.plane, { span: 2, style: "glider", minutes: 20, skin: "foam", camera: false }); dog = bot("dog", "four legs", ["camera"]); vacuum = bot("vacuum", "two wheels", ["brush", "map"]); }, 60000);
describe("methods", () => {
  it("runs every one on its own example", () => { expect(new Set(METHODS.map((m) => m.id)).size).toBe(METHODS.length); for (const m of METHODS) { const out = m.run(m.usual, "machine" in m.needs ? drone : undefined); expect(out.length, m.id).toBeGreaterThan(0); for (const f of out) { expect(Number.isFinite(f.value) && Number.isFinite(f.margin), `${m.id} ${f.id}`).toBe(true); expect(f.ok, f.id).toBe(f.margin >= 1); expect(f.says, f.id).toMatch(/^\S.*[.]$/s); } for (const k of ["name", "tells", "cannot"] as const) expect(m[k].length, m.id).toBeGreaterThan(8); if ("machine" in m.needs) expect(() => m.run(m.usual), m.id).toThrow(/needs a machine/); } });
  it("says which input a sum is missing", () => { const m = METHODS.find((x) => x.id === "spread")!; expect(() => m.run({ sum: "a * b", inputs: { a: { mid: 1, give: 0.1 } } })).toThrow(/uses b/); });
});

// ---- rows from a person or a small model ----
describe("checking rows", () => {
  const good = { part: "Camera lens", job: "Let it see", fails: "Mud covers it", leads: "It loses the line and wanders", why: "It hangs low at the front", notice: "The picture goes brown", s: { n: 5, why: "It stops following, and nothing breaks" }, o: { n: 6, why: "Every wet day" }, d: { n: 3, why: "Look at the picture first" }, todo: "A small hood over the lens, and wipe it before each run" };
  const one = (x: object, had: Parameters<typeof checkRows>[1] = []) => checkRows([{ ...good, ...x }], had), no = (x: object, re: RegExp) => { const r = one(x); expect(r.good, JSON.stringify(x)).toHaveLength(0); expect(r.wrong[0].says).toMatch(re); };
  it("takes a sound one", () => { const r = checkRows([good]); expect(r.wrong).toEqual([]); expect(r.good[0].by).toBe("model"); expect(rank(r.good[0])).toMatchObject({ priority: "medium", rpn: 90 }); expect(checkRows({ rows: [good] }).good).toHaveLength(1); });
  it("rejects nonsense scores", () => { for (const n of [0, 11, 7.5, "8", null, -3, NaN]) no({ s: { n, why: "It stops following" } }, /isn't a score|1 to 10/); no({ o: 6 }, /score and a reason/); no({ d: { n: 3, why: "3" } }, /reason/); no({ d: { n: 3, why: "Every wet day" } }, /different reasons/); });
  it("rejects scores the words don't bear out", () => { no({ s: { n: 10, why: "It stops following the line" } }, /people getting hurt/); no({ leads: "The battery catches fire" }, /9 or 10/); no({ notice: "Nothing at all to see" }, /how hidden/); expect(one({ leads: "The battery catches fire", s: { n: 10, why: "A fire in the house" } }).wrong).toEqual([]); });
  it("rejects empty words, lazy advice and stray fields", () => { no({ job: "N/A" }, /doesn't say anything/); no({ why: undefined }, /is missing/); no({ todo: "Be careful" }, /any machine/); no({ todo: "Regular maintenance" }, /any machine/); no({ fails: "It stops working" }, /how it fails/); no({ priority: "high" }, /no place for/); no({ leads: "x".repeat(300) }, /too long/); expect(checkRows("rows").wrong[0].says).toMatch(/list of rows/); expect(checkRows([null, 3]).wrong).toHaveLength(2); });
  it("rejects a row that's already there, said another way", () => { const had = checkRows([good]).good; expect(one({ part: "Lens of the camera", fails: "It gets covered in mud" }, had).wrong[0].says).toMatch(/already there/); expect(checkRows([good, good]).good).toHaveLength(1); expect(one({ fails: "The lens cracks in the cold", leads: "Fog inside, and a blurred picture" }, had).wrong).toEqual([]); });
  it("rejects a page of identical scores", () => { const rows = ["Mud covers it", "Frost cracks it", "Sun dazzles it"].map((fails, i) => ({ ...good, fails, leads: ["It wanders", "It sees double", "It turns round"][i], s: { n: 5, why: `Reason one ${fails}` }, o: { n: 5, why: `Reason two ${fails}` }, d: { n: 5, why: `Reason three ${fails}` } })); const r = checkRows(rows); expect(r.good).toHaveLength(0); expect(r.wrong[0].says).toMatch(/same three scores/); });
  it("knows this machine's parts and numbers", () => {
    const mine = fmea(drone).map((f) => f.row), add = (x: object) => checkRows([{ ...good, ...x }], mine, drone); expect(add({ part: "Wheel arch" }).wrong[0]?.says ?? "").not.toMatch(/nothing called "Camera/); expect(add({ part: "Hydraulic pump", fails: "Its seal splits" }).wrong[0].says).toMatch(/nothing called "Hydraulic pump"/); expect(add({ part: "Camera", why: "It draws 37.4 A" }).wrong[0].says).toMatch(/37\.4 come from/);
    const re = checkRows([{ id: mine[0].id, leads: "The voltage falls and it comes down on somebody" }], mine, drone); expect(re.wrong).toEqual([]); expect(re.good[0]).toMatchObject({ id: mine[0].id, s: mine[0].s, o: mine[0].o, d: mine[0].d }); expect(checkRows([{ id: mine[0].id, s: { n: 1, why: "It's fine really" } }], mine, drone).wrong[0].says).toMatch(/leave them out/); expect(checkRows([{ id: "made-up", leads: "Something else" }], mine, drone).wrong[0].says).toMatch(/no row called/);
    const more = fmea(drone, [{ ...good, part: "Camera" }, { ...good, part: "Camera", s: { n: 12, why: "Very bad indeed" } }]); expect(more).toHaveLength(mine.length + 1); expect(more.filter((f) => f.row.by === "model")).toHaveLength(1);
  });
  it("takes 5.0 for 5, but not for 5.1", () => { const says = (volts: string) => checkRows([{ ...good, part: "Step-down converter", todo: `Set the converter to ${volts} V before anything is wired to it` }], [], dog).wrong.map((w) => w.says).join(); expect(says("5.0")).toBe(""); expect(says("5.1")).toMatch(/5\.1 come from/); });
  it("gives a small model a shape to fill in", () => { const s = JSON.stringify(rowSchema(["prop-hand"])); for (const k of ["part", "fails", "leads", "why", "todo"]) expect(s).toContain(`"${k}"`); });
});

// ---- real machines ----
describe("a machine with sizes I chose", () => {
  // A printed block with a servo in an open pocket, its ears resting on top, and a bearing in a round seat, so the right answers are known beforehand.
  const sg = SERVOS.sg90, block = async (long: number, wide: number, seat: number, up = 15.92, mat: "petg" | "mdf" = "petg") => { const { k, e } = await tools(), m = new Maker("test", "Block", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), body = m.link("body"); m.made(body, "block", "Block", cut(box(90, 40, 40), box(long, wide, 60, [20 - (sg.size[0] / 2 - sg.shaft), 0, 12]), rod(seat / 2, 7, "z", [-28, 0, 16.5])), mat); m.buy(body, servo(sg), [20, 0, up]); m.buy(body, bearing(608), [-28, 0, 16.5]); return fits(assemble(k, e, m.m)); }, about = (f: Awaited<ReturnType<typeof block>>, re: RegExp) => f.find((x) => re.test(x.fit.what))!;
  it("calls each servo pocket and bearing seat right", async () => {
    const seen: string[] = []; for (const [pocket, seat] of [[-1, 21], [0.05, 22], [0.6, 22.1], [3, 23]] as const) { const f = await block(22.8 + pocket, 12.2 + pocket, seat), s = about(f, /^Servo/), b = about(f, /^Bearing/); expect(f.map((x) => x.fit.what).filter((w) => !/^(Servo|Bearing) in/.test(w)), "nothing else to complain of").toEqual([]); seen.push(`${s.fit.verdict}, ${b.fit.verdict}`); held("Sizes I drew", [`servo pocket drawn ${pocket} mm wider than the servo`, pocket, s.fit.drawn, 1, "felt for with rays, to a few microns"], [`22 mm bearing in a ${seat} mm seat`, seat - 22, b.fit.drawn, 1, "seats are drawn with flats"]); }
    expect(seen).toEqual(["won't go, won't go", "needs sanding, needs sanding", "goes in by hand, needs sanding", "rattles, rattles"]);
  });
  it("gives sizes that cure it when somebody draws them", async () => {
    for (const mat of ["petg", "mdf"] as const) for (const pocket of [-1, 0.05, 3]) { const f = await block(22.8 + pocket, 12.2 + pocket, 22 + pocket, 15.92, mat), to = String(about(f, /^Servo/).fixes![0].change["the opening in the block"]).match(/[\d.]+/g)!.map(Number), seat = Number(about(f, /^Bearing/).says.match(/draw it ([\d.]+) mm|keep this size/)?.[1] ?? 22 + pocket), again = await block(to[0], to[1], seat, 15.92, mat); expect(to).toHaveLength(2); expect(about(again, /^Servo/).fit.verdict, `${mat} ${pocket}: ${to}`).toBe("goes in by hand"); const b = about(again, /^Bearing/); if (mat === "mdf") { expect(b.fit.verdict, `seat ${seat}`).toBe("goes in by hand"); expect(b.says).not.toMatch(/too tight/); } else expect(b.says, `seat ${seat}: a printer can't hold it, so the advice has to stop moving`).toMatch(/keep this size/); }
  });
  it("sees the ears as well as the body", async () => { const f = await block(23.4, 12.8, 22.1, 4), ears = about(f, /beyond its pocket/); expect(about(f, /^Servo/).fit.verdict).toBe("goes in by hand"); expect(ears.fit.verdict).toBe("won't go"); held("Sizes I drew", ["SG90 ears buried in the block, mm", (32 - 23.4) / 2, ears.value, 1]); });
});
describe("small machines with answers known beforehand", () => {
  type Draw = (m: Maker, on: number) => void; const shop = (type: string, name: string, s: Solid) => ({ type, name, kg: 0.01, price: 1, bits: [{ s, c: "#333333" }] }) as Parameters<Maker["buy"]>[1];
  const see = async (draw: Draw) => { const { k, e } = await tools(), m = new Maker("test", "Small", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never); draw(m, m.link("body")); return fits(assemble(k, e, m.m)).map(({ fit, ...f }) => ({ ...fit, says: f.says, value: f.value })); }, turns = (m: Maker, on: number, type: string, s: Solid, at: [number, number, number] = [0, 0, 0]) => { const l = m.link(type, { on, joint: "hinge", axis: [0, 1, 0], at }); m.made(l, type, type, s, "petg"); return l; };
  it("panel button, with its body 12 mm across", async () => {
    const seen: string[] = []; for (const d of [12.4, 12, 11]) { const [f, ...more] = await see((m, on) => { m.made(on, "panel", "Panel", cut(box(60, 40, 3, [0, 0, -1.5]), rod(d / 2, 10)), "petg"); m.buy(on, button(12), [0, 0, 0.2]); }); expect(more).toEqual([]); seen.push(f.verdict); held("Sizes I drew", [`12 mm button in a ${d} mm hole`, d - 12, f.drawn, d === 12 ? 0.02 : 1, "holes are drawn with 48 flats"]); } expect(seen).toEqual(["goes in by hand", "needs sanding", "won't go"]);
  });
  it("believes the label over the drawing", async () => { const [f] = await see((m, on) => { m.made(on, "panel", "Panel", cut(box(60, 40, 3, [0, 0, -1.5]), rod(2.2, 10)), "petg"); m.buy(on, shop("led-5", "5 mm status light", rod(2.1, 8))); }); expect(f.verdict).toBe("won't go"); expect(f.says).toMatch(/drawn 4\.2 mm across and sold as 5/); held("Sizes I drew", ["5 mm light, drawn 4.2, in a 4.4 mm hole", -0.6, f.drawn, 2, "the hole is drawn with flats"]); });
  it("measures a square part into rounded corners along the diagonal", async () => {
    const sg = SERVOS.sg90, into = (r: number) => see((m, on) => { m.made(on, "block", "Block", cut(box(90, 40, 40), box(23.4, 12.8, 60, [sg.shaft - sg.size[0] / 2, 0, 12], r)), "petg"); m.buy(on, servo(sg), [0, 0, 15.92]); }), [tight] = await into(5), [easy] = await into(1.5);
    expect(tight.verdict).toBe("won't go"); expect(tight.says).toMatch(/corner/); expect(easy.verdict).toBe("goes in by hand"); held("Sizes I drew", ["SG90 in a pocket with 5 mm corners, across the diagonal", -2 * (3.2 * Math.SQRT2 + 1.5 - 5), tight.drawn, 5, "the corner arcs are drawn with flats"], ["the same with 1.5 mm corners, across the sides", 0.6, easy.drawn, 1]);
  });
  it("slides half a tray into a tube", async () => { for (const [r, verdict] of [[46.5, "goes in by hand"], [47.4, "won't go"]] as const) { const f = (await see((m, on) => { m.buy(on, shop("tube-100", "Clear tube", tube(50, 47, 200, "x"))); m.made(on, "tray", "Electronics tray", cut(rod(r, 180, "x"), box(200, 120, 80, [0, 0, 45])), "petg"); }))[0]; expect(f.verdict).toBe(verdict); held("Sizes I drew", [`tray of ${r} mm in a tube of 47`, 2 * (47 - r), f.drawn, 1]); } });
  it("finds what a wheel turns clear of, and what it hits", async () => {
    const still: Draw = (m, on) => m.made(on, "block", "Motor box", box(44, 8, 20, [0, -4, 0]), "petg"), wheel = (m: Maker, on: number, s: Solid) => m.wheel(turns(m, on, "wheel-80", s), 40, 10), hollow = cut(rod(40, 20, "y"), rod(34, 16, "y", [0, -4, 0]));
    const [clear] = await see((m, on) => { still(m, on); wheel(m, on, hollow); }), [full] = await see((m, on) => { still(m, on); wheel(m, on, rod(40, 20, "y")); }), two = await see((m, on) => { m.made(on, "deck", "Deck", box(100, 60, 4, [0, 0, 36]), "ply"); m.made(on, "bar", "Bar", box(4, 60, 60, [37, 0, 0]), "ply"); wheel(m, on, rod(40, 20, "y")); });
    expect([clear.verdict, full.verdict, ...two.map((f) => f.verdict)]).toEqual(["turns freely", "hits", "hits", "hits"]); held("Sizes I drew", ["still box in a hollow wheel, 9.8 mm inside its rim and 4 off its disc", 4, clear.drawn, 1], ["wheel through a deck 34 mm up", 6, Math.abs(two[0].drawn), 1], ["wheel through a bar 35 mm ahead", 5, Math.abs(two[1].drawn), 1]);
  });
  it("lets gears mesh, and nothing else", async () => { const pair = (type: string) => see((m, on) => { m.made(on, "deck", "Deck", box(20, 20, 4, [0, 0, -100]), "ply"); turns(m, on, `${type}-a`, rod(40, 8, "y")); turns(m, on, `${type}-b`, rod(20, 8, "y"), [58, 0, 0]); }); expect(await pair("gear")).toEqual([]); const f = await pair("arm"); expect(f.map((x) => x.verdict)).toEqual(["hits", "hits"]); for (const x of f) held("Sizes I drew", ["discs of 40 and 20 mm, 58 apart", 2, Math.abs(x.drawn), 1]); });
  it("asks for room at the ends of a shelf, and not too much", async () => { const got = []; for (const gap of [1, 3]) got.push((await see((m, on) => { for (const y of [-1, 1]) m.made(on, "side", "Side board", box(200, 18, 600, [0, y * (209 + gap), 0]), "ply"); m.made(on, "shelf", "Shelf", box(190, 400, 18), "ply"); })).find((f) => /Shelf/.test(f.what))!); expect(got.map((f) => f.verdict)).toEqual(["goes in by hand", "rattles"]); held("Sizes I drew", ["1 mm at each end", 2, got[0].drawn, 0.1], ["3 mm at each end", 6, got[1].drawn, 0.1]); });
  // An M3 × 20 screw through 10 mm of plastic, its 5.5 mm head drawn 3 mm down into the top.
  it("sees when a screw has no hole, or no room for its head", async () => {
    const put = (...holes: Solid[]) => see((m, on) => { m.made(on, "block", "Block", holes.length ? cut(box(60, 40, 10), ...holes) : box(60, 40, 10), "petg"); m.buy(on, shop("screw-m3", "M3 × 20 screw", join(rod(1.5, 20, "z", [0, 0, -8]), rod(2.75, 3, "z", [0, 0, 3.5])))); });
    const none = await put(), bare = await put(rod(1.7, 12)), snug = await put(rod(1.45, 12), rod(3.2, 3.2, "z", [0, 0, 3.5])), right = await put(rod(1.7, 12), rod(3.2, 3.2, "z", [0, 0, 3.5]));
    expect(none.map((f) => f.what)).toEqual(["No hole for the M3 screw in the block"]); expect(bare.map((f) => f.what)).toEqual(["No room for the M3 screw's head in the block"]); expect(snug, "a thread that bites is meant to").toEqual([]); expect(right).toEqual([]); held("Sizes I drew", ["thread through the 7 mm of solid under the head, mm", 7, none[0].value, 0.1], ["head sunk into the top, mm", 3, bare[0].value, 0.1]);
  });
  it("tells resting on something from being buried in it", async () => {
    const on10 = (up: number) => see((m, on) => { m.made(on, "block", "Block", box(100, 60, 30), "petg"); m.buy(on, shop("sensor-x", "Sensor", box(20, 20, 10)), [0, 0, 20 + up]); }); expect(await on10(0)).toEqual([]); expect(await on10(-0.3)).toEqual([]); const [deep] = await on10(-6); expect(deep.what).toMatch(/^No pocket for it in the block/); expect(deep.says).toMatch(/6\.0 mm/);
    const [f] = await see((m, on) => { m.made(on, "block", "Block", box(100, 60, 30), "petg"); m.buy(on, shop("inserts", "Brass inserts", join(...[-1, 1].flatMap((x) => [-1, 1].map((y) => rod(2.5, 6, "z", [x * 40, y * 20, 5])))))); }); expect(f.what).toBe("Buried in the block"); expect(f.says).toMatch(/inserts are/);
  });
});
describe("real machines", () => {
  const every = () => [["drone", drone], ["glider", glider], ["dog", dog], ["vacuum", vacuum]] as const;
  it("gives rows that pass its own checker, worst first", () => {
    for (const [name, b] of every()) { const f = fmea(b), rows = f.map((x) => x.row); expect(rows.length, name).toBeGreaterThan(7); expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length); const bare = rows.map(({ part, job, fails, leads, why, notice, todo, s, o, d }) => ({ part, job, fails, leads, why, notice, todo, s, o, d })), c = checkRows(bare); expect(c.wrong.map((w) => `${name} ${rows[w.n - 1]?.id}: ${w.says}`)).toEqual([]);
      const order = rows.map((r) => ["high", "medium", "low"].indexOf(r.priority)); expect(order, name).toEqual([...order].sort()); for (const r of rows) { expect(r.rpn).toBe(r.s.n * r.o.n * r.d.n); expect(r.priority).toBe(actionPriority(r.s.n, r.o.n, r.d.n)); expect(r.after && r.after[0] * r.after[1] * r.after[2], `${name} ${r.id}`).toBeLessThan(r.rpn); expect([r.part, r.fails, r.leads, r.why, r.todo].join(" "), `${name} ${r.id}`).not.toMatch(/undefined|NaN|Infinity|!|—/); for (const k of r.items ?? []) expect(b.m.items.some((i) => i.key === k)).toBe(true); } }
  });
  it("says what's true of each one, and not of the others", () => {
    const ids = (b: Built) => fmea(b).map((f) => f.row.id); const d = ids(drone), g = ids(glider), o = ids(dog), v = ids(vacuum); for (const x of ["motor-out", "prop-hand", "battery-fire", "radio"]) expect(d).toContain(x); for (const x of ["stall", "reversed", "elevator", "battery-fire"]) expect(g).toContain(x); for (const x of ["servo-cooks", "layers", "pinch"]) expect(o).toContain(x); for (const x of ["hair", "puddle", "wheel-motor"]) expect(v).toContain(x);
    for (const x of ["stall", "servo-cooks", "hair"]) expect(d).not.toContain(x); for (const x of ["prop-hand", "stall", "servo-cooks"]) expect(v).not.toContain(x); expect(o).not.toContain("wheel-motor");
  });
  it("knows what sort of thing it's looking at", async () => {
    const { k, e } = await tools(), kit = (sort: string, way: string) => construct(k, e, compose({ ask: "", name: way, sort, way, extras: [], look: { color: "#ece5cf", accent: "#ff501d", label: "T" } } as unknown as Parameters<typeof compose>[0])), ids = (b: Built) => [...fmea(b).map((f) => f.row.id), ...hazards(b).map((h) => h.hazard.id)];
    const has = (name: string, got: string[], yes: string[], no: string[]) => { for (const x of yes) expect(got, name).toContain(x); for (const x of no) expect(got, name).not.toContain(x); };
    has("ball launcher", ids(kit("handler", "launcher")), ["ball-in-face", "hand-in-wheels", "in-the-way"], ["wheel-motor", "edge", "prop-hand", "pole-falls"]);
    has("weather station", ids(kit("station", "sensors")), ["gauge-blocks", "wind-scale", "reads-warm", "digs", "pole-falls"], ["blade-off", "blade-foot", "lawn-edge", "brake-held-off", "hangs", "brakes"]);
    has("wind turbine", ids(kit("station", "wind turbine")), ["blade-off", "brake-held-off", "pole-falls", "raising"], ["blade-foot", "lawn-edge", "tips-over", "prop-hand", "gauge-blocks", "brakes"]);
    const arm = kit("worn", "arm"), leg = kit("worn", "leg"); has("elbow brace", ids(arm), ["past-straight", "keeps-pushing", "misreads", "rubs", "forced", "battery-fire"], ["layers", "worn-fall", "pinch", "wheel-motor", "hangs", "edge"]); has("knee braces", ids(leg), ["past-straight", "misreads", "worn-fall"], ["layers", "edge", "servo-cooks"]); expect(fits(leg).filter((f) => f.fit.verdict === "hits"), "somebody's own knee isn't a wheel").toEqual([]);
  });
  it("counts servos, not the boards that drive them", () => { const board = { ...dog, m: { ...dog.m, comps: [...dog.m.comps, { ...dog.m.comps.find((c) => c.kind === "module")!, value: "Servo driver board" }] } }; expect(look(dog).wired, "twelve in the legs, two in the neck, and a bus adapter that isn't one").toBe(14); expect(look(dog).drawn).toBe(14); expect(look(board).wired).toBe(14); });
  it("follows the design when it changes", async () => {
    const small = make(FAMILIES.drone, { prop: "3" }), a = fmea(drone).find((f) => f.row.id === "motor-out")!.row, b = fmea(small).find((f) => f.row.id === "motor-out")!.row; expect(a.s.why).not.toBe(b.s.why); const cells = { ...drone, m: { ...drone.m, packs: drone.m.packs.map((p) => ({ ...p, chem: "lfp" as const })) } }; expect(fmea(cells).find((f) => f.row.id === "battery-fire")).toBeUndefined();
    expect(outing(drone, { hours: 10 }).value).toBeLessThan(outing(drone, { hours: 0.1 }).value); expect(outing(dog, { age: 300 }).value).toBeLessThan(outing(dog, { age: 10 }).value); expect(parts(drone).reduce((n, p) => n + p.qty, 0)).toBeGreaterThan(6);
  });
  it("tells a pack that can't give enough from one that only dips", () => {
    const pulls = (amps: number) => fmea({ ...drone, m: { ...drone.m, rotors: drone.m.rotors.map((r) => ({ ...r, imax: amps })) } }).map((f) => f.row).filter((r) => /^(battery-sag|false-empty)$/.test(r.id)), { cells, ah, ohm } = drone.m.packs[0], hold = holdTo(ah * 1000);
    const [hard, ...none] = pulls(45); expect(none).toEqual([]); expect(hard.id).toBe("battery-sag"); expect(hard.why).toContain(`${Math.round((4 * 45) / ah)} C`); expect(hard.todo).toContain(`MOT_BAT_CURR_MAX to ${hold}`);
    const [held1, ...more] = pulls(hold / 4); expect(more).toEqual([]); expect(held1.id).toBe("false-empty"); expect(cells * 3.8 - hold * ohm, "half used and flat out, it really is under the line").toBeLessThan(Number(/BATT_LOW_VOLT,([\d.]+)/.exec(Object.values(drone.m.code).join("\n"))![1])); expect(pulls(5)).toEqual([]);
  });
  it("puts hazards through the three steps in order, and never makes one worse", () => { const LEVELS = ["none", "low", "medium", "serious", "high"], KIND = ["design it out", "guard it", "warn"]; for (const [name, b] of every()) { const h = hazards(b); expect(h.length, name).toBeGreaterThan(1); for (const { hazard: x } of h) { expect(x.steps.map((s) => KIND.indexOf(s.kind)), x.id).toEqual(x.steps.map((s) => KIND.indexOf(s.kind)).sort()); expect(new Set(x.steps.map((s) => s.kind)).size, x.id).toBe(3); expect(LEVELS.indexOf(x.now.level)).toBeLessThanOrEqual(LEVELS.indexOf(x.bare.level)); expect(LEVELS.indexOf(x.after.level)).toBeLessThanOrEqual(LEVELS.indexOf(x.now.level)); } } });
  it("grows a tree for each, with a chance between the biggest set and them all added up", () => { for (const [name, b] of every()) { const t = trees(b); expect(t.length, name).toBeGreaterThan(0); for (const x of t) { const s = solve(x.tree); expect(s.chance).toBeGreaterThanOrEqual(s.sets[0].p * (1 - 1e-9)); expect(s.chance).toBeLessThanOrEqual(s.rough * (1 + 1e-9)); } } });
  it("finds fits in each, with a number and a verdict for every one", () => { for (const [name, b] of every()) { const f = fits(b); expect(f.length, name).toBeGreaterThan(2); for (const { fit: x, ...g } of f) { expect(["goes in by hand", "needs sanding", "rattles", "won't go", "turns freely", "may rub", "hits"]).toContain(x.verdict); expect(Number.isFinite(x.drawn) && Number.isFinite(g.margin), `${name} ${g.id}`).toBe(true); expect(g.ok).toBe(g.margin >= 1); } } });
  it("works out how hard things land", () => { held("Exact: no air to speak of", ["1 kg from 10 m, J", 98.0665, fall(1, 10, 1e-6), 0.1]); const vt = Math.sqrt((2 * 1 * 9.80665) / (1.225 * 0.1)); held("Exact: terminal speed", ["1 kg, 0.1 m² of drag, from 2 km, J", 0.5 * vt * vt, fall(1, 2000, 0.1), 0.1]); });
});
it("rolls the same dice each time", () => { const a = dice(5), b = dice(5), x = Array.from({ length: 1000 }, a); expect(x).toEqual(Array.from({ length: 1000 }, b)); expect(x.every((v) => v >= 0 && v < 1)).toBe(true); expect(Math.abs(x.reduce((s, v) => s + v, 0) / 1000 - 0.5)).toBeLessThan(0.03); });
