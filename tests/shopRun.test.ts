// Throughput and storage study tests: the T1–T8 cases of design 04 §10.
import { describe, expect, it } from "vitest";
import type { Finding } from "../src/bench/lab/finding";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runBlockers, runPack, runPlanMarkdown, runShop, traySheetCsv, type RunResult } from "../src/bench/lab/shop/run";
import { referenceShop } from "../src/bench/shop/reference";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";
import { t6Jobs, type RunJob, type RunOp, type StationType } from "../src/bench/shop/run";
import { RunChart, RunPanel, RunTimeline, RunUtilisation } from "../src/bench/ui/Run";

const F = (r: RunResult, id: string): Finding => {
  const f = r.findings.find((x) => x.id === "shop-run." + id);
  if (!f) throw new Error("no finding shop-run." + id);
  return f;
};
const near = (a: number, b: number, d = 6) => expect(a, a + " should be near " + b).toBeCloseTo(b, d);
const op = (station: StationType, minutes: number, name?: string): RunOp => ({ station, minutes, ...(name ? { name } : {}) });
const job = (id: string, product: string, ops: RunOp[], trayKg = 5, extra: Partial<RunJob> = {}): RunJob => ({ id, product, family: product, trayKg, ops, ...extra });
const oneCopy: Record<StationType, number> = { router: 1, mill: 1, printer: 1, oven: 1, harness: 1, assembly: 1, inspect: 1, test: 1 };
const base = { transferSec: 20, trays: 40, storageBays: 41, traysPerBay: 1, buffer: 2, armKg: 12 };
const station = (r: RunResult, id: string) => r.stations.find((s) => s.station === id)!;

describe("shop throughput and storage", () => {
  it("T1: one product, one station", () => {
    const r = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [op("router", 30, "Route frame")])] });
    expect(r.finishSec).toBe(1840);
    near(r.finishMin!, 30.6666667, 5);
    expect(r.transfers).toBe(2);
    expect(r.moves).toEqual([
      { job: "drone-1", from: "storage", to: "router-1", start: 0, end: 20 },
      { job: "drone-1", from: "router-1", to: "out", start: 1820, end: 1840 },
    ]);
    const load = F(r, "station-load.router-1");
    expect(load.value).toBe(97.8);
    const finish = F(r, "finish");
    near(finish.value, 30.6666667, 5);
    expect(finish.limit).toBe(480);
    expect(finish.ok).toBe(true);
    const trays = F(r, "trays");
    expect(trays.value).toBe(1);
    expect(trays.limit).toBe(40);
    expect(trays.ok).toBe(true);
    expect(r.queue.highWater["router-1"]).toBe(1);
    expect(r.jobs[0].finish).toBe(1840);
    expect(station(r, "router-1").busyMin).toBe(30);
  });

  it("T2: two stations in series", () => {
    const r = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [op("router", 20), op("printer", 10)])] });
    expect(r.moves).toEqual([
      { job: "drone-1", from: "storage", to: "router-1", start: 0, end: 20 },
      { job: "drone-1", from: "router-1", to: "printer-1", start: 1220, end: 1240 },
      { job: "drone-1", from: "printer-1", to: "out", start: 1840, end: 1860 },
    ]);
    expect(r.finishSec).toBe(1860);
    near(r.finishMin!, 31, 9);
    expect(r.transfers).toBe(3);
    expect(station(r, "router-1").busyMin).toBe(20);
    expect(station(r, "printer-1").busyMin).toBe(10);
  });

  it("T3: two operations with layout move times", () => {
    const routes = [
      { from: "storage", to: "router-1", sec: 15 },
      { from: "router-1", to: "mill-1", sec: 25 },
      { from: "mill-1", to: "out", sec: 20 },
    ];
    const r = runShop({ ...base, copy: oneCopy, routes, jobs: [job("drone-1", "drone", [op("router", 3), op("mill", 2)])] });
    expect(r.moves.map((m) => [m.start, m.end])).toEqual([
      [0, 15],
      [195, 220],
      [340, 360],
    ]);
    expect(r.finishSec).toBe(360);
    near(r.finishMin!, 6, 9);
    expect(r.transfers).toBe(3);
    const handoff = F(r, "handoff");
    expect(handoff.value).toBe(3);
    expect(handoff.limit).toBe(3);
    expect(handoff.ok).toBe(true);
    expect(handoff.says).toContain("25 s");
    expect(r.findings.some((f) => f.unchecked)).toBe(false);
  });

  it("T4: two jobs share one station and robot", () => {
    const jobs = [job("drone-1", "drone", [op("router", 10), op("mill", 8)]), job("drone-2", "drone", [op("router", 10), op("mill", 8)])];
    const r = runShop({ ...base, copy: oneCopy, jobs });
    expect(r.finishSec).toBe(1740);
    near(r.finishMin!, 29, 9);
    expect(r.transfers).toBe(6);
    expect(station(r, "router-1").busyMin).toBe(20);
    expect(station(r, "mill-1").busyMin).toBe(16);
    expect(r.queue.highWater["router-1"]).toBe(1);
    expect(r.queue.longestWait["router-1"]).toBe(580);
    expect(r.changeovers).toEqual([]);
    expect(F(r, "changeover").value).toBe(0);
    // the worked example in §6.5
    expect(r.moves.map((m) => [m.from, m.to, m.start, m.end])).toEqual([
      ["storage", "router-1", 0, 20],
      ["storage", "router-1", 20, 40],
      ["router-1", "mill-1", 620, 640],
      ["mill-1", "out", 1120, 1140],
      ["router-1", "mill-1", 1220, 1240],
      ["mill-1", "out", 1720, 1740],
    ]);
    const load = F(r, "station-load.router-1");
    near(load.value, (20 / 29) * 100, 1);
  });

  it("T5: the 40-tray limit and storage", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => job(`drone-${i + 1}`, "drone", [op("router", 1)]));
    const a = runShop({ ...base, copy: oneCopy, jobs: many(38) });
    expect(F(a, "trays").ok).toBe(true);
    expect(F(a, "trays").value).toBe(38);
    expect(F(a, "trays").limit).toBe(40);
    near(F(a, "trays").margin, 40 / 38, 9);
    expect(a.finishSec).toBe(2320);
    near(a.finishMin!, 38.6666667, 5);
    expect(a.transfers).toBe(76);
    expect(F(a, "finish").ok).toBe(true);
    const b = runShop({ ...base, copy: oneCopy, jobs: many(45) });
    expect(F(b, "trays").ok).toBe(false);
    expect(F(b, "trays").value).toBe(45);
    expect(F(b, "trays").limit).toBe(40);
    expect(F(b, "finish").ok).toBe(false);
    expect(F(b, "finish").says).toContain("5 jobs never start");
    expect(F(b, "finish").says).toContain("five unstarted jobs");
    expect(b.unstarted).toBe(5);
    expect(b.jobs.filter((j) => j.status === "unstarted").length).toBe(5);
    const c = runShop({ ...base, copy: oneCopy, storageBays: 32, jobs: many(38) });
    expect(F(c, "trays").ok).toBe(false);
    expect(F(c, "trays").value).toBe(38);
    expect(F(c, "trays").limit).toBe(32);
    expect(c.unstarted).toBe(6);
    expect(F(c, "finish").says).toContain("6 jobs never start");
    const d = runShop({ ...base, copy: oneCopy, trays: 45, storageBays: 45, jobs: many(45) });
    near(d.finishMin!, 2740 / 60, 6);
    expect(F(d, "finish").ok).toBe(true);
    expect(F(d, "trays").ok).toBe(true);
    expect(d.transfers).toBe(90);
    // T5 capacity is reported even for small queues
    const cap = F(d, "trays.capacity");
    expect(cap.value).toBe(45);
    expect(cap.limit).toBe(40);
    expect(cap.ok).toBe(true);
    const small = F(a, "trays.capacity");
    expect(small.value).toBe(40);
    expect(small.ok).toBe(true);
  });

  it("T6: target mix", () => {
    const r = runShop(referenceShop(), { jobs: t6Jobs() });
    expect(r.finishSec).toBe(30340);
    near(r.finishMin!, 30340 / 60, 6);
    expect(r.finishMin).toBeCloseTo(505.667, 3);
    expect(r.transfers).toBe(102);
    expect(r.robotBusySec).toBe(2040);
    const fin = F(r, "finish");
    expect(fin.ok).toBe(false);
    near(fin.value, 30340 / 60, 6);
    near(fin.margin, 480 / (30340 / 60), 6);
    near(fin.margin, 0.949, 3);
    expect(fin.says).toContain("30,340 s");
    expect(fin.says).toContain("8 h 25 min 40 s");
    const tr = F(r, "transfers");
    expect(tr.ok).toBe(true);
    expect(tr.value).toBe(2040);
    expect(tr.limit).toBe(28800);
    near(tr.margin, 28800 / 2040, 6);
    near(tr.margin, 14.12, 2);
    expect(tr.says).toContain("102 transfers");
    const trays = F(r, "trays");
    expect(trays.value).toBe(7);
    expect(trays.limit).toBe(40);
    near(trays.margin, 40 / 7, 6);
    near(trays.margin, 5.714, 3);
    const co = F(r, "changeover");
    expect(co.value).toBe(45);
    expect(co.limit).toBe(120);
    near(co.margin, 120 / 45, 6);
    near(co.margin, 2.667, 3);
    expect(co.ok).toBe(true);
    expect(r.changeovers.map((c) => [c.fromFamily, c.toFamily, c.stopMin])).toEqual([
      ["humanoid", "drone", 45],
      ["drone", "furniture", 20],
    ]);
    const ho = F(r, "handoff");
    expect(ho.value).toBe(102);
    expect(ho.limit).toBe(102);
    expect(ho.margin).toBe(1);
    expect(ho.ok).toBe(true);
    const bn = F(r, "bottleneck"),
      al = F(r, "station-load.assembly-1");
    expect(al.value).toBe(35.4);
    near(station(r, "assembly-1").busyMin, 179, 9);
    expect(bn.value).toBe(35.4);
    expect(station(r, "assembly-1").processingMin).toBe(139);
    expect(station(r, "assembly-1").changeoverMin).toBe(40);
    const totalStationMinutes = r.stations.reduce((s, x) => s + x.busyMin, 0);
    near(totalStationMinutes, 976, 6);
    expect(r.jobs.filter((j) => j.onTime).map((j) => j.id)).toEqual(["humanoid-1", "drone-1", "drone-2", "drone-3", "drone-4", "drone-5"]);
    expect(r.onTime).toBe(6);
    expect(r.jobs.find((j) => j.id === "furniture-1")!.finish).toBe(30340);
    for (const st of ["router-1", "mill-1", "printer-1", "oven-1", "harness-1", "assembly-1", "inspect-1", "test-1"]) {
      expect(r.queue.highWater[st], st).toBe(1);
    }
    // copy 2 has fixture changeovers but no pinned operations, so no tray arrives there
    expect(r.queue.highWater["printer-2"]).toBe(0);
    expect(r.queue.highWater["assembly-2"]).toBe(0);
    expect(r.queue.longestWait["assembly-1"]).toBe(0);
    // the twelve drone-1 move starts relative to the start of its campaign at 13,080 s
    const campaignStart = 13080;
    const d1 = r.moves.filter((m) => m.job === "drone-1").map((m) => m.start - campaignStart);
    expect(d1).toEqual([0, 620, 1360, 2100, 2540, 3040, 3480, 3860, 4480, 4980, 5240, 5740]);
    // completed kits by type against both mixes, and automatic moves
    expect(r.completedByProduct).toMatchObject({ humanoid: 1, drone: 5, furniture: 1 });
    expect(r.mixes.demo.complete).toBe(true);
    expect(r.mixes.target.complete).toBe(true);
    expect(r.mixes.target.onTimeOk).toBe(false);
    const aut = F(r, "automatic");
    expect(aut.ok).toBe(true);
    expect(aut.value).toBe(100);
    expect(aut.limit).toBe(90);
    expect(r.automatic.interventions).toBe(0);
    expect(r.automatic.doorOpens).toBe(0);
    expect(aut.says).toContain("0 interventions");
    expect(aut.says).toContain("0 door openings");
    // finished job list and timeline
    expect(r.timeline.length).toBeGreaterThan(95);
    expect(r.timeline.every((b) => b.kind === "run" || b.kind === "changeover")).toBe(true);
    // fixes for the finish check: one drone and halving changeovers
    const fixes = fin.fixes ?? [];
    expect(fixes.find((f) => f.change.changeoverScale === 0.5)).toBeTruthy();
    const byDefault = runShop(referenceShop());
    expect(byDefault.finishSec).toBe(30340);
    expect(byDefault.findings.find((f) => f.id === "shop-run.finish")!.fixes?.some((f) => f.change["jobCount.drone"] === 1)).toBe(true);
    const one = runShop(referenceShop(), { jobs: t6Jobs(false, 1) });
    expect(one.finishSec).toBe(24660);
  });

  it("T7: failures must fail loud", () => {
    // (a) no operations
    const a = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [])] });
    expect(F(a, "finish").ok).toBe(false);
    expect(F(a, "finish").says).toContain("no operations for drone");
    const rest = a.findings.filter((f) => f.id !== "shop-run.finish");
    expect(rest.length).toBeGreaterThan(5);
    expect(rest.every((f) => f.unchecked === true && f.says.includes("not checked"))).toBe(true);
    // (b) unknown station
    const b = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [op("welder" as StationType, 5)])] });
    expect(F(b, "finish").ok).toBe(false);
    expect(F(b, "finish").says).toContain("unknown station type welder");
    for (const t of ["router", "mill", "printer", "oven", "harness", "assembly", "inspect", "test"]) expect(F(b, "finish").says).toContain(t);
    expect(b.findings.filter((f) => f.id !== "shop-run.finish").every((f) => f.unchecked === true)).toBe(true);
    // (c) unreachable move on T2
    const routes = [
      { from: "storage", to: "router-1", sec: 20 },
      { from: "router-1", to: "printer-1", sec: 20, reachable: false },
      { from: "printer-1", to: "out", sec: 20 },
    ];
    const c = runShop({ ...base, copy: oneCopy, routes, jobs: [job("drone-1", "drone", [op("router", 20), op("printer", 10)])] });
    const ho = F(c, "handoff");
    expect(ho.ok).toBe(false);
    expect(ho.value).toBe(1);
    expect(ho.limit).toBe(3);
    expect(ho.says).toContain("1 reachable of 3 moves");
    expect(ho.says).toContain("move 2");
    expect(ho.says).toMatch(/router-1 . printer-1/);
    expect(F(c, "finish").ok).toBe(false);
    expect(c.stopped).toBe(true);
    expect(c.moves.length).toBe(1);
    // (d) trays exhausted
    const many = (n: number) => Array.from({ length: n }, (_, i) => job(`drone-${i + 1}`, "drone", [op("router", 1)]));
    const d = runShop({ ...base, copy: oneCopy, jobs: many(45) });
    expect(F(d, "trays").ok).toBe(false);
    expect(F(d, "trays").value).toBe(45);
    expect(F(d, "trays").limit).toBe(40);
    expect(F(d, "finish").ok).toBe(false);
    expect(F(d, "finish").says).toContain("five unstarted jobs");
    expect(d.unstarted).toBe(5);
    // (e) over 8 h: ten drones with T6 spacing
    const e = runShop(referenceShop(), { jobs: t6Jobs(true, 10) });
    expect(e.finishSec).toBe(37440);
    near(e.finishMin!, 624, 9);
    near(F(e, "finish").margin, 480 / 624, 6);
    near(F(e, "finish").margin, 0.769, 3);
    expect(e.findings.find((f) => f.id === "shop-run.handoff")!.limit).toBe(162);
    expect(e.transfers).toBe(162);
    expect(e.onTime).toBe(9);
    for (const id of ["drone-9", "drone-10", "furniture-1"]) {
      const j = e.jobs.find((x) => x.id === id)!;
      expect(j.finish!, id).toBeGreaterThan(480 * 60);
    }
    // (f) changeover over 2 h, and serial normal swaps
    const f = runShop(referenceShop(), { jobs: t6Jobs(), changeoverMin: { mill: 150 } });
    const fc = F(f, "changeover");
    expect(fc.ok).toBe(false);
    expect(fc.value).toBe(150);
    expect(fc.limit).toBe(120);
    near(fc.margin, 0.8, 9);
    expect(f.finishSec).toBe(36640);
    near(f.finishMin!, 610 + 40 / 60, 6);
    const fs = runShop(referenceShop(), { jobs: t6Jobs(), changeoverSwap: "serial" });
    const fsc = F(fs, "changeover");
    expect(fsc.ok).toBe(false);
    expect(fsc.value).toBe(180);
    near(fsc.margin, 120 / 180, 6);
    near(fsc.margin, 0.667, 3);
    expect(fs.finishSec).toBe(43240);
    near(fs.finishMin!, 720 + 40 / 60, 6);
    const serialSwaps = fs.changeovers.reduce((s, ch) => s + ch.swaps.length, 0);
    expect(serialSwaps).toBe(9 + 6);
    // (g) payload or missing route
    const g = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [op("router", 20), op("printer", 10)], 10)] });
    expect(F(g, "finish").ok).toBe(false);
    expect(F(g, "finish").says).toContain("12.5 kg gross");
    expect(F(g, "finish").says).toContain("12 kg arm");
    expect(g.findings.filter((f) => f.id !== "shop-run.finish").every((f) => f.unchecked === true)).toBe(true);
    const mroutes = [
      { from: "storage", to: "router-1", sec: 20 },
      { from: "router-1", to: "printer-1", sec: 20 },
    ];
    const m = runShop({ ...base, copy: oneCopy, routes: mroutes, jobs: [job("drone-1", "drone", [op("router", 20), op("printer", 10)])] });
    const mh = F(m, "handoff");
    expect(mh.ok).toBe(false);
    expect(mh.value).toBe(2);
    expect(mh.limit).toBe(3);
    expect(mh.says).toContain("has no route");
    expect(F(m, "finish").ok).toBe(false);
    expect(m.moves.length).toBe(2);
    expect(m.finishSec).toBeNull();
  });

  it("T8: 100-job performance", () => {
    const jobs: RunJob[] = Array.from({ length: 100 }, (_, i) => job(`drone-${i + 1}`, "drone", [op("router", 2), op("mill", 2), op("printer", 1), op("inspect", 1)], 5, { releaseSec: i * 480 }));
    const input = { ...base, copy: oneCopy, trays: 100, storageBays: 25, traysPerBay: 4, jobs };
    const r = runShop(input);
    expect(r.finishSec).toBe(47980);
    near(r.finishMin!, 47980 / 60, 6);
    expect(r.transfers).toBe(500);
    expect(r.timeline.filter((b) => b.kind === "run").length).toBe(400);
    expect(r.onTime).toBe(60);
    expect(F(r, "finish").ok).toBe(false);
    expect(Object.keys(r.queue.highWater).length).toBe(8);
    const inputCopy = JSON.parse(JSON.stringify(input));
    const again = runShop(inputCopy);
    expect(JSON.stringify(again)).toBe(JSON.stringify(r));
    runShop(input); // warm
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) runShop(input);
    const each = (performance.now() - t0) / 5;
    expect(each).toBeLessThan(100);
  });
});

describe("shop-run integration", () => {
  it("registers the making study and dispatches by id", () => {
    const plan = referenceShop();
    const list = shopStudies(plan);
    const item = list.find((s) => s.id === "shop-run")!;
    expect(item).toBeTruthy();
    expect(item.group).toBe("making");
    expect(item.name).toBe("Production run");
    expect(item.says).toBe("Runs the shop for a shift and checks it finishes unattended");
    expect(item.takes).toBe(0.01);
    const via = shopStudy(plan, null, "shop-run", { jobs: t6Jobs() });
    expect(via.findings.find((f) => f.id === "shop-run.finish")!.ok).toBe(false);
    expect(via.finishSec).toBe(30340);
    expect(via.data.timeline).toBe(via.timeline);
    expect(via.data.plot).toBe(via.plot);
    expect(via.data.traysPeak).toBe(7);
    expect(via.data.trays.length).toBe(7);
    expect(via.data.queue.highWater["router-1"]).toBe(1);
    // nested run args work too
    const nested = shopStudy(plan, null, "shop-run", { run: { jobs: t6Jobs() } });
    expect(nested.finishSec).toBe(30340);
    expect(() => shopStudy(plan, null, "shop-run-nope")).toThrow();
  });

  it("pack sheets carry the run plan and tray sheet", () => {
    const t1 = runShop({ ...base, copy: oneCopy, jobs: [job("drone-1", "drone", [op("router", 30, "Route frame")])] });
    expect(runBlockers(t1.findings).length).toBe(0);
    const packed = runPack(t1);
    expect(packed.blockers).toEqual([]);
    expect(Object.keys(packed.files).sort()).toEqual(["run-plan.md", "tray-sheet.csv"]);
    expect(packed.files["run-plan.md"]).toContain("| drone-1 | drone | 5 | 0 | 1,840 |");
    expect(packed.files["run-plan.md"]).toContain("## Operations");
    expect(packed.files["run-plan.md"]).toContain("Route frame");
    expect(packed.files["run-plan.md"]).toContain("## Station load");
    expect(packed.files["tray-sheet.csv"]).toContain("peak_trays,tray_target");
    expect(packed.files["tray-sheet.csv"]).toContain("T01,drone-1,drone,5,1,storage bay 1,yes,1,40");
    // plan + overrides form
    const viaPlan = runPack(referenceShop(), { jobs: [job("drone-1", "drone", [op("router", 30)])] });
    expect(viaPlan.blockers).toEqual([]);
    expect(Object.keys(viaPlan.files).length).toBe(2);
    // a failing run blocks the sheets
    const t6 = runShop(referenceShop(), { jobs: t6Jobs() });
    expect(runBlockers(t6.findings).map((f) => f.id)).toContain("shop-run.finish");
    const refused = runPack(t6);
    expect(refused.files).toEqual({});
    expect(refused.blockers.map((f) => f.id)).toContain("shop-run.finish");
    const planMd = runPlanMarkdown(t6);
    expect(planMd).toContain("Finish: 30,340 s (8 h 25 min 40 s;");
    expect(planMd).toContain("| humanoid | drone | parallel | 45 |");
    expect(planMd).toContain("| assembly-1 | 139 | 40 | 179 | 35.4 |");
    expect(planMd).toContain("Tray peak: 7 of 40");
    expect(planMd).toContain("| drone-1 | drone | 5 | 13,080 |");
    const sheet = traySheetCsv(t6);
    expect(sheet.split("\n").filter(Boolean).length).toBe(8);
    expect(sheet).toContain("T01,humanoid-1,humanoid,9,1,storage bay 1,yes,7,40,done");
    expect(sheet).toContain("T07,furniture-1,furniture,8,7,storage bay 7,yes,7,40,done");
  });

  it("draws the timeline and utilisation chart in the run view", () => {
    const t6 = runShop(referenceShop(), { jobs: t6Jobs() });
    const chart = renderToStaticMarkup(createElement(RunChart, { result: t6 }));
    expect(chart).toContain("Production run station timeline");
    expect(chart).toContain("480 min limit");
    expect(chart).toContain("Station utilisation bar chart");
    expect(chart).toContain("bottleneck");
    expect(chart).toContain("35.4%");
    const panel = renderToStaticMarkup(createElement(RunPanel, { result: t6 }));
    expect(panel).toContain("Production run");
    expect(panel).toContain("Finish:");
    expect(panel).toContain("505.7 min");
    expect(() => renderToStaticMarkup(createElement(RunTimeline, { result: t6 }))).not.toThrow();
    expect(() => renderToStaticMarkup(createElement(RunUtilisation, { result: t6 }))).not.toThrow();
  });
});
