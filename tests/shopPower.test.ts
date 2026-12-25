// Power distribution study tests: the T1-T8 arithmetic fixtures from design doc 02.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { applyPowerChange, powerFindings, shopPower } from "../src/bench/lab/shop/power";
import { defaultUtilities, type PowerModule, type ShopPlan, type Utilities } from "../src/bench/shop/plan";
import { referenceShop } from "../src/bench/shop/reference";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";
import type { Finding } from "../src/bench/lab/finding";

const mod = (m: Partial<PowerModule> & { id: string; name: string; group: PowerModule["group"]; connectedKw: number; diversifiedKw: number; phase: PowerModule["phase"]; cableMm2: number; lengthM: number }): PowerModule => ({ starter: "none", estop: true, isolator: true, meter: true, ...m });
const plan = (modules: PowerModule[], u: Partial<Utilities> = {}): ShopPlan => ({ name: "Test shop", ask: "Test", modules, utilities: { ...defaultUtilities(), ...u } });
const F = (r: ReturnType<typeof shopPower>, id: string): Finding => r.findings.find((f) => f.id === "shop-power." + id)!;
const near = (a: number, b: number, d = 2) => expect(a, a + " should be near " + b).toBeCloseTo(b, d);
const applyFix = (p: ShopPlan, f: Finding, i = 0) => {
  expect(f.fixes?.length, "fixes for " + f.id).toBeGreaterThan(0);
  return applyPowerChange(p, f.fixes![i].change);
};

describe("shop power", () => {
  it("T1: one motor, one sum", () => {
    const p = plan([mod({ id: "comp-air", name: "Compressor", group: "air", connectedKw: 11, diversifiedKw: 11, phase: "3ph", starter: "dol", cableMm2: 6, lengthM: 16 })]);
    const r = shopPower(p);
    near(F(r, "service-current").value, 17.64);
    near(F(r, "service-current").margin, 7.09);
    near(F(r, "diversified-load").value, 11);
    near(F(r, "diversified-load").margin, 7.09);
    near(F(r, "connected-load").value, 11);
    near(F(r, "connected-load").margin, 11.36);
    near(F(r, "start-current").value, 105.85);
    near(F(r, "start-current").margin, 1.18);
    const bal = F(r, "phase-balance");
    expect(bal.value).toBe(0);
    expect(bal.ok).toBe(true);
    const amp = F(r, "feeder-ampacity");
    near(amp.value, 17.64);
    near(amp.limit, 32.8);
    near(amp.margin, 1.86);
    expect(amp.ok).toBe(true);
    expect(r.schedule.rows[0].breakerA).toBe(20);
    const drop = F(r, "voltage-drop");
    near(drop.value, 0.458);
    near(drop.margin, 10.91);
    near(F(r, "spare-ways").value, 97.9, 1);
    expect(r.findings.filter((f) => !f.ok && !f.advice)).toEqual([]);
    const t = F(r, "connected-target");
    expect(t.advice).toBe(true);
    expect(t.ok).toBe(true);
    expect(r.findings.at(-1)?.advice).toBe(true);
  });

  it("T2: three single-phase loads, one per phase", () => {
    const printer = (i: number, phase: PowerModule["phase"], lengthM: number) => mod({ id: "add-p" + i, name: "Printer " + i, group: "add", connectedKw: 1.5, diversifiedKw: 1, phase, cableMm2: 2.5, lengthM });
    const p = plan([printer(1, "L1", 10), printer(2, "L2", 11), printer(3, "L3", 12)]);
    const r = shopPower(p);
    near(r.schedule.totals.phaseKva.L1, 1.111, 3);
    near(r.schedule.totals.phaseKva.L2, 1.111, 3);
    near(r.schedule.totals.phaseKva.L3, 1.111, 3);
    expect(F(r, "phase-balance").value).toBeCloseTo(0, 6);
    for (const row of r.schedule.rows) near(row.currentA, 7.217, 2);
    near(r.schedule.rows[0].dropPct, 0.56, 2);
    near(r.schedule.rows[1].dropPct, 0.62, 2);
    near(r.schedule.rows[2].dropPct, 0.68, 2);
    near(F(r, "voltage-drop").margin, 7.41);
    near(F(r, "feeder-ampacity").limit, 20);
    near(F(r, "feeder-ampacity").value, 7.22);
    near(F(r, "feeder-ampacity").margin, 2.77);
    near(F(r, "service-current").value, 4.81);
    near(F(r, "spare-ways").value, 93.75);

    const all1 = plan([printer(1, "L1", 10), printer(2, "L1", 11), printer(3, "L1", 12)]);
    const r1 = shopPower(all1);
    near(F(r1, "phase-balance").value, 300);
    near(F(r1, "phase-balance").margin, 0.03);
    expect(F(r1, "phase-balance").ok).toBe(false);

    const two1 = plan([printer(1, "L1", 10), printer(2, "L1", 11), printer(3, "L2", 12)]);
    const r2 = shopPower(two1);
    near(F(r2, "phase-balance").value, 200);
    expect(F(r2, "phase-balance").ok).toBe(false);

    const fixed = applyFix(all1, F(r1, "phase-balance"));
    const rf = shopPower(fixed);
    expect(F(rf, "phase-balance").value).toBeCloseTo(0, 6);
    expect(F(rf, "phase-balance").ok).toBe(true);
    expect(F(r1, "phase-balance").fixes![0].margin).toBeGreaterThan(1);
  });

  it("T3: a mixed ten-circuit board", () => {
    const mods: PowerModule[] = [
      mod({ id: "cut-router", name: "Panel router", group: "cut", connectedKw: 5.5, diversifiedKw: 2.8, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 10 }),
      mod({ id: "cut-mill", name: "Mill tower", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 12 }),
      mod({ id: "comp-oven", name: "Cure oven", group: "comp", connectedKw: 6, diversifiedKw: 2.5, phase: "3ph", cableMm2: 4, lengthM: 14 }),
      mod({ id: "form-weld", name: "Welding set", group: "form", connectedKw: 5, diversifiedKw: 2, phase: "L1", cableMm2: 4, lengthM: 13 }),
      mod({ id: "asm-cobot1", name: "Cobot 1", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L2", starter: "servo", cableMm2: 2.5, lengthM: 12 }),
      mod({ id: "asm-cobot2", name: "Cobot 2", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L2", starter: "servo", cableMm2: 2.5, lengthM: 13 }),
      mod({ id: "asm-lifts", name: "Storage lifts", group: "asm", connectedKw: 1.6, diversifiedKw: 0.9, phase: "L2", starter: "servo", cableMm2: 2.5, lengthM: 9 }),
      mod({ id: "add-p1", name: "Printer", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L3", cableMm2: 2.5, lengthM: 10 }),
      mod({ id: "asm-cobot3", name: "Cobot 3", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L3", starter: "servo", cableMm2: 2.5, lengthM: 14 }),
      mod({ id: "el-ex", name: "Solder extraction", group: "el", connectedKw: 1, diversifiedKw: 0.4, phase: "L3", cableMm2: 1.5, lengthM: 9 }),
    ];
    const p = plan(mods);
    const r = shopPower(p);
    near(r.schedule.totals.connectedKw, 28.2);
    near(r.schedule.totals.diversifiedKw, 13.55);
    near(r.schedule.totals.phaseKva.L1, 4.926, 3);
    near(r.schedule.totals.phaseKva.L2, 5.148, 3);
    near(r.schedule.totals.phaseKva.L3, 4.981, 3);
    near(F(r, "phase-balance").value, 4.43);
    near(F(r, "phase-balance").margin, 2.26);
    near(F(r, "service-current").value, 22.29);
    near(F(r, "service-current").margin, 5.61);
    near(F(r, "start-current").value, 29.51);
    near(F(r, "start-current").margin, 4.24);
    expect(F(r, "start-current").says).toContain("asm-lifts");
    const amp = F(r, "feeder-ampacity");
    near(amp.value, 24.06);
    near(amp.limit, 25.6);
    near(amp.margin, 1.06);
    expect(r.schedule.rows.find((x) => x.module === "form-weld")!.breakerA).toBe(25);
    near(F(r, "voltage-drop").value, 1.52);
    near(F(r, "voltage-drop").margin, 3.28);
    near(F(r, "spare-ways").value, 79.2, 1);

    const bad = applyPowerChange(p, { "form-weld.phase": "L2" });
    const rb = shopPower(bad);
    near(rb.schedule.totals.phaseKva.L1, 2.7);
    near(rb.schedule.totals.phaseKva.L2, 7.37);
    near(rb.schedule.totals.phaseKva.L3, 4.98);
    near(F(rb, "phase-balance").value, 92.99);
    near(F(rb, "phase-balance").margin, 0.11);
    expect(F(rb, "phase-balance").ok).toBe(false);
    const pf = F(rb, "phase-balance");
    expect(pf.fixes!.length).toBeGreaterThan(0);
    const fixed = applyPowerChange(bad, pf.fixes![0].change);
    expect(F(shopPower(fixed), "phase-balance").ok).toBe(true);
  });

  it("T4: starting the compressor", () => {
    const r0 = shopPower(referenceShop());
    const s0 = F(r0, "start-current");
    near(s0.value, 176.33);
    near(s0.margin, 0.71);
    expect(s0.ok).toBe(false);
    expect(r0.schedule.start).toEqual({ module: "comp-air", totalA: expect.closeTo(176.33, 2), factor: 6 });
    const soft = shopPower(applyPowerChange(referenceShop(), { "comp-air.starter": "soft" }));
    near(F(soft, "start-current").value, 123.41);
    near(F(soft, "start-current").margin, 1.01);
    const vsd = shopPower(applyPowerChange(referenceShop(), { "comp-air.starter": "vsd" }));
    near(F(vsd, "start-current").value, 99.35);
    near(F(vsd, "start-current").margin, 1.26);
    expect(F(vsd, "start-current").says).toContain("hvac-mua");
    const d160 = shopPower(applyPowerChange(referenceShop(), { service_amps: 160 }));
    near(F(d160, "start-current").value, 176.33);
    near(F(d160, "start-current").margin, 0.91);
    expect(F(d160, "start-current").ok).toBe(false);
    near(F(d160, "service-current").margin, 2.08);
    near(F(d160, "diversified-load").margin, 2.12);
    near(F(d160, "connected-load").margin, 1.28);
    const s160 = shopPower(applyPowerChange(referenceShop(), { service_amps: 160, "comp-air.starter": "soft" }));
    near(F(s160, "start-current").margin, 1.3);
    const v160 = shopPower(applyPowerChange(referenceShop(), { service_amps: 160, "comp-air.starter": "vsd" }));
    near(F(v160, "start-current").margin, 1.61);
    const il = shopPower(applyPowerChange(referenceShop(), { start_interlock_kw: 8 }));
    near(F(il, "start-current").value, 118.68);
    near(F(il, "start-current").margin, 1.05);

    const fixes = s0.fixes!;
    const byKey = (k: string, v: string) => fixes.find((x) => x.change[k] === v);
    near(byKey("comp-air.starter", "vsd")!.margin, 1.26);
    near(byKey("comp-air.starter", "soft")!.margin, 1.01);
    near(fixes.find((x) => typeof x.change.start_interlock_kw === "number")!.margin, 1.05);
  });

  it("T5: 24 V, E-stop chain, isolators, meters, door", () => {
    const base = referenceShop()
      .modules.slice(0, 10)
      .map((m) => ({ ...m }));
    base[0].estop = false;
    base[1].estop = false;
    base[2].isolator = false;
    base[3].isolator = false;
    base[4].meter = false;
    base[5].meter = false;
    // 10 modules: 9 estop, 9 isolator, 8 meter
    base[1].estop = true;
    base[3].isolator = true;
    const p = plan(base);
    const r = shopPower(p);
    const cs = F(r, "control-supply");
    near(cs.value, 3);
    near(cs.limit, 4);
    near(cs.margin, 1.33);
    expect(cs.ok).toBe(true);
    near(F(r, "estop-chain").value, 90);
    near(F(r, "estop-chain").margin, 0.9);
    expect(F(r, "estop-chain").ok).toBe(false);
    near(F(r, "module-isolators").value, 90);
    expect(F(r, "module-isolators").ok).toBe(false);
    near(F(r, "sub-metering").value, 80);
    expect(F(r, "sub-metering").ok).toBe(false);
    near(F(r, "door-disconnect").value, 100);
    expect(F(r, "door-disconnect").ok).toBe(true);

    const flags = applyPowerChange(p, { "cut-router.estop": true, "cut-ex-wood.isolator": true, "add-p1.meter": true, "add-p2.meter": true });
    const rf = shopPower(flags);
    for (const id of ["estop-chain", "module-isolators", "sub-metering", "door-disconnect"]) {
      expect(F(rf, id).value, id).toBeCloseTo(100, 6);
      near(F(rf, id).margin, 1.0);
    }

    const addLoad = applyPowerChange(p, { control_loads: [...(defaultUtilities().control_loads as { name: string; amps: number }[]), { name: "Extra", amps: 6 }] });
    const rl = shopPower(addLoad);
    near(F(rl, "control-supply").value, 12.3);
    near(F(rl, "control-supply").limit, 10);
    near(F(rl, "control-supply").margin, 0.81);
    expect(F(rl, "control-supply").ok).toBe(false);
    const rps = shopPower(applyPowerChange(addLoad, { psu_control_24v_a: 15, psu_safety_24v_a: 5 }));
    near(F(rps, "control-supply").margin, 1.22);

    const safetyHeavy = applyPowerChange(p, { safety_loads: [...(defaultUtilities().safety_loads as { name: string; amps: number }[]), { name: "Extra safety", amps: 1.2 }] });
    const rsh = shopPower(safetyHeavy);
    near(F(rsh, "control-supply").value, 4.2);
    near(F(rsh, "control-supply").limit, 4);
    expect(F(rsh, "control-supply").ok).toBe(false);

    const door = shopPower(applyPowerChange(p, { door_items: ["main_switch"] }));
    near(F(door, "door-disconnect").value, 50);
    near(F(door, "door-disconnect").margin, 0.5);
    expect(F(door, "door-disconnect").ok).toBe(false);
  });

  it("T6: the container chopshop as briefed", () => {
    const p = referenceShop();
    const r = shopPower(p);
    const s = r.schedule;
    near(s.totals.connectedKw, 97.5);
    near(s.totals.diversifiedKw, 47.0);
    near(s.totals.kva, 52.222, 2);
    near(s.totals.phaseKva.L1, 16.704, 3);
    near(s.totals.phaseKva.L2, 17.759, 3);
    near(s.totals.phaseKva.L3, 17.759, 3);
    near(s.totals.maxDemandA, 76.9);
    near(s.totals.lineCurrentA, 75.38);
    near(s.totals.phaseImbalancePct, 6.06);
    expect(s.rows.length).toBe(37);
    expect(s.heatKw).toEqual({ low: 28.2, high: 37.6 });
    expect(s.service).toMatchObject({ amps: 125, volts: 400 });
    near(s.service.kva, 86.6);
    near(s.service.kw, 77.94);

    const want: [string, number, number, number, boolean][] = [
      ["connected-load", 97.5, 125, 1.28, true],
      ["connected-target", 97.5, 90, 0.92, false],
      ["diversified-load", 47.0, 77.94, 1.66, true],
      ["service-current", 76.9, 125, 1.63, true],
      ["start-current", 176.33, 125, 0.71, false],
      ["phase-balance", 6.06, 10, 1.65, true],
      ["feeder-ampacity", 24.06, 25.6, 1.06, true],
      ["voltage-drop", 1.52, 5, 3.28, true],
      ["control-supply", 3, 4, 1.33, true],
      ["estop-chain", 100, 100, 1.0, true],
      ["module-isolators", 100, 100, 1.0, true],
      ["sub-metering", 100, 100, 1.0, true],
      ["door-disconnect", 100, 100, 1.0, true],
      ["spare-ways", 22.9, 20, 1.15, true],
      ["solar", 4.8, 4, 1.2, true],
    ];
    for (const [id, value, limit, margin, ok] of want) {
      const f = F(r, id);
      const d = id === "spare-ways" ? 1 : 2;
      near(f.value, value, d);
      near(f.limit, limit, d);
      near(f.margin, margin, d);
      if (id === "solar" || id === "connected-target") expect(f.advice, id).toBe(true);
      expect(f.ok, id).toBe(ok);
    }
    expect(F(r, "solar").says).toMatch(/cannot run the shop/i);
    expect(F(r, "connected-target").advice).toBe(true);
    expect(F(r, "connected-target").ok).toBe(false);
    expect(r.findings.filter((f) => !f.ok && !f.advice).map((f) => f.id)).toEqual(["shop-power.start-current"]);
    expect(r.findings.filter((f) => !f.ok && !f.advice).map((f) => f.id)).toEqual(["shop-power.start-current"]);
    // advice always last
    const firstAdvice = r.findings.findIndex((f) => f.advice);
    expect(r.findings.slice(firstAdvice).every((f) => f.advice)).toBe(true);
    // every finding has at least three sums lines and fixes evaluated
    for (const f of r.findings) {
      expect(f.sums!.length, f.id).toBeGreaterThanOrEqual(3);
      expect(Array.isArray(f.fixes), f.id).toBe(true);
    }
    expect(r.plots?.length).toBeGreaterThanOrEqual(1);
    expect(r.plots![0].lines.map((l) => l.name).join(" ")).toMatch(/2\.5.*4/);
    expect(r.plots![0].marks?.length).toBe(2);

    const vsd = shopPower(applyPowerChange(p, { "comp-air.starter": "vsd" }));
    expect(vsd.findings.filter((f) => !f.ok && !f.advice)).toEqual([]);

    const groups: Record<string, [number, number, number]> = {
      cut: [4, 16, 8],
      add: [4, 6, 4],
      form: [4, 14, 6],
      comp: [3, 11.5, 5],
      el: [4, 9, 4],
      asm: [8, 14, 8],
      insp: [4, 4, 1.5],
      aux: [3, 2, 1.5],
      hvac: [2, 10, 5],
      air: [1, 11, 4],
    };
    expect(s.groups.length).toBe(10);
    for (const g of s.groups) {
      const [n, c, d] = groups[g.group];
      expect(g.modules, g.group).toBe(n);
      near(g.connectedKw, c);
      near(g.diversifiedKw, d);
      near(g.kva, d / 0.9);
    }
    const count = (kind: string) => r.singleLine.nodes.filter((n) => n.kind === kind).length;
    expect(count("breaker")).toBe(37);
    expect(count("cable")).toBe(37);
    expect(count("isolator")).toBe(37);
    expect(count("sub-meter")).toBe(37);
    expect(count("estop")).toBe(37);
    expect(r.singleLine.edges.every((e) => e.label && e.fn)).toBe(true);
  });

  it("T7: must fail loud, never pass silently", () => {
    const good = referenceShop();
    const one = good.modules[0];
    const badPlan = (m: Partial<PowerModule>, i = 0) => {
      const p = referenceShop();
      p.modules[i] = { ...p.modules[i], ...m } as PowerModule;
      return p;
    };
    for (const sa of [undefined, 0, -5]) {
      const p = referenceShop();
      (p.utilities as Record<string, unknown>).service_amps = sa;
      expect(() => shopPower(p)).toThrow(/service amps/i);
    }
    expect(() => shopPower(badPlan({ group: "weird" as never }))).toThrow(/cut-router.*weird|weird.*cut-router/i);
    const dup = referenceShop();
    dup.modules[1] = { ...dup.modules[1], id: dup.modules[0].id };
    expect(() => shopPower(dup)).toThrow(/duplicate/i);
    expect(() => shopPower(badPlan({ name: "" }))).toThrow(/name/i);
    expect(() => shopPower(badPlan({ phase: "L4" as never }))).toThrow(/phase/i);
    expect(() => shopPower(badPlan({ cableMm2: 3 }))).toThrow(/cable/i);
    expect(() => shopPower(badPlan({ lengthM: 0 }))).toThrow(/length/i);
    expect(() => shopPower(badPlan({ diversifiedKw: 99 }))).toThrow(/diversified/i);
    expect(() => shopPower(plan([]))).toThrow(/module/i);

    const extra = { ...referenceShop() };
    extra.modules = [...extra.modules, mod({ id: "extra-30", name: "Extra 30 kW", group: "cut", connectedKw: 30, diversifiedKw: 30, phase: "3ph", cableMm2: 16, lengthM: 5 })];
    const re = shopPower(extra);
    const cl = F(re, "connected-load");
    expect(cl.value).toBe(127.5);
    near(cl.margin, 0.98);
    expect(cl.ok).toBe(false);
    expect(cl.advice).toBeUndefined();
    const ct = F(re, "connected-target");
    near(ct.margin, 0.71);
    expect(ct.advice).toBe(true);
    expect(ct.ok).toBe(false);

    const brk = shopPower(applyPowerChange(good, { "form-weld.breaker_a": 32 }));
    expect(F(brk, "feeder-ampacity").ok).toBe(false);
    expect(F(brk, "feeder-ampacity").says).toMatch(/form-weld/);

    const est = shopPower(applyPowerChange(good, { "comp-oven.estop": false }));
    const ef = F(est, "estop-chain");
    near(ef.value, (36 / 37) * 100);
    near(ef.margin, 0.973, 3);
    expect(ef.ok).toBe(false);

    const noneStart = referenceShop();
    noneStart.modules.forEach((m) => {
      m.starter = "none";
    });
    const rn = shopPower(noneStart);
    const sf = F(rn, "start-current");
    expect(sf.advice).toBe(true);
    expect(sf.ok).toBe(false);
    expect(sf.says).toMatch(/no starter modelled/i);

    const zeroPsu = referenceShop();
    zeroPsu.utilities.psu_control_24v_a = 4;
    zeroPsu.utilities.psu_safety_24v_a = 0;
    expect(() => shopPower(zeroPsu)).toThrow(/psu|safety/i);
    const oneA = referenceShop();
    oneA.utilities.psu_control_24v_a = 4;
    oneA.utilities.psu_safety_24v_a = 1;
    const r1 = shopPower(oneA);
    const c1 = F(r1, "control-supply");
    near(c1.value, 3);
    near(c1.limit, 1);
    near(c1.margin, 0.33);
    expect(c1.ok).toBe(false);
    expect(one).toBeTruthy();
  });

  it("T8: time budget, purity and no kernel", () => {
    const p = referenceShop();
    shopPower(p); // warm
    const t0 = performance.now();
    shopPower(p);
    const once = performance.now() - t0;
    const t1 = performance.now();
    for (let i = 0; i < 100; i++) shopPower(p);
    const hundred = performance.now() - t1;
    expect(once, "one T6 call " + once.toFixed(2) + " ms").toBeLessThanOrEqual(5);
    expect(hundred, "100 T6 calls " + hundred.toFixed(2) + " ms").toBeLessThanOrEqual(250);

    const bigMods: PowerModule[] = [];
    const phases: PowerModule["phase"][] = ["3ph", "L1", "L2", "L3"];
    for (let i = 0; i < 500; i++) bigMods.push(mod({ id: "m" + i, name: "Machine " + i, group: "add", connectedKw: 0.2, diversifiedKw: 0.1, phase: phases[i % 4], cableMm2: 1.5, lengthM: 5 }));
    const big = plan(bigMods, { panel_ways: 600 });
    const t2 = performance.now();
    const rb = shopPower(big);
    const bigMs = performance.now() - t2;
    expect(bigMs, "500-module plan " + bigMs.toFixed(2) + " ms").toBeLessThanOrEqual(50);
    expect(rb.schedule.rows.length).toBe(500);

    expect(JSON.stringify(shopPower(p))).toBe(JSON.stringify(shopPower(referenceShop())));
    const direct = shopPower(p);
    expect(powerFindings(p)).toEqual(direct.findings);
    const src = readFileSync("src/bench/lab/shop/power.ts", "utf8");
    expect(src).not.toMatch(/from ["'].*(engine|sim)\//);

    const studies = shopStudies(p);
    const entry = studies.find((s) => s.id === "shop-power")!;
    expect(entry).toMatchObject({ id: "shop-power", group: "power", name: "Power distribution" });
    expect(entry.takes).toBeLessThanOrEqual(0.05);
    const viaStudy = shopStudy(p, null, "shop-power");
    expect(viaStudy.findings).toEqual(direct.findings);
    expect(viaStudy.data.schedule).toEqual(direct.schedule);
    expect(viaStudy.data.singleLine).toEqual(direct.singleLine);
  });
});
