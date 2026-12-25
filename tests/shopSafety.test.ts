// T1–T8 of design 05-safety-case.md §10: stop budget, hazards, performance levels, E-stops,
// interlocks, the integrated T6 screen, negative and boundary cases, and the performance budget.
import { describe, expect, it } from "vitest";
import { applySafetyChange, defaultEstops, plrFor, safetyFindings, shopSafety, type SafetyResult } from "../src/bench/lab/shop/safety";
import { defaultUtilities, type PowerModule, type ShopPlan } from "../src/bench/shop/plan";
import { safetyT6Shop } from "../src/bench/shop/safety-fixture";
import { t6Shop } from "../src/bench/shop/t6";
import { safetyPack } from "../src/bench/shop/safety-pack";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";
import type { SafetyFunctionRecord } from "../src/bench/shop/safety-plan";
import { changeShop, findShopFixes, makeShopPack, readShopDesign, studyShop } from "../src/bench/shop/tools";

const mod = (id: string, fields: Record<string, unknown> = {}): PowerModule => ({
  id,
  name: id,
  group: "asm",
  connectedKw: 0.1,
  diversifiedKw: 0.05,
  phase: "L1",
  starter: "none",
  cableMm2: 1.5,
  lengthM: 6,
  ...fields,
});

const plan = (modules: PowerModule[], safety: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): ShopPlan => ({
  name: "Safety test shop",
  ask: "Test the safety case",
  modules,
  utilities: defaultUtilities(),
  safety,
  ...extra,
});

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const find = (r: SafetyResult, id: string) => {
  const f = r.findings.find((x) => x.id === id);
  if (!f) throw new Error("missing finding " + id);
  return f;
};

/** A complete, validated dossier for one function, covering every module on the plan. */
function dossier(r: SafetyFunctionRecord, planMods: PowerModule[], overrides: Partial<SafetyFunctionRecord> = {}): SafetyFunctionRecord {
  const circuit = r.circuit ?? "dual-channel safety relay";
  return {
    ...r,
    circuit,
    pl: "e",
    covers: planMods.map((m) => m.id),
    validation: { result: "pass", by: "Q. Safety Engineer", date: "2026-12-25", circuit },
    ...overrides,
  };
}

describe("T1 — router stop budget", () => {
  it("adds detection, logic, output and coast on the three triggers", () => {
    const p = plan([mod("cut-router", { type: "router" })]);
    const r = shopSafety(p);
    const stop = find(r, "shop-safety.stop");
    expect(stop.value).toBe(555);
    expect(stop.limit).toBe(500);
    expect(stop.margin).toBeCloseTo(0.9, 2);
    expect(stop.ok).toBe(false);
    const rows = r.stopBudget.filter((x) => x.module === "cut-router");
    const estop = rows.find((x) => x.trigger === "e-stop")!;
    const power = rows.find((x) => x.trigger === "power-loss")!;
    expect(estop.totalMs).toBe(555);
    expect(power.totalMs).toBe(510);
    expect(500 / 510).toBeCloseTo(0.98, 2);

    // With an independent brake: 195 ms e-stop, 150 ms power loss.
    const braked = applySafetyChange(p, { "cut-router.brake": true });
    const rb = shopSafety(braked);
    const stopB = find(rb, "shop-safety.stop");
    expect(stopB.value).toBe(195);
    expect(stopB.margin).toBeCloseTo(2.56, 2);
    expect(rb.stopBudget.find((x) => x.module === "cut-router" && x.trigger === "power-loss")!.totalMs).toBe(150);
    expect(500 / 150).toBeCloseTo(3.33, 2);

    // Category 1 controlled stop without a brake: 345 ms e-stop, power loss still 510 ms.
    const cat1 = applySafetyChange(p, { "cut-router.stopCat": 1, "cut-router.rampMs": 300 });
    const r1 = shopSafety(cat1);
    expect(r1.stopBudget.find((x) => x.module === "cut-router" && x.trigger === "e-stop")!.totalMs).toBe(345);
    expect(500 / 345).toBeCloseTo(1.45, 2);
    expect(r1.stopBudget.find((x) => x.module === "cut-router" && x.trigger === "power-loss")!.totalMs).toBe(510);
    expect(find(r1, "shop-safety.stop").value).toBe(510);
    expect(find(r1, "shop-safety.stop").ok).toBe(false);

    // Relaxed limit refused.
    expect(() => shopSafety(plan([mod("cut-router", { type: "router" })], { stop_max_ms: 600 }))).toThrow();

    // A static heater reads 75 ms e-stop and 30 ms power loss; the worst is still 555 ms.
    const withHeater = plan([mod("cut-router", { type: "router" }), mod("aux-heater", { type: "heater" })]);
    const rh = shopSafety(withHeater);
    const heat = rh.stopBudget.filter((x) => x.module === "aux-heater");
    expect(heat.find((x) => x.trigger === "e-stop")!.totalMs).toBe(75);
    expect(heat.find((x) => x.trigger === "power-loss")!.totalMs).toBe(30);
    expect(find(rh, "shop-safety.stop").value).toBe(555);

    // Detection: 25 + 15 + 5 = 45 s, margin 1.33.
    const detect = find(rh, "shop-safety.detect");
    expect(detect.value).toBe(45);
    expect(detect.margin).toBeCloseTo(1.33, 2);
  });
});

describe("T2 — router hazards", () => {
  const routerPlan = () => plan([mod("cut-router", { type: "router" })]);

  it("generates the six router hazard rows, all open, worst 20", () => {
    const r = shopSafety(routerPlan());
    const ids = [...new Set(r.hazardLog.map((h) => h.id))];
    expect(ids).toEqual(["dust-wood-al", "dust-cf", "electric", "rotating", "noise", "confined"]);
    expect(r.hazardLog).toHaveLength(6 * 4);
    expect(r.hazardLog.every((h) => h.status === "open")).toBe(true);
    const worst = find(r, "shop-safety.hazards");
    expect(worst.value).toBe(20);
    expect(worst.limit).toBe(8);
    expect(worst.margin).toBeCloseTo(0.4, 2);
    expect(worst.ok).toBe(false);
    const open = find(r, "shop-safety.hazards.open");
    expect(open.value).toBe(0);
    expect(open.ok).toBe(false);
  });

  it("verifying five control sets gives 5/6 = 83.33 %, still failing", () => {
    const base = routerPlan();
    // Validate the functions whose controls close five of the six hazards, leaving presence missing.
    const seeds: Record<string, Partial<SafetyFunctionRecord>> = {
      estop: { rating: { S: 2, F: 2, P: 2 }, category: 4, circuit: "dual-channel E-stop loop" },
      guards: { rating: { S: 2, F: 2, P: 1 }, category: 4, circuit: "interlocked guards" },
      airflow: { rating: { S: 2, F: 1, P: 2 }, category: 4, circuit: "airflow switch" },
      "locked-door-arming": { rating: { S: 2, F: 2, P: 1 }, category: 4, circuit: "safety-rated arming circuit" },
    };
    const fns = Object.entries(seeds).map(([id, s]) => dossier({ id, ...s } as SafetyFunctionRecord, base.modules));
    const facts: Record<string, boolean> = {};
    for (const k of [
      "cfFilter",
      "housekeeping",
      "dustRating",
      "isolatorsAll",
      "elv24",
      "electricianOnly",
      "tamperProofInterlocks",
      "acousticLining",
      "noiseSurvey",
      "buddyRule",
      "drawerStops",
      "liftAssist",
      "servicePlatform",
      "hepaPositive",
      "weldingCurtain",
      "springBrakes",
      "airIsolator",
      "overTempCutout",
      "filterMonitor",
    ])
      facts[k] = true;
    const r = shopSafety({ ...base, safety: { ...base.safety, functions: fns, facts } });
    const open = find(r, "shop-safety.hazards.open");
    expect(open.value).toBeCloseTo(83.33, 2);
    expect(open.ok).toBe(false);
    const closed = [...new Set(r.hazardLog.filter((h) => h.status === "controlled").map((h) => h.id))];
    expect(closed).toEqual(["dust-wood-al", "dust-cf", "electric", "rotating", "noise"]);
    const stillOpen = [...new Set(r.hazardLog.filter((h) => h.status === "open").map((h) => h.id))];
    expect(stillOpen).toEqual(["confined"]);
  });

  it("a documented reassessment S4 L2 gives 8 but cannot close the missing control", () => {
    const base = routerPlan();
    const hazards: Record<string, unknown> = {};
    for (const id of ["dust-wood-al", "dust-cf", "electric", "rotating", "noise", "confined"]) hazards[id] = { severity: 4, likelihood: 2 };
    const r = shopSafety({ ...base, safety: { ...base.safety, hazards } });
    const worst = find(r, "shop-safety.hazards");
    expect(worst.value).toBe(8);
    expect(worst.margin).toBe(1);
    expect(worst.ok).toBe(true);
    const open = find(r, "shop-safety.hazards.open");
    expect(open.value).toBe(0);
    expect(open.ok).toBe(false);
    const confined = r.hazardLog.find((h) => h.id === "confined")!;
    expect(confined.residualScore).toBe(8);
    expect(confined.status).toBe("open");
  });
});

describe("T3 — performance level evidence", () => {
  it("risk graph S2 F2 P2 gives e", () => {
    expect(plrFor(2, 2, 2)).toBe("e");
    expect(plrFor(2, 2, 1)).toBe("d");
    expect(plrFor(2, 1, 1)).toBe("c");
    expect(plrFor(1, 1, 1)).toBe("a");
  });

  const base = safetyT6Shop();
  const withEstop = (p: ShopPlan, change: (f: SafetyFunctionRecord) => void): ShopPlan => {
    const next = clone(p);
    const f = (next.safety!.functions as SafetyFunctionRecord[]).find((x) => x.id === "estop")!;
    change(f);
    return next;
  };

  it("missing evidence, software-only permit, category alone and validated d all fail", () => {
    const r0 = shopSafety(base);
    const f0 = find(r0, "shop-safety.plr.estop");
    expect(f0.value).toBe(0);
    expect(f0.ok).toBe(false);
    expect(r0.functions.find((x) => x.id === "estop")!.plr).toBe("e");

    const sw = withEstop(base, (f) => {
      const d = dossier(f, base.modules, { softwareOnly: true });
      Object.assign(f, d);
    });
    expect(find(shopSafety(sw), "shop-safety.plr.estop").ok).toBe(false);

    const permit = withEstop(base, (f) => {
      const d = dossier(f, base.modules, { circuit: "scheduler permit", validation: { result: "pass", by: "Q. Safety Engineer", date: "2026-12-25", circuit: "scheduler permit" } });
      Object.assign(f, d);
    });
    expect(find(shopSafety(permit), "shop-safety.plr.estop").ok).toBe(false);

    const catAlone = withEstop(base, (f) => {
      const d = dossier(f, base.modules, { pl: undefined });
      Object.assign(f, d);
    });
    expect(find(shopSafety(catAlone), "shop-safety.plr.estop").ok).toBe(false);

    const dOnly = withEstop(base, (f) => {
      const d = dossier(f, base.modules, { pl: "d" });
      Object.assign(f, d);
    });
    const fd = find(shopSafety(dOnly), "shop-safety.plr.estop");
    expect(fd.ok).toBe(false);
    expect(fd.says).toMatch(/below the required PLr e/);

    const shortCovers = withEstop(base, (f) => {
      const d = dossier(f, base.modules, { covers: ["cut-router"] });
      Object.assign(f, d);
    });
    expect(find(shopSafety(shortCovers), "shop-safety.plr.estop").ok).toBe(false);
  });

  it("a synthetic validated e dossier covering the whole function gives 100 %", () => {
    const good = withEstop(base, (f) => {
      Object.assign(f, dossier(f, base.modules));
    });
    const r = shopSafety(good);
    const f = find(r, "shop-safety.plr.estop");
    expect(f.value).toBe(100);
    expect(f.ok).toBe(true);
    expect(f.margin).toBe(1);
    expect(r.functions.find((x) => x.id === "estop")!.evidence).toMatch(/Q\. Safety Engineer/);
  });

  it("changing the circuit invalidates the evidence", () => {
    const good = withEstop(base, (f) => {
      Object.assign(f, dossier(f, base.modules));
    });
    const changed = applySafetyChange(good, { "estop.circuit": "rewired to a different safety relay" });
    const f = find(shopSafety(changed), "shop-safety.plr.estop");
    expect(f.ok).toBe(false);
    expect(f.value).toBe(0);
    expect(f.says).toMatch(/different circuit|invalid/i);
  });
});

describe("T4 — E-stop chain across a few modules", () => {
  const build = (relay: "monitored" | "none" = "monitored") =>
    plan([mod("cut-router", { type: "router" }), mod("cut-mill", { type: "mill" }), mod("asm-gantry", { type: "gantry" }), mod("asm-cobot1", { type: "cobot", estop: false }), mod("add-p1", { type: "printer" })], { relay, corridor_m: 11.9, estops: [{ id: "estop-door", atM: 0 }] });

  it("covers 4 of 5, reach 11.9 m and stop 555 ms; fixes give the expected margins", () => {
    const p = build();
    const r = shopSafety(p);
    const cover = find(r, "shop-safety.estop-cover");
    expect(cover.value).toBe(80);
    expect(cover.margin).toBeCloseTo(0.8, 2);
    expect(cover.ok).toBe(false);
    const reach = find(r, "shop-safety.estop-reach");
    expect(reach.value).toBe(11.9);
    expect(reach.margin).toBeCloseTo(0.84, 2);
    expect(reach.ok).toBe(false);
    const stop = find(r, "shop-safety.stop");
    expect(stop.value).toBe(555);
    expect(stop.margin).toBeCloseTo(0.9, 2);

    const coverFix = cover.fixes!.find((f) => (f.change as Record<string, unknown>)["asm-cobot1.estop"] === true)!;
    expect(coverFix).toBeTruthy();
    expect(coverFix.margin).toBeCloseTo(1.0, 2);

    const reachFix = reach.fixes!.find((f) => Array.isArray((f.change as Record<string, unknown>)["safety.estops"]))!;
    expect(reachFix).toBeTruthy();
    expect(reachFix.margin).toBeCloseTo(1.68, 2);
    const afterReach = shopSafety(applySafetyChange(p, reachFix.change));
    expect(find(afterReach, "shop-safety.estop-reach").value).toBeCloseTo(5.95, 2);
    expect(find(afterReach, "shop-safety.estop-reach").ok).toBe(true);

    const brakeFix = stop.fixes!.find((f) => (f.change as Record<string, unknown>)["cut-router.brake"] === true)!;
    expect(brakeFix).toBeTruthy();
    expect(brakeFix.margin).toBeCloseTo(1.45, 2);
    const afterBrake = shopSafety(applySafetyChange(p, brakeFix.change));
    expect(find(afterBrake, "shop-safety.stop").value).toBe(345);
  });

  it("with relay none coverage is 0 % and names the missing monitored relay", () => {
    const r = shopSafety(build("none"));
    const cover = find(r, "shop-safety.estop-cover");
    expect(cover.value).toBe(0);
    expect(cover.ok).toBe(false);
    expect(cover.says).toContain("the chain does not end at a monitored safety relay");
  });
});

describe("T5 — interlocks and fire chain", () => {
  it("removing airflow gives 8/9; restoring a proposed switch counts 100 % but evidence stays missing", () => {
    const base = safetyT6Shop();
    const without = clone(base);
    without.safety!.functions = (without.safety!.functions as SafetyFunctionRecord[]).filter((f) => f.id !== "airflow");
    const r1 = shopSafety(without);
    const il1 = find(r1, "shop-safety.interlocks");
    expect(il1.value).toBeCloseTo(88.89, 2);
    expect(il1.ok).toBe(false);
    expect(r1.fireChain.some((c) => c.id === "smokeUpper")).toBe(true);

    const restored = clone(base);
    restored.safety!.functions = [...(restored.safety!.functions as SafetyFunctionRecord[]).filter((f) => f.id !== "airflow"), { id: "airflow", circuit: "proposed switch" }];
    const r2 = shopSafety(restored);
    const il2 = find(r2, "shop-safety.interlocks");
    expect(il2.value).toBe(100);
    expect(il2.ok).toBe(true);
    expect(find(r2, "shop-safety.plr.airflow").ok).toBe(false);
    expect(find(r2, "shop-safety.plr.airflow").value).toBe(0);
  });

  it("E4 stays open until airflow safe shutdown, alarm and restart inhibition are demonstrated", () => {
    const r = shopSafety(safetyT6Shop());
    expect(r.checklist.find((c) => c.id === "E4")!.done).toBe(false);
    const proved = clone(safetyT6Shop());
    const s = proved.safety as Record<string, unknown>;
    s.checklist = { E4: true };
    const r2 = shopSafety(proved);
    expect(r2.checklist.find((c) => c.id === "E4")!.done).toBe(true);
    // A proposal alone never closes E4.
    const proposed = clone(safetyT6Shop());
    const fn = (proposed.safety!.functions as SafetyFunctionRecord[]).find((f) => f.id === "airflow")!;
    Object.assign(fn, dossier(fn, proposed.modules));
    expect(shopSafety(proposed).checklist.find((c) => c.id === "E4")!.done).toBe(false);
  });

  it("removing upper detection gives 6/7; removing the fire function gives 0/7", () => {
    const noUpper = clone(safetyT6Shop());
    (noUpper.safety as Record<string, unknown>).fire = { smokeLower: true, smokeUpper: false, alarmOut: true, autoIsolation: true, suppressLower: true, suppressUpper: true, maintainedSupply: true };
    const r1 = shopSafety(noUpper);
    const fc1 = find(r1, "shop-safety.fire-chain");
    expect(fc1.value).toBeCloseTo(85.71, 2);
    expect(fc1.ok).toBe(false);

    const noFire = clone(safetyT6Shop());
    noFire.safety!.functions = (noFire.safety!.functions as SafetyFunctionRecord[]).filter((f) => f.id !== "fire");
    const r2 = shopSafety(noFire);
    const fc2 = find(r2, "shop-safety.fire-chain");
    expect(fc2.value).toBe(0);
    expect(fc2.ok).toBe(false);
  });
});

describe("T6 — integrated screen", () => {
  const plan6 = safetyT6Shop();
  const r = shopSafety(plan6);
  const row = (id: string) => find(r, id);

  it("matches every §6 row", () => {
    const hazards = row("shop-safety.hazards");
    expect(hazards.value).toBe(20);
    expect(hazards.limit).toBe(8);
    expect(hazards.margin).toBeCloseTo(0.4, 2);
    expect(hazards.ok).toBe(false);
    const open = row("shop-safety.hazards.open");
    expect(open.value).toBe(0);
    expect(open.ok).toBe(false);
    expect([...new Set(r.hazardLog.map((h) => h.id))]).toHaveLength(14);

    const stop = row("shop-safety.stop");
    expect(stop.value).toBe(555);
    expect(stop.limit).toBe(500);
    expect(stop.margin).toBeCloseTo(0.9, 2);
    expect(stop.ok).toBe(false);
    expect(r.stopBudget.find((b) => b.module === "cut-router" && b.trigger === "power-loss")!.totalMs).toBe(510);

    const cover = row("shop-safety.estop-cover");
    expect(cover.value).toBeCloseTo(97.37, 2);
    expect(cover.margin).toBeCloseTo(0.97, 2);
    expect(cover.ok).toBe(false);

    const reach = row("shop-safety.estop-reach");
    expect(reach.value).toBeCloseTo(0.7625, 4);
    expect(reach.margin).toBeCloseTo(13.11, 2);
    expect(reach.ok).toBe(true);

    const il = row("shop-safety.interlocks");
    expect(il.value).toBe(100);
    expect(il.margin).toBe(1);
    expect(il.ok).toBe(true);

    const detect = row("shop-safety.detect");
    expect(detect.value).toBe(45);
    expect(detect.margin).toBeCloseTo(1.33, 2);
    expect(detect.ok).toBe(true);

    const isolate = row("shop-safety.isolate");
    expect(isolate.value).toBeCloseTo(0.13, 6);
    expect(isolate.margin).toBeCloseTo(38.46, 2);
    expect(isolate.ok).toBe(true);

    const fire = row("shop-safety.fire-chain");
    expect(fire.value).toBe(100);
    expect(fire.margin).toBe(1);
    expect(fire.ok).toBe(true);

    const plr = r.findings.filter((f) => f.id.startsWith("shop-safety.plr."));
    expect(plr).toHaveLength(10);
    expect(plr.every((f) => f.value === 0 && f.margin === 0 && !f.ok)).toBe(true);

    const forbidden = row("shop-safety.forbidden");
    expect(forbidden.value).toBe(100);
    expect(forbidden.margin).toBe(1);
    expect(forbidden.ok).toBe(true);

    const door = row("shop-safety.door-gauge");
    expect(door.value).toBeCloseTo(30.43, 2);
    expect(door.margin).toBeCloseTo(3.29, 2);
    expect(door.ok).toBe(true);

    const upper = row("shop-safety.upper-mass");
    expect(upper.value).toBe(75);
    expect(upper.margin).toBeCloseTo(1.6, 2);
    expect(upper.ok).toBe(true);
    expect(upper.says).toMatch(/80 kg target/);

    const piece = row("shop-safety.piece-mass");
    expect(piece.value).toBe(240);
    expect(piece.margin).toBeCloseTo(1.04, 2);
    expect(piece.ok).toBe(true);

    const walk = row("shop-safety.walkway");
    expect(walk.value).toBe(900);
    expect(walk.margin).toBeCloseTo(1.8, 2);
    expect(walk.ok).toBe(true);
    expect(walk.says).toMatch(/600 mm SC-005 target/);

    const loto = row("shop-safety.loto");
    expect(loto.value).toBeCloseTo(85.71, 2);
    expect(loto.margin).toBeCloseTo(0.86, 2);
    expect(loto.ok).toBe(false);

    const first = row("shop-safety.first-run");
    expect(first.value).toBe(0);
    expect(first.margin).toBe(0);
    expect(first.ok).toBe(false);
    expect(r.checklist).toHaveLength(16);
    expect(r.checklist.every((c) => !c.done)).toBe(true);
    expect(r.checklist.find((c) => c.id === "D2")!.missing).toMatch(/all ten/);
  });

  it("has 28 E-stop buttons, 20 timed moving, 10 static and 8 missing enclosed budgets, and no laser finding", () => {
    expect(defaultEstops(11.9)).toHaveLength(28);
    const moving = new Set(r.stopBudget.filter((b) => b.motion === "reached").map((b) => b.module));
    const stat = new Set(r.stopBudget.filter((b) => b.motion === "none").map((b) => b.module));
    const enclosed = new Set(r.stopBudget.filter((b) => b.motion === "enclosed").map((b) => b.module));
    expect(moving.size).toBe(20);
    expect(stat.size).toBe(10);
    expect(enclosed.size).toBe(8);
    expect(new Set([...moving, ...stat, ...enclosed]).size).toBe(38);
    const missing = r.stopBudget.filter((b) => b.missing);
    expect(new Set(missing.map((b) => b.module)).size).toBe(8);
    expect(missing.every((b) => b.totalMs === null && b.passes === false)).toBe(true);
    const missFinding = row("shop-safety.stop-missing");
    expect(missFinding.ok).toBe(false);
    expect(missFinding.value).toBe(8);
    expect(missFinding.says).toMatch(/8 enclosed drives/);
    expect(r.findings.some((f) => f.id.includes("laser") && !f.advice)).toBe(false);
    expect(r.laserNote).toMatch(/interlocked Class 1 enclosure/);
  });

  it("adding the router brake gives 355 ms but cannot pass the missing budgets; categories change no evidence; the file is refused", () => {
    const braked = applySafetyChange(plan6, { "cut-router.brake": true });
    const rb = shopSafety(braked);
    const stop = find(rb, "shop-safety.stop");
    expect(stop.value).toBe(355);
    expect(stop.margin).toBeCloseTo(1.41, 2);
    expect(stop.ok).toBe(true);
    expect(find(rb, "shop-safety.stop-missing").ok).toBe(false);
    expect(find(rb, "shop-safety.stop-missing").value).toBe(8);

    const relabelled = applySafetyChange(plan6, { "fire.category": 4 });
    const rr = shopSafety(relabelled);
    const plr = rr.findings.filter((f) => f.id.startsWith("shop-safety.plr."));
    expect(plr).toHaveLength(10);
    expect(plr.every((f) => f.value === 0 && !f.ok)).toBe(true);

    const pack = safetyPack(r);
    expect(pack.allowed).toBe(false);
    expect(pack.files).toEqual({});
    expect(pack.blocking).toContain("shop-safety.stop");
    expect(pack.blocking).toContain("shop-safety.plr.estop");
    expect(pack.blocking).toContain("shop-safety.first-run");
  });
});

describe("T7 — negative and boundary cases", () => {
  it("rejects empty lists, unknown equipment, duplicates, nonfinite values and missing required trigger inputs", () => {
    expect(() => shopSafety(plan([]))).toThrow(/non-empty module list/);
    expect(() => shopSafety(plan([mod("x-router", { type: "unknown-machine" })]))).toThrow(/unknown equipment type/);
    expect(() => shopSafety(plan([mod("dup", { type: "router" }), mod("dup", { type: "router" })]))).toThrow(/duplicate module id/);
    expect(() => shopSafety(plan([mod("cut-router", { type: "router" })], { stop_max_ms: Number.NaN }))).toThrow(/finite/);
    expect(() => shopSafety(plan([mod("cut-router", { type: "router" })], { t_logic_ms: Number.POSITIVE_INFINITY }))).toThrow(/finite/);
    expect(() => shopSafety(plan([mod("laser-1", { type: "laser", stopCat: 1, brake: true })]))).toThrow(/rampMs is required/);
    expect(() => shopSafety(plan([mod("batt-1", { type: "battery", motion: "reached", stopCat: 0, brake: false })]))).toThrow(/coastMs is required/);
    expect(() => shopSafety(plan([mod("cut-router", { type: "router", coastMs: Number.NaN })]))).toThrow(/finite/);
  });

  it("rejects relaxed limits", () => {
    const base = [mod("cut-router", { type: "router" })];
    for (const [key, value] of Object.entries({ stop_max_ms: 600, walkway_min_mm: 400, estop_far_m: 12, residual_max: 10, detect_max_s: 90, upper_mass_max_kg: 150, piece_mass_max_kg: 300, door_w_m: 2.4, smoke_grow_s: 4, corridor_m: 13 })) {
      expect(() => shopSafety(plan(base, { [key]: value })), key).toThrow();
    }
  });

  it("missing enclosed times produce a blocking incomplete-budget finding", () => {
    const p = plan([mod("ex-1", { type: "dust-extractor" })]);
    const r = shopSafety(p);
    const miss = find(r, "shop-safety.stop-missing");
    expect(miss.ok).toBe(false);
    expect(miss.value).toBe(1);
    expect(miss.says).toMatch(/no stopping-time data/);
    expect(r.stopBudget.every((b) => b.totalMs === null && b.missing === true)).toBe(true);
  });

  it("router coast 425 passes timing alone at 500 ms; 426 gives 501 ms and fails", () => {
    const ok = shopSafety(plan([mod("cut-router", { type: "router", coastMs: 425 })]));
    const stopOk = find(ok, "shop-safety.stop");
    expect(stopOk.value).toBe(500);
    expect(stopOk.margin).toBe(1);
    expect(stopOk.ok).toBe(true);
    const bad = shopSafety(plan([mod("cut-router", { type: "router", coastMs: 426 })]));
    const stopBad = find(bad, "shop-safety.stop");
    expect(stopBad.value).toBe(501);
    expect(stopBad.ok).toBe(false);
  });

  it("smoke growth 40 gives 60 s passes; 41 gives 61 s fails", () => {
    const p40 = applySafetyChange(safetyT6Shop(), { smoke_grow_s: 40 });
    const d40 = find(shopSafety(p40), "shop-safety.detect");
    expect(d40.value).toBe(60);
    expect(d40.ok).toBe(true);
    const p41 = applySafetyChange(safetyT6Shop(), { smoke_grow_s: 41 });
    const d41 = find(shopSafety(p41), "shop-safety.detect");
    expect(d41.value).toBe(61);
    expect(d41.ok).toBe(false);
  });

  it("loose charging or person-inside mode gives forbidden 5/6", () => {
    for (const change of [{ "safety.charging": "loose" }, { "safety.operation.personInsideWhileArmed": true }]) {
      const r = shopSafety(applySafetyChange(safetyT6Shop(), change));
      const f = find(r, "shop-safety.forbidden");
      expect(f.value).toBeCloseTo(83.33, 2);
      expect(f.margin).toBeCloseTo(0.83, 2);
      expect(f.ok).toBe(false);
    }
  });

  it("product width 2.4, height 2.6 or length 6.1 each fail the door gauge", () => {
    const cases: [Record<string, number>, number][] = [
      [{ widthM: 2.4, heightM: 1.0, lengthM: 1.0 }, (2.4 / 2.3) * 100],
      [{ widthM: 1.0, heightM: 2.6, lengthM: 1.0 }, (2.6 / 2.5) * 100],
      [{ widthM: 1.0, heightM: 1.0, lengthM: 6.1 }, (6.1 / 6) * 100],
    ];
    for (const [dims, value] of cases) {
      const p = clone(safetyT6Shop());
      p.products = [{ id: "oversize", name: "Oversize part", ...dims }];
      const r = shopSafety(p);
      const f = find(r, "shop-safety.door-gauge");
      expect(f.value).toBeCloseTo(value, 1);
      expect(f.ok).toBe(false);
      expect(f.says).toMatch(/does not fit/);
      expect(find(r, "shop-safety.forbidden").ok).toBe(false);
    }
  });

  it("upper drawer 130 kg fails, piece 280 kg fails, and clear path 450 mm fails; 550 mm passes the floor but misses SC-005", () => {
    const heavy = applySafetyChange(safetyT6Shop(), { "add-p3.massKg": 130 });
    const up = find(shopSafety(heavy), "shop-safety.upper-mass");
    expect(up.value).toBe(130);
    expect(up.ok).toBe(false);
    expect(up.margin).toBeCloseTo(0.92, 2);

    const piece = applySafetyChange(safetyT6Shop(), { "cut-mill.maxPieceKg": 280 });
    const pm = find(shopSafety(piece), "shop-safety.piece-mass");
    expect(pm.value).toBe(280);
    expect(pm.ok).toBe(false);
    expect(pm.margin).toBeCloseTo(0.89, 2);

    const narrow = applySafetyChange(safetyT6Shop(), { corridor_clear_m: 0.45 });
    const wk = find(shopSafety(narrow), "shop-safety.walkway");
    expect(wk.value).toBe(450);
    expect(wk.ok).toBe(false);
    expect(wk.margin).toBeCloseTo(0.9, 2);

    const mid = applySafetyChange(safetyT6Shop(), { corridor_clear_m: 0.55 });
    const wkMid = find(shopSafety(mid), "shop-safety.walkway");
    expect(wkMid.value).toBe(550);
    expect(wkMid.ok).toBe(true);
    expect(wkMid.says).toMatch(/600 mm SC-005 target/);
    expect(wkMid.says).toMatch(/misses/);

    const sc005 = applySafetyChange(mid, { walkway_min_mm: 600 });
    const wkSc = find(shopSafety(sc005), "shop-safety.walkway");
    expect(wkSc.value).toBe(550);
    expect(wkSc.ok).toBe(false);
    expect(wkSc.margin).toBeCloseTo(0.9167, 3);
  });
});

describe("T8 — performance and time budget", () => {
  it("T6 runs stay identical, fast, through the registry, and never call the engine", () => {
    const p = safetyT6Shop();
    for (let i = 0; i < 200; i++) shopSafety(p);
    const base = shopSafety(p);
    const baseFailIds = base.findings.filter((f) => !f.ok).map((f) => f.id);
    const baseMissing = base.functions.filter((f) => !f.passes).map((f) => f.id);
    const times: number[] = [];
    let sameShape = true;
    for (let i = 0; i < 1000; i++) {
      const t0 = performance.now();
      const r = shopSafety(p);
      times.push(performance.now() - t0);
      if (r.findings.length !== base.findings.length || r.functions.length !== base.functions.length) sameShape = false;
      else {
        for (let k = 0; k < r.findings.length; k++) {
          if (r.findings[k].id !== base.findings[k].id || r.findings[k].ok !== base.findings[k].ok) sameShape = false;
        }
        for (let k = 0; k < r.functions.length; k++) {
          if (r.functions[k].id !== base.functions[k].id || r.functions[k].passes !== base.functions[k].passes) sameShape = false;
        }
      }
    }
    expect(sameShape).toBe(true);
    expect(baseFailIds.length).toBeGreaterThan(0);
    expect(baseMissing.length).toBeGreaterThan(0);
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const max = times[times.length - 1];
    expect(median).toBeLessThan(3);
    expect(max).toBeLessThan(20);

    const list = shopStudies(p);
    const entry = list.find((s) => s.id === "shop-safety")!;
    expect(entry).toBeTruthy();
    expect(entry.group).toBe("risk");
    expect(entry.name).toBe("Safety case");
    expect(entry.takes).toBe(0.01);

    // Passing e = null proves the run needs no engine (layout would fail without one).
    const viaStudy = shopStudy(p, null, "shop-safety");
    expect(viaStudy.findings.map((f) => f.id)).toEqual(base.findings.map((f) => f.id));
    expect(viaStudy.data.stopBudget).toHaveLength(base.stopBudget.length);
    expect(safetyFindings(p).map((f) => f.id)).toEqual(base.findings.map((f) => f.id));
  });
});

describe("§8 — tools, pack and evidence rules", () => {
  it("read_design lists the safety knobs and study_design returns the safety data without an engine", () => {
    const p = safetyT6Shop();
    const read = readShopDesign("t6", p);
    expect(read.say).toContain("shop-safety");
    expect(read.say).toContain("safety.stop_max_ms");
    const studied = studyShop(null, p, "shop-safety", {}, {});
    expect(studied.say).toContain("Stop-time budget");
    const data = studied.data as { stopBudget?: unknown[]; hazardLog?: unknown[]; findings?: unknown[] };
    expect(data.stopBudget).toHaveLength(114);
    expect(data.hazardLog).toHaveLength(56);
    expect(data.findings!.length).toBeGreaterThan(0);
  });

  it("change_design takes safety knobs, refuses relaxed limits and never writes evidence", () => {
    const p = safetyT6Shop();
    const ok = changeShop("t6", p, { set: { "cut-router.brake": true } });
    expect(ok.plan).toBeTruthy();
    expect(ok.said.failed).toBeFalsy();
    expect(find(shopSafety(ok.plan!), "shop-safety.stop").value).toBe(355);
    const relaxed = changeShop("t6", p, { set: { stop_max_ms: 600 } });
    expect(relaxed.said.failed).toBe(true);
    expect(relaxed.plan).toBeUndefined();
    expect(relaxed.said.say).toMatch(/relaxed|outside|Nothing was changed/i);
    const evidence = changeShop("t6", p, { set: { "estop.validation": { result: "pass", by: "x", date: "2026-12-25", circuit: "c" } } });
    expect(evidence.said.failed).toBe(true);
    expect(evidence.said.say).toMatch(/evidence/i);
    const category = changeShop("t6", p, { set: { "fire.category": 4 } });
    expect(category.said.failed).toBeFalsy();
    expect(find(shopSafety(category.plan!), "shop-safety.plr.fire").value).toBe(0);
  });

  it("find_fixes suggests change_design for safety fixes; make_files refuses while safety checks fail", () => {
    const p = safetyT6Shop();
    const fixes = findShopFixes("t6", p);
    const rows = (fixes.data as { fixes: { finding: string; change: { id: string; set: Record<string, unknown> } }[] }).fixes;
    const brake = rows.find((r) => JSON.stringify(r.change.set).includes("cut-router.brake"));
    expect(brake).toBeTruthy();
    expect(brake!.finding).toBe("shop-safety.stop");
    let saved = 0;
    const pack = makeShopPack(p, null, undefined, () => {
      saved++;
      return "folder";
    });
    expect(pack.failed).toBe(true);
    expect(saved).toBe(0);
    expect(pack.say).toMatch(/No build pack was written/);
    expect(pack.say).toMatch(/evidence/i);
  });
});

describe("T6 layout fixture safety input", () => {
  it("every module has an equipment type the safety study knows, so the study runs instead of stopping on a missing type", () => {
    const p = t6Shop();
    const r = shopSafety(p);
    expect(r.stopBudget.length).toBe(3 * p.modules.length);
    expect(r.findings.some((f) => f.id === "shop-safety.stop")).toBe(true);
  });
});
