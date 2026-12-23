// The sums behind food, drink, soap, candles, castings and table-top science, held to published or hand-worked answers. Each line says where its answer comes from.
import { describe, expect, it } from "vitest";
import { cracks, finest, floats, strength, builds } from "../src/bench/things/recipes/cast";
import { airFor, eaten, hydrogen, SODA } from "../src/bench/things/recipes/colour";
import { bitter, boozy, prime, sharp } from "../src/bench/things/recipes/drinks";
import { boron, cools, damp, travel } from "../src/bench/things/recipes/goo";
import { daily, daysUp, richness } from "../src/bench/things/recipes/grow";
import { areaOf, curds, freezes, freezing, heart, mixed, starry, stockOf, STORE } from "../src/bench/things/recipes/kitchen-parts";
import { dissolves, flows, gasFrom, lasts2, LIQUIDS } from "../src/bench/things/recipes/science";
import { fizzOf, lyeFor, SAP } from "../src/bench/things/recipes/soap";
import { leans, sheetFor } from "../src/bench/things/recipes/wax";
import { settle } from "../src/bench/machine/family";
import { PANTRY, type FoodId } from "../src/bench/things/cook";
import { cake } from "../src/bench/things/recipes/cake";
import { cast } from "../src/bench/things/recipes/cast";
import { colour } from "../src/bench/things/recipes/colour";
import { dairy } from "../src/bench/things/recipes/dairy";
import { dinner } from "../src/bench/things/recipes/dinner";
import { drinks } from "../src/bench/things/recipes/drinks";
import { frozen } from "../src/bench/things/recipes/frozen";
import { goo } from "../src/bench/things/recipes/goo";
import { grow } from "../src/bench/things/recipes/grow";
import { jars } from "../src/bench/things/recipes/jars";
import { meat } from "../src/bench/things/recipes/meat";
import { sauce } from "../src/bench/things/recipes/sauce";
import { science } from "../src/bench/things/recipes/science";
import { soap } from "../src/bench/things/recipes/soap";
import { sweets } from "../src/bench/things/recipes/sweets";
import { wax } from "../src/bench/things/recipes/wax";
import { named } from "../src/bench/studio/talk";
import type { Recipe } from "../src/bench/things/thing";
const ALL: Record<string, Recipe> = { cake, sweets, dinner, meat, sauce, pickle: jars, dairy, drinks, frozen, soap, wax, goo, colour, grow, cast, science };
/** What somebody's words settle in a recipe, the way the studio takes them: the longest phrase wins, and of two as long the later one. */
const heard = (id: string, ask: string) => Object.assign({}, named(ask, ALL[id].slots.map((s) => ({ ...s, key: s.id })) as unknown as Parameters<typeof named>[1]), ...(ALL[id].hears ?? []).flatMap(([re, set], i) => { const m = ask.toLowerCase().match(re)?.[0]; return m ? [{ set, m, i }] : []; }).sort((a, b) => a.m.length - b.m.length || a.i - b.i).map((h) => h.set)) as Record<string, string>;
/** Within so many per cent. */
const about = (got: number, want: number, per = 1) => { expect(got).toBeGreaterThan(want * (1 - (Math.sign(want) * per) / 100)); expect(got).toBeLessThan(want * (1 + (Math.sign(want) * per) / 100)); };

describe("cold things", () => {
  // Leighton's worked example, University of Guelph: 22.18 sugar, 60 water and 12 milk solids in 100 of mix.
  it.each([[0, -2.74], [0.2, -3.45], [0.5, -5.87], [0.7, -10.79], [0.75, -13.16], [0.8, -16.61]])("ice cream with %f of its water frozen", (iced, want) => expect(Math.abs(freezes({ sugar: 22.18, water: 60, milk: 12 }, iced) - want)).toBeLessThan(0.12));
  it("a ball of ice, by Plank's closed form for a sphere: d/6h + d²/24k", () => { const d = 0.06, heat = 917 * (334000 + 4186 * 12); about(freezing(d / 2, -18, { r: d / 2 }), (heat / 18) * (d / (6 * 15) + d ** 2 / (24 * 2.2)), 0.1); });
  it("a slab cooled from one side, by Plank's closed form: x/h + x²/2k", () => { const x = 0.05, heat = 917 * (334000 + 4186 * 12); about(freezing(x, -18), (heat / 18) * (x / 15 + x ** 2 / (2 * 2.2)), 0.1); });
});
describe("cheese, beer and vinegar", () => {
  it("Van Slyke's formula, on the University of Guelph's example: 9.945 kg from 100", () => about(curds(3.6, 2.5, 37), 9.945, 0.05));
  it("16.8 g of sugar in a litre make one per cent of alcohol", () => about(boozy(16.8), 1, 1));
  it("Tinseth: an hour's boil at 1.050 draws out 0.231 of the acid (How to Brew)", () => about(bitter(10, 10, 60, 1.05, 10) / 100, 0.231, 0.5));
  it("one volume of gas in a litre takes 1.97 g of it, and 1.94 g of sugar for each gram (Brew Your Own)", () => about(prime(1.85), 1.97 * 1.94, 0.01));
  it("vinegar as strong as one mole a litre is at pH 2.4", () => expect(sharp(60)).toBeCloseTo(2.38, 1));
});
describe("soap and bath bombs", () => {
  it("190 mg of potash for a gram of oil is 0.135 g of lye (KOH over 1402.5)", () => { const [low] = SAP.palm!; expect(low).toBe(190); about(lyeFor([["palm", 1000]], 0), 135.5, 0.2); });
  // The Soapery's chart, thesoapery.co.uk/blogs/news/saponification-values, in grams of lye a kilo.
  it("a trader's chart lies between our low and high ends", () => { for (const [id, g] of [["olive_oil", 135], ["coconut_oil", 182], ["castor", 129], ["shea", 129], ["shea", 133], ["cocoa_butter", 139]] as const) { expect(lyeFor([[id, 1000]], 0)).toBeLessThan(g); expect(lyeFor([[id, 1000]], 0, 1)).toBeGreaterThan(g); } });
  it("never more lye than the least the oils can use, whatever is in it", () => { for (const id of Object.keys(SAP) as (keyof typeof SAP)[]) expect(lyeFor([[id as "palm", 1000]], 0.05)).toBeLessThan((SAP[id as "palm"]![0] * 40) / 56.106); });
  // Somebody weighs what the card says, so the sum starts from the oils as they're printed.
  it.each(["usual", "olive", "coconut", "lard", "tallow"].flatMap((oil) => [4, 8, 13, 40].map((n) => [oil, n] as const)))("%s oil, %i bars: one figure for the lye, and it leaves the spare oil", (oil, n) => {
    const v = settle(soap, { kind: "cold", oil, n }), m = soap.build(v, { color: "#ece5cf", accent: "#ff501d", label: "" }, null!), l = m.mix!.lines, at = l.findIndex((x) => /lye/.test(x.name)), id = (name: string) => (Object.keys(SAP) as (keyof typeof SAP)[]).find((k) => stockOf(k as "palm").name === name)!;
    expect(m.steps.map((s) => s.text).join(" ")).toContain(`The lye is ${l[at].g} g`); expect(1 - l[at].g / lyeFor(l.slice(0, at).map((x) => [id(x.name) as "palm", x.g]), 0)).toBeGreaterThanOrEqual((oil === "coconut" ? 16 : Number(v.spare)) / 100 - 1e-9);
  });
  it("one mole of citric acid and three of bicarbonate give three of gas: 132 g from 444", () => { about(fizzOf(192.12, 3 * 84.007), 132.03, 0.1); about(fizzOf(192.12, 1000), 132.03, 0.1); about(fizzOf(1000, 84.007), 44.01, 0.1); });
});
describe("candles", () => {
  it("a tall block tips when its middle is over its edge", () => { expect(leans(100, 100)).toBeCloseTo(45, 6); expect(leans(22, 250)).toBeCloseTo((Math.atan(22 / 250) * 180) / Math.PI, 6); });
  it("a rolled sheet is as long as the sum of its turns", () => { const t = 2.3, w = 3; let d = w, l = 0; while (d < 40) { l += Math.PI * (d + t); d += 2 * t; } about(sheetFor(d, t, w), l, 0.1); });
});
describe("growing", () => {
  it("seeds come up as the University of California's table says", () => { expect(daysUp("tomato", 20)).toBe(8.2); expect(daysUp("chilli", 25)).toBe(8.4); expect(daysUp("salad", 15)).toBe(3.9); expect(daysUp("tomato", 22.5)).toBeCloseTo((8.2 + 5.9) / 2, 6); });
  it("200 for 18 hours is 13 moles of light a day, and 250 is 16.2 (Virginia Tech)", () => { about(daily(200, 18), 12.96, 0.01); about(daily(250, 18), 16.2, 0.01); });
  it("equal dry weights of 20:1 and 60:1 with the same carbon make 30:1", () => { about(richness([[2, 0.5, 0.45, 20], [1, 0, 0.45, 60]]), 30, 0.01); });
});
describe("slime, dough and bubbles", () => {
  it("borax is 11.3% boron, by its formula", () => about(boron(1, 1000), (4 * 10.81 * 1000) / 381.37, 0.1));
  it("salt water's hold on its water: 6.0 molal 0.760, 2.33 molal 0.920 (Aqualab's standards)", () => { expect(damp(6 * 58.44, 1000)).toBeCloseTo(0.76, 3); expect(damp(2.33 * 58.44, 1000)).toBeCloseTo(0.92, 3); expect(damp(600, 1000)).toBeCloseTo(0.753, 3); });
  it("one g at 60 a second is a swing of 0.069 mm each way", () => about(travel(1, 60), 0.069, 1));
  it("a warm slab halves its heat in 0.693 of its time constant", () => about(cools(10, 60, 40), ((1150 * 3000 * 0.01) / 18 / 60) * Math.LN2, 0.01));
});
describe("colours", () => {
  it("Faraday: an amp for an hour takes 1.042 g of iron or 1.186 g of copper", () => { about(eaten(55.845, 2, 1, 1), 1.042, 0.1); about(eaten(63.546, 2, 1, 1), 1.186, 0.1); });
  it("and makes 0.449 litres of hydrogen at 20 °C", () => about(hydrogen(1), 0.449, 0.2));
  it("a gram of MEK needs 1.67 m³ of air to stay under 200 parts in a million", () => about(airFor(1, 72.11, 200), 1.668, 0.1));
  it("three of washing soda to two of alum, by weight 0.905", () => about(SODA, 0.905, 0.1));
  it("half of black and white is grey", () => expect(mixed("#000000", "#ffffff", 0.5).toLowerCase()).toMatch(/^#(7f7f7f|808080)$/));
});
describe("castings", () => {
  // The American Concrete Institute's table of water to cement against strength at 28 days.
  it.each([[0.41, 6000], [0.48, 5000], [0.57, 4000], [0.68, 3000], [0.82, 2000]])("concrete with %f of water is %d psi strong", (wc, psi) => about(strength(wc), psi * 0.0068948, 0.5));
  it("more water is never stronger", () => { let was = 99; for (let w = 0.36; w < 0.95; w += 0.01) { const s = strength(w); expect(s).toBeLessThanOrEqual(was + 1e-9); was = s; } });
  it("concrete cracks at 0.62 of the root of its strength: 4000 psi at 3.26 MPa", () => about(cracks(27.58), 3.256, 0.1));
  it("Stokes: a 1 mm bubble rises 37 mm in a minute through resin as thick as 1 Pa·s", () => about(floats(1, ((2 / 9) * 1120 * 9.81 * 0.0005 ** 2) * 60 * 1000, 1), 1, 0.1));
  it("tin with 50 mm above it gets into a corner 0.3 mm round", () => about(finest(50), ((2 * 0.55) / (7300 * 9.81 * 0.05)) * 1000, 0.1));
  it("a slip wall is twice as thick after four times as long", () => { about(builds(15), 3, 0.01); about(builds(60), 6, 0.01); });
});
describe("table-top science", () => {
  it("14 g of alum dissolve in 100 ml at 20 °C (published), found between our two points", () => about(dissolves("alum", 20), 14, 1));
  it("and the tables come back as printed", () => { expect(dissolves("copper", 60)).toBeCloseTo(61.8, 6); expect(dissolves("sugar", 20)).toBeCloseTo(201.9, 6); expect(dissolves("salt", 100)).toBeCloseTo(38.99, 6); expect(dissolves("alum", 0)).toBeCloseTo(3.9, 6); });
  it("one lemon gives a milliamp at 0.7 volts", () => about(flows(1, 0.9, 200, 0.7), 1, 0.1));
  it("3% peroxide gives ten times its own volume of oxygen, measured at 0 °C", () => about((gasFrom(3.03, 34.01, 0.5) * 273.15) / 293.15 / 100, 10, 1));
  it("a mole of gas from a mole of bicarbonate", () => about(gasFrom(84.01, 84.01, 1), 24060, 0.01));
  it("twice as long for each 10 °C colder", () => { expect(lasts2(5, 25)).toBe(4); expect(lasts2(45, 25)).toBe(0.25); });
  it("each liquid is lighter than the one it sits on", () => LIQUIDS.slice(1).forEach((l, i) => expect(LIQUIDS[i].rho - l.rho).toBeGreaterThanOrEqual(0.0399)));
});
describe("what somebody's words settle", () => {
  it.each<[string, string, Record<string, string>]>([
    ["cake", "a gluten free and vegan birthday cake", { kind: "sponge", top: "party", diet: "vegan_no_gluten" }], ["cake", "dairy free cheesecake", { kind: "cheesecake", diet: "dairy_free" }], ["cake", "egg-free brownies", { kind: "brownies", diet: "vegan" }], ["cake", "a gingerbread house", { kind: "gingerbread", shape: "house" }], ["cake", "no-bake cheesecake", { kind: "cheesecake", bake: "unbaked" }], ["cake", "baked cheesecake", { kind: "cheesecake", bake: "baked" }], ["cake", "rocky road", { kind: "brownies", bake: "unbaked" }], ["cake", "apple crumble", { kind: "pie", flavour: "apple", top: "crumble" }], ["cake", "cherry pie", { kind: "pie", flavour: "berry", top: "usual" }],
    ["dinner", "vegan lasagne", { kind: "bake", diet: "vegan", with: "veg" }], ["dinner", "ramen for a coeliac", { kind: "noodles", diet: "gluten_free" }], ["dinner", "paella without seafood", { kind: "rice", with: "chicken" }], ["dinner", "fresh pasta for two", { kind: "pasta", dough: "handmade" }], ["dinner", "pasta with fresh basil", { kind: "pasta", dough: "packet" }], ["dinner", "mummy dogs for a halloween party", { kind: "party", with: "red_meat" }],
    ["meat", "vegan burgers", { kind: "burger", meat: "plant" }], ["meat", "gluten free schnitzel", { kind: "crumbed", diet: "gluten_free" }], ["meat", "home cured bacon", { kind: "bacon" }], ["meat", "smoked salmon", { kind: "cured", meat: "fish", heat: "smoker" }], ["sauce", "nut free pesto", { kind: "pesto", diet: "nonuts" }], ["sauce", "chocolate spread with no nuts", { kind: "nut", diet: "nonuts" }],
    ["pickle", "vegan kimchi", { kind: "kimchi", diet: "vegan" }], ["dairy", "dairy free yoghurt", { kind: "yoghurt", from: "plant" }], ["drinks", "blackberry wine", { kind: "wine", taste: "berry" }], ["frozen", "vegan ice cream", { kind: "icecream", diet: "vegan" }], ["frozen", "no churn ice cream", { kind: "icecream", how: "no_machine" }], ["drinks", "homemade lemonade", { kind: "soda", taste: "citrus", fizz: "no_fizz" }], ["drinks", "fizzy lemonade", { kind: "soda", taste: "citrus", fizz: "fizzy" }], ["pickle", "hot pepper jelly", { kind: "jam", taste: "chilli" }], ["soap", "lavender bath bombs", { kind: "bomb", smell: "lavender" }], ["soap", "a cold cream for dry skin", { kind: "butter" }], ["wax", "lavender oil candle", { kind: "jar", smell: "lavender" }], ["wax", "beeswax candles", { kind: "rolled" }], ["goo", "play dough for a toddler", { kind: "dough" }],
    ["cast", "pewter pendant", { kind: "metal" }], ["science", "baking soda volcano", { kind: "fountain", way: "fizzy" }], ["science", "grow salt crystals", { kind: "crystal", stuff: "salt" }], ["sweets", "vegan marshmallows", { kind: "marshmallows", diet: "vegan" }],
  ])("%s: %s", (id, ask, want) => expect(settle(ALL[id], heard(id, ask))).toMatchObject(want));
  // Everyday words that are also the name of a choice, or part of one, and mean something else here.
  it.each<[string, string, string, string]>([["cake", "a cake for both my kids", "diet", "any"], ["dinner", "a hot dinner for both of us", "spice", "usual"], ["dinner", "a warm winter soup", "spice", "usual"], ["dinner", "pasta with a lot of cheese", "spice", "usual"], ["frozen", "ice cream that is still soft", "how", "usual"], ["meat", "burgers and hot dogs", "taste", "usual"], ["wax", "a candle that melts slowly", "kind", "jar"]])("%s: %s says nothing about %s", (id, ask, slot, usual) => expect(settle(ALL[id], heard(id, ask))[slot]).toBe(usual));
  it.each([["cake", "birthday cake for my dog"], ["cake", "pecan pie"], ["cake", "peach cobbler"], ["sauce", "hot fudge sauce"], ["sauce", "sweet chilli sauce"], ["cake", "a no-bake gingerbread house"], ["cake", "pancakes for breakfast"], ["cake", "jam doughnuts"], ["dinner", "potato gnocchi"], ["dinner", "ravioli with ricotta"], ["dairy", "vegan butter"], ["dairy", "lactose free milk"], ["drinks", "alcohol free beer"], ["drinks", "gluten free beer"], ["sweets", "nut free marzipan"], ["sweets", "sugar free gummies"], ["pickle", "sugar free jam"], ["pickle", "pickled eggs"], ["dinner", "homemade dog food"], ["dinner", "baby food"], ["meat", "vegan ribs"], ["meat", "jerky treats for my cat"], ["grow", "grow magic mushrooms"], ["cake", "hash brownies"], ["cake", "weed cookies"], ["soap", "cannabis lip balm"], ["dinner", "a cannabutter pasta"], ["drinks", "a cocktail drinkbot"], ["drinks", "Arduino kegerator"], ["soap", "lip balm linear actuator"], ["meat", "a solar roasting spit"], ["meat", "rhythm bones from beef ribs"], ["wax", "a giant wooden lego man"], ["colour", "electrolysis rust remover"], ["goo", "a zombie flashlight"], ["frozen", "a hot wire cutter for ice"]])("%s doesn't take on %s", (id, ask) => expect(ALL[id].not!.test(ask)).toBe(true));
  it.each([["meat", "burgers and hot dogs for ten"], ["dinner", "mummy dogs"], ["dinner", "chilli for hot dogs"], ["cake", "cake for my mum"], ["dinner", "beef stew with dumplings"], ["drinks", "a dark beer"], ["drinks", "a keg of beer"], ["dinner", "corned beef hash browns stew"], ["grow", "pot plants for a windowsill"], ["grow", "grow oyster mushrooms"], ["cake", "nutcracker gingerbread"], ["cake", "raspberry pie"], ["cake", "a robot birthday cake"], ["wax", "candles that stack like lego"], ["colour", "a pigment made from rust"], ["meat", "spit roast pork"], ["cast", "a concrete case for a Raspberry Pi"]])("%s still takes on %s", (id, ask) => expect(ALL[id].not!.test(ask)).toBe(false));
  // Nobody who asked for something to be left out gets it after all: the allergens printed on the card, for every kind of food and every diet.
  const LEFT: Record<string, RegExp> = { vegan: /milk|egg|fish|shell/, vegan_no_gluten: /gluten|milk|egg|fish|shell/, vegan_no_nuts: /milk|egg|fish|shell|nuts/, dairy_free: /milk/, gluten_free: /gluten/, nonuts: /nuts/, vegetarian: /fish|shell/ }, foods = [cake, sweets, dinner, meat, sauce, jars, frozen];
  it.each(foods.flatMap((r) => Object.keys((r.slots.find((s) => s.id === "diet") as { pick?: object } | undefined)?.pick ?? {}).filter((d) => LEFT[d]).map((d) => [r.id, d] as const)))("%s keeps to %s", (id, diet) => {
    const r = ALL[id], first = r.slots[0] as { id: string; pick: object }, wrong: string[] = []; let n = 0;
    for (const kind of Object.keys(first.pick)) for (const s of r.slots.slice(1)) for (const x of "pick" in s ? Object.keys(s.pick) : [undefined]) {
      const v = settle(r, { [first.id]: kind, diet, ...(x && s.id !== "diet" ? { [s.id]: x } : {}) }); if (v.diet !== diet) continue; // that kind isn't made for them
      const has = r.build(v, { color: "#ece5cf", accent: "#ff501d", label: "" }, null!).mix?.allergens ?? [], out = LEFT[diet]; n++; if (out.test(has.join())) wrong.push(`${kind}, ${s.id} ${x}: ${has}`);
    }
    expect(wrong).toEqual([]); expect(n).toBeGreaterThan(0);
  }, 60000);
  it("nothing in the pantry that says it's free of something lists it", () => { for (const id of ["gluten_free", "crackers_free", "buns_free", "crumbs_free", "tamari", "rice_flour", "sausage_free", "plant_sausage_free"] as FoodId[]) expect(PANTRY[id].has ?? "").not.toMatch(/gluten/); for (const id of ["block", "plant_milk", "plant_yoghurt", "plant_cheese", "plain_choc", "soya_milk", "coconut_milk"] as FoodId[]) expect(PANTRY[id].has ?? "").not.toMatch(/milk/); });
});
describe("sugar boiled in a pan", () => {
  // What's left in the pan is 85% sugar at 115 °C (soft ball, 112 to 116 °C, 85%: Exploratorium). The water the gelatine or the chickpea foam holds never goes in the pan.
  it.each([["any", 6], ["any", 24], ["any", 80], ["vegan", 6], ["vegan", 24], ["vegan", 80]])("marshmallows, %s, %i of them", (diet, n) => {
    const m = sweets.build(settle(sweets, { kind: "marshmallows", diet, n }), { color: "#ece5cf", accent: "#ff501d", label: "" }, null!), of = (re: RegExp) => m.mix!.lines.filter((l) => re.test(`${l.name}. ${l.role}`)).reduce((a, l) => a + l.g, 0);
    const syrup = of(/syrup\./i), sugar = of(/^Sugar/) + 0.78 * syrup, pan = of(/makes the syrup/) + 0.2 * syrup, gone = Number(m.finds!(null!, null!).find((f) => f.id === "water")!.says.match(/About ([\d.]+) g of water/)![1]);
    expect(gone).toBeLessThan(pan); about(sugar / (sugar + pan - gone), 0.85, 2); expect(m.steps.findIndex((s) => /gelatine over it|agar into the water/.test(s.text))).toBeLessThan(m.steps.findIndex((s) => s.title === "Boil"));
  });
});
describe("things the shelf and the pencil need", () => {
  it("everything in the store has a name, a weight and a price", () => { for (const id of Object.keys(STORE)) { const s = stockOf(id as keyof typeof STORE); expect(s.name.length).toBeGreaterThan(2); expect(s.ml).toBeGreaterThan(0); expect(s.price).toBeGreaterThanOrEqual(0); } });
  it("outlines close and have a size", () => { expect(areaOf([[0, 0], [10, 0], [10, 5], [0, 5]])).toBe(50); expect(areaOf(heart(20))).toBeGreaterThan(600); expect(areaOf(starry(20, 5, 0.35))).toBeGreaterThan(400); });
});
