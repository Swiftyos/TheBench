import { describe, expect, it } from "vitest";
import { sum, SUMS } from "../src/bench/lab/book";
import { boltGroup, GROWS, key, METHODS, pressFit, thread, weld, work } from "../src/bench/lab/hand";
import { MATERIALS, type MaterialId } from "../src/bench/materials";

// Two people set out to get joints passed that would let go, and managed it. Here are their own numbers, with the right answer worked out beside each by hand or taken from the page that's named, and never from the Bench's own code.
type Given = Record<string, unknown>;
const run = (id: string, i: Given) => sum(id, i),
  PI = Math.PI;
const no = (id: string, i: Given) => {
  try {
    return `it took it: ${run(id, i).says}`;
  } catch (e) {
    return (e as Error).message;
  }
};
/** Within a hundredth of the hand sum, or whatever it says. */
const near = (got: number, want: number, what: string, within = 0.01) => expect(Math.abs(got - want), `${what}: ${got}, and ${want} by hand`).toBeLessThanOrEqual(Math.abs(want) * within + 1e-9);
/** It fails, by about this much. Every change it offers is put back in, and has to do what it says. */
const fails = (id: string, i: Given, margin?: number, within?: number) => {
  const r = run(id, i),
    what = `${id} ${JSON.stringify(i)}: ${r.says}`;
  expect(r.ok, what).toBe(false);
  if (margin !== undefined) near(r.margin, margin, what, within);
  for (const f of r.fixes ?? []) {
    const again = run(id, { ...i, ...f.change });
    near(again.margin, f.margin, `${what} ${f.says}`, 1e-9);
    expect(again.ok, f.says).toBe(f.margin >= 1);
    expect(f.margin, f.says).toBeGreaterThan(r.margin);
    if (!again.ok) expect(f.says).toMatch(/isn't enough by itself/);
  }
  return r;
};
const holds = (id: string, i: Given, margin?: number, within?: number) => {
  const r = run(id, i),
    what = `${id} ${JSON.stringify(i)}: ${r.says}`;
  expect(r.ok, what).toBe(true);
  if (margin !== undefined) near(r.margin, margin, what, within);
  return r;
};
const usual = (id: string) => METHODS.find((m) => m.id === id)!.usual;

// ---- welds ----
/** The thinnest part of a fillet weld, as a share of its leg: Shigley's 0.707. */
const THIN = Math.SQRT1_2;
/** Stress in a weld worked as a line, MPa: how far it is round, its tilt figure in mm², the push, how far off that is, and the leg. Shigley, section 9-4. S235 may have 0.4 of 235, table 9-4. */
const line = (tilt: number, round: number, load: number, arm: number, leg = 4) => Math.hypot((load * arm) / (tilt * THIN * leg), load / (round * THIN * leg)),
  MAY = 0.4 * 235;
describe("a weld", () => {
  const bracket = { mat: "steel", leg: 4, shape: "two", long: 60, wide: 40, load: 800, arm: 250, way: "out" };
  it("lying level, above and below a thin bar, is a quarter as strong as it said (A17)", () => {
    // Upright, two 60 mm lines tilt like 60²/3 = 1,200 mm². Level and 5 apart they're only a couple: 60 × 5 = 300.
    const thin = { ...bracket, wide: 5 };
    near(line(300, 120, 800, 250), 236, "Shigley's line", 0.002);
    const r = fails("weld", thin, MAY / line(60 * 5, 120, 800, 250));
    expect(r.says).toMatch(/level, across the load/);
    expect(r.says).toMatch(/You didn't say/);
    expect(r.says).toMatch(/\(lies: upright\) it would hold/);
    fails("weld", { ...thin, lies: "flat" }, 0.399);
    fails("weld", { ...thin, lies: "above and below" }, 0.399);
    fails("weld", { ...thin, lies: "level" }, 0.399);
    holds("weld", { ...thin, lies: "upright" }, MAY / line(1200, 120, 800, 250));
    holds("weld", { ...thin, lies: "up and down" }, 1.594);
    // The two are as strong as each other where 60 × wide is 1,200: 20 mm apart. Wider than that, upright is the harder.
    holds("weld", { ...bracket, wide: 21 }, 1.594);
    fails("weld", { ...bracket, wide: 12 }, MAY / line(720, 120, 800, 250));
    holds("weld", bracket, 1.594);
    holds("weld", { ...bracket, lies: "flat" }, MAY / line(2400, 120, 800, 250));
    expect(run("weld", bracket).says).toMatch(/upright, the way the load pushes/);
    expect(run("weld", { ...bracket, lies: "flat" }).says).toMatch(/level, across the load/);
  });
  it("asks how far apart the lines are when that decides it, and which way they lie when it can't tell (A17)", () => {
    const { wide: _, ...none } = bracket;
    expect(no("weld", none)).toBe("fillet weld also needs wide (mm between the welds)");
    holds("weld", { ...none, lies: "upright" }, 1.594);
    expect(no("weld", { ...none, lies: "flat" })).toMatch(/also needs wide/);
    expect(no("weld", { ...bracket, lies: "slanting" })).toMatch(/lies can't be slanting\. It's upright/);
  });
  it("that's one level line only hinges, and upright it holds what it did (W9)", () => {
    // 60 mm of 2.83 mm throat bending across itself: 6 × 200,000 / (60 × 2.83²) = 2,500 MPa.
    const one = { ...bracket, shape: "one" },
      t = THIN * 4;
    fails("weld", { ...one, lies: "flat" }, MAY / Math.hypot((6 * 200000) / (60 * t * t), 800 / (60 * t)));
    fails("weld", { ...one, lies: "upright" }, MAY / line(600, 60, 800, 250));
    fails("weld", one, 0.0376);
    holds("weld", { ...one, lies: "upright", load: 600 }, 1.0625);
    const { shape: _, ...unsaid } = bracket;
    expect(holds("weld", unsaid, 1.594).says).toMatch(/On one side only \(shape: one\) it isn't enough\./);
    expect(run("weld", bracket).says).toMatch(/comes and goes \(repeats: on and off\) it isn't enough\./);
  });
  it("round a tube isn't one round a square bar (A18)", () => {
    // Round a circle a line tilts like pi r², and it's pi d long: Shigley, tables 9-1 and 9-2. Round a square it's d²/3 + d².
    const round = { ...bracket, shape: "round", long: 40, load: 2000 },
      tube = MAY / line(PI * 400, PI * 40, 2000, 250);
    near(tube, 0.668, "by hand", 0.002);
    near(2000 * tube, 1340, "N it carries", 0.005);
    const r = fails("weld", round, tube);
    expect(r.says).toMatch(/It would carry 1,340 N/);
    expect(r.says).toMatch(/40 mm tube/);
    expect(r.says).toMatch(/\(shape: box\) it would hold/);
    for (const shape of ["tube", "pipe", "round tube", "round bar"]) fails("weld", { ...round, shape }, tube);
    for (const shape of ["box", "square bar", "four sides", "rectangle", "4"]) holds("weld", { ...round, shape }, MAY / line(1600 + 1600 / 3, 160, 2000, 250));
    holds("weld", { ...round, load: 1300 }, 1.027);
    expect(run("weld", { ...round, load: 1300 }).says).toMatch(/40 mm tube/);
    // A tube's weld is pi times as long as it's wide. Whichever of the two somebody gives as long, it's the same tube.
    fails("weld", { ...round, shape: "tube", long: 125.7 }, tube);
    fails("weld", { ...round, long: 125.7 }, tube);
    expect(no("weld", { ...round, shape: "tube", wide: undefined })).toBe("fillet weld also needs wide (mm across the tube or bar)");
    expect(no("weld", { ...round, wide: undefined })).toMatch(/also needs wide/);
    // 60 × 40 can't be a tube. It's Shigley's table 9-2 again: d²(3b + d)/6 = 108,000 mm³.
    near(weld({ mat: "steel", leg: 5, shape: "round", long: 60, wide: 40, load: 1 }).n.i, 108000, "tilt figure");
    expect(run("weld", { ...round, long: 60 }).says).toMatch(/60 × 40 mm bar/);
    // Pushed off to one side, the straight part and the turning add up at the side of the tube: 1,000/(pi × 40 t) + 250,000 × 20/(2 pi × 20³ t) = 38 MPa.
    holds("weld", { ...round, shape: "tube", load: 1000, way: "side" }, 94 / 37.99);
  });
  it("can't be asked about without how far off the load is (A4)", () => {
    const { arm: _, ...none } = { ...bracket, load: 3000 };
    expect(no("weld", none)).toMatch(/^fillet weld also needs arm \(mm from the weld to where the load acts, 0 if/);
    // A name it hasn't got is sent back before anything's worked out.
    expect(no("weld", { ...none, distance: 250 })).toMatch(/has no input called distance/);
    fails("weld", { ...none, arm: 250 }, MAY / line(1200, 120, 3000, 250));
    fails("weld", { ...none, arm: "250 mm" }, 0.425);
    holds("weld", { ...none, arm: 0 }, MAY / (3000 / (120 * THIN * 4)));
    expect(no("weld", { ...none, arm: -5 })).toMatch(/arm can't be -5/);
    expect(work("weld", { mat: "steel", leg: 4, long: 60, load: 800, arm: 250, shape: "one" }).ok).toBe(false);
  });
  it("won't be laid on metal that cracks beside it (A16, W12)", () => {
    for (const mat of ["al7075", "springsteel", "spring steel", "pianowire", "piano wire", "titanium", "brass", "bronze", "copper", "tinplate", "galv"]) expect(fails("weld", { ...bracket, mat }, 0).says, mat).toMatch(/can't be welded like this\. Use bolts or glue\./);
    for (const mat of ["steel", "boxsteel", "stainless", "stainless316", "al", "al5083", "extrusion"]) expect(holds("weld", { ...bracket, mat, load: 400 }).says, mat).toMatch(/It would carry/);
  });
  it("asks when it isn't told plainly whether the load comes and goes (W7)", () => {
    const i = { ...bracket, load: 2000, arm: 100 };
    expect(no("weld", { ...i, repeats: "not steady" })).toMatch(/repeats can't be not steady/);
    fails("weld", { ...i, repeats: "on and off" }, 0.77);
    fails("weld", { ...i, repeats: "both ways" }, 0.517);
    holds("weld", i, MAY / line(1200, 120, 2000, 100));
    // Between the two, only one that swings right over is too much, and it says so.
    expect(run("weld", i).says).toMatch(/\(repeats: on and off\) it isn't enough/);
    const less = { ...i, load: 1400 };
    expect(holds("weld", less).says).toMatch(/swings right over \(repeats: both ways\) it isn't enough/);
    holds("weld", { ...less, repeats: "on and off" });
    fails("weld", { ...less, repeats: "both ways" });
  });
  it("says what shape it was taken for", () => {
    const bare = { mat: "steel", leg: 4, long: 60, wide: 8, load: 900, arm: 0 };
    expect(holds("weld", bare).says).toMatch(/taken as two 60 mm welds/);
    expect(run("weld", { ...bare, arm: 20 }).says).toMatch(/the two 60 mm welds level/);
    expect(run("weld", { ...bare, long: 8, shape: "tube" }).says).toMatch(/round an 8 mm tube/);
    expect(run("weld", { ...bare, long: 80, shape: "box" }).says).toMatch(/round an 80 × 8 mm bar/);
  });
  it("takes the harder way for the load to push when nobody says", () => {
    const { way: _, ...unsaid } = bracket,
      r = holds("weld", unsaid, 1.594);
    expect(r.says).toMatch(/hanging out from the wall/);
    expect(holds("weld", { ...bracket, way: "side" }).margin).toBeGreaterThan(r.margin);
    // Two 60 mm lines, 40 apart: J = 2(60³/12 + 60 × 20²) = 84,000 mm³. The end is 30 up and 20 across.
    const t = THIN * 4,
      side = Math.hypot((200000 * 30) / (84000 * t), 800 / (120 * t) + (200000 * 20) / (84000 * t));
    holds("weld", { ...bracket, way: "side", lies: "upright" }, MAY / side);
  });
});

// ---- bolts loaded sideways ----
/** The push on the hardest-working bolt, N: its share, and its share of the turning by how far out it is. Shigley, section 8-12. */
const most = (spots: [number, number][], load: number, arm: number) => {
  const J = spots.reduce((a, [x, y]) => a + x * x + y * y, 0),
    M = load * arm;
  return Math.max(...spots.map(([x, y]) => Math.hypot((M * y) / J, load / spots.length + (M * x) / J)));
};
const four = (a: number, b: number): [number, number][] => [
  [-a / 2, -b / 2],
  [a / 2, -b / 2],
  [-a / 2, b / 2],
  [a / 2, b / 2],
];
describe("bolts loaded sideways", () => {
  const plate = { size: 5, count: 4, across: 60, up: 40, load: 300, arm: 150, mat: "petg", thick: 6 },
    off = { steady: false };
  it("tear out through the plastic that's left, not from the middle of the hole (A31)", () => {
    // 376.7 N on the worst bolt. A 5 mm hole with its middle 6 mm from the edge leaves 3.5 mm: 376.7 / (2 × 6 × 3.5) = 8.97 MPa of 7. AISC counts the clear distance too, J3.10, and Eurocode 3's e1 runs from the hole's middle.
    const worst = most(four(60, 40), 300, 150);
    near(worst, 376.7, "worst bolt", 0.001);
    const r = fails("boltgroup", { ...plate, edge: 6, ...off }, 7 / (worst / (2 * 6 * 3.5)));
    near(r.margin, 0.78, "what the reporter worked out");
    expect(r.says).toMatch(/3\.5 mm of plate/);
    fails("boltgroup", { ...plate, edge: 6 }, (0.5 * 3.4) / (worst / 42));
    holds("boltgroup", { ...plate, edge: 7.5, ...off }, 7 / (worst / 60));
    expect(no("boltgroup", { ...plate, edge: 2.5 })).toMatch(/breaks out through the edge/);
    expect(no("boltgroup", { ...plate, edge: 2 })).toMatch(/breaks out through the edge/);
    // Left out, it says how far the edge has to be: 2.5 mm of hole and 376.7 / (2 × 6 × 7) = 4.5 of plastic.
    expect(holds("boltgroup", { ...plate, ...off }).says).toMatch(/middle of each hole at least 7 mm from the edge/);
    expect(METHODS.find((m) => m.id === "boltgroup")!.may.edge).toMatch(/middle of the outer holes/);
  });
  it("sink into plastic that never gets a rest (A2)", () => {
    // 500 N each on 5 × 5 mm of hole is 20 MPa. PLA may have half as much again as 16 for a load that comes off, and as 1.3 for one that stays: the library's own figures.
    const pla = { size: 5, count: 2, across: 60, up: 0, load: 1000, arm: 0, mat: "pla", thick: 5, edge: 12 },
      r = fails("boltgroup", pla, (1.5 * 1.3) / 20);
    expect(r.says).toMatch(/load that stays on/);
    expect(r.says).toMatch(/If it comes off again \(steady: no\), it holds\./);
    holds("boltgroup", { ...pla, steady: "no" }, 1.2);
    holds("boltgroup", { ...pla, mat: "steel" });
    expect(run("boltgroup", { ...pla, mat: "steel", steady: true }).margin).toBe(run("boltgroup", { ...pla, mat: "steel" }).margin);
    holds("boltgroup", { ...pla, load: 95 }, 1.95 / (47.5 / 25));
  });
  it("need the load's distance, and how many there are and where (A4, A13, W29)", () => {
    const { arm: _, count: __, ...bare } = { ...plate, load: 1000 };
    expect(no("boltgroup", bare)).toMatch(/also needs .*count \(how many bolts\).*arm \(mm from the middle of the bolts/);
    // The offset is read as the arm now, so only the count is missing.
    expect(no("boltgroup", { ...bare, offset: 150 })).toMatch(/also needs count \(how many bolts\)$/);
    fails("boltgroup", { ...plate, load: 1000, ...off }, 21 / (most(four(60, 40), 1000, 150) / 30));
    holds("boltgroup", { ...plate, load: 1000, arm: 0, ...off }, 21 / (250 / 30));
    for (const arm of [100, 150]) expect(no("boltgroup", { size: 5, count: 1, load: 300, arm, mat: "petg", thick: 6 })).toMatch(/^one bolt can't stop a plate turning/);
    holds("boltgroup", { size: 5, count: 1, load: 100, arm: 0, mat: "petg", thick: 6 });
    const open = { size: 5, load: 300, arm: 150, mat: "petg", thick: 6 };
    expect(no("boltgroup", open)).toMatch(/needs count/);
    expect(no("boltgroup", { ...open, count: 2 })).toMatch(/also needs across .* or up/);
    expect(no("boltgroup", { ...open, count: 4, across: 60 })).toMatch(/also needs up /);
    expect(no("boltgroup", { ...open, count: 4 })).toMatch(/also needs across .* and up /);
    fails("boltgroup", { ...open, count: 2, across: 30, ...off }, 21 / (1650 / 30));
    fails("boltgroup", { ...open, count: 4, across: 20, up: 20, ...off }, 21 / (most(four(20, 20), 300, 150) / 30));
    // In one spot, or on top of each other, they're no better than one.
    expect(no("boltgroup", { ...open, count: 4, across: 0, up: 0 })).toMatch(/can't stop a plate turning/);
    expect(no("boltgroup", { ...open, count: 2, across: 3 })).toMatch(/overlap/);
    expect(run("boltgroup", { ...open, count: 10000, across: 60, up: 40 }).ok).toBe(true);
    expect(() => boltGroup({ size: 5, at: [[0, 0]], load: 300, arm: 100, mat: "steel", thick: 6 })).toThrow(/can't stop a plate turning/);
  });
  it("in a row are in a row", () => {
    // Three 60 apart: 300/3 + 45,000 × 60 / (2 × 60²) = 475 N at the end.
    const row = { ...plate, count: 3, across: 60, up: 0 };
    near(run("boltgroup", row).n.worst, 475, "end bolt");
    near(run("boltgroup", { ...row, across: 0, up: 60 }).n.worst, Math.hypot(375, 100), "end bolt of a column");
    near(
      run("boltgroup", row).n.worst,
      boltGroup({
        size: 5,
        at: [
          [-60, 0],
          [0, 0],
          [60, 0],
        ],
        load: 300,
        arm: 150,
        mat: "petg",
        thick: 6,
      }).n.worst,
      "spot by spot",
      1e-9,
    );
  });
  it("say what's taken for granted when the harder thing would fail (W9)", () => {
    const flat = { ...plate, load: 100 };
    expect(holds("boltgroup", flat, (1.5 * 3.4) / (most(four(60, 40), 100, 150) / 30)).says).toMatch(/pulls the layers apart \(way: across\) it isn't enough\./);
    fails("boltgroup", { ...flat, way: "across" }, (0.25 * 3.4) / (most(four(60, 40), 100, 150) / 90));
    expect(run("boltgroup", flat).says).toMatch(/Print it solid round the holes/);
    expect(run("boltgroup", flat).says).toMatch(/Kept at 40 °C \(temp: 40\) it isn't enough/);
    fails("boltgroup", { ...flat, temp: 40 }); /* Wood gets tired of a load too, and only a load on plastic is taken as one that stays. */
    const mdf = { size: 5, count: 2, load: 107, arm: 0, mat: "mdf", thick: 3.4, across: 90, up: 66, edge: 16 };
    expect(holds("boltgroup", mdf).says).toMatch(/never does \(steady: yes\) it isn't enough/);
    fails("boltgroup", { ...mdf, steady: true });
    // M10 in 20 mm steel: 60 kN on four is 15 kN each over 52.3 mm² of core, 287 MPa. Class 8.8 may have 0.577 × 640 / 1.5 = 246 and 4.6 only 92.
    const thick = { size: 10, count: 4, across: 60, up: 60, arm: 0, mat: "steel", thick: 20, edge: 40 };
    expect(holds("boltgroup", { ...thick, load: 30000 }, (0.577 * 640) / 1.5 / (7500 / 52.3)).says).toMatch(/unmarked ones \(grade: 4\.6\) it isn't enough/);
    fails("boltgroup", { ...thick, load: 30000, grade: "4.6" }, (0.577 * 240) / 1.5 / (7500 / 52.3));
  });
});

// ---- one bolt ----
describe("a bolted joint", () => {
  const face = (d: number, head: number) => (PI / 4) * (head * head - (1.1 * d) ** 2);
  it("goes on sinking into plastic while it's pulled (A2)", () => {
    // An M6 head covers pi/4 (9² - 6.6²) = 29.4 mm². 500 N on it is 17 MPa. PLA takes 34.2 there for a while, and 1.3/16 of that for good: 2.78.
    const i = { size: 6, mat: "pla", grip: 20, pull: 500 },
      r = fails("bolt", i, (0.9 * 38 * 1.3) / 16 / (500 / face(6, 9)));
    near(r.margin, 0.163, "by hand");
    expect(r.says).toMatch(/for good/);
    expect(r.says).toMatch(/\(steady: no\), it holds/);
    expect(
      r.fixes!.some((f) => f.margin >= 1),
      JSON.stringify(r.fixes),
    ).toBe(true);
    holds("bolt", { ...i, steady: false }, 1 / 0.9);
    holds("bolt", { ...i, pull: 75 }, 2.779 / (75 / face(6, 9)));
    holds("bolt", { ...i, mat: "steel" });
    // The weaker side counts, whichever it is.
    fails("bolt", { ...i, mat: "steel", grip: 14, mat2: "pla", grip2: 6, pull: 100 }, 2.779 / (100 / face(6, 9)));
    holds("bolt", { ...i, mat: "steel", grip: 14, mat2: "al", grip2: 6, pull: 100 });
  });
  it("pulls its head through what's too thin", () => {
    // Eurocode 3, part 1-8, table 3.4: a head goes through a plate round its own edge. 150 N round 7.5 mm of head and 1.5 mm of PETG is 4.24 MPa, and it may have half of 3.4 there for good.
    const i = { size: 5, mat: "petg", grip: 1.5, mat2: "steel", grip2: 3, pull: 150 },
      round = (N: number, head: number, thick: number) => N / (PI * head * thick);
    expect(fails("bolt", i, 1.7 / round(150, 7.5, 1.5)).says).toMatch(/pull through.*It takes 4 mm of it, or a wider washer/);
    fails("bolt", { ...i, mat: "steel", grip: 3, mat2: "petg", grip2: 1.5 }, 0.4006);
    holds("bolt", { ...i, grip: 4 }, 1.7 / round(150, 7.5, 4));
    // Of two parts of the same stuff one is half the grip or less, whatever the other is. It says how thick each has to be.
    fails("bolt", { size: 5, mat: "petg", grip: 7, pull: 150 }, 1.7 / round(150, 7.5, 3.5));
    expect(holds("bolt", { size: 5, mat: "petg", grip: 8, pull: 150 }, 1.7 / round(150, 7.5, 4)).says).toMatch(/Each part has to be at least 4 mm thick/);
    expect(run("bolt", { size: 5, mat: "petg", grip: 12, pull: 150 }).says).toMatch(/\(way: across\) it isn't enough/);
    fails("bolt", { size: 5, mat: "petg", grip: 12, pull: 150, way: "across" }, 0.85 / round(150, 7.5, 6));
    // An 18 mm washer keeps an M6 head from sinking into PLA under 500 N, and then 10 mm of it is too thin.
    const pla = { size: 6, mat: "pla", pull: 500, head: 18 };
    fails("bolt", { ...pla, grip: 20 }, 0.65 / round(500, 18, 10));
    holds("bolt", { ...pla, grip: 30 }, 0.65 / round(500, 18, 15));
    holds("bolt", { size: 6, mat: "steel", grip: 3, pull: 2500 });
  });
  /** What a bolt and the parts under it do for each millimetre they're squeezed, N, one after the other: Shigley, eq. 8-17 and 8-22, for two parts alike. */
  const gives = (d: number, At: number, pitch: number, grip: number, e: number) => {
    const Ad = (PI / 4) * d * d,
      plain = Math.max(0, grip + 0.8 * d + 2 * pitch - (2 * d + 6)),
      kb = (Ad * At * 207000) / (Ad * (grip - plain) + At * plain),
      km = (0.5774 * PI * e * d) / (2 * Math.log((5 * (0.5774 * grip + 0.5 * d)) / (0.5774 * grip + 2.5 * d)));
    return 1 / (1 / kb + 1 / km);
  };
  it("is squeezed harder as aluminium warms round it", () => {
    // 5 N·m squeezes an M6 with 4,167 N. At 100 °C 12 mm of aluminium grows 11.4 millionths a degree more than the bolt, 0.0107 mm, and that adds 2,147 N. The head then has 215 MPa, and warm aluminium keeps 0.8 of its 252.
    const i = { size: 6, mat: "al", grip: 12, torque: 5 },
      more = 12 * 11.4e-6 * 78 * gives(6, 20.12, 1, 12, 70000);
    near(more, 2147, "by hand");
    holds("bolt", i, 252 / (4167 / face(6, 9)));
    const r = fails("bolt", { ...i, temp: 100 }, (0.8 * 252) / ((4167 + more) / face(6, 9)));
    expect(r.says).toMatch(/215 MPa at 100 °C/);
    expect(r.sums!.flat().join(" ")).toMatch(/goes up by 2,150 N, because the parts grow more/);
    // Left to pick, it does it up less, so that it still holds when it's hot.
    const own = holds("bolt", { size: 6, mat: "al", grip: 12, pull: 1500, temp: 100 });
    expect(own.n.torque).toBeLessThan(run("bolt", { size: 6, mat: "al", grip: 12, pull: 1500 }).n.torque);
  });
  it("works loose when the bolt grows more, or plastic shrinks more", () => {
    // Stainless grows 16 and mild steel 12. Over 228 °C and 40 mm that's 0.036 mm, and 4,200 N of the squeeze.
    const hot = { size: 6, mat: "steel", grip: 40, pull: 3000, temp: 250 };
    near(40 * 4e-6 * 228 * gives(6, 20.12, 1, 40, 210000), 4200, "by hand");
    const r = fails("bolt", { ...hot, grade: "A2-70" }, 0);
    expect(r.says).toMatch(/once the bolt has grown at 250 °C/);
    expect(r.fixes!.some((f) => f.change.grade === "8.8" && f.margin >= 1)).toBe(true);
    holds("bolt", { ...hot, grade: "8.8" });
    holds("bolt", { ...hot, grade: "A2-70", temp: 20 });
    // PETG grows 70. In a hard frost 12 mm of it shrinks 0.029 mm more than the bolt, which is 261 N, and after a year there's only 199 left.
    const petg = usual("bolt"),
      cold = (c: number) => 12 * 58e-6 * (22 - c) * gives(5, 14.18, 0.8, 12, 1810),
      kept = run("bolt", petg).n.left;
    near(cold(-20), 261, "by hand");
    expect(fails("bolt", { ...petg, temp: -20 }, 0).says).toMatch(/relaxed for a year and the parts have shrunk at -20 °C/);
    near(run("bolt", { ...petg, temp: 0 }).n.left, kept - cold(0), "what's left at 0 °C");
    holds("bolt", { ...petg, temp: 0 });
    const says = holds("bolt", petg).says;
    expect(says).toMatch(/hard frost \(temp: -20\) it isn't enough/);
    expect(says).toMatch(/Kept at 40 °C \(temp: 40\) it isn't enough/);
    fails("bolt", { ...petg, temp: 40 });
    expect(run("bolt", { ...petg, temp: 22 }).says).not.toMatch(/temp:/);
    expect(run("bolt", { size: 6, mat: "steel", grip: 12, pull: 3000 }).says).not.toMatch(/temp:/);
  });
  it("isn't made for a fire or a freezer full of dry ice", () => {
    // ISO 898-1 has class 8.8 giving at 480 MPa where it was 640 once it's at 300 °C, and has no figures past that. ISO 3506-1 has stainless down to 0.7 at 400.
    const four10 = { size: 10, count: 4, across: 60, up: 60, arm: 0, mat: "stainless", thick: 20, edge: 40, load: 30000 };
    holds("boltgroup", { ...four10, temp: 300 }, (0.577 * 480) / 1.5 / (7500 / 52.3));
    fails("boltgroup", { ...four10, temp: 300, load: 40000 }, (0.577 * 480) / 1.5 / (10000 / 52.3));
    fails("boltgroup", { ...four10, temp: 300, grade: "4.6" }, (0.577 * 240 * 195) / 300 / 1.5 / (7500 / 52.3));
    holds("boltgroup", { ...four10, temp: 400, grade: "A2-70", load: 20000 }, (0.577 * 450 * 0.7) / 1.5 / (5000 / 52.3));
    fails("boltgroup", { ...four10, temp: 401, grade: "A2-70", load: 1 }, 0);
    for (const temp of [301, 600, -51])
      for (const [id, i] of [
        ["boltgroup", { ...four10, load: 20000 }],
        ["bolt", { size: 6, mat: "stainless", grip: 12, pull: 1000 }],
        ["thread", { size: 5, into: "tapped", mat: "stainless", deep: 20, pull: 500 }],
      ] as const) {
        const r = fails(id, { ...i, temp }, 0);
        expect(r.says, id).toMatch(/isn't made for .* °C\. Steel ones are for -50 to 300 °C/);
        if (temp !== 600)
          expect(
            r.fixes!.some((f) => f.change.grade === "A2-70" && f.margin >= 1),
            `${id} at ${temp}`,
          ).toBe(true);
      }
    // M5: 14.18 mm² × 580 × 0.75 / 1.25 = 4,935 N.
    const m5 = { size: 5, into: "tapped", mat: "steel", deep: 30, temp: 300 };
    holds("thread", { ...m5, pull: 4900 }, 4935 / 4900);
    fails("thread", { ...m5, pull: 5000 }, 4935 / 5000);
    holds("thread", { ...m5, temp: -50, pull: 5000 });
  });
  it("asks how thick the second thing is, and what it is (W27)", () => {
    const i = { size: 6, mat: "steel", grip: 12, pull: 5000 };
    expect(no("bolt", { ...i, mat2: "pla" })).toBe("bolted joint also needs grip2 (mm of the second material)");
    expect(no("bolt", { ...i, mat2: "pla", grip2: 0 })).toMatch(/also needs grip2/);
    expect(no("bolt", { ...i, grip2: 6 })).toMatch(/also needs mat2/);
    fails("bolt", { ...i, mat2: "pla", grip2: 6, steady: false }, 0.068);
    holds("bolt", i);
  });
  it("says that it's too close when it's too close (AW3)", () => {
    const i = { size: 6, mat: "steel", grip: 20, pull: 4000, grade: 4.6 },
      r = fails("bolt", i, 0.79);
    expect(r.says).toMatch(/only just stays shut/);
    expect(r.says).toMatch(/5,200/);
    expect(r.says).not.toMatch(/joint stays shut/);
    expect(run("bolt", { ...i, pull: 5000 }).says).toMatch(/opens up/);
    // 1.3 times 3,161 is the 4,110 it takes to part it.
    holds("bolt", { ...i, pull: 3150 });
    fails("bolt", { ...i, pull: 3180 });
  });
  it("won't take a bolt that isn't marked for a strong one (W7, W9)", () => {
    const i = { size: 6, mat: "steel", grip: 12, pull: 5000 };
    // One with no mark on it is taken as the weakest that's sold, 4.6.
    for (const grade of ["not marked", "4.6"]) fails("bolt", { ...i, grade }, 0.655);
    expect(holds("bolt", i).says).toMatch(/unmarked ones \(grade: 4\.6\) it isn't enough/);
    expect(run("bolt", { ...i, grade: "8.8" }).says).not.toMatch(/unmarked/);
  });
  it("says when it was given nothing to hold (W1)", () => {
    const i = { size: 6, mat: "petg", grip: 12 };
    expect(run("bolt", i).says).toMatch(/No pull or sideways push was given/);
    // Shear and tension are read as side and pull now, and say what they were taken as.
    fails("bolt", { ...i, side: 800, pull: 1500 });
    const other = run("bolt", { ...i, shear: 800, tension: 1500 });
    expect(other.ok).toBe(false);
    expect(other.says).toMatch(/I took "shear" as side .* and "tension" as pull/);
    expect(run("bolt", { ...i, side: 5 }).says).not.toMatch(/No pull/);
    expect(no("bolt", { ...i, side: -20000 })).toMatch(/side can't be -20000/);
  });
});

// ---- screws and inserts ----
describe("a screw pulling out", () => {
  /** Shear round an insert at six tenths of its area, N: MPa it breaks at, mm across its hole, mm deep. */
  const grips = (uts: number, hole: number, deep: number) => 0.6 * PI * hole * deep * 0.577 * uts;
  it("lets go of plastic that's always pulled (A2, W6)", () => {
    // 2,283 N at once. After ten years PLA holds a twentieth of that in tests, and half of it is the most to use.
    const i = { size: 5, into: "insert", mat: "pla", deep: 8, pull: 900 },
      once = grips(41, 6.4, 8);
    near(once, 2283, "by hand");
    const r = fails("thread", i, (once * 0.0503) / 2 / 900);
    expect(r.says).toMatch(/stays on for ten years/);
    expect(r.says).toMatch(/\(steady: no\), it holds/);
    holds("thread", { ...i, steady: "no" }, once / 2 / 900);
    holds("thread", { ...i, pull: 55 }, 57.4 / 55);
    fails("thread", { ...i, pull: 93 }); /* The reporter's 93 N came from 1.3/16. The Bench's ten-year tests are the lower. */
    expect(run("thread", { ...i, steady: "never lets up" }).margin).toBe(r.margin);
    const m3 = { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 200 },
      good = (grips(40, 4, 5.7) * 3.4) / 14 / 2;
    near(good, 120.4, "by hand");
    fails("thread", m3, good / 200);
    holds("thread", { ...m3, pull: 100 }, good / 100);
    fails("thread", { ...m3, steady: "never lets up" }, good / 200);
    expect(no("thread", { ...m3, pull: -20000 })).toMatch(/pull can't be -20000/);
  });
  it("says which way the layers were taken to lie (A30, W9)", () => {
    const i = { size: 5, into: "insert", mat: "petg", deep: 8, pull: 900, steady: false },
      once = grips(40, 6.4, 8);
    expect(holds("thread", i, once / 2 / 900).says).toMatch(/pulls the layers apart \(way: across\) it isn't enough\./);
    fails("thread", { ...i, way: "across" }, once / 4 / 900);
    expect(run("thread", { ...i, way: "along" }).says).not.toMatch(/layers apart/);
    fails("thread", { ...i, steady: undefined }, (once * 3.4) / 14 / 2 / 900);
    expect(run("thread", i).says).toMatch(/Print it solid round the hole/);
    // Kept warm, plastic lets go far sooner, and wood does under a load that stays.
    const pla = { size: 5, into: "insert", mat: "pla", deep: 8, pull: 50 };
    expect(holds("thread", pla).says).toMatch(/Kept at 40 °C \(temp: 40\) it isn't enough/);
    fails("thread", { ...pla, temp: 40 });
    const ply = { size: 2.5, into: "self", mat: "ply", deep: 20.2, pull: 206 };
    expect(holds("thread", ply).says).toMatch(/never does \(steady: yes\) it isn't enough/);
    fails("thread", { ...ply, steady: true });
  });
  it("talks about wood when it's in wood (AW5)", () => {
    const i = { size: 5, into: "insert", mat: "pine", deep: 8, pull: 300 },
      r = fails("thread", i, 0.55);
    expect(r.limits).toMatch(/solid wood round it/);
    expect(r.limits).not.toMatch(/plastic/);
    expect(run("thread", { ...i, mat: "petg" }).limits).toMatch(/solid plastic round it/);
  });
  it("counts no more of an insert than there is", () => {
    // Tappex's M3 is 5.7 mm long, however deep its hole.
    const i = { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 100 };
    expect(holds("thread", { ...i, deep: 20 }, run("thread", i).margin).says).toMatch(/insert is about 5\.7 mm long/);
    expect(run("thread", { ...i, deep: 4 }).margin).toBeLessThan(run("thread", i).margin);
    for (const f of fails("thread", { ...i, pull: 140 }).fixes!) expect(f.says).not.toMatch(/deep/);
    expect(thread({ size: 5, into: "tapped", mat: "al", deep: 20, pull: 10 }).says).not.toMatch(/insert/);
  });
  it("says which end of the wood a screw goes into, and which bolt it took", () => {
    expect(holds("thread", { size: 5, into: "self", mat: "pine", deep: 30, pull: 300 }).says).toMatch(/side of the grain/); /* M5: 14.2 mm² × 580 / 1.25 = 6,580 N, and 2,550 for class 4.6. */
    expect(holds("thread", { size: 5, into: "tapped", mat: "steel", deep: 10, pull: 3000 }).says).toMatch(/unmarked ones \(grade: 4\.6\) it isn't enough/);
  });
});

// ---- keys ----
describe("a key", () => {
  it("does no more past one and a half shaft diameters (A22, W37)", () => {
    // 300 N·m on a 20 mm shaft is 30,000 N. Only 30 mm of a 6 × 6 key takes it: 30,000 / (3 × 30) = 333 MPa, and S235 may have 117.5.
    const long = { d: 20, torque: 300, long: 200 },
      r = fails("key", long, 117.5 / 333.3);
    fails("key", { ...long, long: 30 }, r.margin);
    fails("key", { ...long, long: 20 }, 117.5 / 500);
    expect(r.says).toMatch(/30 mm of the key/);
    for (const f of [...r.fixes!, ...run("key", { ...long, long: 30 }).fixes!]) expect(f.says).not.toMatch(/long\./);
    // 5,000 N on 18 of its 200 mm: 5,000 / (2 × 18) = 139 MPa. Two keys carry one and a half times as much: DIN 6892 counts each as three quarters.
    const al = { d: 12, torque: 30, long: 200, hub: "al" },
      s = fails("key", al, 117.5 / (5000 / 36));
    near(s.margin, 0.846, "what the reporter worked out");
    fails("key", { ...al, long: 18 }, 0.846);
    holds("key", { ...al, keys: 2 }, 1.5 * 0.846);
    expect(s.fixes!.find((f) => f.change.keys === 2)?.margin).toBeGreaterThanOrEqual(1);
    expect(no("key", { ...al, keys: 3 })).toMatch(/keys can't be 3/);
    expect(no("key", { ...al, torque: -30 })).toMatch(/torque can't be -30/);
    // A short one still gets longer, and never past what counts.
    const short = fails("key", { d: 12, torque: 20, long: 12, hub: "al" }, 117.5 / (3333.3 / 24)),
      more = short.fixes!.find((f) => f.change.long)!;
    expect(more.margin).toBeGreaterThanOrEqual(1);
    expect(more.change.long).toBeLessThanOrEqual(18);
    near(run("key", usual("key")).margin, 117.5 / (1666.7 / 36), "18 of its 20 mm");
  });
  it("sinks into a plastic wheel that's always driven", () => {
    // 1 N·m on 10 mm is 200 N, over 12 mm of a 3 × 3 key: 11.1 MPa. PETG may have 14, or 3.4 for good.
    const i = { d: 10, torque: 1, long: 12, hub: "petg" };
    expect(fails("key", i, 3.4 / (200 / 18)).says).toMatch(/\(steady: no\), it holds/);
    expect(holds("key", { ...i, steady: false }, 14 / (200 / 18)).says).toMatch(/Print it solid/);
    holds("key", { ...i, torque: 0.3 }, 3.4 / (60 / 18));
    // In a wooden wheel it squashes the grain sideways, which takes what a bolt's head may press with.
    fails("key", { d: 12, torque: 5, long: 18, hub: "pine" }, 4 / (833.3 / 36));
    holds("key", { d: 12, torque: 0.8, long: 18, hub: "pine" }, 4 / (133.3 / 36));
    expect(holds("key", { d: 12, torque: 3, long: 18 }).says).toMatch(/printed one \(mat: petg\) it isn't enough.*printed one \(hub: petg\) it isn't enough.*printed one \(shaft: petg\) it isn't enough/); /* Warm, it has 0.65 of the 3.4 left. */
    const warm = { d: 12, torque: 0.6, long: 18, hub: "petg" };
    expect(holds("key", warm, 3.4 / (100 / 36)).says).toMatch(/Kept at 40 °C \(temp: 40\) it isn't enough/);
    fails("key", { ...warm, temp: 40 }, (0.65 * 3.4) / (100 / 36), 0.02); /* The shaft has a slot in it as well. */
    expect(fails("key", { d: 12, torque: 3, long: 18, hub: "al", shaft: "petg" }, 3.4 / (500 / 36)).fixes!.some((f) => f.change.shaft && f.margin >= 1)).toBe(true);
    expect(key({ d: 12, torque: 3, long: 18, keys: 2 }).margin).toBeCloseTo(1.5 * key({ d: 12, torque: 3, long: 18 }).margin, 9);
  });
});

// ---- press fits ----
/** Squeeze between a ring and a shaft, MPa: Lamé's two rings, for a millimetre of bite. Shigley, eq. 3-56. How stiff the metals are is Eurocode 3's and Eurocode 9's. */
const lame = (d: number, out: number, hole: number, ring: [number, number], pin: [number, number]) => 1 / ((d / ring[0]) * ((out ** 2 + d * d) / (out ** 2 - d * d) + ring[1]) + (d / pin[0]) * ((d * d + hole ** 2) / (d * d - hole ** 2) - pin[1])),
  STEEL: [number, number] = [210000, 0.3],
  AL: [number, number] = [70000, 0.3];
describe("a press fit", () => {
  it("comes loose when the ring grows off the shaft (A14)", () => {
    // Aluminium grows 23.4 millionths a degree and steel 12. Over 78 °C and 50 mm that's 0.0445 mm, and it was only 0.03 tight. It's gone at 22 + 0.03 / (11.4e-6 × 50) = 75 °C.
    const i = { mat: "al", d: 50, outside: 80, long: 30, bite: 0.03, torque: 60 },
      grip = (c: number) => (0.15 * (0.03 - 11.4e-6 * 50 * (c - 22)) * lame(50, 80, 0, AL, STEEL) * PI * 50 * 30 * 25) / 1000 / 90;
    const r = fails("pressfit", { ...i, temp: 100 }, 0);
    expect(r.says).toMatch(/it's loose/);
    expect(r.says).toMatch(/0\.044 mm/);
    expect(r.says).toMatch(/lets go by 75 °C/);
    fails("pressfit", { ...i, temp: 76 }, 0);
    fails("pressfit", { ...i, temp: 74 }, grip(74), 0.15);
    fails("pressfit", { ...i, temp: 60 }, grip(60), 0.02);
    holds("pressfit", { ...i, temp: 50 }, grip(50), 0.02);
    holds("pressfit", { ...i, temp: 20 }, grip(22), 0.02);
    near(run("pressfit", { ...i, temp: 22 }).margin, run("pressfit", i).margin, "at 22 °C", 1e-9);
    expect(run("pressfit", i).sums!.flat().join(" ")).toMatch(/75 °C/);
    // The same metal grows the same, so it never loosens. A steel ring on aluminium lets go in the cold instead: 22 - 0.02 / (11.4e-6 × 50) = -13.1 °C.
    holds("pressfit", { ...i, mat: "steel", temp: 200 });
    const cold = { ...i, mat: "steel", shaft: "al", bite: 0.02, torque: 5 };
    expect(fails("pressfit", { ...cold, temp: -20 }, 0).says).toMatch(/lets go by -14 °C/);
    holds("pressfit", { ...cold, temp: 0 });
  });
  it("in plastic grips hardly at all on a hot day, and says so", () => {
    const i = usual("pressfit");
    expect(holds("pressfit", i).says).toMatch(/hot day \(temp: 40\) it isn't enough\./);
    fails("pressfit", { ...i, temp: 40 });
    fails("pressfit", { ...i, temp: 65 }, 0);
  });
  it("can crush a hollow shaft (A15)", () => {
    // 55.5 MPa of squeeze on a wall from 7.2 to 8 mm: 2 × 55.5 × 8² / (8² - 7.2²) = 585 MPa, where S235 may have 235 / 1.25.
    const i = { mat: "al", d: 8, outside: 16, long: 8, bite: 0.032, hole: 7.2, torque: 3.68 },
      p = 0.032 * lame(8, 16, 7.2, AL, STEEL),
      r = fails("pressfit", i, 188 / ((2 * p * 64) / (64 - 7.2 ** 2)));
    near(r.margin, 0.3216, "by hand");
    expect(r.says).toMatch(/wall of the shaft is squeezed to 585 MPa/);
    expect(
      r.fixes!.some((f) => f.margin >= 1),
      JSON.stringify(r.fixes),
    ).toBe(true);
    holds("pressfit", { ...i, hole: 4, bite: 0.016, torque: 2 });
    near(run("pressfit", { ...i, hole: 0, bite: 0.01, torque: 1 }).n.shaft, 0.01 * lame(8, 16, 0, AL, STEEL), "a solid one has the squeeze itself");
    expect(holds("pressfit", { ...i, hole: undefined, bite: 0.02, torque: 2 }).says).toMatch(/solid shaft, because you didn't say\. With a tube \(hole: 6\.4\) it isn't enough/);
  });
  it("splits a wooden ring along its grain (A15)", () => {
    // The ring is stretched to 5.9 MPa every way round, and somewhere that's straight across the grain. Pine may have 0.126 there.
    const i = { mat: "pine", d: 30, outside: 90, long: 30, bite: 0.023, push: 888 },
      hoop = (0.023 * lame(30, 90, 0, [9700, 0.3], STEEL) * 9000) / 7200;
    expect(fails("pressfit", i, 0.126 / hoop, 0.04).says).toMatch(/across its grain/);
    fails("pressfit", { ...i, way: "along" }, 0.126 / hoop, 0.04);
    fails("pressfit", { ...i, mat: "oak" });
    holds("pressfit", { ...i, mat: "al" });
    // Nothing runs through a sheet of MDF, so a ring cut from one is as strong every way round.
    holds("pressfit", { ...i, mat: "mdf", bite: 0.02, push: 50 });
  });
  it("relaxes when it's the shaft that's plastic", () => {
    const i = { mat: "al", shaft: "pla", d: 8, outside: 20, long: 10, bite: 0.014, push: 50 },
      r = fails("pressfit", i);
    expect(r.n.later).toBeLessThan(0.7);
    expect(r.says).toMatch(/after a year/);
    expect(holds("pressfit", { ...i, shaft: "steel" }).n.later).toBeCloseTo(1, 9);
  });
  it("has things grow as the material library says", () => {
    for (const [id, mine] of Object.entries(GROWS)) {
      const said = (MATERIALS[id as MaterialId].num.grows ?? []).filter((x) => x[1] !== "p").map((x) => x[0]),
        most = Math.max(...said);
      if (!said.length) continue;
      expect(mine, id).toBeGreaterThanOrEqual(0.95 * most);
      if (/metal/.test(MATERIALS[id as MaterialId].in)) expect(mine, id).toBeLessThanOrEqual(1.06 * most);
    }
  });
  it("is asked about when it can't be, and says when it had nothing to hold (W28)", () => {
    expect(no("pressfit", { d: 22, outside: 20, long: 7, bite: 0.05, mat: "petg" })).toMatch(/The ring has to be bigger/);
    expect(no("pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg", hole: 22 })).toMatch(/hole down the shaft has to be smaller/);
    expect(no("pressfit", { ...usual("pressfit"), push: -3000 })).toMatch(/push can't be -3000/);
    expect(holds("pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg" }).says).toMatch(/No twist or push was given/);
    expect(pressFit({ d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg", push: 10 }).says).not.toMatch(/No twist/);
  });
});

// ---- hooks ----
describe("a snap-fit hook", () => {
  const hook = { long: 15, thick: 2, wide: 8, catch: 1.2 };
  it("in acetal bends as far as its maker says (AN3)", () => {
    // 1.2 × 2 / (2/3 × 15²) = 1.6%. Celanese allows its acetal copolymer 6% in a barbed leg (Designing with Celcon, section 11.2), and DuPont its stiffest Delrin 2% over and over (General Design Principles, table 10.06).
    holds("snapfit", { ...hook, mat: "pom" }, 6 / 1.6);
    holds("snapfit", { ...hook, mat: "pom", often: "yes" }, 2 / 1.6);
    fails("snapfit", { ...hook, mat: "pom", catch: 4.8 }, 6 / 6.4);
    fails("snapfit", { ...hook, mat: "pom", catch: 1.6, often: true }, 2 / 2.1333);
    // Nobody's own figure was found for the others, so they stay where they were, and it says that they're careful.
    for (const mat of ["pp", "pc"]) expect(fails("snapfit", { ...hook, mat }, 1 / 1.6).limits, mat).toMatch(/careful stand-in/);
    holds("snapfit", { ...hook, mat: "poly" }, 4 / 1.6);
    expect(run("snapfit", { ...hook, mat: "poly" }).limits).not.toMatch(/stand-in/);
    expect(run("snapfit", { ...hook, mat: "poly" }).limits).toMatch(/in a frost plastic cracks sooner/);
  });
  it("says what's taken for granted (W9)", () => {
    const r = holds("snapfit", { ...hook, mat: "petg" }, 2.2 / 1.6);
    expect(r.says).toMatch(/pulls the layers apart \(way: across\) it isn't enough\./);
    expect(r.says).toMatch(/Opened a lot \(often: yes\) it isn't enough\./);
    fails("snapfit", { ...hook, mat: "petg", way: "across" }, 1.1 / 1.6);
    fails("snapfit", { ...hook, mat: "petg", often: true }, (0.6 * 2.2) / 1.6);
    expect(run("snapfit", { ...hook, mat: "petg", way: "along", often: false }).says).not.toMatch(/isn't enough/);
  });
});

// ---- glue ----
describe("a glued joint", () => {
  const lap = { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: 200 };
  it("doesn't hold what glue hardly sticks to (A27, W36)", () => {
    // Henkel pulled six epoxies off plain polypropylene at 0.3 to 1 MPa, off PTFE at 0.3 to 0.7 and off acetal at 1 to 2 (Design Guide for Bonding Plastics, volume 5). On 375 mm² 0.3 MPa is 112 N, and it was passed at 200.
    for (const mat of ["pp", "hdpe", "pom", "ptfe", "polypropylene", "delrin"]) for (const glue of ["epoxy", "tough epoxy", "superglue", "acrylic", "polyurethane"]) expect(fails("glue", { ...lap, glue, mat }, 0).says, mat).toMatch(/^Glue hardly sticks to .*\. .*[Ss]crews/);
    fails("glue", { ...lap, mat2: "pp" }, 0);
    fails("glue", { ...lap, mat: "hdpe", pull: 1 }, 0);
    fails("glue", { ...lap, mat: "silicone", pull: 1 }, 0);
    // Hot glue is the one that's made for the first two: 1.7 and 2.1 MPa on polypropylene, and 0.3 at the least on polythene.
    for (const mat of ["pp", "hdpe"]) {
      fails("glue", { ...lap, glue: "hot glue", mat });
      const r = holds("glue", { ...lap, glue: "hot glue", mat, pull: 10 });
      expect(r.n.may, mat).toBeLessThanOrEqual(0.3 / 4);
    }
    fails("glue", { ...lap, glue: "hot glue", mat: "pom", pull: 10 }, 0);
    // White glue dries into wood and paper, and never between two sheets of metal or plastic.
    for (const mat of ["steel", "petg"]) expect(fails("glue", { ...lap, glue: "pva", mat, pull: 20 }, 0).says).toMatch(/wood/);
    holds("glue", { ...lap, glue: "pva", mat: "pine", pull: 50 });
    for (const mat of ["abs", "poly", "acrylic", "al", "steel", "pine"]) holds("glue", { ...lap, mat, pull: 80 });
    // Threadlocker sets where there's metal and no air, and its maker says that it can crack plastic.
    fails("glue", { ...lap, glue: "threadlocker", pull: 20 }, 0);
    holds("glue", { ...lap, glue: "threadlocker", mat: "steel", pull: 80 });
  });
  it("is plastic itself, so a load on it stays, whatever it joins (W6, W9)", () => {
    const petg = holds("glue", lap);
    expect(petg.says).toMatch(/Both parts are taken as alike\./);
    const light = { ...lap, pull: 100 };
    expect(holds("glue", { ...light, mat2: "al" }).says).toMatch(/taken as just as thick/);
    expect(holds("glue", { ...light, thick2: 4 }).says).toMatch(/taken as the same stuff/);
    expect(holds("glue", { ...light, mat2: "al", thick2: 4 }).says).not.toMatch(/Both parts/);
    expect(petg.limits).toMatch(/hot glue first/);
    expect(petg.says).toMatch(/peeled, glue holds next to nothing/);
    expect(petg.sums!.flat().join(" ")).toMatch(/a quarter of that/);
    expect(run("glue", { ...lap, steady: "never lets up" }).margin).toBe(petg.margin);
    fails("glue", { ...lap, pull: 250, steady: "never lets up" });
    near(run("glue", { ...lap, steady: false }).margin, (petg.margin * 4) / 3, "a third where it was a quarter", 1e-6);
    // Two strips of steel: between a quarter and a third of what it lets go at, only a load that comes off again will do.
    const steel = { ...lap, mat: "steel", thick: 3 },
      may = run("glue", { ...steel, steady: true }).n.holds / 4;
    holds("glue", { ...steel, pull: 0.99 * may });
    expect(fails("glue", { ...steel, pull: 1.2 * may }).says).toMatch(/If it comes off again \(steady: no\), it holds\./);
    expect(holds("glue", { ...steel, pull: 1.2 * may, steady: "no" }).says).not.toMatch(/comes off/);
    expect(fails("glue", { ...steel, pull: 2 * may }).says).not.toMatch(/comes off again/);
    expect(no("glue", { ...lap, pull: -20000 })).toMatch(/pull can't be -20000/);
    expect(holds("glue", { ...steel, pull: 1.2 * may, steady: false }).says).toMatch(/comes and goes \(repeats: yes\) it isn't enough/);
    fails("glue", { ...steel, pull: 1.2 * may, steady: false, repeats: true });
  });
  it("can drag the face off plastic that's always pulled", () => {
    // PLA may be stretched by 1.3 MPa for good, half that between its layers, and half again in shear: 0.325. The glue has 200 / 375 = 0.533.
    const pla = { ...lap, mat: "pla" };
    fails("glue", pla, 0.325 / (200 / 375));
    holds("glue", { ...pla, steady: false });
    holds("glue", { ...pla, pull: 110 }, 0.325 / (110 / 375));
  });
  it("lets tape carry what its makers do", () => {
    // 3M wants 57 cm² of VHB for every kilogram that hangs for good: 9.81 N on 5,700 mm².
    const sign = { glue: "tape", wide: 100, mat: "al", thick: 2, pull: 9.81 };
    holds("glue", { ...sign, lap: 58 }, 5800 / 5700);
    expect(fails("glue", { ...sign, lap: 50 }, 5000 / 5700).says).toMatch(/57 cm²/);
    holds("glue", { ...sign, lap: 50, steady: false });
  });
});

// ---- what can't be joined like this ----
describe("stuff that cracks, crumbles or tears, and sizes that can't be", () => {
  // The library has 42 sorts of stuff that are no metal, plastic or wood. A thread in glass came back OK with 37 times to spare, a hook of paper with 21 and a key in card with 8.
  const GLASS = ["glass", "toughglass", "porcelain", "clay", "earthenware"],
    WALL = ["concrete", "brick", "stone", "plaster", "hardplaster", "firebrick"],
    TEARS = ["card", "cardboard", "paper", "mache", "cork", "carbon", "carbontube", "grpsheet", "sheeted"]; // Wire rope was here too. A rope can't be bent or squeezed, so it's turned down before that now, as string is: benchSums.try2.
  it("holds no thread", () => {
    for (const into of ["self", "tapped", "insert", "nut"]) {
      const i = { size: 5, into, deep: 12, pull: 1 };
      for (const mat of GLASS) expect(fails("thread", { ...i, mat }, 0).says, mat).toMatch(/can't grip in .*: it cracks/);
      for (const mat of WALL) {
        const r = fails("thread", { ...i, mat }, 0);
        expect(r.says, mat).toMatch(/plug or an anchor that's made for it/);
        expect(r.fixes ?? [], mat).toEqual([]);
      }
      for (const mat of TEARS) expect(fails("thread", { ...i, mat }, 0).says, mat).toMatch(/bolt right through/);
      for (const mat of ["acrylic", "petg", "pine", "mdf", "al", "brass"]) holds("thread", { ...i, mat });
    }
  });
  it("cracks under a bolt's head, and round a bolt in a hole", () => {
    for (const mat of GLASS) {
      expect(fails("bolt", { size: 6, mat, grip: 6, pull: 10 }, 0).says, mat).toMatch(/one hard spot is enough/);
      fails("bolt", { size: 6, mat: "steel", grip: 2, mat2: mat, grip2: 6 }, 0);
      expect(fails("boltgroup", { size: 5, count: 4, across: 60, up: 40, load: 1, arm: 0, mat, thick: 6 }, 0).says, mat).toMatch(/edge of a hole cracks/);
    }
    holds("bolt", { size: 6, mat: "glass", grip: 6, mat2: "rubber", grip2: 2, pull: 10 });
    holds("bolt", { size: 6, mat: "acrylic", grip: 6, pull: 10 });
    holds("boltgroup", { size: 5, count: 4, across: 60, up: 40, load: 100, arm: 0, mat: "acrylic", thick: 6 });
  });
  it("won't be pressed on, keyed or hooked", () => {
    const ring = { d: 22, outside: 44, long: 7, bite: 0.01, push: 1 },
      wheel = { d: 12, torque: 0.1, long: 18 },
      hook = { long: 60, thick: 0.3, wide: 8, catch: 0.5 };
    for (const mat of [...GLASS, ...WALL]) {
      expect(fails("pressfit", { ...ring, mat }, 0).says, mat).toMatch(/always stretches it/);
      expect(fails("pressfit", { ...ring, mat: "steel", shaft: mat }, 0).says, mat).toMatch(/^Squeezed hard/);
    }
    for (const mat of [...GLASS, ...WALL, ...TEARS]) {
      for (const x of [{ hub: mat }, { hub: "steel", shaft: mat }, { hub: "steel", mat }]) {
        const r = fails("key", { ...wheel, ...x }, 0);
        expect(r.says, mat).toMatch(/^A key cracks, splits or tears/);
        expect(
          r.fixes!.some((f) => f.margin >= 1),
          mat,
        ).toBe(true);
      }
      if (!/^(carbon|grpsheet)$/.test(mat)) expect(fails("snapfit", { ...hook, mat }, 0).says, mat).toMatch(/bend and spring back/);
    }
    for (const mat of ["steel", "al", "petg", "oak"]) {
      holds("key", { ...wheel, hub: mat });
      holds("snapfit", { ...hook, mat });
    }
    holds("snapfit", { ...hook, mat: "carbon" });
    holds("pressfit", { ...ring, mat: "steel" });
  });
  it("asks again about a head that falls through its hole and a key as wide as its shaft", () => {
    // Under a head no wider than the hole there was less than nothing to press on, and it said OK.
    for (const head of [5, 6.5, 6.6]) for (const more of [{}, { pull: 1000 }, { torque: 5 }]) expect(no("bolt", { size: 6, mat: "steel", grip: 12, head, ...more })).toMatch(/head can't be .*the hole under it is 6\.6/);
    holds("bolt", { size: 6, mat: "steel", grip: 12, head: 7 });
    const i = { d: 12, torque: 30, long: 18 };
    for (const x of [{ wide: 20 }, { tall: 12 }, { wide: 6.1 }, { wide: 20, tall: 20 }]) expect(no("key", { ...i, ...x })).toMatch(/leaves too little of a 12 mm shaft/);
    holds("key", { ...i, wide: 6, tall: 6 });
    // Every size in DIN 6885, on the thinnest shaft it's for.
    for (const [d, wide, tall] of [
      [6.1, 2, 2],
      [8.1, 3, 3],
      [10.1, 4, 4],
      [12.1, 5, 5],
      [17.1, 6, 6],
      [22.1, 8, 7],
      [30.1, 10, 8],
      [38.1, 12, 8],
      [44.1, 14, 9],
      [50.1, 16, 10],
    ])
      near(run("key", { d, torque: 1, long: d, wide, tall }).margin, run("key", { d, torque: 1, long: d }).margin, `${d}`, 1e-9);
  });
  it("pulls a screw out of thin metal as AISI S100 has it", () => {
    // 0.85 × sheet × screw × what it breaks at (J4.4.1-1). 335 pull tests came to 1.04 of that on average (AISI RP19-1, table 4-6). It was 1.6 times that before.
    const sheet = { size: 4.8, into: "self", mat: "steel", deep: 1 },
      out = 0.85 * 1 * 4.8 * 360;
    near(out, 1469, "by hand");
    fails("thread", { ...sheet, pull: 1000 }, out / 2 / 1000);
    holds("thread", { ...sheet, pull: 700 }, out / 2 / 700);
    expect(run("thread", { ...sheet, pull: 700 }).source).toMatch(/AISI S100/);
    // A tapped hole in thin sheet is no better. Once it's as deep as the screw is wide, the whole thread counts, as it did: 10 mm² of it for every millimetre of M5.
    const m5 = { size: 5, into: "tapped", mat: "steel" };
    fails("thread", { ...m5, deep: 2, pull: 1600 }, (0.85 * 2 * 5 * 360) / 2 / 1600);
    holds("thread", { ...m5, deep: 2, pull: 1500 }, (0.85 * 2 * 5 * 360) / 2 / 1500);
    near(run("thread", { ...m5, mat: "al", deep: 5, pull: 1000 }).n.holds, 10 * 5 * 0.577 * 300, "Roymech's thread area");
    near(run("thread", { ...m5, mat: "al", deep: 3.75, pull: 1000 }).n.holds, (10 * 3.75 * 0.577 * 300 + 0.85 * 3.75 * 5 * 300) / 2, "halfway between");
    // M5 climbs 0.8 mm a turn. The sheet has to be thicker than that (Würth's handbook, 9.3.1, after DIN 7975).
    const r = fails("thread", { ...m5, mat: "al", deep: 0.5, pull: 200 }, 0.5 / 0.8);
    expect(r.says).toMatch(/less than one turn/);
    expect(r.fixes![0]).toMatchObject({ change: { deep: 0.8 } });
    holds("thread", { ...m5, mat: "al", deep: 0.8, pull: 200 });
  });
  it("jams a hook with too steep a ramp", () => {
    // Bayer's push is (rubbing + slope) / (1 - rubbing × slope). At 0.4 there's no end to it from 68.2°.
    const i = { mat: "petg", long: 15, thick: 2, wide: 8, catch: 1.2 };
    near((Math.atan(1 / 0.4) * 180) / PI, 68.2, "by hand");
    holds("snapfit", { ...i, slope: 68 });
    for (const slope of [69, 80, 90]) {
      const r = fails("snapfit", { ...i, slope });
      expect(r.says).toMatch(/jams instead of sliding in/);
      expect(r.fixes![0]).toMatchObject({ change: { slope: 45 } });
    }
    near(run("snapfit", { ...i, slope: 69 }).margin, 1 / (0.4 * Math.tan((69 * PI) / 180)), "69°");
    for (const slope of [-5, 91, 120]) expect(no("snapfit", { ...i, slope })).toMatch(/slope can't be/);
    expect(holds("snapfit", i).says).toMatch(/up a ramp of 30°/);
    expect(holds("snapfit", { ...i, slope: 30 }).says).not.toMatch(/up a ramp/);
  });
});

describe("every one of these sums", () => {
  it("lists all that it asks for, runs on its own example and says no more than it's sure of", () => {
    for (const id of ["bolt", "boltgroup", "thread", "weld", "pressfit", "key", "snapfit", "glue"]) {
      const m = SUMS.find((x) => x.id === id)!,
        r = holds(id, m.usual);
      expect(r.says, id).toMatch(/[.?]$/);
      for (const t of [r.says, r.limits ?? "", ...(r.sums ?? []).flat()]) expect(t, id).not.toMatch(/undefined|NaN|Infinity| {2}|!|—/);
      for (const k of Object.keys(m.needs)) {
        const { [k]: _, ...rest } = m.usual;
        expect(no(id, rest), `${id} without ${k}`).toMatch(new RegExp(`also needs ${k} `));
      }
    }
  });
});
