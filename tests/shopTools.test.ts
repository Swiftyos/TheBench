// Shop tool branches for the cost roll-up: one source of numbers through the toolbox.
import { describe, expect, it } from "vitest";
import { changeShop, findShopFixes, makeShopPack, readShopDesign, recordShopQuote, studyShop } from "../src/bench/shop/tools";
import { shopCost, type PricedLine } from "../src/bench/lab/shop/cost";
import type { Finding } from "../src/bench/lab/finding";
import { defaultUtilities, type ShopPlan } from "../src/bench/shop/plan";
import { safetyT6Shop } from "../src/bench/shop/safety-fixture";
import { memory, toolbox, type Shop } from "../src/bench/studio/tools";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import type { Said } from "../src/bench/tools/tool";

const p = (costing: Record<string, unknown> = {}): ShopPlan => ({ name: "Tool test shop", ask: "Cost the shop", modules: [], utilities: defaultUtilities(), costing });
const basePriced: PricedLine[] = [
  { id: "core.spindle", group: "core", item: "Spindle", qty: 2, unit: "ea", low: 2000, expected: 2500, high: 3000, confidence: "estimate", source: "needs quote" },
  { id: "fab.labour", group: "fabricated", item: "Fabrication labour", qty: 40, unit: "h", low: 70, expected: 85, high: 110, confidence: "estimate", source: "needs quote" },
  { id: "allow.cert", group: "allowance", item: "Certification", qty: 1, unit: "lot", low: 5000, expected: 8000, high: 12000, confidence: "estimate", source: "needs quote" },
];
const iterations: PricedLine = { id: "allow.iterations", group: "allowance", item: "Failed builds and rework", qty: 1, unit: "lot", low: 20000, expected: 30000, high: 45000, confidence: "estimate", source: "needs quote" };
const priced = [...basePriced, iterations];
const live = (costing: Record<string, unknown> = {}): ShopPlan => ({ ...safetyT6Shop(), costing });
const F = (findings: Finding[], id: string) => findings.find((f) => f.id === "shop-cost." + id)!;

describe("shop cost tools", () => {
  it("read_design lists the cost knobs and the shop studies", () => {
    const r = readShopDesign("shop", p({ buildCeilingUsd: 500000, prices: basePriced }));
    expect(r.failed).toBeFalsy();
    expect(r.say).toContain("Priced lines: 3");
    expect(r.data.kind).toBe("shop");
    expect(r.data.settings.some((k: { key: string; now?: unknown }) => k.key === "buildCeilingUsd" && k.now === 500000)).toBe(true);
    expect(r.data.settings.some((k: { key: string; values?: readonly string[] }) => k.key === "maturity" && k.values?.includes("L2"))).toBe(true);
    expect(r.data.studies.some((s: { id: string }) => s.id === "shop-cost")).toBe(true);
    expect(r.data.studies.some((s: { id: string }) => s.id === "shop-power")).toBe(true);
  });

  it("change_design applies cost knobs and price-book fields, and rejects bad input without saving", () => {
    const start = p({ prices: basePriced, buildCeilingUsd: 500000 });
    const r = changeShop("shop", start, { set: { maturity: "L2", buildCeilingUsd: 800000 } });
    expect(r.said.failed).toBeFalsy();
    expect(r.plan).toBeDefined();
    expect(r.plan!.costing!.maturity).toBe("L2");
    expect(r.plan!.costing!.buildCeilingUsd).toBe(800000);
    expect(start.costing!.maturity).toBeUndefined();
    expect(F((r.said.data as { findings: Finding[] }).findings, "ceiling-expected").ok).toBe(true);

    const line = changeShop("shop", start, { set: { "core.spindle.qty": 1, "fab.labour.remove": true } });
    expect(line.said.failed).toBeFalsy();
    expect(line.plan!.costing!.prices).toHaveLength(2);
    expect(shopCost(line.plan!).totals!.subtotal.expected).toBeLessThan(shopCost(start).totals!.subtotal.expected);

    expect(changeShop("shop", start, { set: { maturity: "L9" } }).said.failed).toBe(true);
    expect(changeShop("shop", start, { set: { buildCeilingUsd: -1 } }).said.failed).toBe(true);
    expect(changeShop("shop", start, { set: { nonsense: 1 } }).said.failed).toBe(true);
    expect(changeShop("shop", start, { set: { "core.spindle.qty": 0 } }).said.failed).toBe(true);
    expect(changeShop("shop", start, { set: { quote: "core.spindle" } }).said.failed).toBe(true);
    expect(changeShop("shop", start, { set: { "core.spindle.confidence": "wat" } }).said.failed).toBe(true);
    // A failed change must not leave a plan to save.
    for (const bad of [{ maturity: "L9" }, { "core.spindle.qty": 0 }, { quote: "core.spindle" }]) expect(changeShop("shop", start, { set: bad }).plan).toBeUndefined();
  });

  it("record_quote stores a real quote and refuses unknown, negative, reversed or sourced as needs quote", () => {
    const start = p({ prices: basePriced, buildCeilingUsd: 800000 });
    const ok = recordShopQuote("shop", start, [{ lineId: "core.spindle", low: 2100, expected: 2500, high: 2900, source: "https://supplier.example/q/1" }]);
    expect(ok.said.failed).toBeFalsy();
    expect(ok.plan).toBeDefined();
    expect(ok.plan!.costing!.prices && (ok.plan!.costing!.prices as PricedLine[]).find((l) => l.id === "core.spindle")!.confidence).toBe("quote");
    expect((ok.said.data as { ceiling: unknown }).ceiling).not.toBeNull();
    const before = start.costing!.prices as PricedLine[];
    expect(before.find((l) => l.id === "core.spindle")!.confidence).toBe("estimate");
    for (const bad of [
      [{ lineId: "nope", low: 1, expected: 2, high: 3, source: "https://x" }],
      [{ lineId: "core.spindle", low: -1, expected: 2, high: 3, source: "https://x" }],
      [{ lineId: "core.spindle", low: 5, expected: 4, high: 6, source: "https://x" }],
      [{ lineId: "core.spindle", low: 1, expected: 2, high: 3, source: "needs quote" }],
      [{ lineId: "core.spindle", low: 1, expected: 2, high: 3, source: "   " }],
    ]) {
      const r = recordShopQuote("shop", start, bad);
      expect(r.said.failed).toBe(true);
      expect(r.plan).toBeUndefined();
    }
    expect(recordShopQuote("shop", start, "not an array").said.failed).toBe(true);
  });

  it("study_design returns the cost result and refuses an unknown shop study", () => {
    const start = p({ prices: basePriced, buildCeilingUsd: 500000 });
    const r = studyShop({}, start, "shop-cost", { maturity: "L2", buildCeilingUsd: 800000 }, {});
    expect(r.failed).toBeFalsy();
    expect(r.say).toContain("Build total:");
    expect(r.say).toContain("One run costs");
    expect((r.data as { totals: { total: { expected: number } } }).totals.total.expected).toBeGreaterThan(0);
    expect((r.data as { findings: Finding[] }).findings.some((f) => f.id === "shop-cost.ceiling-expected")).toBe(true);
    expect(start.costing!.maturity).toBeUndefined();
    expect(start.costing!.buildCeilingUsd).toBe(500000);
    const bad = studyShop({}, start, "shop-nope", {}, {});
    expect(bad.failed).toBe(true);
    expect(bad.say).toContain("shop-cost");
    expect(studyShop({}, p(), "shop-cost", { maturity: "L9" }, {}).failed).toBe(true);
    expect(studyShop({}, p(), "shop-cost", { buildCeilingUsd: -5 }, {}).failed).toBe(true);
  });

  it("find_fixes offers quote and ceiling changes that change_design can apply", () => {
    const unpriced = findShopFixes("shop", live({ prices: priced.map((l) => (l.id === "core.spindle" ? { ...l, low: null, expected: null, high: null, source: "needs quote" } : l)) }));
    expect(unpriced.failed).toBeFalsy();
    const quoteFix = (unpriced.data as { fixes: { quote?: string; change: Record<string, unknown> }[] }).fixes.find((f) => f.quote === "core.spindle");
    expect(quoteFix).toBeDefined();
    expect(unpriced.say).toContain("record_quote");

    const over = live({ prices: priced, buildCeilingUsd: 5000 });
    const fixed = findShopFixes("shop", over);
    expect(fixed.failed).toBeFalsy();
    const row = (fixed.data as { fixes: { change: { set?: Record<string, unknown> }; margin: number; finding: string }[] }).fixes.find((f) => f.finding === "shop-cost.ceiling-expected")!;
    expect(row).toBeDefined();
    expect(row.change.set).toBeDefined();
    const applied = changeShop("shop", over, { set: row.change.set });
    expect(applied.said.failed).toBeFalsy();
    const after = shopCost(applied.plan!).findings.find((f) => f.id === "shop-cost.ceiling-expected")!;
    expect(after.margin).toBeCloseTo(row.margin, 4);
  });

  it("make_files refuses a failing shop and writes nothing", () => {
    const saves: { name: string; files: Record<string, Uint8Array>; folder?: string }[] = [];
    const save = (name: string, files: Record<string, Uint8Array>, folder?: string) => {
      saves.push({ name, files, folder });
      return "/tmp/shop-pack";
    };
    const bad = makeShopPack(live({ buildCeilingUsd: 5000, prices: priced }), null, undefined, save);
    expect(bad.failed).toBe(true);
    expect(bad.say).toContain("No build pack was written");
    expect(bad.say).toContain("Build cost, expected");
    expect(saves).toHaveLength(0);
  });
});

describe("shop in the shared toolbox", () => {
  const store = memory();
  const shop = toolkit();
  function toolkit() {
    return toolbox(async () => ({ k: {} as Kernel, e: {} as Engine, store, site: "https://example.test/bench.html" }) as Shop);
  }
  type ResultData = { kind?: string; settings: { key: string; now?: unknown; values?: readonly string[] }[]; studies: { id: string }[]; totals: { total: { expected: number } }; findings: Finding[]; fixes: unknown[] };
  const call = async (name: string, args: Record<string, unknown> = {}) => Promise.resolve(shop.find((t) => t.name === name)!.run(args, {})) as Promise<Said & { data: ResultData }>;

  it("keeps a shop beside other designs and routes the cost tools by id", async () => {
    const start = live({ prices: priced, buildCeilingUsd: 500000 });
    store.write("shop-cost-demo", start);
    const read = await call("read_design", { id: "shop-cost-demo" });
    expect(read.failed).toBeFalsy();
    expect(read.data.kind).toBe("shop");
    expect(read.data.settings.some((k: { key: string; values?: readonly string[] }) => k.key === "maturity")).toBe(true);

    const changed = await call("change_design", { id: "shop-cost-demo", set: { maturity: "L2", buildCeilingUsd: 800000 } });
    expect(changed.failed).toBeFalsy();
    expect((store.read("shop-cost-demo") as ShopPlan).costing!.maturity).toBe("L2");

    const quoted = await call("record_quote", { id: "shop-cost-demo", lines: [{ lineId: "core.spindle", low: 2100, expected: 2500, high: 2900, source: "https://supplier.example/q/1" }] });
    expect(quoted.failed).toBeFalsy();
    expect(((store.read("shop-cost-demo") as ShopPlan).costing!.prices as PricedLine[]).find((l) => l.id === "core.spindle")!.confidence).toBe("quote");

    const studied = await call("study_design", { id: "shop-cost-demo", study: "shop-cost" });
    expect(studied.failed).toBeFalsy();
    expect(studied.data.totals.total.expected).toBeGreaterThan(0);
    expect(studied.data.findings.some((f: Finding) => f.id === "shop-cost.ceiling-expected")).toBe(true);

    const badStudy = await call("study_design", { id: "shop-cost-demo", study: "nope" });
    expect(badStudy.failed).toBe(true);

    const fixes = await call("find_fixes", { id: "shop-cost-demo" });
    expect(fixes.failed).toBeFalsy();
    expect(Array.isArray(fixes.data.fixes)).toBe(true);
  });
});
