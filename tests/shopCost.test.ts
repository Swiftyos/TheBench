// Shop cost roll-up tests: the T1-T8 fixtures from design doc 06.
import { describe, expect, it } from "vitest";
import { performance } from "node:perf_hooks";
import { applyCostChange, contingencyFor, costFindings, costKnobsView, electricalLines, materialRates, operatingCost, readCost, recordQuote, rollUp, setCostKnobs, shopCost, type CostResult, type PricedLine } from "../src/bench/lab/shop/cost";
import type { SingleLine } from "../src/bench/lab/shop/power";
import type { Finding } from "../src/bench/lab/finding";
import { defaultUtilities, type PowerModule, type ShopPlan } from "../src/bench/shop/plan";
import { referenceShop } from "../src/bench/shop/reference";
import { shopStudies, shopStudy } from "../src/bench/shop/studies";

const mod = (m: Partial<PowerModule> & { id: string; name: string; group: PowerModule["group"]; connectedKw: number; diversifiedKw: number; phase: PowerModule["phase"]; cableMm2: number; lengthM: number }): PowerModule => ({ starter: "none", estop: true, isolator: true, meter: true, ...m });
const plan = (costing: Record<string, unknown> = {}, modules: PowerModule[] = []): ShopPlan => ({ name: "Test shop", ask: "Test", modules, utilities: defaultUtilities(), costing });
const F = (r: CostResult, id: string): Finding => r.findings.find((f) => f.id === "shop-cost." + id)!;
const near = (a: number, b: number, d = 2) => expect(a, a + " should be near " + b).toBeCloseTo(b, d);
const line = (id: string, group: PricedLine["group"], qty: number, low: number | null, expected: number | null, high: number | null, extra: Partial<PricedLine> = {}): PricedLine => ({
  id,
  group,
  item: extra.item ?? id,
  qty,
  unit: extra.unit ?? "ea",
  low,
  expected,
  high,
  confidence: extra.confidence ?? "estimate",
  source: extra.source ?? "needs quote",
  ...(extra.module ? { module: extra.module } : {}),
});

// T6 illustrative price table: line totals in the table, divided by qty for unit prices.
type Row = [PricedLine["group"], string, string, number, PricedLine["unit"], number, number, number];
const T6_ROWS: Row[] = [
  ["core", "core.spindle", "CNC spindle, 2.2 kW with VFD", 2, "ea", 4000, 5000, 6000],
  ["core", "core.servo", "Servo motor and drive set", 10, "ea", 8400, 12000, 15600],
  ["core", "core.arm", "6-axis transfer arm, 20 kg, 1.3 m", 1, "ea", 19600, 28000, 36400],
  ["core", "core.cobot", "Assembly cobot, 10 kg", 4, "ea", 39200, 56000, 72800],
  ["core", "core.loader", "Vacuum sheet loader, 50 kg", 1, "ea", 6300, 9000, 11700],
  ["core", "core.plc", "PLC, industrial PC and I/O", 1, "lot", 5200, 6500, 7800],
  ["core", "core.camera", "Depth / vision camera", 6, "ea", 8640, 10800, 12960],
  ["core", "core.sensors", "Sensors: proximity, limit, temperature, load", 1, "lot", 2800, 4000, 5200],
  ["core", "core.scanner", "Safety area scanner", 2, "ea", 4800, 6000, 7200],
  ["core", "core.extract", "Dust collectors (2) and fume extractor (1)", 1, "lot", 10150, 14500, 18850],
  ["core", "core.compressor", "Compressor, dryer and 100 L receiver", 1, "lot", 2940, 4200, 5460],
  ["core", "core.makeup", "Make-up air unit, 5,200 m³/h, 75 % recovery", 1, "lot", 8400, 12000, 15600],
  ["core", "core.cooling", "Cooling unit / heat pump, 10 kW", 3, "ea", 16800, 24000, 31200],
  ["core", "core.printer", "3D printer", 4, "ea", 8960, 11200, 13440],
  ["core", "core.oven", "Cure oven", 1, "lot", 5600, 8000, 10400],
  ["core", "core.pnp", "Pick-and-place and reflow", 1, "lot", 11200, 16000, 20800],
  ["core", "core.form", "Forming and welding set (press, bender, TIG)", 1, "lot", 6860, 9800, 12740],
  ["core", "core.inspect", "Inspection and test rig", 1, "lot", 5950, 8500, 11050],
  ["core", "core.grip", "Grippers and quick tool changers", 1, "lot", 4480, 6400, 8320],
  ["fabricated", "fab.steel", "Rack frame steel", 1216, "kg", 1824, 3648, 5472],
  ["fabricated", "fab.labour", "Fabrication labour: rack, gantry, trays, enclosures", 520, "h", 36400, 44200, 57200],
  ["fabricated", "fab.gantry", "Gantry rails, Z lift and R base", 1, "lot", 7000, 10000, 13000],
  ["fabricated", "fab.trays", "Trays (40) and tray racks", 1, "lot", 3500, 5000, 6500],
  ["fabricated", "fab.enclosure", "Tower module enclosures", 1, "lot", 8400, 12000, 15600],
  ["fabricated", "fab.panels", "Control panels", 1, "lot", 4200, 6000, 7800],
  ["fabricated", "fab.fixtures", "Fixtures and tooling", 1, "lot", 2800, 4000, 5200],
  ["electrical", "elec.main", "Main switch and lockable door disconnect", 1, "lot", 1440, 1800, 2160],
  ["electrical", "elec.board", "Main board, 48-way", 1, "ea", 2400, 3000, 3600],
  ["electrical", "elec.breakers", "Circuit breakers (37, by rating)", 37, "ea", 888, 1110, 1332],
  ["electrical", "elec.cable15", "Cable, 1.5 mm² (65 m)", 65, "m", 114.4, 143, 171.6],
  ["electrical", "elec.cable25", "Cable, 2.5 mm² (179 m)", 179, "m", 429.6, 537, 644.4],
  ["electrical", "elec.cable4", "Cable, 4 mm² (126 m)", 126, "m", 423.36, 529.2, 635.04],
  ["electrical", "elec.cable6", "Cable, 6 mm² (16 m)", 16, "m", 74.24, 92.8, 111.36],
  ["electrical", "elec.isolator", "Lockable module isolator", 37, "ea", 1110, 1406, 1702],
  ["electrical", "elec.meter", "Sub-meter", 37, "ea", 1924, 2405, 2886],
  ["electrical", "elec.psu", "24 V PSU (10 A + 4 A)", 2, "ea", 512, 640, 768],
  ["electrical", "elec.estop", "E-stop device (28 planned + 10 allowance)", 38, "ea", 1368, 1710, 2052],
  ["electrical", "elec.relay", "Safety relay / controller", 1, "ea", 960, 1200, 1440],
  ["electrical", "elec.contactor", "Motive-power contactor", 37, "ea", 1628, 2035, 2442],
  ["electrical", "elec.misc", "Lighting, network, 24 V wiring and tray", 1, "lot", 3200, 4000, 4800],
  ["electrical", "elec.solar", "Roof solar, 4.8 kWp, fitted", 1, "lot", 4800, 6000, 7200],
  ["labour", "lab.eng", "Engineering and design labour", 90, "day", 45000, 63000, 81000],
  ["install", "inst.commission", "Installation and commissioning", 20, "day", 12800, 16000, 20800],
  ["allowance", "allow.cert", "Certification allowance", 1, "lot", 5000, 8000, 12000],
];
const T6: PricedLine[] = T6_ROWS.map(([group, id, item, qty, unit, low, expected, high]) => ({ id, group, item, qty, unit, low: low / qty, expected: expected / qty, high: high / qty, confidence: "estimate", source: "needs quote" }));

describe("shop cost", () => {
  it("T1: one priced line with a range", () => {
    const p = plan({ maturity: "L3" });
    const prices = [line("core.spindle", "core", 2, 2000, 2500, 3000)];
    const r = shopCost(p, { prices });
    near(r.totals!.subtotal.low, 4000);
    near(r.totals!.subtotal.expected, 5000);
    near(r.totals!.subtotal.high, 6000);
    near(r.totals!.contingency.low, 400);
    near(r.totals!.contingency.expected, 500);
    near(r.totals!.contingency.high, 600);
    near(r.totals!.total.low, 4400);
    near(r.totals!.total.expected, 5500);
    near(r.totals!.total.high, 6600);
    expect(r.complete).toBe(true);
    for (const id of ["ceiling-expected", "ceiling-high"]) {
      const f = F(r, id);
      expect(f.ok).toBe(false);
      expect(f.advice).toBe(true);
      expect(f.says).toBe("No ceiling is set, so this cannot pass or fail.");
      expect(f.fixes).toBeUndefined();
    }
    expect(r.ceiling).toBeNull();
    const c5 = shopCost(plan({ maturity: "L3", buildCeilingUsd: 5000 }), { prices });
    expect(F(c5, "ceiling-expected").ok).toBe(false);
    near(F(c5, "ceiling-expected").margin, 0.909, 2);
    near(c5.ceiling!.expectedMargin, 0.909, 2);
    const c6 = shopCost(plan({ maturity: "L3", buildCeilingUsd: 6000 }), { prices });
    expect(F(c6, "ceiling-expected").ok).toBe(true);
    near(F(c6, "ceiling-expected").margin, 1.091, 2);
    expect(F(c6, "ceiling-high").ok).toBe(false);
    near(F(c6, "ceiling-high").margin, 0.909, 2);
    const c66 = shopCost(plan({ maturity: "L3", buildCeilingUsd: 6600 }), { prices });
    expect(F(c66, "ceiling-high").ok).toBe(true);
    near(F(c66, "ceiling-high").margin, 1, 3);
    expect(F(c66, "ceiling-high").advice).toBeUndefined();
    expect(contingencyFor("L1")).toBe(20);
    expect(contingencyFor("L2")).toBe(15);
    expect(contingencyFor("L3")).toBe(10);
  });

  it("T2: a module's bought cores and fabricated frame", () => {
    const p = plan({ maturity: "L3" }, [mod({ id: "mill", name: "Mill tower", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", cableMm2: 4, lengthM: 12 })]);
    const prices: PricedLine[] = [
      line("core.spindle", "core", 1, 2000, 2500, 3000, { module: "mill" }),
      line("core.servo", "core", 2, 840, 1200, 1560, { module: "mill" }),
      line("fab.steel", "fabricated", 120, 1.5, 3, 4.5, { unit: "kg", module: "mill" }),
      line("fab.labour", "fabricated", 40, 70, 85, 110, { unit: "h", module: "mill" }),
    ];
    const r = shopCost(p, { prices });
    const lt = (id: string) => r.lines.find((l) => l.id === id)!;
    near(lt("core.spindle").lineExpected!, 2500);
    near(lt("core.servo").lineExpected!, 2400);
    near(lt("fab.steel").lineExpected!, 360);
    near(lt("fab.labour").lineExpected!, 3400);
    near(r.totals!.subtotal.low, 6660);
    near(r.totals!.subtotal.expected, 8660);
    near(r.totals!.subtotal.high, 11060);
    near(r.totals!.contingency.low, 666);
    near(r.totals!.contingency.expected, 866);
    near(r.totals!.contingency.high, 1106);
    near(r.totals!.total.low, 7326);
    near(r.totals!.total.expected, 9526);
    near(r.totals!.total.high, 12166);
  });

  it("T3: electrical hardware from a small single-line", () => {
    const nodes = [
      { id: "main", kind: "main-switch", label: "Main switch" },
      { id: "door", kind: "door-disconnect", label: "Door disconnect" },
      { id: "bus", kind: "bus", label: "Board" },
      ...Array.from({ length: 4 }, (_, i) => [
        { id: "br" + i, kind: "breaker", label: "Breaker " + i },
        { id: "iso" + i, kind: "isolator", label: "Isolator " + i },
        { id: "sm" + i, kind: "sub-meter", label: "Meter " + i },
        { id: "md" + i, kind: "module", label: "Module " + i, module: "m" + i },
      ]).flat(),
      { id: "e1", kind: "estop", label: "E-stop 1" },
      { id: "e2", kind: "estop", label: "E-stop 2" },
      { id: "e3", kind: "estop", label: "E-stop 3" },
      { id: "e4", kind: "estop", label: "E-stop 4" },
      { id: "e5", kind: "estop", label: "E-stop 5" },
      { id: "psu1", kind: "psu", label: "PSU 1" },
      { id: "psu2", kind: "psu", label: "PSU 2" },
      { id: "relay", kind: "safety-relay", label: "Safety relay" },
    ] as SingleLine["nodes"];
    const edges = Array.from({ length: 4 }, (_, i) => [
      { from: "br" + i, to: "cable" + i, fn: "breaker to cable", cableMm2: 2.5, lengthM: 5 },
      { from: "cable" + i, to: "iso" + i, fn: "cable", cableMm2: 2.5, lengthM: 5 },
      { from: "br" + i, to: "cable4-" + i, fn: "breaker to cable", cableMm2: 4, lengthM: 6.25 },
    ]).flat() as SingleLine["edges"];
    const prices = electricalLines({ nodes, edges } as SingleLine);
    expect(prices.length).toBe(11);
    const p = plan({ maturity: "L2" }, []);
    const r = shopCost(p, { prices });
    const g = r.groups.find((x) => x.group === "electrical")!;
    near(g.subtotal.low, 6224);
    near(g.subtotal.expected, 7782);
    near(g.subtotal.high, 9340);
    near(r.totals!.contingency.expected, 1167.3);
    near(r.totals!.total.low, 7157.6);
    near(r.totals!.total.expected, 8949.3);
    near(r.totals!.total.high, 10741);
    const br = r.lines.find((l) => l.id === "elec.breakers")!;
    near(br.lineExpected!, 120);
    const c25 = r.lines.find((l) => l.id === "elec.cable25")!;
    near(c25.lineExpected!, 60);
    near(c25.qty, 20);
    const c4 = r.lines.find((l) => l.id === "elec.cable4")!;
    near(c4.lineExpected!, 105);
    near(c4.qty, 25);
    expect(r.lines.find((l) => l.id === "elec.estop")!.qty).toBe(5);
  });

  it("T4: labour, contingency and the total range", () => {
    const prices = [line("fab.steel", "fabricated", 1216, 1.5, 3, 4.5, { unit: "kg" }), line("fab.labour", "fabricated", 520, 70, 85, 110, { unit: "h" }), line("lab.eng", "labour", 90, 500, 700, 900, { unit: "day" }), line("inst.commission", "install", 20, 640, 800, 1040, { unit: "day" })];
    const base = shopCost(plan({ maturity: "L1" }), { prices });
    near(base.totals!.subtotal.low, 96024);
    near(base.totals!.subtotal.expected, 126848);
    near(base.totals!.subtotal.high, 164472);
    near(base.totals!.contingency.low, 19204.8);
    near(base.totals!.contingency.expected, 25369.6);
    near(base.totals!.contingency.high, 32894.4);
    near(base.totals!.total.low, 115228.8);
    near(base.totals!.total.expected, 152217.6);
    near(base.totals!.total.high, 197366.4);
    const l2 = shopCost(plan({ maturity: "L2" }), { prices });
    near(l2.totals!.contingency.pct, 15);
    near(l2.totals!.total.low, 110427.6);
    near(l2.totals!.total.expected, 145875.2);
    near(l2.totals!.total.high, 189142.8);
    const l3 = shopCost(plan({ maturity: "L3" }), { prices });
    near(l3.totals!.contingency.pct, 10);
    near(l3.totals!.total.low, 105626.4);
    near(l3.totals!.total.expected, 139532.8);
    near(l3.totals!.total.high, 180919.2);
    expect(l3.groups.map((g) => g.group)).toEqual(["fabricated", "labour", "install"]);
  });

  it("T5: operating cost per run and per kit", () => {
    const p = plan({});
    const totals = { total: { low: 394170.72, expected: 540427.2, high: 696043.68 } };
    const o = operatingCost(totals, p)!;
    near(o.kwh, 376);
    near(o.electricity, 75.2);
    near(o.consumables, 48);
    near(o.toolWear, 76);
    near(o.maintenance, 86.47);
    near(o.fixedRunCost, 285.67);
    near(o.stockRun, 417.6);
    near(o.costPerRun, 703.27);
    near(o.costPerKit, 100.47);
    const kit = (name: string) => o.kits.find((k) => k.name === name)!;
    near(kit("Furniture kit").stockEach, 157.3);
    near(kit("Furniture kit").costEach, 198.11);
    near(kit("Drone frame kit").stockEach, 41.89);
    near(kit("Drone frame kit").costEach, 82.7);
    near(kit("Humanoid link set").stockEach, 50.87);
    near(kit("Humanoid link set").costEach, 91.68);
    near(
      o.kits.reduce((s, k) => s + k.qty * k.costEach, 0),
      703.271302,
      6,
    );
    expect(materialRates()).toEqual({ plySheetUsd: 136.78, aluUsdPerKg: 15.28, carbonUsdPerKg: 120.91, filamentUsdPerKg: 23.01 });
    const o30 = operatingCost(totals, plan({ tariffUsdPerKwh: 0.3 }))!;
    near(o30.electricity, 112.8);
    near(o30.costPerRun, 740.87);
    const oSched = operatingCost(totals, plan({ runHours: 30340 / 3600 }))!;
    near(oSched.costPerRun, 713.92);
    const first = plan({
      kitsPerRun: 3,
      kits: [
        { key: "furniture", name: "Furniture kit", qty: 1 },
        { key: "drone", name: "Drone frame kit", qty: 1 },
        { key: "humanoid", name: "Humanoid link set", qty: 1 },
      ],
    });
    const oFirst = operatingCost(totals, first)!;
    near(oFirst.costPerRun, 535.720902, 5);
  });

  it("T6: illustrative container fit-out roll-up", () => {
    const r = shopCost(plan({}), { prices: T6 });
    expect(r.complete).toBe(true);
    expect(r.unpriced).toEqual([]);
    expect(r.groups.map((g) => g.group)).toEqual(["core", "fabricated", "electrical", "labour", "install", "allowance"]);
    near(r.groups.find((g) => g.group === "core")!.subtotal.expected, 251900);
    near(r.groups.find((g) => g.group === "fabricated")!.subtotal.expected, 84848);
    near(r.groups.find((g) => g.group === "electrical")!.subtotal.expected, 26608);
    near(r.groups.find((g) => g.group === "labour")!.subtotal.expected, 63000);
    near(r.groups.find((g) => g.group === "install")!.subtotal.expected, 16000);
    near(r.groups.find((g) => g.group === "allowance")!.subtotal.expected, 8000);
    near(r.totals!.subtotal.low, 328475.6);
    near(r.totals!.subtotal.expected, 450356);
    near(r.totals!.subtotal.high, 580036.4);
    near(r.totals!.contingency.low, 65695.12);
    near(r.totals!.contingency.expected, 90071.2);
    near(r.totals!.contingency.high, 116007.28);
    near(r.totals!.total.low, 394170.72);
    near(r.totals!.total.expected, 540427.2);
    near(r.totals!.total.high, 696043.68);
    expect(r.drivers.slice(0, 8).map((d) => d.id)).toEqual(["lab.eng", "core.cobot", "fab.labour", "core.arm", "core.cooling", "core.pnp", "inst.commission", "core.extract"]);
    near(
      r.drivers.reduce((s, d) => s + d.share, 0),
      1,
      6,
    );
    near(r.drivers.slice(0, 5).reduce((s, d) => s + d.share, 0) * 100, 47.8, 1);
    near(r.drivers.slice(0, 10).reduce((s, d) => s + d.share, 0) * 100, 63.4, 1);
    expect(r.lines.find((l) => l.id === "lab.eng")!.share).toBeCloseTo(63000 / 450356, 6);
    expect(r.unpriced).toEqual([]);
    expect(F(r, "unpriced-lines").ok).toBe(true);
    expect(F(r, "unpriced-lines").margin).toBe(1);
    expect(F(r, "line-range").ok).toBe(true);
    const q = F(r, "quoted-share");
    expect(q.advice).toBe(true);
    near(q.value, 0);
    expect(F(r, "ceiling-expected").advice).toBe(true);
    expect(F(r, "ceiling-expected").ok).toBe(false);
    expect(F(r, "ceiling-expected").says).toBe("No ceiling is set, so this cannot pass or fail.");
    expect(r.ceiling).toBeNull();
    expect(r.operating!.costPerRun).toBeCloseTo(703.27, 2);
    expect(r.files!["cost-bom.csv"].split("\n")[0]).toContain("lineExpected");
    expect(r.files!["cost-summary.csv"]).toContain("contingency");
    expect(r.files!["operating-cost.csv"]).toContain("Average cost per kit");
    // 500,000: both fail, fixes are worked out
    const c500 = shopCost(plan({ buildCeilingUsd: 500000 }), { prices: T6 });
    const ce = F(c500, "ceiling-expected"),
      ch = F(c500, "ceiling-high");
    expect(ce.ok).toBe(false);
    expect(ce.advice).toBeUndefined();
    near(ce.margin, 0.925, 3);
    expect(ch.ok).toBe(false);
    near(ch.margin, 0.718, 3);
    near(c500.ceiling!.expectedMargin, 0.925, 3);
    near(c500.ceiling!.highMargin, 0.718, 3);
    expect(ce.says).toContain("$500,000");
    expect(ce.fixes!.length).toBeGreaterThanOrEqual(7);
    const saysAll = ce.fixes!.map((f) => f.says).join(" | ");
    expect(saysAll).toContain("Shortfall $40,427.20");
    expect(ce.fixes![0].margin).toBeGreaterThan(1);
    expect(ce.fixes![0].says).toContain("487,627.20");
    expect(ce.fixes![0].change).toEqual({ "core.cobot.qty": 2, "core.arm.low": 8400, "core.arm.expected": 12000, "core.arm.high": 15600 });
    const byKey = (...keys: string[]) => ce.fixes!.find((f) => keys.every((k) => Object.hasOwn(f.change, k)) && !Object.keys(f.change).some((k) => !keys.includes(k)))!;
    expect(byKey("core.pnp.remove").says).toContain("521,227.20");
    near(byKey("core.arm.low", "core.arm.expected", "core.arm.high").margin, 0.959, 3);
    expect(byKey("rackFrameSteelKg", "fabHours").says).toContain("523,201.20");
    near(byKey("rackFrameSteelKg", "fabHours").margin, 0.956, 3);
    expect(byKey("core.cobot.qty").says).toContain("506,827.20");
    near(byKey("core.cobot.qty").margin, 0.987, 3);
    expect(byKey("elec.solar.remove").says).toContain("533,227.20");
    near(byKey("elec.solar.remove").margin, 0.938, 3);
    const raise = ce.fixes!.find((f) => Object.hasOwn(f.change, "buildCeilingUsd"))!;
    expect(raise.says).toContain("Advice only");
    near(raise.margin, 1);
    // the combined fix replays through applyCostChange
    const fixed = applyCostChange(plan({ buildCeilingUsd: 500000, prices: T6 }), ce.fixes![0].change);
    const rf = shopCost(fixed);
    expect(F(rf, "ceiling-expected").ok).toBe(true);
    near(F(rf, "ceiling-high").margin, 500000 / 627403.68, 3);
    // 600,000: expected passes, high fails; 750,000: both pass
    const c600 = shopCost(plan({ buildCeilingUsd: 600000 }), { prices: T6 });
    near(F(c600, "ceiling-expected").margin, 1.11, 3);
    expect(F(c600, "ceiling-expected").ok).toBe(true);
    near(F(c600, "ceiling-high").margin, 0.862, 3);
    expect(F(c600, "ceiling-high").ok).toBe(false);
    const c750 = shopCost(plan({ buildCeilingUsd: 750000 }), { prices: T6 });
    near(F(c750, "ceiling-expected").margin, 1.388, 3);
    near(F(c750, "ceiling-high").margin, 1.078, 3);
    expect(F(c750, "ceiling-expected").ok).toBe(true);
    expect(F(c750, "ceiling-high").ok).toBe(true);
  });

  it("T7: failure cases fail loudly and never pass silently", () => {
    // (a) missing price
    const missing = T6.map((l) => (l.id === "core.spindle" ? { ...l, low: null, expected: null, high: null, confidence: "estimate" as const, source: "needs quote" } : l));
    const a = shopCost(plan({ buildCeilingUsd: 750000 }), { prices: missing });
    const u = F(a, "unpriced-lines");
    expect(u.value).toBe(1);
    expect(u.limit).toBe(0);
    expect(u.ok).toBe(false);
    expect(u.says).toContain("core.spindle");
    for (const id of ["ceiling-expected", "ceiling-high"]) {
      const f = F(a, id);
      expect(f.ok).toBe(false);
      expect(f.advice).toBe(true);
      expect(f.says).toContain("Cannot compare with the ceiling: 1 line has no price");
      expect(f.says).toContain("core.spindle");
      expect(f.fixes).toBeUndefined();
    }
    expect(a.complete).toBe(false);
    expect(a.totals).toBeNull();
    expect(a.ceiling).toBeNull();
    expect(a.operating).toBeNull();
    expect(a.files).toBeNull();
    expect(a.groups).toEqual([]);
    expect(a.drivers).toEqual([]);
    expect(a.unpriced).toEqual(["core.spindle"]);
    expect(F(a, "run-cost").advice).toBe(true);
    expect(F(a, "run-cost").ok).toBe(false);
    expect(F(a, "cost-per-kit").advice).toBe(true);
    expect(F(a, "cost-per-kit").ok).toBe(false);
    // (b) unknown module
    const p = plan({}, [mod({ id: "mill", name: "Mill", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", cableMm2: 4, lengthM: 12 })]);
    expect(() => shopCost(p, { prices: [line("core.laser", "core", 1, 10, 20, 30, { module: "laser" })] })).toThrow(/core\.laser.*laser/);
    // (c) zero or negative quantity
    expect(() => shopCost(plan(), { prices: [line("core.spindle", "core", 0, 1, 2, 3)] })).toThrow(/core\.spindle/);
    expect(() => shopCost(plan(), { prices: [line("core.spindle", "core", -2, 1, 2, 3)] })).toThrow(/core\.spindle/);
    // (d) partial range throws; reversed range fails line-range with no total
    expect(() => shopCost(plan(), { prices: [line("core.spindle", "core", 1, 100, 200, null as unknown as number)] })).toThrow(/needs low, expected and high/);
    const rev = shopCost(plan(), { prices: [line("core.spindle", "core", 1, 300, 200, 400)] });
    const lr = F(rev, "line-range");
    expect(lr.ok).toBe(false);
    expect(lr.value).toBe(1);
    expect(lr.says).toContain("core.spindle");
    expect(rev.complete).toBe(false);
    expect(rev.totals).toBeNull();
    expect(rev.files).toBeNull();
    // (e) ceiling below expected fails, never advice, fix names shortfall
    const e = shopCost(plan({ buildCeilingUsd: 500000 }), { prices: T6 });
    const ce = F(e, "ceiling-expected");
    expect(ce.ok).toBe(false);
    expect(ce.advice).toBeUndefined();
    near(ce.margin, 0.925, 3);
    expect(ce.fixes!.some((f) => f.says.includes("Shortfall"))).toBe(true);
    // (f) live plan needs allow.iterations, even at $750,000
    const live = referenceShop();
    live.costing = { prices: T6, buildCeilingUsd: 750000 };
    const f = shopCost(live);
    for (const id of ["ceiling-expected", "ceiling-high"]) {
      const x = F(f, id);
      expect(x.ok).toBe(false);
      expect(x.advice).toBe(true);
      expect(x.says).toContain("allow.iterations");
      expect(x.says).toContain("Cannot compare with the ceiling");
    }
    expect(f.ceiling).toBeNull();
    const withIter = referenceShop();
    withIter.costing = { prices: [...T6, line("allow.iterations", "allowance", 1, 20000, 30000, 45000, { unit: "lot", item: "Failed builds and rework" })], buildCeilingUsd: 750000 };
    const fi = shopCost(withIter);
    expect(fi.ceiling).not.toBeNull();
    expect(F(fi, "ceiling-expected").ok).toBe(true);
    // (g) bad kits, duplicate ids, non-finite rates, purported quote
    expect(() => shopCost(plan({ kitsPerRun: 0 }), { prices: T6 })).toThrow(/kitsPerRun/);
    expect(() => shopCost(plan({}), { prices: [...T6, { ...T6[0] }] })).toThrow(/core\.spindle/);
    for (const key of ["tariffUsdPerKwh", "steelUsdPerKg", "contingencyPct"]) {
      expect(() => shopCost(plan({ [key]: Number.NaN }), { prices: T6 })).toThrow(new RegExp(key));
      expect(() => shopCost(plan({ [key]: Number.POSITIVE_INFINITY }), { prices: T6 })).toThrow(new RegExp(key));
    }
    const fakeQuote = [{ ...line("core.spindle", "core", 1, 100, 120, 140), confidence: "quote" as const, source: "needs quote" }];
    expect(() => shopCost(plan(), { prices: fakeQuote })).toThrow(/core\.spindle.*needs quote/);
  });

  it("T8: 5,000 priced lines and seven fixes under the 50 ms target", () => {
    const many: PricedLine[] = [...T6];
    const groups6: PricedLine["group"][] = ["core", "fabricated", "electrical", "labour", "install", "allowance"];
    for (let i = many.length; i < 5000; i++) many.push(line("line." + i, groups6[i % groups6.length], 1, 10, 12, 15, { item: "Line " + i }));
    const p = plan({ buildCeilingUsd: 500000 });
    const r = shopCost(p, { prices: many });
    expect(r.complete).toBe(true);
    expect(r.lines.length).toBe(5000);
    expect(F(r, "ceiling-expected").fixes!.length).toBeGreaterThanOrEqual(7);
    for (let i = 0; i < 5; i++) shopCost(p, { prices: many });
    const times: number[] = [];
    for (let i = 0; i < 30; i++) {
      const t = performance.now();
      shopCost(p, { prices: many });
      times.push(performance.now() - t);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)],
      p95 = times[Math.floor(times.length * 0.95)];
    console.log("shop-cost T8: median " + median.toFixed(2) + " ms, p95 " + p95.toFixed(2) + " ms");
    expect(p95).toBeLessThan(50);
  });
});

describe("shop cost integration", () => {
  it("registers shop-cost and runs it through shopStudy with temporary args", () => {
    const list = shopStudies(plan());
    expect(list.some((s) => s.id === "shop-cost" && s.group === "cost" && s.name === "Shop cost" && s.takes === 0.05)).toBe(true);
    const p = plan({ prices: T6, buildCeilingUsd: 500000 });
    const r = shopStudy(p, null, "shop-cost", { maturity: "L2", buildCeilingUsd: 600000 });
    expect(r.findings.find((f) => f.id === "shop-cost.ceiling-expected")!.ok).toBe(true);
    expect(r.totals!.total.expected).toBeCloseTo(517909.4, 2); // 450,356 × 1.15
    expect(p.costing!.maturity as string | undefined).toBeUndefined();
    expect(p.costing!.buildCeilingUsd).toBe(500000);
  });

  it("records a quote, validates it, and exposes knobs for read_design", () => {
    const p = plan({ prices: T6, buildCeilingUsd: 750000 }, [mod({ id: "mill", name: "Mill", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", cableMm2: 4, lengthM: 12 })]);
    const quoted = recordQuote(p, [{ lineId: "lab.eng", low: 630, expected: 700, high: 770, source: "https://supplier.example/quote/42" }]);
    const r = shopCost(quoted);
    const l = r.lines.find((x) => x.id === "lab.eng")!;
    expect(l.confidence).toBe("quote");
    expect(l.source).toBe("https://supplier.example/quote/42");
    expect(F(r, "quoted-share").value).toBeCloseTo((63000 / 450356) * 100, 3);
    expect(p.costing!.prices && (p.costing!.prices as PricedLine[]).find((x) => x.id === "lab.eng")!.confidence).toBe("estimate");
    expect(() => recordQuote(p, [{ lineId: "nope", low: 1, expected: 1, high: 1, source: "x" }])).toThrow(/nope/);
    expect(() => recordQuote(p, [{ lineId: "lab.eng", low: -1, expected: 1, high: 1, source: "x" }])).toThrow(/lab\.eng/);
    expect(() => recordQuote(p, [{ lineId: "lab.eng", low: 5, expected: 4, high: 6, source: "x" }])).toThrow(/lab\.eng.*order/);
    expect(() => recordQuote(p, [{ lineId: "lab.eng", low: 1, expected: 2, high: 3, source: "needs quote" }])).toThrow(/lab\.eng.*needs quote/);
    const knobs = costKnobsView(p);
    expect(knobs.find((k) => k.key === "buildCeilingUsd")!.now).toBe(750000);
    expect(knobs.find((k) => k.key === "contingencyPct")!.now).toBe(20);
    expect(knobs.some((k) => k.key === "contingencyPct" && k.min === 20 && k.max === 25)).toBe(true);
    expect(() => setCostKnobs(p, { tariffUsdPerKwh: 0.01 })).toThrow(/tariffUsdPerKwh/);
    expect(() => setCostKnobs(p, { nonsense: 1 })).toThrow(/nonsense/);
    const changed = setCostKnobs(p, { maturity: "L2", tariffUsdPerKwh: 0.28, steelUsdPerKg: 3.4 });
    const k = readCost(changed);
    expect(k.contingencyPct).toBe(15);
    expect(k.tariffUsdPerKwh).toBe(0.28);
    expect(k.steelUsdPerKg).toBe(3.4);
  });

  it("reports the seven checks, worst first, advice last", () => {
    const r = shopCost(plan({ buildCeilingUsd: 500000 }), { prices: T6 });
    expect(r.findings.map((f) => f.id).slice(0, 2)).toEqual(["shop-cost.ceiling-high", "shop-cost.ceiling-expected"]);
    expect(r.findings.at(-1)!.advice).toBe(true);
    for (const f of r.findings) expect(f.says.length).toBeGreaterThan(0);
    expect(costFindings(plan({}), { prices: T6 }).map((f) => f.id)).toEqual(["shop-cost.unpriced-lines", "shop-cost.line-range", "shop-cost.ceiling-expected", "shop-cost.ceiling-high", "shop-cost.run-cost", "shop-cost.cost-per-kit", "shop-cost.quoted-share"]);
    expect(rollUp(T6, 20).subtotal.expected).toBeCloseTo(450356, 6);
  });
});
