// Layout and reach study tests: the T1–T8 cases of design doc 01 §10.
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { Engine } from "../src/bench/sim/engine";
import { layout, type LayoutResult } from "../src/bench/lab/shop/layout";
import { DEFAULTS, grid, job, readLayout, setKnobs } from "../src/bench/shop/layout";
import { t6Shop } from "../src/bench/shop/t6";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";
import { layoutCsv, layoutPack, layoutSvg, modulesCsv, transfersCsv } from "../src/bench/shop/layout-pack";
import type { Finding } from "../src/bench/lab/finding";
import type { ShopPlan } from "../src/bench/shop/plan";

const WASM = "src/bench/sim/engine.wasm";
let e: Engine;
beforeAll(async () => {
  if (!existsSync(WASM)) throw new Error("The engine is missing: " + WASM + ". Build it with sh scripts/build-engine.sh.");
  e = await Engine.load(readFileSync(WASM));
});

const F = (r: LayoutResult, id: string): Finding => {
  const f = r.findings.find((x) => x.id === "shop-layout." + id);
  if (!f) throw new Error("no finding " + id);
  return f;
};
const near = (a: number, b: number, d = 6) => expect(a, a + " should be near " + b).toBeCloseTo(b, d);
const sorted = (ids: string[]) => [...ids].sort();

describe("shop layout", () => {
  it("T1: bay grid", () => {
    const p = t6Shop(),
      g = grid(p),
      L = readLayout(p);
    near(g.frontage, 9.9, 12);
    expect(g.n).toBe(13);
    near(g.spare, 0.15, 12);
    near(g.start, 1.075, 12);
    expect(g.bays.length).toBe(52);
    const row = g.bays.filter((b) => b.side === "A" && b.tier === "L");
    near(row[0].cx, 1.45, 12);
    near(row[12].cx, 10.45, 12);
    near(row[0].x0, 1.075, 12);
    near(row[12].x1, 10.825, 12);
    near(L.corridorW + 2 * L.rackD, L.innerW, 12);
    expect(row[0].x0 + L.toolInset).toBeGreaterThanOrEqual(L.railX0);
    expect(row[12].x1 - L.toolInset).toBeLessThanOrEqual(L.railX1);
    near(row[0].x0 + L.toolInset - L.railX0, 0.175, 9);
    near(L.railX1 - (row[12].x1 - L.toolInset), 0.175, 9);
    expect(g.bays.map((b) => b.id).slice(0, 4)).toEqual(["AL00", "AL01", "AL02", "AL03"]);
    expect(g.bays.some((b) => b.id === "BU12" && b.side === "B" && b.tier === "U" && b.k === 12)).toBe(true);
    const r = layout(p, e);
    const bc = F(r, "bay-count");
    expect(bc.value).toBe(52);
    expect(bc.limit).toBe(48);
    near(bc.margin, 52 / 48, 9);
    expect(bc.ok).toBe(true);
    const rs = F(r, "rail-span");
    expect(rs.value).toBe(13);
    expect(rs.limit).toBe(13);
    near(rs.margin, 1, 9);
    expect(rs.ok).toBe(true);
  });

  it("T2: reach at the corner", () => {
    const p = t6Shop(),
      j = job(p),
      ans = e.shopReach(j);
    const corner = ans.points.filter((q) => j.points[q.index].role === "corner");
    expect(corner.length).toBe(52 * 4);
    const worst = corner.reduce((a, b) => (b.margin < a.margin ? b : a));
    const dHand = Math.sqrt(1.05 ** 2 + 0.45 ** 2);
    expect(Math.abs(worst.dist - dHand)).toBeLessThan(1e-9);
    expect(Math.abs(worst.margin - (1.3 - dHand))).toBeLessThan(1e-9);
    near(worst.dist, 1.14237, 5);
    near(worst.margin, 0.15763, 5);
    near(worst.margin / 0.2, 0.788, 3);
    // bare corner at the back wall, shoulder level is unreachable: margin 0.09170
    near(1.3 - Math.sqrt(1.1 ** 2 + 0.5 ** 2), 0.0917, 5);
    // the hand sums for the candidate fixes
    near(1.3 - Math.sqrt(1.05 ** 2 + 0.3 ** 2), 0.20798, 5);
    near(1.3 - Math.sqrt(1.0 ** 2 + 0.45 ** 2), 0.20341, 5);
    const r = layout(p, e);
    const rc = F(r, "reach-corner");
    expect(rc.ok).toBe(false);
    expect(rc.limit).toBe(0.2);
    near(rc.value, 1.3 - dHand, 9);
    near(rc.margin, (1.3 - dHand) / 0.2, 9);
    expect(rc.says).toContain("1.142");
    expect(rc.says).toContain("0.158");
    const fixes = rc.fixes ?? [];
    const arm = fixes.find((f) => f.change.armReach === 1.35);
    expect(arm, "a 1.35 m arm fix").toBeTruthy();
    near(arm!.margin, (1.35 - dHand) / 0.2, 6);
    near(arm!.margin, 1.038, 3);
    const stroke = fixes.find((f) => f.change.liftZ0 === 0.45 && f.change.liftZ1 === 2.15);
    expect(stroke, "a 1.7 m Z stroke fix").toBeTruthy();
    near(stroke!.margin, (1.3 - Math.sqrt(1.05 ** 2 + 0.3 ** 2)) / 0.2, 5);
    near(stroke!.margin, 1.04, 3);
    const done = layout(setKnobs(p, { armReach: 1.35 }), e);
    expect(F(done, "reach-corner").ok).toBe(true);
  });

  it("T3: payloads", () => {
    const mass = 2.44 * 1.22 * 0.018 * 680;
    near(mass, 36.436032, 6);
    const r = layout(t6Shop(), e);
    const pa = F(r, "payload-arm");
    expect(pa.value).toBe(12);
    near(pa.limit, 14.5, 9);
    near(pa.margin, 12 / 14.5, 9);
    near(pa.margin, 0.828, 3);
    expect(pa.ok).toBe(false);
    const f20 = (pa.fixes ?? []).find((f) => f.change.armPayload === 20),
      f25 = (pa.fixes ?? []).find((f) => f.change.armPayload === 25);
    expect(f20 && f25).toBeTruthy();
    near(f20!.margin, 20 / 14.5, 6);
    near(f20!.margin, 1.379, 3);
    near(f25!.margin, 25 / 14.5, 6);
    near(f25!.margin, 1.724, 3);
    const ps = F(r, "payload-sheet");
    near(ps.limit, mass, 6);
    near(ps.value, 50, 9);
    near(ps.margin, 50 / mass, 6);
    near(ps.margin, 1.372, 3);
    expect(ps.ok).toBe(true);
    // no sheet loader: the arm's own lift
    const r0 = layout(setKnobs(t6Shop(), { sheetLoaderKg: 0 }), e);
    const s0 = F(r0, "payload-sheet");
    near(s0.value, 7, 9);
    near(s0.margin, 7 / mass, 6);
    near(s0.margin, 0.192, 3);
    expect(s0.ok).toBe(false);
    const sf = (s0.fixes ?? []).find((f) => f.change.sheetLoaderKg === 50);
    expect(sf, "the 50 kg loader fix").toBeTruthy();
    near(sf!.margin, 50 / mass, 6);
    // a 35 kg arm with a 5 kg head still cannot lift the sheet; bare it is 0.961
    const r35 = layout(setKnobs(t6Shop(), { sheetLoaderKg: 0, armPayload: 35 }), e);
    const s35 = F(r35, "payload-sheet");
    near(s35.value, 30, 9);
    near(s35.margin, 30 / mass, 6);
    near(s35.margin, 0.823, 3);
    expect(s35.ok).toBe(false);
    near(35 / mass, 0.961, 3);
    near(mass + 5, 41.44, 2);
    // changing armPayload to 35 leaves payload-sheet failing with no loader
    expect(F(r35, "payload-arm").ok).toBe(true);
    expect(F(r35, "payload-sheet").ok).toBe(false);
  });

  it("T4: transfer time", () => {
    const p = t6Shop(),
      ans = e.shopReach(job(p));
    near(ans.reference.tx, 4.75, 9);
    near(ans.reference.tz, 2.1, 9);
    near(ans.reference.tr, 2.0, 9);
    near(ans.reference.travel, 4.75, 9);
    near(ans.reference.handling, 12, 9);
    near(ans.reference.time, 16.75, 9);
    near(ans.reference.toolTime, 24.75, 9);
    // short-move branch: 0.5 m on the rail and 0.25 m on the lift never reach full speed
    const jj = job(p);
    jj.reference = { dx: 0.5, dz: 0.25, yaw: 0 };
    const a2 = e.shopReach(jj);
    near(a2.reference.tx, 1.0, 9);
    near(a2.reference.tz, 1.0, 9);
    near(a2.reference.tr, 0, 12);
    const r = layout(p, e);
    const cy = F(r, "cycle");
    near(cy.value, 16.75, 9);
    near(cy.margin, 20 / 16.75, 9);
    near(cy.margin, 1.194, 3);
    expect(cy.ok).toBe(true);
    expect(cy.says).toContain("16.75");
    const tc = F(r, "tool-change");
    near(tc.value, 24.75, 9);
    near(tc.margin, 20 / 24.75, 9);
    near(tc.margin, 0.808, 3);
    expect(tc.ok).toBe(false);
    const fix = (tc.fixes ?? [])[0];
    expect(fix).toBeTruthy();
    expect(fix.change.tTool).toBe(3.2);
    near(fix.margin, 20 / 19.95, 9);
    near(fix.margin, 1.003, 3);
    const r2 = layout(setKnobs(p, { tTool: 3.2 }), e);
    near(F(r2, "tool-change").value, 19.95, 9);
    expect(F(r2, "tool-change").ok).toBe(true);
    // the table rows of §6, read from the transfer-time plot
    const plot = r.plots.find((q) => q.name.includes("Transfer time"));
    expect(plot, "transfer time plot").toBeTruthy();
    expect(plot!.lines.length).toBe(6);
    const at = (name: string, d: number) => plot!.lines.find((l) => l.name === name)!.at.find((q) => Math.abs(q[0] - d) < 1e-9)![1];
    const rows: [number, number, number, number][] = [
      [0.75, 13.22, 14.1, 22.1],
      [1.5, 13.75, 14.1, 22.1],
      [3, 14.75, 14.75, 22.75],
      [4.5, 15.75, 15.75, 23.75],
      [6, 16.75, 16.75, 24.75],
      [9, 18.75, 18.75, 26.75],
    ];
    for (const [d, same, other, tool] of rows) {
      near(at("same side, same tier", d), same, 2);
      near(at("other side and tier", d), other, 2);
      near(at("other side and tier, with tool change", d), tool, 2);
    }
  });

  it("T5: collision and obstacles", () => {
    const p = t6Shop(),
      r = layout(p, e),
      col = F(r, "collision");
    const j = job(p),
      ans = e.shopReach(j);
    const worst = Math.min(...ans.transfers.map((t) => t.clear));
    near(col.value, worst, 12);
    expect(col.limit).toBe(0.03);
    expect(col.value).toBeLessThanOrEqual(0.025);
    expect(col.ok).toBe(false);
    expect(col.says).toContain("blocked");
    expect(col.pairs && col.pairs.length).toBeGreaterThan(0);
    expect(col.pairs![0][0].length).toBeGreaterThan(0);
    expect(col.pairs![0][1].length).toBeGreaterThan(0);
    // timing stays on the answer even when the move is blocked
    expect(ans.transfers[0].blocked).toBe(true);
    near(ans.transfers[0].time, 16.75, 9);
    // clean opening: only the bottom shelves are solid; the 0.60 m tray clears the shelf by 0.025 m static, 0.01507 m swept
    const shelves = [
      { name: "bottom shelf A", lo: [0, 0.45, 0] as [number, number, number], hi: [11.9, 1.1, 0.1] as [number, number, number] },
      { name: "bottom shelf B", lo: [0, -1.1, 0] as [number, number, number], hi: [11.9, -0.45, 0.1] as [number, number, number] },
    ];
    const jo = job(p, [{ from: "AL02", to: "BU10" }]);
    jo.obstacles = shelves;
    const to = e.shopReach(jo).transfers[0];
    expect(to.blocked).toBe(true);
    expect(to.verified).toBe(true);
    expect(to.part).toBe("load");
    expect(to.obstacle).toBe(0);
    near(to.clear, 0.025 - 0.695 / 70, 9);
    near(to.clear, 0.01507, 5);
    near(0.075 - 0.695 / 70, 0.06507, 5);
    // a 0.72 m tray: side gap 0.015 m, blocked
    const j72 = job(p, [{ from: "AL02", to: "BU10" }]);
    j72.obstacles = shelves.map((o) => ({ ...o }));
    j72.loads[0] = { ...j72.loads[0], w: 0.72 };
    const t72 = e.shopReach(j72).transfers[0];
    expect(t72.blocked).toBe(true);
    near(t72.clear, 0.015 - 0.695 / 70, 9);
    // control: an isolated tray raised 0.25 m above the bay floor clears the shelf by 0.075 m less half a step
    const jc = job(p, [{ from: "AL02", to: "AL02" }]);
    jc.obstacles = [shelves[0]];
    jc.points = jc.points.map((q) => (q.bay === 2 && q.role !== "corner" ? { ...q, z: 0.35 } : q));
    const tc = e.shopReach(jc).transfers[0];
    expect(tc.blocked).toBe(false);
    near(tc.clear, 0.075 - 0.695 / 70, 9);
    expect(tc.clear).toBeGreaterThanOrEqual(0.03);
    // solid front in the opening: overlap, and the obstacle is named by its index
    const jf = job(p, [{ from: "AL02", to: "BU10" }]);
    jf.obstacles = [...shelves.map((o) => ({ ...o }))];
    const fi = jf.obstacles.length;
    jf.obstacles.push({ name: "solid front", lo: [2.6, 0.45, 0.1], hi: [3.3, 0.75, 1.15] });
    const tf = e.shopReach(jf).transfers[0];
    expect(tf.blocked).toBe(true);
    expect(tf.clear).toBeLessThan(0);
    expect(tf.part).toBe("load");
    expect(tf.obstacle).toBe(fi);
    expect(jf.obstacles[tf.obstacle].name).toBe("solid front");
    // a missing path never passes: drop the pick point
    const jm = job(p, [{ from: "AL02", to: "BU10" }]);
    jm.obstacles = shelves.map((o) => ({ ...o }));
    jm.points = jm.points.filter((q) => !(q.bay === 2 && q.role !== "corner"));
    const tm = e.shopReach(jm).transfers[0];
    expect(tm.blocked).toBe(true);
    expect(tm.verified).toBe(false);
    near(tm.time, 16.75, 9);
  });

  it("T6: full grid", () => {
    const p = t6Shop(),
      r = layout(p, e);
    expect(p.modules.length).toBe(51);
    expect(grid(p).bays.length).toBe(52);
    expect(r.answer.counts.points).toBe(260);
    expect(r.answer.counts.transfers).toBe(2);
    const checks = r.findings.filter((f) => !f.advice),
      advice = r.findings.filter((f) => f.advice);
    expect(checks.length).toBe(15);
    expect(advice.length).toBe(2);
    const failing = checks.filter((f) => !f.ok).map((f) => f.id.replace("shop-layout.", ""));
    expect(sorted(failing)).toEqual(["bay-fit", "collision", "payload-arm", "reach-corner", "tool-change"]);
    const passing = checks.filter((f) => f.ok).map((f) => f.id.replace("shop-layout.", ""));
    expect(sorted(passing)).toEqual(["bay-count", "coverage", "cycle", "dead-zone", "door-gauge", "module-removal", "payload-sheet", "rail-span", "upper-service", "walkway"]);
    // nine screens pass
    expect(F(r, "bay-count").value).toBe(52);
    expect(F(r, "rail-span").value).toBe(13);
    expect(F(r, "coverage").value).toBe(100);
    near(F(r, "coverage").margin, 1, 9);
    near(F(r, "dead-zone").value, 0.695, 9);
    near(F(r, "dead-zone").margin, 0.695 / 0.25, 6);
    near(F(r, "payload-sheet").margin, 1.372, 3);
    near(F(r, "cycle").value, 16.75, 9);
    near(F(r, "door-gauge").value, 0.07, 9);
    near(F(r, "door-gauge").margin, 0.07 / 0.05, 6);
    expect(F(r, "module-removal").value).toBe(210);
    near(F(r, "module-removal").margin, 250 / 210, 6);
    expect(F(r, "upper-service").value).toBe(62);
    near(F(r, "upper-service").margin, 80 / 62, 6);
    // five fail
    expect(F(r, "bay-fit").value).toBeCloseTo(0, 9);
    expect(F(r, "bay-fit").ok).toBe(false);
    expect(F(r, "bay-fit").says).toContain("router");
    expect(F(r, "bay-fit").says).toContain("touches the top beam");
    near(F(r, "reach-corner").value, 0.15763, 5);
    expect(F(r, "collision").value).toBeLessThanOrEqual(0.025);
    near(F(r, "payload-arm").margin, 12 / 14.5, 9);
    expect(F(r, "payload-arm").ok).toBe(false);
    near(F(r, "tool-change").value, 24.75, 9);
    expect(F(r, "tool-change").ok).toBe(false);
    // stowed walkway: gross only, unverified
    const w = F(r, "walkway");
    expect(w.ok).toBe(true);
    expect(w.value).toBeLessThanOrEqual(900);
    expect(w.says).toMatch(/gross|subtract/);
    // advice: sheet column and corridor gauge
    const sc = F(r, "sheet-column"),
      cg = F(r, "corridor-gauge");
    expect(sc.advice).toBe(true);
    expect(cg.advice).toBe(true);
    near(sc.value, 2.4, 9);
    near(sc.limit, 2.44, 9);
    near(sc.margin, 2.4 / 2.44, 6);
    expect(sc.ok).toBe(false);
    near(cg.value, 0.9, 9);
    near(cg.limit, 2.2, 9);
    near(cg.margin, 0.9 / 2.2, 6);
    expect(cg.ok).toBe(false);
    // the fixes named in §7
    const bf = (F(r, "bay-fit").fixes ?? []).find((f) => f.change.routerH === 2.38);
    expect(bf, "routerH 2.38").toBeTruthy();
    near(bf!.margin, 1.0, 6);
    // all four changes only clear their own screens: no integrated pass
    const short = layout(setKnobs(p, { routerH: 2.38, armReach: 1.35, armPayload: 20, tTool: 3.2 }), e);
    expect(sorted(short.findings.filter((f) => !f.ok && !f.advice).map((f) => f.id.replace("shop-layout.", "")))).toEqual(["collision"]);
    // the diagram: 4 × 13 cells, router bays bad, the rest warn (reach margin below target), bands to scale
    expect(r.diagram.rows).toEqual(["AL", "AU", "BL", "BU"]);
    expect(r.diagram.cols.length).toBe(13);
    expect(r.diagram.cells.length).toBe(52);
    expect(r.diagram.cells.find((c) => c.bay === "AL01")!.state).toBe("bad");
    expect(r.diagram.cells.find((c) => c.bay === "AU01")!.state).toBe("bad");
    expect(r.diagram.cells.find((c) => c.bay === "BU10")!.state).toBe("warn");
    expect(r.diagram.cells.find((c) => c.bay === "BU10")!.module).toBe("tray-BU10");
    expect(r.diagram.bands.some((b) => b.name === "corridor" && b.y0 === -0.45 && b.y1 === 0.45)).toBe(true);
    // tables for make_files
    const b10 = r.tables.bays.find((b) => b.id === "BU10")!;
    expect(b10.moduleId).toBe("tray-BU10");
    near(b10.pickX as number, 8.95, 9);
    near(b10.pickY as number, -0.695, 9);
    near(b10.pickZ as number, 1.4, 9);
    const router = r.tables.modules.find((m) => m.id === "router")!;
    expect(router.merged).toBe(true);
    expect(router.tier).toBe("both");
    expect(router.bays).toEqual(["AL01", "AU01"]);
    expect(r.tables.modules.length).toBe(51);
    expect(r.tables.transfers.length).toBe(2);
    expect(r.tables.transfers[0]).toMatchObject({ from: "AL02", to: "BU10", toolChange: false, blocked: true });
    near(r.tables.transfers[0].dx, 6.0, 9);
  });

  it("T7: failure cases", () => {
    const base = t6Shop();
    const mb = (p: ShopPlan, id: string) => p.modules.find((m) => m.id === id)!;
    // (a) one bay has no pick point
    const pa = t6Shop();
    mb(pa, "tray-AL07").points = [];
    const ra = layout(pa, e),
      cov = F(ra, "coverage");
    expect(cov.ok).toBe(false);
    near(cov.value, (100 * 51) / 52, 9);
    near(cov.margin, 51 / 52, 9);
    expect(cov.says).toContain("98.08");
    expect(cov.says).toContain("AL07");
    // (b) a transfer names bay index 52
    expect(() => e.shopReach(job(base, [{ from: 52, to: 0 }]))).toThrow(/transfer 0: no bay 52/);
    const pb = t6Shop();
    pb.transfers = [{ from: 52, to: 0 }];
    expect(() => layout(pb, e)).toThrow(/transfer 0: no bay 52/);
    // (c) armReach 0 or NaN, railX1 < railX0: throws, no finding returned
    const pc = t6Shop();
    pc.layout = { armReach: 0 };
    expect(() => layout(pc, e)).toThrow(/armReach/);
    pc.layout = { armReach: NaN };
    expect(() => layout(pc, e)).toThrow(/armReach must be a number/);
    pc.layout = { railX1: 0.5 };
    expect(() => layout(pc, e)).toThrow(/railX1/);
    expect(() => layout({ ...t6Shop(), modules: [] }, e)).toThrow(/no modules/);
    expect(() => layout(base, null as unknown as Engine)).toThrow(/engine/);
    // (d) a 0.80 m wide module in a 0.75 m bay
    const pd = t6Shop();
    mb(pd, "tray-AL09").w = 0.8;
    const fd = F(layout(pd, e), "bay-fit");
    expect(fd.ok).toBe(false);
    near(fd.value, -0.025, 9);
    near(fd.margin, -1.25, 9);
    expect(fd.says).toContain("overlaps");
    // (e) the 480 kg mill swapped into AU06; a piece of 260 kg
    const pe = t6Shop();
    mb(pe, "mill").bay = "AU06";
    mb(pe, "tray-AU06").bay = "AL02";
    const re = layout(pe, e),
      us = F(re, "upper-service");
    expect(us.ok).toBe(false);
    expect(us.value).toBe(480);
    near(us.margin, 80 / 480, 9);
    near(us.margin, 0.167, 3);
    const move = (us.fixes ?? [])[0];
    expect(move, "a move-down fix").toBeTruthy();
    expect(typeof move.change["mill.bay"]).toBe("string");
    expect(layout(setKnobs(pe, {}), e)).toBeTruthy();
    const pe2 = t6Shop();
    mb(pe2, "oven").pieces = [260, 100, 20];
    const mr = F(layout(pe2, e), "module-removal");
    expect(mr.ok).toBe(false);
    expect(mr.value).toBe(260);
    near(mr.margin, 250 / 260, 9);
    near(mr.margin, 0.962, 3);
    // (f) endZone 0.5 each end: 14 positions, 56 bays, rail covers only 12 of 14
    const pf = setKnobs(t6Shop(), { endZone: 0.5 });
    expect(grid(pf).n).toBe(14);
    expect(grid(pf).bays.length).toBe(56);
    const rf = layout(pf, e);
    expect(F(rf, "bay-count").value).toBe(56);
    near(F(rf, "bay-count").margin, 56 / 48, 6);
    expect(F(rf, "bay-count").ok).toBe(true);
    const rspan = F(rf, "rail-span");
    expect(rspan.ok).toBe(false);
    expect(rspan.value).toBe(12);
    expect(rspan.limit).toBe(14);
    near(rspan.margin, 12 / 14, 9);
    near(rspan.margin, 0.857, 3);
    expect(rspan.says).toMatch(/position 0 reaches 0\.200 m past the rail/);
    expect((rspan.fixes ?? []).some((f) => f.change.endZone === 1.0)).toBe(true);
    // (g) kernel-only R 0.80, links 0.40 each, bypassing the page ranges
    const pg = setKnobs(t6Shop(), { armReach: 0.8, armUpper: 0.4, armLower: 0.4 });
    const rg = layout(pg, e);
    const gcorner = F(rg, "reach-corner"),
      gcov = F(rg, "coverage");
    near(gcorner.value, 0.8 - Math.sqrt(1.305), 6);
    near(gcorner.value, -0.3424, 4);
    expect(gcorner.ok).toBe(false);
    expect(gcov.value).toBe(0);
    expect(gcov.ok).toBe(false);
  });

  it("pack files", () => {
    const p = t6Shop(),
      r = layout(p, e);
    const lc = layoutCsv(r.tables);
    expect(lc.split("\n")[0]).toBe("bay,side,tier,k,x0,x1,y0,y1,z0,z1,module,module_kg,pick_x,pick_y,pick_z");
    expect(lc.trim().split("\n").length).toBe(53);
    const mc = modulesCsv(r.tables);
    expect(mc.split("\n")[0]).toBe("module,bays,w,d,h,kg,pieces,tier,merged");
    expect(mc.trim().split("\n").length).toBe(52);
    const rc = mc.split("\n").find((l) => l.startsWith("router,"))!;
    expect(rc).toContain("AL01 AU01");
    expect(rc).toContain(",both,yes");
    const tc = transfersCsv(r.tables);
    expect(tc.split("\n")[0]).toBe("from,to,distance_m,lift_m,turn_deg,time_s,travel_s,tool_change,clear_m,blocked,pair");
    expect(tc.trim().split("\n").length).toBe(3);
    expect(tc.split("\n")[1].startsWith("AL02,BU10,6,0.8,180,16.75,4.75,no")).toBe(true);
    const svg = layoutSvg(r.diagram);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trim().endsWith("</svg>")).toBe(true);
    expect((svg.match(/<rect /g) ?? []).length).toBeGreaterThanOrEqual(52 + r.diagram.bands.length);
    // a failing layout yields no files, only its blockers
    const pack = layoutPack(p, e);
    expect(Object.keys(pack.files)).toEqual([]);
    expect(pack.blockers.length).toBe(5);
    expect(
      layoutPack(t6Shop(), e)
        .blockers.map((b) => b.id)
        .includes("shop-layout.collision"),
    ).toBe(true);
  });

  it("T8: time budget, repeatability and the study registry", () => {
    const p = t6Shop();
    const n = grid(p).bays.length,
      all: { from: number; to: number }[] = [];
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) all.push({ from: a, to: b });
    expect(all.length).toBe(2704);
    p.transfers = all;
    const j = job(p);
    expect(j.points.length).toBe(260);
    expect(j.transfers.length).toBe(2704);
    let t0 = performance.now();
    const ans = e.shopReach(j);
    const callMs = performance.now() - t0;
    expect(callMs, "one shopReach call takes " + callMs.toFixed(1) + " ms").toBeLessThanOrEqual(300);
    const times: number[] = [];
    for (let i = 0; i < 3; i++) {
      t0 = performance.now();
      layout(p, e);
      times.push(performance.now() - t0);
    }
    expect(Math.max(...times), "whole study takes " + Math.max(...times).toFixed(1) + " ms").toBeLessThanOrEqual(2000);
    // two runs give bit-identical numbers
    expect(JSON.stringify(layout(p, e))).toBe(JSON.stringify(layout(p, e)));
    // timing statistics over all ordered pairs (section 6, handed to doc 04)
    const ts = ans.transfers.map((t) => t.time).sort((a, b) => a - b);
    const mean = ts.reduce((a, b) => a + b, 0) / ts.length,
      med = (ts[ts.length / 2 - 1] + ts[ts.length / 2]) / 2;
    near(mean, 15.08, 2);
    near(med, 14.75, 2);
    near(ts[Math.ceil(0.95 * ts.length) - 1], 17.75, 2);
    near(ts[0], 12.0, 2);
    near(ts[ts.length - 1], 18.75, 2);
    expect(ts.filter((t) => t > 20 + 1e-9).length).toBe(0);
    const tool = Object.assign({}, j, { transfers: j.transfers.map((t) => ({ ...t, toolChange: true })) });
    const at = e.shopReach(tool).transfers.map((t) => t.time);
    expect(at.filter((t) => t > 20 + 1e-9).length).toBe(2652);
    near(Math.max(...at), 26.75, 2);
    // registry
    const entry = shopStudies(p).find((s) => s.id === "shop-layout");
    expect(entry).toMatchObject({ id: "shop-layout", group: "space", name: "Layout and reach", takes: 0.5 });
    expect(shopStudies(p).find((s) => s.id === "shop-power")).toBeTruthy();
    const via = shopStudy(p, e, "shop-layout");
    expect(via.findings).toEqual(layout(p, e).findings);
    expect((via.data as { diagram?: unknown }).diagram).toBeTruthy();
    expect(() => shopStudy(p, e, "nope")).toThrow(/Unknown shop study/);
    expect(() => shopStudy(t6Shop(), null, "shop-layout")).toThrow(/engine/);
    expect(DEFAULTS.armReach).toBe(1.3);
  }, 30000);
});
