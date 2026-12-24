// What only shows once every sum is mended and put together. The two reports of sums that said something unsafe was safe, run again as they were sent,
// and the rules that no single part can keep alone: nothing said twice in one answer, and every cure does what it says.
import { describe, expect, it } from "vitest";
import { SUMS, sum } from "../src/bench/lab/book";

type Given = Record<string, unknown>;
const run = (id: string, given: Given): { v: "OK" | "FAILS" | "asks"; says: string; margin: number } => {
  try {
    const r = sum(id, given);
    return { v: r.ok ? "OK" : "FAILS", says: r.says, margin: r.margin };
  } catch (e) {
    return { v: "asks", says: (e as Error).message, margin: 0 };
  }
};
const arm = { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600, how: "arm" };
const shelf = { mat: "pine", shape: "bar", wide: 200, how: "shelf", length: 900 };
const leg = { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 };
const weld = { mat: "steel", leg: 4, long: 60, wide: 40, load: 800 };
const shaft = { mat: "steel", d: 12, bend: 15, twist: 10 };
const strip = { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "arm", length: 150, load: 100 };

/** [which find, the sum, what was sent]. Every one came back OK, and every one breaks, slips, sags or bursts. Each may fail or ask, and never pass. */
const UNSAFE: [string, string, Given][] = [
  // Names of inputs that were dropped without a word: 400 N on a 600 mm arm of 20 mm steel is 240 N·m on 1,333 mm³, 180 MPa of 141.
  ["W1", "beam", { ...arm, force: 400 }],
  ["W1", "beam", { ...arm, weight: 40 }],
  ["W1", "beam", { ...arm, kg: 40 }],
  ["W2", "beam", { ...shelf, thick: 18, spread: 600 }],
  ["W2", "beam", { ...shelf, height: 18, spread: 600 }],
  ["W2", "beam", { ...shelf, spread: 600 }],
  ["A1", "beam", { ...shelf, thick: 18, spread: 1000 }],
  ["A1", "column", { mat: "steel", shape: "bar", wide: 40, thickness: 5, length: 500, load: 5000 }],
  ["A4", "beam", { ...shelf, tall: 18, kg: 300 }],
  ["A4", "weld", { ...weld, shape: "two", load: 3000, distance: 250, way: "out" }],
  ["A4", "boltgroup", { size: 5, load: 1000, mat: "petg", thick: 6, count: 4, across: 60, up: 40, offset: 150 }],
  // Units and words in a number's place.
  ["W3", "shaft", { ...shaft, bend: 1500, twist: 1000, sy: "235 MPa" }],
  ["W3", "shaft", { ...shaft, uts: "410 MPa" }],
  ["W3", "shaft", { ...shaft, sy: "unknown" }],
  ["W3", "shaft", { ...shaft, swing: "yes" }],
  ["W4", "beam", { ...shelf, tall: 18, load: 300, middle: "load is in the middle" }],
  ["W18", "shaking", { reading: 0.012, unit: "m/s", rpm: 1500 }],
  // Metals that a weld ruins, and steels that crack beside one.
  ...["spring steel", "al7075", "piano wire", "brass", "bronze", "copper", "tinplate", "titanium"].map((mat): [string, string, Given] => ["W12", "weld", { ...weld, mat, shape: "two", arm: 100 }]),
  ...["1060 steel", "high carbon steel", "high tensile steel", "5160 steel"].map((steel): [string, string, Given] => ["W13", "preheat", { thick: 5, steel }]),
  ["W13", "preheat", { thick: 5, steel: "steel", c: 0.6, mn: 0.75 }],
  // Words that turn the answer round.
  ...["wet concrete", "oily concrete", "icy concrete"].map((under): [string, string, Given] => ["W16", "slip", { on: "rubber", under, kg: 20, slope: 20 }]),
  ["W17", "balance", { kg: 2, rpm: 6000, at: 80, off: 0.02, kind: "grinding wheel", across: 200 }],
  ["W17", "balance", { kg: 2, rpm: 6000, at: 80, off: 0.005, kind: "motor spindle", across: 200 }],
  ["W23", "zinc", { coat: 5, place: "coast", years: 50, paint: 80 }],
  ["W23", "zinc", { coat: "not galvanised", place: "rain", years: 9 }],
  ["W34", "bush", { kind: "cast nylon", load: 500, bore: 10, length: 10, rpm: 60 }],
  ["W34", "clutch", { outer: 120, inner: 80, press: 500, want: 12, lining: "carbon steel" }],
  ["W34", "chain", { kind: "35", small: 17, big: 51, centres: 300, torque: 14, rpm: 600, load: "not smooth", driver: "motorbike engine" }],
  // Ten that all passed can't show 99 in 100: that takes 299 (0.99 to the 299th is 0.05).
  ["W25", "sure", { tried: 10, passed: 10, want: 0.99 }],
  // Inputs that only count with another one.
  ["W27", "beam", { mat: "pla", shape: "bar", wide: 30, tall: 20, length: 300, load: 100, how: "shelf", fill: 0.15 }],
  ["W27", "bolt", { size: 6, mat: "steel", grip: 12, pull: 5000, mat2: "pla" }],
  ["W27", "beam", { mat: "al", shape: "tube", wide: 40, tall: 20, wall: 2, length: 1000, load: 300, how: "shelf" }],
  ["W27", "creep", { mat: "petg", stress: 2, may: 1, years: 1 }],
  ["W27", "stopping", { kg: 5, across: 250, rpm: 3000, torque: 2, within: 10, stops: 200, area: 100 }],
  ["W27", "cam", { lift: 10, rise: 90, rpm: 3000 }],
  // Things that can't be made.
  ["W28", "pressfit", { d: 22, outside: 20, long: 7, bite: 0.05, mat: "petg" }],
  ["W28", "leadscrew", { d: 8, pitch: 20, load: 60, length: 200 }],
  ["W28", "spring", { wire: 1, outside: 10, coils: 2, free: 30, load: 25 }],
  ["W28", "belt", { kind: "gt2-2", width: 6, small: 20, big: 60, centres: 20, torque: 0.12, rpm: 300 }],
  ["W28", "beam", { mat: "steel", shape: "tube", wide: 20, wall: 16, length: 600, load: 550, how: "shelf" }],
  ["W29", "boltgroup", { size: 5, count: 1, load: 300, arm: 150, mat: "petg", thick: 6 }],
  ["W29", "boltgroup", { size: 5, load: 300, mat: "petg", thick: 6, arm: 150 }],
  // The weaker of the two, which wasn't looked at.
  ["W30", "gear", { module: 1.5, teeth: 20, width: 12, mat: "steel", torque: 2, rpm: 120, mate: 60, mateMat: "tpu" }],
  ["W35", "shaft", { mat: "steel", d: 12, bend: 11, twist: 10, big: 18 }],
  ...["hdpe", "pp", "pom"].map((mat): [string, string, Given] => ["W36", "glue", { glue: "epoxy", lap: 15, wide: 25, thick: 4, pull: 200, mat }]),
  ["W37", "key", { d: 12, torque: 30, long: 200, hub: "al" }],
  ["W39", "fatigue", { mat: "petg", top: 4, perDay: 50, years: 5, kt: 0.5 }],
  // A load on plastic that stays.
  ["A2", "beam", { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "shelf", length: 300, spread: 355 }],
  ["A2", "thread", { size: 5, into: "insert", mat: "pla", deep: 8, pull: 900 }],
  ["A2", "boltgroup", { size: 5, count: 2, across: 60, up: 0, load: 1000, arm: 0, mat: "pla", thick: 5, edge: 12 }],
  ["A2", "bolt", { size: 6, mat: "pla", grip: 20, pull: 500 }],
  ["A5", "beam", strip],
  ["A5", "beam", { ...strip, infill: 15 }],
  ["A5", "column", { mat: "petg", shape: "bar", wide: 20, tall: 20, length: 400, load: 400 }],
  ["A25", "plate", { mat: "acrylic", shape: "square", wide: 400, thick: 10, edge: "resting", load: 300, spot: 60 }],
  ["A26", "column", { mat: "pla", shape: "bar", wide: 20, tall: 20, length: 600, load: 160 }],
  ["A30", "thread", { size: 5, into: "insert", mat: "petg", deep: 8, pull: 900 }],
  // A minus sign, which was smaller than any limit.
  ["A3", "column", { mat: "al", shape: "tube", wide: 20, wall: 1.5, length: 900, load: -60000 }],
  ["A3", "thread", { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: -20000 }],
  ["A3", "glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: -20000 }],
  ["A3", "key", { d: 12, torque: -1000, long: 20, hub: "al" }],
  ["A3", "belt", { kind: "gt2-2", width: 6, small: 20, big: 60, centres: 120, torque: -12, rpm: 300 }],
  ["A3", "pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg", push: -3000 }],
  ["A3", "spring", { wire: 1, outside: 10, coils: 10, free: 30, load: -2500 }],
  ["A3", "creep", { mat: "petg", stress: -9 }],
  // It tips, rolls over or crinkles before it bends. The bar 68 mm tall and the box 63 mm wide are what the sum itself used to offer as cures.
  ["A6", "beam", { mat: "pine", shape: "bar", wide: 225, tall: 38, how: "shelf", length: 1500, over: 600, load: 500, may: 25 }],
  ["A6", "beam", { mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 600, over: 300, load: 200 }],
  ["A9", "beam", { mat: "steel", shape: "bar", wide: 3, tall: 100, how: "arm", length: 1000, load: 300 }],
  ["A9", "beam", { mat: "steel", shape: "ibeam", wide: 30, tall: 150, wall: 2, web: 1, how: "arm", length: 2000, load: 800 }],
  ["A9", "beam", { mat: "steel", shape: "bar", wide: 3, tall: 68, how: "arm", length: 1000, load: 300 }],
  ["A10", "column", { mat: "steel", shape: "box", wide: 100, tall: 100, wall: 0.3, length: 500, load: 5000 }],
  ["A10", "column", { mat: "pla", shape: "ibeam", wide: 60, tall: 40, wall: 0.4, length: 400, load: 225.3, ends: "pins" }],
  ["A10", "column", { mat: "pla", shape: "box", wide: 63, tall: 63, wall: 0.24, length: 300, load: 533 }],
  ["A11", "beam", { mat: "steel", shape: "box", wide: 100, tall: 100, wall: 0.3, how: "arm", length: 500, load: 1080 }],
  ["A11", "beam", { mat: "al", shape: "box", wide: 80, tall: 80, wall: 0.5, how: "arm", length: 500, load: 1170 }],
  ["A12", "column", { mat: "pine", shape: "bar", wide: 45, tall: 45, length: 2000, load: 1500, way: "across" }],
  ["A34", "column", { mat: "steel", shape: "ibeam", wide: 10, tall: 8, wall: 0.64, length: 320, load: 566.6, off: 4 }],
  // Hotter than any printed strength, or worked harder than it can take even once.
  ["A7", "creep", { mat: "steel", stress: 100, temp: 600, hours: 19, years: 5 }],
  ["A7", "creep", { mat: "al", stress: 150, temp: 250, hours: 8 }],
  ["A7", "creep", { mat: "stainless", stress: 120, temp: 700, hours: 19 }],
  ["A7", "creep", { mat: "al7075", stress: 200, temp: 250, hours: 8 }],
  ["A7", "creep", { mat: "brass", stress: 80, temp: 400, hours: 8 }],
  ["A7", "creep", { mat: "pine", stress: 8, hours: 12, years: 10 }],
  ["A35", "creep", { mat: "titanium", stress: 400, temp: 300 }],
  ["A8", "fatigue", { mat: "petg", top: 38, perDay: 1, years: 0.05 }],
  ["A8", "fatigue", { mat: "petg", top: 25, perDay: 1, years: 1 }],
  ["A8", "fatigue", { mat: "steel", top: 234, perDay: 1, years: 5 }],
  ["A8", "drop", { mat: "acrylic", kg: 1.2, height: 1000, stiff: 250, per: 0.03, drops: 20 }],
  ["A33", "drop", { mat: "petg", kg: 1.2, height: 1000, stiff: 5000, per: 0.05, pad: 5 }],
  // Joints.
  ["A14", "pressfit", { mat: "al", d: 50, outside: 80, long: 30, bite: 0.03, torque: 60, temp: 100 }],
  ["A15", "pressfit", { mat: "al", d: 8, outside: 16, long: 8, bite: 0.032, hole: 7.2, torque: 3.68 }],
  ["A15", "pressfit", { mat: "pine", d: 30, outside: 90, long: 30, bite: 0.023, push: 888 }],
  ["A17", "weld", { ...weld, shape: "two", wide: 5, arm: 250, way: "out" }],
  ["A18", "weld", { ...weld, shape: "round", long: 40, load: 2000, arm: 250, way: "out" }],
  ["A22", "key", { d: 20, torque: 300, long: 200 }],
  ["A31", "boltgroup", { size: 5, count: 4, across: 60, up: 40, load: 300, arm: 150, mat: "petg", thick: 6, edge: 6 }],
  // What turns.
  ["A20", "shaft", { ...shaft, d: 20, bend: 50, twist: 20, big: 40 }],
  ["A21", "shaft", { ...shaft, d: 20, bend: 150, twist: 0, safe: 0.5 }],
  ["A29", "balance", { kg: 2, rpm: 30000, at: 100, kind: "flywheel", across: 250, off: 0.0001, goes: 2 }],
  ["A29", "stopping", { kg: 5, across: 250, rpm: 30000, torque: 50, metal: 5 }],
  ["A32", "shaft", { mat: "pine", d: 24, bend: 0, twist: 5 }],
  ["A23", "beam", { ...arm, how: "shelf", load: 400, at: 900 }],
];

describe("what the two reports sent, once more, on all of it together", () => {
  it.each(UNSAFE)("%s: %s never passes %o", (_find, id, given) => {
    const r = run(id, given);
    expect(r.v, r.says).not.toBe("OK");
    expect(r.says.length).toBeGreaterThan(20);
  });
  /** These may pass, because they hold as they're taken. What they're taken as has to be in the headline, with the input to change if it's not so. */
  const TAKEN: [string, string, Given, RegExp][] = [
    ["W4", "beam", { ...shelf, tall: 18, load: 300, middle: true }, /another support halfway/],
    ["W9", "column", leg, /pinned.*Free at the top \(ends: flagpole\) it isn't enough/],
    ["W9", "fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5 }, /\(way: across\) it isn't enough/],
    ["W9", "snapfit", { mat: "petg", long: 15, thick: 2, wide: 8, catch: 1.2 }, /\(way: across\) it isn't enough/],
    ["W9", "weld", { ...weld, arm: 250, way: "out" }, /\(shape: one\) it isn't enough.*\(repeats: on and off\) it isn't enough/],
    ["A28", "leadscrew", { d: 10, pitch: 3, load: 200, length: 300 }, /don't count on it.*Fit a brake/],
    ["A30", "fatigue", { mat: "petg", top: 3, perDay: 274, years: 10, thick: 5 }, /\(corner: 0\) it isn't enough/],
  ];
  it.each(TAKEN)("%s: %s says what it was taken as, for %o", (_find, id, given, says) => {
    const r = run(id, given);
    expect(r.v, r.says).toBe("OK");
    expect(r.says).toMatch(says);
  });
});

describe("what only goes wrong between two parts", () => {
  /** Sentences of a headline. A dot inside a number or a name isn't an end. */
  const lines = (says: string): string[] => says.split(/(?<=[a-z)%°]\.)\s+(?=[A-Z])/);
  it("says nothing twice in one answer, for every sum, with each input left out in turn", () => {
    const twice: string[] = [];
    for (const m of SUMS)
      for (const out of ["", ...Object.keys(m.usual)]) {
        const given = Object.fromEntries(Object.entries(m.usual).filter(([k]) => k !== out));
        const r = run(m.id, given);
        const all = lines(r.says);
        if (new Set(all).size < all.length) twice.push(`${m.id} without ${out}: ${r.says}`);
      }
    expect(twice).toEqual([]);
  });
  it("offers only cures that do what they say, when each sum's own numbers are made four times harder or easier", () => {
    const wrong: string[] = [];
    let tried = 0;
    for (const m of SUMS)
      for (const [k, v] of Object.entries(m.usual))
        for (const by of typeof v === "number" ? [0.25, 4] : []) {
          const given: Given = { ...m.usual, [k]: Number(((v as number) * by).toPrecision(3)) };
          let r: ReturnType<typeof sum>;
          try {
            r = sum(m.id, given);
          } catch {
            continue;
          }
          for (const f of r.ok ? [] : (r.fixes ?? [])) {
            tried++;
            const back = run(m.id, { ...given, ...f.change });
            if (Math.abs(back.margin - f.margin) > 1e-6 * Math.max(1, Math.abs(f.margin))) wrong.push(`${m.id} ${JSON.stringify(given)}: ${f.says} said ${f.margin}, gave ${back.v} ${back.margin}`);
            if (f.margin < 1 && !/enough by itself/.test(f.says)) wrong.push(`${m.id}: "${f.says}" isn't enough and doesn't say so`);
          }
        }
    expect(wrong).toEqual([]);
    expect(tried).toBeGreaterThan(200);
  }, 60000);
  it("asks how long a shaft is when it carries a wheel, because a wheel only makes it whip between two bearings", () => {
    for (const x of [{ wheel: 2, rpm: 3000 }, { wheels: 2, rpm: 3000 }, { may: 0.5 }]) expect(run("shaft", { ...shaft, d: 20, ...x }), JSON.stringify(x)).toMatchObject({ v: "asks", says: expect.stringMatching(/length/) });
  });
  it("won't answer for a glued joint hotter or colder than a room, because every figure for glue here is for a room", () => {
    const g = { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: 100 };
    for (const temp of [60, -20]) expect(run("glue", { ...g, temp }).v).toBe("asks");
    expect(run("glue", { ...g, temp: 20 }).v).toBe("OK");
  });
  it("doesn't say that no radius was given when somebody gave nought", () => {
    const s = { ...shaft, d: 20, bend: 50, twist: 20, big: 40 };
    expect(run("shaft", s).says).toMatch(/You gave no radius/);
    expect(run("shaft", { ...s, r: 0 }).says).toMatch(/A corner with no radius \(r\) is taken as sharp, 0\.4 mm/);
    expect(run("shaft", { ...s, r: 0 }).margin).toBe(run("shaft", s).margin);
  });
});
