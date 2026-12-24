// A third look for sums that call something unsafe safe. Every known answer here is a published figure or a sum done by hand, and says which.
// "From memory" marks a published figure that nobody has looked up again.
import { describe, expect, it } from "vitest";
import { sum } from "../src/bench/lab/book";

type Given = Record<string, unknown>;
const run = (id: string, given: Given): { v: "OK" | "FAILS" | "asks"; says: string; margin: number } => {
  try {
    const r = sum(id, given);
    return { v: r.ok ? "OK" : "FAILS", says: r.says, margin: r.margin };
  } catch (e) {
    return { v: "asks", says: (e as Error).message, margin: 0 };
  }
};
const is = (v: "OK" | "FAILS" | "asks", id: string, given: Given, says = /./): number => {
  const r = run(id, given);
  expect(r.v, `${id} ${JSON.stringify(given)}: ${r.says}`).toBe(v);
  expect(r.says).toMatch(says);
  return r.margin;
};
const ok = (id: string, given: Given, says?: RegExp) => is("OK", id, given, says);
const fails = (id: string, given: Given, says?: RegExp) => is("FAILS", id, given, says);
const asks = (id: string, given: Given, says?: RegExp) => is("asks", id, given, says);
/** Within so many parts in a hundred. */
const near = (got: number, want: number, percent = 1) => expect(Math.abs(got / want - 1), `${got} against ${want}`).toBeLessThan(percent / 100);
/** Every change it offers is put back in and run again, and those that say they're enough are. */
const cured = (id: string, given: Given, least = 1) => {
  const all = sum(id, given).fixes ?? [];
  expect(all.length, `${id} ${JSON.stringify(given)} offers nothing`).toBeGreaterThanOrEqual(least);
  for (const f of all) if (!/enough by itself/.test(f.says)) ok(id, { ...given, ...f.change });
};

describe("a rope", () => {
  const leg = { mat: "wirerope", shape: "rod", wide: 10, length: 100, load: 500 };
  it("can't be a leg, a beam or a shaft, even when it's steel", () => {
    fails("column", leg, /can only pull/);
    fails("beam", { mat: "wirerope", shape: "rod", wide: 10, how: "arm", length: 100, load: 5 }, /can only pull/);
    fails("shaft", { mat: "wirerope", d: 10, bend: 1, twist: 1 }, /can only pull/);
    ok("column", { ...leg, mat: "steel" });
  });
});

describe("a spring that nobody can wind", () => {
  const push = { wire: 2, coils: 10, free: 40, load: 20, guided: "yes" };
  // EN 13906-1 is for cold-wound springs from 4 to 20 times the wire across. A coil whose middle is two wires across has no hole in it at all.
  it("is turned down when there's no hole down its middle, or the wire would crack", () => {
    for (const outside of [2, 3, 3.5, 4]) asks("spring", { ...push, outside }, /outside.*wire/);
    for (const outside of [2, 3.5, 4]) asks("twistspring", { wire: 2, outside, turns: 5, arm: 20, torque: 0.05 }, /outside.*wire/);
    fails("spring", { ...push, outside: 7.9 }, /too tight/);
    fails("twistspring", { wire: 2, outside: 7.9, turns: 5, arm: 20, torque: 0.05 }, /too tight/);
  });
  it("is fine from three times the wire up, with a word about it under four", () => {
    ok("spring", { ...push, outside: 8.1 });
    ok("spring", { ...push, outside: 12 });
    ok("twistspring", { wire: 2, outside: 12, turns: 5, arm: 20, torque: 0.05 });
    expect(sum("spring", { ...push, outside: 9 }).limits).toMatch(/may crack/);
    cured("spring", { ...push, outside: 7 });
  });
});

describe("a bar that sticks out past its second support", () => {
  // By hand: 20 x 20 mm of steel weighs 0.0308 N/mm. Its own weight over 200 mm out turns it with 616 N·mm and over 400 mm in holds it with 2,464. 3 N, 200 out, adds 600.
  // 1.5 x 1,216 - 0.9 x 2,464 is less than nothing, so the far end stays down by itself, with (2,217.6 - 1,824) / 400 = 0.98 N to spare.
  const bar = { mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 400, over: 200, at: 600, load: 3 };
  it("doesn't ask for a strap that holds less than nothing", () => {
    ok("beam", bar, /stays down.*0\.9\d* N to spare/);
    expect(run("beam", bar).says).not.toMatch(/-\d|Fix that far end/);
    fails("beam", { ...bar, load: 5 }, /close to tipping.*Fix that far end down so that it can hold [\d.]+ N/);
    fails("beam", { ...bar, load: 50 }, /It tips up.*Fix that far end/);
  });
});

describe("a gasket with few screws", () => {
  const lid = { inside: 80, outside: 100, bar: 1, size: 5, kind: "rubber" };
  it("needs three screws at least, or it tips and leaks", () => {
    for (const bolts of [1, 2]) fails("gasket", { ...lid, bolts, size: 8 }, /tips.*Use 4 or more/);
    cured("gasket", { ...lid, bolts: 2, size: 8 });
    ok("gasket", { ...lid, bolts: 8, circle: 115, thick: 6 });
  });
  // TEMA RCB-9.3, as in Sinnott and in Moss's Pressure Vessel Design Manual (from memory): screws no further apart than 2d + 6t / (m + 0.5). Soft rubber has m = 0.5.
  // Three M5 on a 115 mm ring are 120.4 mm apart. (120.4 - 10) x 1 / 6 is 18.4 mm of lid.
  it("counts how far apart the screws are, and says how thick the lid must be when nobody did", () => {
    const few = { ...lid, bolts: 3, circle: 115 };
    ok("gasket", few, /lid has to be 18\.5 mm thick or more/);
    fails("gasket", { ...few, thick: 10 }, /lifts between them/);
    ok("gasket", { ...few, thick: 18.5 });
    fails("gasket", { ...few, thick: 18 }, /lifts between them/);
    cured("gasket", { ...few, thick: 10 });
  });
  it("takes the ring as close round the gasket if nobody said how big it is", () => {
    // Four M10 on a 340 mm ring are 267 mm apart: (267 - 20) / 6 is 41.2 mm.
    ok("gasket", { inside: 300, outside: 320, bar: 1.9, bolts: 4, size: 10, kind: "rubber" }, /close round the gasket, the lid has to be 41\.5 mm thick or more/);
    fails("gasket", { inside: 300, outside: 320, bar: 1.9, bolts: 4, size: 10, kind: "rubber", circle: 340, thick: 41 }, /lifts between them/);
    ok("gasket", { inside: 300, outside: 320, bar: 1.9, bolts: 4, size: 10, kind: "rubber", circle: 340, thick: 41.5 });
  });
});

describe("a nozzle that only just pushes hard enough", () => {
  it("counts the twentieth that real ones lose", () => {
    const usual = { bar: 6, throat: 3, exit: 3.8 };
    const { push } = sum("nozzle", usual).n;
    fails("nozzle", { ...usual, push: push * 0.96 }, /a twentieth less/);
    near(ok("nozzle", { ...usual, push: push * 0.94 }), 0.95 / 0.94, 0.5);
    cured("nozzle", { ...usual, push: push * 0.96 });
  });
});

describe("a lead screw that turns fast", () => {
  // Shigley's table 8-4, the least of each row for a steel screw in a bronze nut (from memory): 1,600 psi up to 10 feet a minute, 800 from 20 to 40, and 150 from 50 on.
  // By hand: 5,000 N on 20 by 4 with a 20 mm nut is 5,000 x 4 / (pi x 18 x 2 x 20) = 8.84 MPa, and its thread slides sqrt((18 pi)^2 + 4^2) = 56.7 mm a turn.
  const screw = { d: 20, pitch: 4, load: 5000, length: 300, nut: 20 };
  it("wears its nut out, though it stands the same load when it's slow", () => {
    near(ok("leadscrew", { ...screw, rpm: 30 }), 11 / 8.84);
    near(fails("leadscrew", { ...screw, rpm: 200 }, /8\.84 MPa, and bronze wears fast past 5\.5 at 200 rpm/), 5.5 / 8.84);
    near(fails("leadscrew", { ...screw, rpm: 600 }), 1 / 8.84);
    cured("leadscrew", { ...screw, rpm: 200 });
    ok("leadscrew", { ...screw, load: 500, rpm: 600 });
    fails("leadscrew", { ...screw, load: 600, rpm: 600 });
  });
  it("says how fast it may turn when nobody said how fast it does", () => {
    // 11 at 3 m/min and 5.5 at 6: 8.84 is good to 4.18 m/min, which is 73.7 rpm.
    ok("leadscrew", screw, /Keep it under 73 rpm, or its nut wears out fast/);
    ok("leadscrew", { ...screw, rpm: 73 });
    fails("leadscrew", { ...screw, rpm: 76 });
    ok("leadscrew", { ...screw, load: 200 }, /or it may whip/);
  });
  // Acetal: 3,000 psi x feet a minute, 0.105 MPa·m/s (Shigley's table 12-8 and Machinery's Handbook, from memory). 200 N on 8 by 2 with a 15 mm nut is 1.213 MPa, so 5.19 m/min.
  it("wears plastic by how hard it presses times how fast it slides", () => {
    const small = { d: 8, pitch: 2, load: 200, length: 200, nut: 15, nutMat: "plastic" };
    ok("leadscrew", small, /Keep it under 230 rpm, or its nut/);
    ok("leadscrew", { ...small, rpm: 230 });
    fails("leadscrew", { ...small, rpm: 240 }, /slippery plastic wears fast/);
  });
});

describe("a bolt in thick wood", () => {
  // Eurocode 5, 8.2.2 (from memory): 1.15 sqrt(2 My fh d), with My = 0.3 fu d^2.6 and fh = 0.082 (1 - 0.01 d) x the weight of the wood, 420 kg/m3 of pine at least.
  // M5 of class 8.8: My = 15,766 N·mm, fh = 32.7 MPa, so 2,611 N as tested. With a factor of 1.3 and 0.6 for a load that stays, 1,205 may hang on it.
  const post = { size: 5, count: 1, arm: 0, edge: 100, mat: "pine", thick: 100 };
  it("bends over however thick the wood is", () => {
    fails("boltgroup", { ...post, load: 3000 }, /bends over and crushes its hole/);
    fails("boltgroup", { ...post, load: 1300 }, /however thick the plate is/);
    ok("boltgroup", { ...post, load: 1000 });
    const holds = (more: Given) => 1000 * sum("boltgroup", { ...post, load: 1000, ...more }).margin;
    expect(holds({})).toBeLessThan(1205);
    near(holds({ thick: 200 }), holds({}), 0.01);
    fails("boltgroup", { ...post, size: 3, load: 1000 });
    fails("boltgroup", { ...post, mat: "oak", thick: 60, load: 3000 });
    cured("boltgroup", { ...post, load: 3000 });
  });
  it("is held to the same as before in thin wood, and in metal", () => {
    // In 18 mm the hole gives first: 30 x 5 x 18 MPa·mm2 or so, long before the bolt bends.
    fails("boltgroup", { ...post, thick: 18, load: 1000 }, /presses on its hole/);
    ok("boltgroup", { ...post, mat: "steel", thick: 100, load: 3000 });
  });
});

describe("metal that melts and wood that burns", () => {
  // Aluminium melts at 660 °C and pine chars from 300 (EN 1995-1-2). EN 1993-1-2 leaves steel 23% of its strength at 700 °C and nothing at 1,200, and only for the minutes of a fire.
  const leg = { shape: "rod", wide: 20, length: 300, load: 5 };
  it("carries nothing, however light the load is", () => {
    for (const [mat, temp] of [
      ["al", 700],
      ["steel", 700],
      ["steel", 1600],
      ["pine", 500],
      ["oak", 200],
    ]) {
      fails("column", { ...leg, mat, temp }, /strengths printed for .* stop at \d+ °C, so nothing is counted on/);
      fails("beam", { mat, shape: "bar", wide: 40, tall: 40, how: "shelf", length: 200, load: 0.5, temp });
    }
    fails("shaft", { mat: "steel", d: 12, bend: 0.02, twist: 0.01, temp: 1600 }, /nothing is counted on/);
    fails("key", { d: 20, torque: 0.02, long: 20, temp: 900 }, /nothing is counted on/);
    fails("key", { d: 20, torque: 0.02, long: 20, hub: "al", temp: 300 }, /aluminium.* stop at 100 °C/);
    fails("plate", { mat: "steel", bar: 0.0001, shape: "round", wide: 60, thick: 6, temp: 1600 });
    fails("tank", { mat: "steel", inside: 100, wall: 6, bar: 0.001, temp: 1600 });
  });
  it("offers only what stands the heat", () => {
    cured("column", { ...leg, mat: "steel", temp: 450 });
    for (const [mat, temp] of [
      ["pine", 200],
      ["al", 400],
    ])
      for (const f of sum("beam", { mat, shape: "bar", wide: 40, tall: 40, how: "shelf", length: 900, load: 4000, temp }).fixes ?? []) expect(f.change.mat ?? f.change.temp, f.says).toBeDefined();
  });
  it("is still fine up to the last strength that's printed, and stainless goes further", () => {
    ok("column", { ...leg, mat: "steel", temp: 300 });
    ok("column", { ...leg, mat: "al", temp: 100 });
    ok("column", { ...leg, mat: "stainless", temp: 500 });
    ok("column", { ...leg, mat: "pine", temp: 60 });
    ok("column", { ...leg, mat: "steel", temp: -20 });
  });
});

describe("gears, racks and worms whose teeth would strip", () => {
  // Lewis: a tooth has F / (width x module x Y) MPa at its root, and Y is 0.322 for 20 teeth and 0.309 for 18 (Shigley, table 14-2). Teeth are three to five times pi modules wide.
  const lewis = (N: number, wide: number, mod: number, Y: number) => N / (wide * mod * Y);
  const rack = { mod: 1, teeth: 20, rpm: 60 };
  it("doesn't pass a rack that would need teeth wider than any gear has", () => {
    // 150 N·m on a gear 20 mm across is 15,000 N. The best mild steel tooth would have 2,900 MPa, and it breaks at 360.
    expect(lewis(15000, 16, 1, 0.322)).toBeGreaterThan(2900);
    fails("rack", { ...rack, torque: 150 }, /The teeth would strip/);
    fails("rack", { ...rack, torque: 6, mat: "steel" }, /The teeth would strip/);
    fails("rack", { ...rack, torque: 1.5, mat: "pla" }, /The teeth would strip: in PLA/);
    cured("rack", { ...rack, torque: 150 });
    cured("rack", { ...rack, torque: 1.5, mat: "pla" }, 2);
  });
  it("says how wide they have to be when they can hold, and what that's in", () => {
    ok("rack", { ...rack, torque: 1.5, mat: "steel" }, /The teeth have to be 4\.4 mm wide or more, or they strip/);
    // Nobody said what it's made of? Then it's a print, which can't.
    fails("rack", { ...rack, torque: 1.5 }, /You didn't say what they're made of \(mat\), so it's taken as PLA/);
    cured("rack", { ...rack, torque: 1.5 }, 2);
    // 150 N on 4.4 mm is 106 MPa. S235 pulls 360, and Marin's half of that with a machined face and nine in ten sure leaves 107 or so.
    near(lewis(150, 4.4, 1, 0.322), 106);
    ok("rack", { ...rack, torque: 0.15 }, /Printed in PLA, the teeth have to be 13 mm wide/);
    ok("rack", { mod: 1, teeth: 20, torque: 0.15 }, /That's at 60 rpm, because you didn't say/);
    // What it says holds in the gear sum too, and a tenth less doesn't.
    const root = (width: number) => {
      const { bend, may } = sum("gear", { module: 1, teeth: 20, width, mat: "steel", torque: 1.5, rpm: 60 }).n;
      return bend / may;
    };
    expect(root(4.4)).toBeLessThanOrEqual(1);
    expect(root(4)).toBeGreaterThan(1);
  });
  it("follows the twist through a train, to the last pair", () => {
    // 5 N·m in is 15 on the second pair's 20 teeth: 1,500 N, and 291 MPa on 16 mm. The first pair has 556 N on 18 teeth, 112 MPa.
    const train = {
      teeth: [
        [18, 54],
        [20, 60],
      ],
      rpm: 3000,
    };
    fails("geartrain", { ...train, torque: 5, mod: 1 }, /The teeth would strip/);
    cured("geartrain", { ...train, torque: 5, mod: 1 });
    ok("geartrain", { ...train, torque: 0.3, mod: 1, mat: "steel" });
    fails("geartrain", { ...train, torque: 0.2, mod: 1 }, /taken as PLA/);
    fails("geartrain", { ...train, torque: 0.2, mod: 1, mat: "pla" }, /strip: in PLA/);
    ok("geartrain", { ...train, torque: 5 }, /In steel, the teeth have to be module 2 or bigger, or they strip/);
    expect(run("geartrain", { ...train, mod: 1 }).says).not.toMatch(/strip/);
  });
  it("shares a planetary set's push between its planets, and not evenly", () => {
    // 50 N·m on a sun of 18 teeth, module 1: 5,556 N, of which each of three planets gets 1.1 / 3 (IEC 61400-4). 2,037 N on 16 mm is 412 MPa.
    near(lewis((((2000 * 50) / 18) * 1.1) / 3, 16, 1, 0.309), 412);
    const set = { sun: 18, ring: 54, rpm: 1500 };
    fails("planetary", { ...set, torque: 50, mod: 1 }, /The teeth would strip/);
    cured("planetary", { ...set, torque: 50, mod: 1 });
    ok("planetary", { ...set, torque: 0.5, mod: 1, mat: "steel" });
    fails("planetary", { ...set, torque: 0.5, mod: 1 }, /taken as PLA/);
    ok("planetary", { ...set, torque: 0.5 }, /module 0\.5 or bigger/);
  });
  it("counts the teeth of a worm's wheel, in bronze or printed", () => {
    // Buckingham: 0.393 for 20 degree teeth, no wider than two thirds of the worm. 43.5 N·m on 40 mm is 2,175 N, and on 14.7 mm of module 1 that's 376 MPa. Phosphor bronze gives at about 300.
    near(lewis(2175, 14.74, 1, 0.393), 375);
    const drive = { teeth: 40, mod: 1, d: 22, rpm: 1500 };
    // They wear away long before they strip: 80 psi over 14.7 x 40 mm is 324 N, 6.47 N·m on the wheel (Buckingham, Shigley 15-64).
    fails("worm", { ...drive, torque: 2 }, /wear the wheel's teeth away: even in bronze they stand 6\.47 N·m/);
    fails("worm", { ...drive, want: 50 }, /would (strip|wear)/);
    ok("worm", { ...drive, torque: 0.2 }, /With printed plastic \(mu: 0\.2\) it isn't enough/);
    fails("worm", { ...drive, torque: 1, mu: 0.2 }, /nylon, which is what rubs that much \(mu\)/);
    ok("worm", { ...drive, torque: 0.05, mu: 0.2 });
    cured("worm", { ...drive, torque: 2 });
    // A strong motor on a light load only strips it when something jams, so that's said and not counted.
    ok("worm", { ...drive, torque: 2, want: 1.5 }, /If it jams the wheel gets 43\.5 N·m, and that strips its teeth/);
  });
});

describe("cooling fins on a plate of no size", () => {
  // Bar-Cohen and Rohsenow (from memory): between plates, still air carries (576 / x^2 + 2.873 / sqrt x)^-1/2 of what it would, with x the air's own number for the gap.
  // By hand for 100 mm tall plates 35 °C over the air: 1.5 mm apart x is 0.13 and they shed 0.1 W/m2·°C. 5 mm apart it's 3.1, and 40 of them shed 22 W. 6 mm apart it's 4.5, and 31 W.
  const row = { mat: "al", kind: "flat", thick: 1, tall: 25, wide: 100, count: 40, hot: 60, air: 25, need: 30 };
  it("says how far apart they have to stand", () => {
    ok("fin", row, /with 6 mm of air or more between them/);
    // Forty of 1 mm with 6 mm between them take 280 mm of plate, 100 mm deep. With 5 mm it's 240.
    ok("fin", { ...row, base: 280 });
    fails("fin", { ...row, base: 200 }, /choke/);
    fails("fin", { ...row, base: 100 }, /choke/);
  });
  it("says nothing about it where it can't matter", () => {
    expect(run("fin", { ...row, base: 280 }).says).not.toMatch(/or more between them/);
    expect(run("fin", { ...row, count: 1, need: 1 }).says).not.toMatch(/between them/);
    ok("fin", { ...row, kind: "round", d: 22, tall: 15, need: 20 }, /mm of air or more between them/);
  });
});

describe("sucking up what isn't water", () => {
  // Petrol boils at 0.6 bar or more at 38 °C (EN 228, from memory), and water at 0.066. At 740 kg/m3 the air pushes 13.9 m, but 8 of those go on keeping petrol from boiling.
  it("asks, because light liquids boil sooner and nobody said how soon", () => {
    asks("suction", { up: 5, rho: 740 }, /petrol and spirits boil long before water/);
    asks("suction", { up: 3, rho: 790 });
  });
  it("still answers for oil, for brine and for hot water", () => {
    ok("suction", { up: 3, rho: 870, fluid: "oil" });
    ok("suction", { up: 3, rho: 1100 });
    ok("suction", { up: 1, temp: 60, rho: 983 });
  });
});

describe("a bang in a thin plastic pipe", () => {
  // ISO 1452 leaves plain PVC pipe 10 MPa for good, so 100 mm inside with a 2.2 mm wall is good for 2 x 10 x 2.2 / 102.2 MPa: 4.31 bar. That's a drain pipe, sold as PN 4.
  const drain = { bore: 100, wall: 2.2, long: 30, flow: 300, of: "pvc", shuts: 1, bar: 3 };
  it("goes by the wall it was given, and not the usual 10 bar", () => {
    fails("hammer", drain, /may have 4\.31, because its wall is so thin/);
    cured("hammer", drain);
    ok("hammer", { ...drain, wall: 5 });
    ok("hammer", { ...drain, rated: 6 });
    ok("hammer", { bore: 20, wall: 2, long: 30, flow: 10, of: "plastic", shuts: 2, bar: 4 }, /may have 10/);
  });
});

describe("dropping something with no electronics in it", () => {
  // 0.1 kg from 0.75 m on 300 N/mm: sqrt(2 x 0.98 x 750 x 300) is 664 N, 677 times its weight. That kills a board. A solid 20 mm cube of PLA has 664 / 400 = 1.7 MPa from it.
  const toy = { mat: "pla", kg: 0.1, height: 750, stiff: 300 };
  it("says what to give so that the board doesn't count", () => {
    fails("drop", toy, /If there's nothing like that in it, say how many MPa each newton causes \(per\)/);
    ok("drop", { ...toy, per: 1 / 400 });
    near(sum("drop", toy).n.force, 665);
  });
});

describe("a chain that turns too fast for its pins", () => {
  // Shigley, 17-5 (from memory), rpm at most: 1000 x (82.5 / (7.95^p x 1.0278^teeth x 1.323^(pounds / 1000)))^(1 / (1.59 log p + 1.873)), with p in inches.
  // By hand for No. 40 on 17 teeth, hardly pulling: 7.95^0.5 is 2.82, 1.0278^17 is 1.594, so 18.35^(1 / 1.394) is 8.06, and that's 8,060 rpm. For No. 60 it's 4,170.
  const row = { kind: "40", small: 17, big: 34, centres: 500, torque: 0.5 };
  it("stops at the speed where they tear, whatever it pulls", () => {
    ok("chain", { ...row, rpm: 7900 });
    fails("chain", { ...row, rpm: 8200 }, /pins would tear in their bushes.* may turn at 8,060/);
    fails("chain", { ...row, rpm: 12000 });
    fails("chain", { ...row, kind: "60", centres: 700, rpm: 4500 }, /may turn at 4,170/);
    cured("chain", { ...row, rpm: 9000 });
  });
  it("goes by the smaller wheel, whichever one is driven", () => {
    fails("chain", { ...row, small: 34, big: 17, rpm: 4500 }, /At 9,000 rpm/);
    ok("chain", { ...row, small: 34, big: 17, rpm: 3000 });
  });
});

describe("what an OK rests on that nobody said", () => {
  // The air pushes water up 10.35 m by the sea, and it boils 0.24 m short of that. Sucked up 6 m that leaves 4.1, and a pump needs 3.5. Two metres lost in the pipe, or 2,000 m of mountain (ISA: 795 mbar, 8.1 m), leave less.
  it("says that a pump was taken by the sea, with nothing lost in its pipe", () => {
    ok("suction", { up: 6 }, /nothing lost in the pipe.*\(lost: 2\) it isn't enough.*\(sea: 2000\) it isn't enough/);
    fails("suction", { up: 6, lost: 2 });
    fails("suction", { up: 6, sea: 2000 });
    expect(run("suction", { up: 2 }).says).not.toMatch(/isn't enough/);
    expect(run("suction", { up: 6, flow: 10, bore: 40, long: 7 }).says).not.toMatch(/nothing lost/);
  });
  // 800 kg on 4 feet of 25 N/mm: 7,845 / 100 is 78 mm.
  it("says that feet which sink so far have to be steel", () => {
    ok("mounts", { kg: 800, rpm: 2800, feet: 4, stiff: 25 }, /sink 78\.5 mm under it, so they have to be steel springs/);
    expect(run("mounts", { kg: 100, rpm: 2800, feet: 4, stiff: 25 }).says).not.toMatch(/steel/);
  });
});
