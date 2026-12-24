// One price everywhere: on the card, in the plan and on the shopping list. Whole boards and lengths cost more than what's used of them, so it's easy to have two.
import { beforeAll, describe, expect, it } from "vitest";
import type { Row } from "../src/bench/docs";
import type { Kernel } from "../src/bench/geometry";
import { cost, wholes } from "../src/bench/machine/model";
import { papersOf } from "../src/bench/machine/papers";
import type { Engine } from "../src/bench/sim/engine";
import "../src/bench/studio/pay";
import { build, fromStock, measures, trimOf, type Plan } from "../src/bench/studio/plan";
import { listed, months, shopping } from "../src/bench/ui/shop";
import { tools } from "./machineKit";

const plan = (sort: string, way: string, extras: string[] = [], tune: Plan["tune"] = {}): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort, way, extras, works: "", tune, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, log: [], brief: { musts: [], loose: [], goals: [] } }) as unknown as Plan;
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 60000);
const price = (p: Plan) => { const b = build(k, e, p); return { b, card: measures(b).find((m) => m.id === "price")?.value ?? 0 }; };

describe("one price everywhere", () => {
  // Boards, lengths, foam carved from a block with paint on it, a lining nobody lists, cloth, prints alone, and food.
  const MADE: [string, Plan][] = [["bookcase", plan("furniture", "cabinet", ["shelves"])], ["planter", plan("thing", "planter")], ["aeroplane", plan("aircraft", "plane")], ["box", plan("thing", "box")], ["bag", plan("thing", "bag")], ["robot", plan("robot", "two wheels")], ["loaf", plan("thing", "bread")]];
  it.each(MADE)("a %s costs the same on its card, in its plan and on its shopping list", (_, p) => {
    const { b, card } = price(p), { brief, registers: t } = papersOf(b, { kernel: k, engine: e }).docs(), said = /(?:Parts|Ingredients)[^$\n]{0,30}\$([\d,.]+)/.exec(brief)![1].replace(/,/g, ""), l = shopping(t["parts.csv"] ?? [], t["materials.csv"] ?? []);
    expect(card).toBeGreaterThan(0); /* the plan says it to the nearest dollar, or cent */ expect(Math.abs(Number(said) - card)).toBeLessThanOrEqual(said.includes(".") ? 0.006 : 0.501);
    // Every line is rounded to a cent.
    expect(Math.abs(l.sum - card)).toBeLessThan(0.006 * (l.buy.length + l.stuff.length) + 0.01); if (!fromStock(b)) expect(card).toBeCloseTo(cost(b), 6);
  }, 60000);
  it("counts how many whole lengths it takes, with 3 mm for every cut of the saw", () => {
    expect(wholes([145, 63], 1000)).toBe(1); expect(wholes([600, 600], 1000)).toBe(2); expect(wholes([400, 700, 290, 590], 1000)).toBe(2); /* 500 and 500 leave nothing for the saw. */ expect(wholes([500, 500], 1000)).toBe(2); expect(wholes([497, 500], 1000)).toBe(1); expect(wholes([1000], 1000)).toBe(1);
  });
  it("counts whole boards, and keeps the difference while it tries many versions", () => {
    const p = plan("furniture", "cabinet", ["shelves"]), { b, card } = price(p), trim = trimOf(k, e, p, b)!; expect(card).toBeGreaterThan(cost(b) + 20); expect(trim.price).toBeCloseTo(card - cost(b), 6);
    const rough = measures(build(k, e, p, trim)).find((m) => m.id === "price")!.value; expect(rough).toBeCloseTo(card, 6);
    // With nobody to ask, there's no price sooner than a wrong one.
    b.pay = () => undefined; expect(measures(b).some((m) => m.id === "price")).toBe(false); expect(measures(b, NaN).find((m) => m.id === "price")!.value).toBeNaN();
  }, 60000);
});

describe("the list in words", () => {
  const parts: Row[] = [{ item: 1, part: "Side, left", qty: 1, how: "Cut from sheet", material: "Birch plywood", usd_total_nominal: 10, grams_each: 900, search_for: "", note: "" }, { item: 2, part: "Shelf, 547 mm", qty: 2, how: "Cut from sheet", material: "Birch plywood", usd_total_nominal: 8, grams_each: 700, search_for: "", note: "" }, { item: 3, part: "Shelf, 395 mm", qty: 1, how: "Cut from sheet", material: "Birch plywood", usd_total_nominal: 4, grams_each: 500, search_for: "", note: "" }, { item: 4, part: "Pad", qty: 4, how: "Sew", material: "Wool felt", usd_total_nominal: 0.94, grams_each: 5, search_for: "", note: "" }, { item: 5, part: "Wood screw", qty: 12, how: "Buy", material: "", usd_total_nominal: 1.2, grams_each: 2, search_for: "4 × 50 mm screw", note: "hold the corners" }];
  const mats: Row[] = [{ material: "Birch plywood, 18 mm", colour: "", amount: 1, unit: "board of 2440 × 1220", buy: "One sheet, 2440 × 1220 × 18 mm", usd_total: 22, price_is: "a shop's own", how_priced: "£17 at a shop.", shop: "A shop", seen: "2026-12", page: "https://example.com", for_items: "1 2 3", note: "" }, { material: "Paint", colour: "red", amount: 1, unit: "750 ml tin", buy: "", usd_total: 24, price_is: "nominal", how_priced: "", shop: "", seen: "", page: "", for_items: "1", note: "for 3.4 m², two thin coats" }], l = shopping(parts, mats);
  it("puts what isn't on the papers' list in by weight, and paint on top", () => { expect(l.stuff.map((r) => [r.n, r.what, r.price])).toEqual([["1 board", "Birch plywood, 18 mm", 22], ["20 g", "Wool felt", 0.94]]); expect(l.sum).toBeCloseTo(24.14, 6); expect(l.paint.map((r) => [r.n, r.what, r.notes])).toEqual([["1", "Paint, red, 750 ml tin", ["For 3.4 m², two thin coats."]]]); expect(l.seen).toEqual(["2026-12"]); });
  it("says what each is for once, the way somebody would", () => { expect(l.stuff[0].notes).toEqual(["One sheet, 2440 × 1220 × 18 mm, for the side (left) and shelf."]); expect(l.buy[0]).toMatchObject({ no: "5", n: "12", notes: ["Search for 4 × 50 mm screw", "Hold the corners"] }); expect(listed(l).split("\n")).toEqual(["1 board of Birch plywood, 18 mm (One sheet, 2440 × 1220 × 18 mm, for the side (left) and shelf)", "20 g of Wool felt (For the pad, with nothing over for waste)", "12 × Wood screw (4 × 50 mm screw)", "1 × Paint, red, 750 ml tin (For 3.4 m², two thin coats)"]); });
  it("names the months the prices are from", () => { expect(months(["2026-12"])).toBe("December 2026"); expect(months(["2026-09", "2026-12"])).toBe("September 2026 to December 2026"); expect(months([])).toBe(""); });
});
