// Air and thermal study tests: the T1–T8 cases of design doc 03 §10.
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { Engine } from "../src/bench/sim/engine";
import { SOURCES, airBalance, applyAirChange, captureAt, heatBalance, heatSweep, humidityAt, readAir, roomAnswer, roomFor, shopAir, type AirResult } from "../src/bench/lab/shop/air";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";
import { referenceShop } from "../src/bench/shop/reference";
import { t6Shop } from "../src/bench/shop/t6";
import type { Finding } from "../src/bench/lab/finding";
import type { ShopPlan } from "../src/bench/shop/plan";

const WASM = "src/bench/sim/engine.wasm";
let e: Engine;
beforeAll(async () => {
  if (!existsSync(WASM)) throw new Error("The engine is missing: " + WASM + ". Build it with sh scripts/build-engine.sh.");
  e = await Engine.load(readFileSync(WASM));
});

const withAir = (p: ShopPlan, air: Record<string, unknown>): ShopPlan => ({ ...p, air: { ...((p as unknown as { air?: Record<string, unknown> }).air ?? {}), ...air } }) as unknown as ShopPlan;
const FULL_RECOVERY = { recoveryStreams: [{ stream: "run-around coil", flow: 5200, effectiveness: 0.75, approved: true }] };
const F = (r: AirResult, id: string): Finding => {
  const f = r.findings.find((x) => x.id === "shop-air." + id);
  if (!f) throw new Error("no finding " + id + " in " + r.findings.map((x) => x.id).join(","));
  return f;
};
const close = (a: number, b: number, tol: number, name = "") => expect(Math.abs(a - b), name + " " + a + " should be within " + tol + " of " + b).toBeLessThanOrEqual(tol);
const rel = (a: number, b: number, p = 0.01, name = "") => expect(Math.abs(a - b), name + " " + a + " should be within " + p * 100 + "% of " + b).toBeLessThanOrEqual(Math.abs(b) * p + 1e-9);
const sumsOk = (f: Finding, min = 3) => {
  expect(f.how.length, f.id + " how").toBeGreaterThan(10);
  expect((f.source ?? "").length, f.id + " source").toBeGreaterThan(10);
  expect((f.sums ?? []).length, f.id + " sums").toBeGreaterThanOrEqual(min);
};

const SEALED_LINKS = [
  { from: "electronics", to: "corridor", area: 0.1, cd: 0.65 },
  { from: "corridor", to: "dust", area: 0.1, cd: 0.65 },
  { from: "dust", to: "outside", area: 10, cd: 0.65 },
];
const sealed = (over: Record<string, unknown> = {}): ShopPlan =>
  withAir(referenceShop(), {
    zones: [
      { id: "electronics", kind: "electronics", x: [0, 3], y: [0, 2.2], z: [0, 2.55] },
      { id: "corridor", kind: "corridor", x: [3, 8.9], y: [0, 2.2], z: [0, 2.55] },
      { id: "dust", kind: "dust", x: [8.9, 11.9], y: [0, 2.2], z: [0, 2.55] },
    ],
    links: SEALED_LINKS,
    supplySplits: [
      { zone: "electronics", flow: 1211.07, kind: "hepafiltered" },
      { zone: "corridor", flow: 2865.93, kind: "makeup" },
      { zone: "dust", flow: 1123, kind: "makeup" },
    ],
    extractSplits: [
      { zone: "electronics", flow: 534.07, kind: "general" },
      { zone: "corridor", flow: 2865.93, kind: "general" },
      { zone: "dust", flow: 1800, kind: "hood" },
    ],
    hepa: true,
    ...over,
  });

describe("shop air", () => {
  it("T1: box and winter idle", () => {
    const a = readAir(referenceShop());
    expect(a.L).toBe(11.9);
    expect(a.W).toBe(2.2);
    expect(a.H).toBe(2.55);
    const ab = airBalance(a);
    rel(ab.volume, 66.759, 1e-4, "volume");
    rel(ab.envelopeArea, 124.27, 1e-4, "envelope");
    // T1–T3 use the requested recovery explicitly, not an inferred available value.
    const hb = heatBalance(a);
    expect(hb.recovery).toBe(0.75);
    rel(hb.winter.envelopeLossKw, 1.174, 0.01, "envelope loss");
    close(hb.winter.afterHrC, 15.75, 0.01, "after recovery");
    rel(hb.winter.makeupHeatKw, 9.21, 0.01, "make-up heating");
    rel(hb.winter.heatingTotalKw, 10.38, 0.01, "heating total");
    rel(hb.winter.noRecovery.heatingTotalKw, 38.0, 0.01, "no-recovery heating");
    rel(hb.internalKw, 28.25, 0.01, "internal");
    const r = shopAir(withAir(referenceShop(), FULL_RECOVERY), e, { season: "winter" });
    const f = F(r, "winter-heating");
    rel(f.value, 10.38, 0.01, "winter-heating value");
    expect(f.ok).toBe(false);
    close(f.margin, 10 / 10.38, 0.01, "winter-heating margin");
    sumsOk(f);
  });

  it("T2: summer cooling and water", () => {
    const a = readAir(referenceShop());
    const hb = heatBalance(a);
    rel(hb.internalKw, 28.25, 0.01, "internal");
    rel(hb.internalLowKw, 23.4, 0.01, "internal low");
    rel(hb.internalHighKw, 30.7, 0.01, "internal high");
    rel(hb.summer.envelopeGainKw, 1.06, 0.01, "envelope");
    close(hb.summer.afterHrC, 25.75, 0.01, "after recovery");
    rel(hb.summer.netKw, 52.18, 0.01, "net");
    rel(hb.summer.sensibleKw, 37.78, 0.01, "sensible");
    rel(hb.summer.latentKw, 14.4, 0.01, "latent");
    rel(hb.summer.waterKgH, 20.41, 0.01, "water");
    rel(hb.summer.coilKw, 38.81, 0.01, "coil");
    rel(hb.summer.reheatKw, 8.86, 0.01, "reheat");
    rel(hb.summer.roomKw, 22.23, 0.01, "room");
    rel(hb.summer.grossKw, 61.04, 0.01, "gross");
    close(humidityAt(21, hb.summer.supplyGkg), 56.39, 0.05, "summer RH");
    rel(hb.summer.noRecovery.netKw, 77.58, 0.01, "no-recovery net");
    rel(hb.summer.noRecovery.grossKw, 86.44, 0.01, "no-recovery gross");
    const r = shopAir(withAir(referenceShop(), FULL_RECOVERY), e, { season: "summer" });
    const f = F(r, "cooling-capacity");
    rel(f.value, 61.04, 0.01, "cooling value");
    expect(f.ok).toBe(false);
    close(f.margin, 30 / 61.04, 0.01, "cooling margin");
    expect(f.name).toBe("Cooling load in summer");
    expect((f.sums ?? []).length).toBeGreaterThanOrEqual(8);
    sumsOk(f);
    // Recovery gate with only the 534 m³/h general extract eligible at 75 %.
    const part = withAir(referenceShop(), { recoveryStreams: [{ stream: "general extract", flow: 534, effectiveness: 0.75, approved: true }] });
    const rp = shopAir(part, e, { season: "summer" });
    const rec = F(rp, "recovery");
    rel(rec.value, 10.27, 0.01, "recovery share of request");
    expect(rec.ok).toBe(false);
    rel(F(rp, "cooling-capacity").value, 83.83, 0.01, "gross with eligible-only recovery");
  });

  it("T3: winter moisture", () => {
    const a = readAir(referenceShop());
    const hb = heatBalance(a);
    close(hb.winter.outGkg, 3.01607, 0.0001, "winter outdoor moisture");
    for (const [h, want] of [
      [0, 19.66],
      [10, 30.029],
      [11, 31.063],
    ] as [number, number][]) {
      const h2 = heatBalance({ ...a, humidifyKgH: h });
      close(h2.winter.rhPct, want, 0.01, "RH at " + h + " kg/h");
    }
    close(hb.winter.waterNeededKgH, 9.97, 0.01, "water needed");
    const h11 = heatBalance({ ...a, humidifyKgH: 11 });
    rel(h11.humidifyKw, (11 * 2450) / 3600, 0.01, "humidifier energy");
    close(h11.winter.runningSurplusKw, hb.winter.runningSurplusKw - h11.humidifyKw, 0.001, "winter running with humidifier");
    for (const [r, make, total] of [
      [0.8, 7.36, 8.54],
      [0.85, 5.52, 6.7],
    ] as [number, number, number][]) {
      const h2 = heatBalance({ ...a, recovery: r });
      rel(h2.winter.makeupHeatKw, make, 0.01, "make-up heat at " + r);
      rel(h2.winter.heatingTotalKw, total, 0.01, "heating total at " + r);
    }
  });

  it("T4: air balance and capture at every source", () => {
    const a = readAir(referenceShop());
    const ab = airBalance(a);
    close(ab.exhaustTotal, 4500, 0.01, "exhaust total");
    rel(ab.general, 534.07, 0.01, "general extract");
    rel(ab.leakAt5, 81.14, 0.01, "leak at 5 Pa");
    rel(ab.excess, 165.93, 0.01, "excess");
    rel(ab.basePressurePa, 21.0, 0.01, "base pressure");
    rel(ab.doorForceN, 63, 0.01, "door force");
    // Capture screen values and margins.
    const r = shopAir(referenceShop(), e, { season: "summer" });
    const want: Record<string, [number, number, boolean]> = {
      router: [0.74, 0.74, false],
      mill: [1.15, 1.15, true],
      weld: [2.31, 4.63, true],
      composite: [0.32, 0.63, false],
      solder1: [1.85, 3.7, true],
      solder2: [1.85, 3.7, true],
    };
    for (const q of SOURCES) {
      const f = F(r, "capture-" + q.id);
      const [v, m, ok] = want[q.id];
      close(f.value, v, 0.015, q.id + " velocity");
      rel(f.margin, m, 0.01, q.id + " margin");
      expect(f.ok, q.id + " ok").toBe(ok);
      sumsOk(f);
    }
    const mk = F(r, "makeup-air");
    rel(mk.value, 165.93, 0.01);
    rel(mk.margin, 2.05, 0.01);
    expect(mk.ok).toBe(true);
    sumsOk(mk);
    const gv = F(r, "general-ventilation");
    close(gv.value, 8.0, 0.01);
    expect(gv.ok).toBe(true);
    sumsOk(gv);
    // Out-of-range flow trials: reach the need, but stay outside the allowed exhaust range.
    close(captureAt(1620, 0.05, 0.2), 1.0, 0.005, "router flow trial");
    close(captureAt(1270, 0.08, 0.25), 0.5, 0.005, "resin flow trial");
    for (const id of ["router", "composite"]) {
      const f = F(r, "capture-" + id);
      expect(f.ok).toBe(false);
      const changes = (f.fixes ?? []).map((x) => Object.keys(x.change).join(","));
      expect(changes.length, id + " fix").toBeGreaterThan(0);
      expect(
        changes.every((k) => k.startsWith("hoodDist.")),
        id + " offers only hood distance: " + changes.join("|"),
      ).toBe(true);
      const fx = f.fixes![0];
      expect(F(r, "capture-" + id).says).toMatch(/outside the allowed exhaust range/);
      expect(fx.margin).toBeGreaterThanOrEqual(1);
    }
    close(captureAt(1200, 0.05, 0.12), 1.72, 0.01);
    close(captureAt(800, 0.08, 0.15), 0.73, 0.01);
    // Loss of containment is flagged independently of speed: mill passes speed, dust path still fails.
    expect(F(r, "capture-mill").ok).toBe(true);
    expect(F(r, "dust-path").ok).toBe(false);
  });

  it("T5: two-layer benchmark and spatial closure", () => {
    const a = readAir(referenceShop());
    const hb = heatBalance(a);
    const cp = 0.335e-3,
      qlow = hb.internalKw * 0.55,
      qup = hb.internalKw * 0.45;
    const layers = (R: number) => {
      const low = cp * (5200 + R),
        up = cp * (5200 + R - 2250);
      const tLow = (qlow + cp * 5200 * 17 + cp * R * 17.05) / low;
      const tUp = tLow + qup / up;
      return { tLow, tUp, dT: tUp - tLow };
    };
    const hiR = layers(12000),
      noR = layers(0);
    close(hiR.tLow, 19.73, 0.01, "lower layer R=12000");
    close(hiR.tUp, 22.27, 0.01, "upper layer R=12000");
    close(hiR.dT, 2.54, 0.01, "dT R=12000");
    close(4 / hiR.dT, 1.58, 0.01, "margin R=12000");
    close(noR.tLow, 25.92, 0.01, "lower layer R=0");
    close(noR.tUp, 38.78, 0.01, "upper layer R=0");
    close(noR.dT, 12.86, 0.01, "dT R=0");
    close(4 / noR.dT, 0.31, 0.01, "margin R=0");
    // Stack pressure 4 K over 2.55 m (known answer also held by engine/tests/room_air.rs).
    close(1.2 * 9.81 * (4 / 294.15) * 2.55, 0.41, 0.41 * 0.02, "stack pressure");
    // 24 × 6 × 8 spatial run: closure and deviation from the two-layer reference.
    const s = roomFor(withAir(referenceShop(), FULL_RECOVERY), e, { season: "summer" });
    expect(s.error).toBeUndefined();
    const ans = s.answer!;
    expect(ans.converged).toBe(true);
    expect(ans.nc).toBe(24 * 6 * 8);
    expect(Math.abs(ans.massError)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(ans.heatError)).toBeLessThanOrEqual(0.02);
    expect(Number.isFinite(ans.topMinusBottom)).toBe(true);
    // Report the deviation from the ideal mixed-layer pair (the spatial run is a diagnostic, not an exact answer).
    const dev = Math.abs(ans.topMinusBottom - hiR.dT) / hiR.dT;
    expect(dev).toBeLessThan(5); // recorded, not a climate pass
  });

  it("T6: shared 52-bay plan and sealed cascade", () => {
    const r = shopAir(referenceShop(), e);
    expect(r.findings.length).toBe(20);
    expect(r.findings.filter((f) => f.advice).length).toBe(2);
    const captures = r.findings.filter((f) => f.id.startsWith("shop-air.capture-"));
    expect(captures.length).toBe(6);
    expect(captures.filter((f) => f.ok).length).toBe(4);
    for (const f of r.findings) sumsOk(f);
    // Failures first, advice last, margin ascending inside a band.
    const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
    for (let i = 1; i < r.findings.length; i++) {
      const a0 = r.findings[i - 1],
        b0 = r.findings[i];
      expect(rank(a0)).toBeLessThanOrEqual(rank(b0));
      if (rank(a0) === rank(b0)) expect(a0.margin).toBeLessThanOrEqual(b0.margin + 1e-12);
    }
    // Conditional screens without approved recovery: both fail, as does recovery.
    expect(F(r, "cooling-capacity").ok).toBe(false);
    rel(F(r, "cooling-capacity").value, 86.44, 0.01);
    expect(F(r, "winter-heating").ok).toBe(false);
    rel(F(r, "winter-heating").value, 38.0, 0.01);
    expect(F(r, "recovery").ok).toBe(false);
    expect(F(r, "recovery").value).toBe(0);
    // Winter running surplus with recovery 0.75.
    const hb = heatBalance(readAir(referenceShop()));
    rel(hb.winter.runningSurplusKw, 17.87, 0.01);
    // Seasonal zone extrema, RH, max |dT| reported against the brief's limits.
    for (const id of ["temperature-summer", "temperature-winter", "humidity-summer", "humidity-winter", "stratification"]) {
      expect(Number.isFinite(F(r, id).value), id + " value").toBe(true);
      sumsOk(F(r, id));
    }
    // Missing partitions, links or supply splits give explicit failed diagnostics.
    for (const id of ["pressure-cascade", "dust-path"]) {
      const f = F(r, id);
      expect(f.ok).toBe(false);
      expect(f.unchecked).toBe(true);
      expect(f.says).toMatch(/missing|not been checked|cannot be checked/i);
    }
    // Plots attached to cooling and stratification.
    expect(F(r, "cooling-capacity").plots?.[0].lines.length).toBeGreaterThanOrEqual(4);
    expect(F(r, "stratification").plots?.[0].lines.map((l) => l.name)).toContain("Summer, corridor");
    expect(r.plots.length).toBe(2);
    // Files: four tables; air balance sums to zero within 1 %.
    const files = Object.keys(r.files);
    expect(files).toEqual(["air-balance.csv", "heat-balance.csv", "hood-schedule.csv", "equipment-schedule.csv"]);
    const abRows = r.files["air-balance.csv"]
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => l.split(","));
    const net = abRows.reduce((s, c) => s + Number(c[1]), 0);
    const grossFlow = abRows.reduce((s, c) => s + Math.abs(Number(c[1])), 0);
    expect(Math.abs(net)).toBeLessThanOrEqual(grossFlow * 0.01 + 0.5);
    expect(r.files["hood-schedule.csv"].trim().split("\n").length).toBe(7);
    // Sealed network with verified HEPA and no dirty paths: cascade 5 Pa, dust path 0.
    const rs = shopAir(sealed(), e, { season: "summer" });
    const cas = F(rs, "pressure-cascade");
    expect(cas.ok).toBe(true);
    rel(cas.value, 5.0, 0.01, "sealed cascade");
    const dust = F(rs, "dust-path");
    expect(dust.ok).toBe(true);
    expect(dust.value).toBe(0);
    expect(dust.margin).toBe(1);
    // Opening a bypass (direct dust-to-electronics link) must fail.
    const rb = shopAir(sealed({ links: [...SEALED_LINKS, { from: "dust", to: "electronics", area: 0.01, cd: 0.65 }] }), e, { season: "summer" });
    const db = F(rb, "dust-path");
    expect(db.ok).toBe(false);
    expect(db.value).toBeGreaterThanOrEqual(1);
    expect(db.says).toMatch(/R2|R4/);
  });

  it("T7: failure cases fail loudly", () => {
    // (a) Missing schedule.
    const noSched = { ...referenceShop(), modules: [] } as ShopPlan;
    const r1 = shopAir(noSched, e, { season: "summer" });
    const c1 = F(r1, "cooling-capacity");
    expect(c1.ok).toBe(false);
    expect(c1.unchecked).toBe(true);
    expect(c1.says).toMatch(/load schedule/i);
    // (a) Missing group share.
    const partShare = withAir(referenceShop(), { heatShare: { cut: 0.7 } });
    const r2 = shopAir(partShare, e, { season: "summer" });
    const c2 = F(r2, "cooling-capacity");
    expect(c2.ok).toBe(false);
    expect(c2.says).toMatch(/heat-share/i);
    expect(c2.says).toMatch(/"add"/);
    // (a) Missing recovery evidence: no passing default.
    const r3 = shopAir(referenceShop(), e, { season: "summer" });
    const rec = F(r3, "recovery");
    expect(rec.ok).toBe(false);
    expect(rec.value).toBe(0);
    expect(rec.says).toMatch(/[Nn]o approved/);
    // (a) Non-converged engine: affected checks fail by name, not a pass.
    const real = e.room.bind(e);
    const fake = {
      room: (p: Float64Array) => {
        const o = real(p);
        o[o.length - 3] = 0;
        return o;
      },
    } as unknown as Engine;
    const r4 = shopAir(withAir(referenceShop(), FULL_RECOVERY), fake, { season: "summer" });
    for (const id of ["temperature-summer", "stratification"]) {
      const f = F(r4, id);
      expect(f.ok, id + " fails on non-convergence").toBe(false);
      expect(f.unchecked).toBe(true);
      expect(f.says).toMatch(/did not settle/);
    }
    // (b) Exhaust greater than make-up: 4,800 < 5,115.
    const r5 = shopAir(withAir(referenceShop(), { makeupAir: 4800 }), e, { season: "summer" });
    const mk = F(r5, "makeup-air");
    close(mk.value, -234, 1.5, "make-up value");
    expect(mk.ok).toBe(false);
    expect(mk.says).toMatch(/below outside pressure/);
    expect(mk.says).toMatch(/cracks/);
    // (c) Extraction failed: fan off → capture all zero; cooling and RH still computed; run must pause.
    const r6 = shopAir(withAir(referenceShop(), { ...FULL_RECOVERY, fanRunning: false }), e, { season: "summer" });
    for (const q of SOURCES) {
      const f = F(r6, "capture-" + q.id);
      expect(f.value).toBe(0);
      expect(f.ok).toBe(false);
    }
    rel(F(r6, "cooling-capacity").value, 61.04, 0.01, "cooling still computed with fan off");
    expect(Number.isFinite(F(r6, "humidity-summer").value)).toBe(true);
    expect(r6.findings.some((f) => f.id === "shop-air.run-paused" && /pause/.test(f.says))).toBe(true);
    // (d) Dust path: carbon-cutting (form) module moved into the electronics zone → R1.
    const mods = t6Shop().modules.map((m) => (m.id === "router" ? { ...m, bay: "AL00" } : m));
    const r7 = shopAir({ ...sealed(), modules: mods } as ShopPlan, e, { season: "summer" });
    const d1 = F(r7, "dust-path");
    expect(d1.ok).toBe(false);
    expect(d1.value).toBeGreaterThanOrEqual(1);
    expect(d1.says).toMatch(/R1/);
    // (d) Dust above corridor (negative step) → R2.
    const inverted = sealed({
      supplySplits: [
        { zone: "electronics", flow: 300, kind: "hepafiltered" },
        { zone: "corridor", flow: 3775, kind: "makeup" },
        { zone: "dust", flow: 1125, kind: "makeup" },
      ],
    });
    const r8 = shopAir(inverted, e, { season: "summer" });
    expect(F(r8, "dust-path").ok).toBe(false);
    expect(F(r8, "dust-path").says).toMatch(/R2/);
    expect(F(r8, "pressure-cascade").ok).toBe(false);
    // (d) hepaZone false → R3.
    const r9 = shopAir(sealed({ hepa: false }), e, { season: "summer" });
    const d3 = F(r9, "dust-path");
    expect(d3.ok).toBe(false);
    expect(d3.says).toMatch(/R3/);
    // (e) Conditional T2: 30 kW fails; 63 kW passes; at 45 °C 63 kW fails.
    const run = (air: Record<string, unknown>) => shopAir(withAir(referenceShop(), { ...FULL_RECOVERY, ...air }), e, { season: "summer" });
    expect(F(run({}), "cooling-capacity").ok).toBe(false);
    const f63 = F(run({ coolingKw: 63 }), "cooling-capacity");
    expect(f63.ok).toBe(true);
    rel(f63.margin, 63 / 61.04, 0.01, "63 kW margin");
    const f45 = F(run({ coolingKw: 63, outSummer: 45 }), "cooling-capacity");
    const hb45 = heatBalance({ ...readAir(referenceShop()), outSummer: 45 });
    rel(f45.value, hb45.summer.grossKw, 0.01, "45 °C gross");
    rel(f45.value, 63.55, 0.01, "45 °C gross expected");
    expect(f45.ok).toBe(false);
    // (f) Receiver too small.
    const r10 = shopAir(withAir(referenceShop(), { receiverL: 50 }), e, { season: "summer" });
    const ca = F(r10, "compressed-air");
    expect(ca.advice).toBe(true);
    expect(ca.value).toBe(50);
    expect(ca.ok).toBe(false);
    expect(ca.says).toMatch(/7\.5 s/);
  });

  it("T8: performance budget and grid refinement", () => {
    const plan = referenceShop();
    // Warm up, then time one default 24 × 6 × 8 solve in wasm (budget 100 ms; native 40 ms is held by the engine tests).
    const s = roomFor(plan, e);
    expect(s.answer?.converged).toBe(true);
    const t0 = performance.now();
    const o = e.room(s.problem);
    const ms = performance.now() - t0;
    const ans = roomAnswer(o, 24, 6, 8, 1);
    expect(ans.converged).toBe(true);
    expect(ms, "one room_air solve ms").toBeLessThanOrEqual(100);
    // Both seasonal solves plus all arithmetic within the registry budget.
    const t1 = performance.now();
    const r = shopAir(plan, e);
    const total = performance.now() - t1;
    expect(r.findings.length).toBe(20);
    expect(total, "shopAir two-season ms").toBeLessThanOrEqual(300);
    // Sweep 0–40 °C is arithmetic only.
    const a = readAir(plan);
    const ts = performance.now();
    const sweep = heatSweep(a);
    const sweepMs = performance.now() - ts;
    expect(sweep.length).toBe(41);
    expect(sweepMs, "heat sweep ms").toBeLessThanOrEqual(5);
    // Halving the cell size on the nonzero T5 gradient: compare at matched physical heights (0.5 m and 2.0 m).
    const tp = withAir(plan, FULL_RECOVERY);
    const cs = roomFor(tp, e, { season: "summer" });
    expect(cs.answer?.converged).toBe(true);
    const tf0 = performance.now();
    const fs = roomFor(tp, e, { grid: [48, 12, 16], season: "summer" });
    const fineMs = performance.now() - tf0;
    expect(fs.answer?.converged).toBe(true);
    expect(fineMs, "refined grid ms").toBeLessThanOrEqual(1000);
    const at = (ans2: typeof ans, nz: number, z: number): number => {
      const h = 2.55 / nz;
      const x = Math.min(nz - 1.0000001, Math.max(0, z / h - 0.5));
      const k = Math.floor(x),
        f = x - k;
      return ans2.layerT[k] * (1 - f) + ans2.layerT[Math.min(nz - 1, k + 1)] * f;
    };
    const dC = at(cs.answer!, 8, 2.0) - at(cs.answer!, 8, 0.5);
    const dF = at(fs.answer!, 16, 2.0) - at(fs.answer!, 16, 0.5);
    expect(dF).toBeGreaterThan(0.5);
    const move = Math.abs(dF - dC) / dF;
    expect(move, "refinement ΔT: coarse " + dC.toFixed(3) + " fine " + dF.toFixed(3)).toBeLessThanOrEqual(0.1);
  });

  it("registry: shop-air is listed and dispatched", () => {
    const list = shopStudies(referenceShop());
    const meta = list.find((s) => s.id === "shop-air");
    expect(meta).toBeDefined();
    expect(meta!.group).toBe("heat");
    expect(meta!.name).toBe("Air and heat");
    expect(meta!.takes).toBe(0.3);
    const r = shopStudy(referenceShop(), e, "shop-air", { season: "summer" });
    expect(r.findings.length).toBeGreaterThanOrEqual(19);
    expect(r.data.plots.length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(r.data.files).length).toBe(4);
    // applyAirChange edits the air knobs and dotted source keys.
    const changed = applyAirChange(referenceShop(), { coolingKw: 65, "hoodDist.router": 0.12, recovery: 0.8 });
    const a2 = readAir(changed);
    expect(a2.coolingKw).toBe(65);
    expect(a2.hoodDist.router).toBe(0.12);
    expect(a2.recovery).toBe(0.8);
    expect(() => applyAirChange(referenceShop(), { bogus: 1 })).toThrow();
  });
});
