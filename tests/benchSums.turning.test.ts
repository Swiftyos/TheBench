// Shafts, gears, screws, springs, belts, bearings and everything else that turns: nobody may talk these sums into calling something safe that isn't.
// Each find was somebody's own try. It's held to a published figure or to a sum done here by hand, which never calls the Bench's code for its answer.
import { describe, expect, it } from "vitest";
import { sum } from "../src/bench/lab/book";
import { shaft, spun } from "../src/bench/lab/hand";

type Given = Record<string, unknown>;
/** A published figure or a sum by hand, what we get, and how many per cent apart they may be. */
const held = (source: string, ...rows: [what: string, right: number, got: number, within?: number][]) => {
  for (const [what, right, got, within = 1] of rows) expect.soft(Math.abs(got / right - 1) * 100, `${source}, ${what}: ${got} where it should be ${right}`).toBeLessThanOrEqual(within);
};
const good = (id: string, given: Given) => {
  const r = sum(id, given);
  expect.soft(r.ok, `${id} ${JSON.stringify(given)}: ${r.says}`).toBe(true);
  return r;
};
/** It fails, and each change it offers does what it says once it's put back. */
const bad = (id: string, given: Given, cured = true) => {
  const r = sum(id, given);
  expect.soft(r.ok, `${id} ${JSON.stringify(given)}: ${r.says}`).toBe(false);
  if (cured) expect.soft(r.fixes?.length, `${id} ${JSON.stringify(given)} offers nothing`).toBeGreaterThan(0);
  for (const f of r.fixes ?? []) {
    const back = sum(id, { ...given, ...f.change });
    expect.soft(back.margin, `${id}: ${f.says}`).toBeCloseTo(f.margin, 6);
    if (f.margin < 1) expect.soft(f.says).toMatch(/enough/);
    else expect.soft(back.ok, `${id}: ${f.says}`).toBe(true);
  }
  return r;
};
/** It's turned down in words that name what to put right. */
const refused = (id: string, given: Given, names: RegExp) => {
  let said = "nothing";
  try {
    said = `OK or FAILS: ${sum(id, given).says}`;
  } catch (e) {
    said = (e as Error).message;
    expect.soft((e as Error).name, said).toBe("Error");
  }
  expect.soft(said, `${id} ${JSON.stringify(given)}`).toMatch(names);
  expect.soft(said).not.toMatch(/undefined|NaN|nonsense|iterable|OK or FAILS/);
};
const without = (given: Given, ...keys: string[]) => Object.fromEntries(Object.entries(given).filter(([k]) => !keys.includes(k)));

describe("a turning shaft", () => {
  // Shigley's Mechanical Engineering Design, table 7-1: a sharp step (its corner a fiftieth of the shaft) makes the stress 2.7 times higher in bending and 2.2 in twist, a round one (a tenth) 1.7 and 1.5, a keyway 2.14 and 3.0.
  // The rest is its equations 6-8, 6-19, 6-20, 6-35, 7-8 and 7-15 for a turned steel shaft that 99 in 100 outlast. S235 steel gives at 235 MPa and breaks at 360 (EN 10025-2).
  const byHand = (d: number, bend: number, twist: number, kt = 1, kts = 1, r = 0.02 * d) => {
    const k = 360 / 6.895;
    const felt = (a: number) => 1 / (1 + a / Math.sqrt(r / 25.4));
    const kf = 1 + felt(0.246 - 3.08e-3 * k + 1.51e-5 * k ** 2 - 2.67e-8 * k ** 3) * (kt - 1);
    const kfs = 1 + felt(0.19 - 2.51e-3 * k + 1.35e-5 * k ** 2 - 2.67e-8 * k ** 3) * (kts - 1);
    const may = 0.5 * 360 * (4.51 * 360 ** -0.265) * (1.24 * d ** -0.107) * 0.814;
    const swings = (kf * 32e3 * bend) / (Math.PI * d ** 3);
    const stays = (Math.sqrt(3) * kfs * 16e3 * twist) / (Math.PI * d ** 3);
    return { kf, kfs, goodman: 1 / (swings / may + stays / 360), safe: Math.min(1 / (swings / may + stays / 360), 235 / Math.hypot(swings, stays)) };
  };
  it("takes a step with no radius as a sharp one, and says so (A20, W35)", () => {
    for (const [given, right] of [
      [{ mat: "steel", d: 20, bend: 50, twist: 20, big: 40 }, byHand(20, 50, 20, 2.7, 2.2)],
      [{ mat: "steel", d: 20, bend: 50, twist: 20, big: 40, r: 0 }, byHand(20, 50, 20, 2.7, 2.2)],
      [{ mat: "steel", d: 12, bend: 11, twist: 10, big: 18 }, byHand(12, 11, 10, 2.7, 2.2)],
    ] as const) {
      expect(right.safe).toBeLessThan(1.1);
      const r = bad("shaft", given);
      held("Shigley, table 7-1, sharp shoulder", ["bending as a repeated load feels it", right.kf, r.n.kf, 4], ["twist", right.kfs, r.n.kfs, 4], ["Goodman", right.goodman, r.n.goodman, 4]);
      expect.soft(r.says).toMatch(/no radius .*\(r\).* sharp/);
      expect.soft(r.fixes?.some((f) => "r" in f.change)).toBe(true);
    }
    // The radius they gave themselves, sharper still.
    bad("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, big: 40, r: 0.2 });
    bad("shaft", { mat: "steel", d: 12, bend: 11, twist: 10, big: 18, r: 0.1 });
  });
  it("draws the line where the sum by hand does", () => {
    let near = 0;
    for (const [bend, twist] of [
      [50, 20],
      [11, 10],
      [3, 30],
      [0.5, 60],
    ])
      for (let d = 8; d <= 40; d += 1.5)
        for (const [more, kt, kts] of [
          [{}, 1, 1],
          [{ big: 2 * d }, 2.7, 2.2],
          [{ keyed: true }, 2.14, 3],
          [{ big: 2 * d, r: 0.1 * d }, 1.7, 1.5],
        ] as const) {
          const { safe } = byHand(d, bend, twist, kt, kts, "r" in more ? 0.1 * d : undefined);
          const r = sum("shaft", { mat: "steel", d, bend, twist, ...more });
          if (Math.abs(safe / 1.5 - 1) < 0.05) near++;
          else expect.soft(r.ok, `${d} mm, ${bend} and ${twist} N·m, ${JSON.stringify(more)}: ${safe} by hand`).toBe(safe > 1.5);
        }
    expect(near).toBeLessThan(20);
  });
  it("offers a rounder corner only if there's room for it", () => {
    for (const big of [21, 24, 30, 40]) for (const f of bad("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, big }).fixes ?? []) if (f.change.r) expect.soft(Number(f.change.r)).toBeLessThanOrEqual((big - 20) / 2);
  });
  it("counts a radius with no step, and a keyway beside a step", () => {
    const lone = bad("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, r: 0.5 });
    expect.soft(lone.says).toMatch(/\(big\)/);
    // The harder of the two, each way.
    const both = shaft({ mat: "steel", d: 20, bend: 50, twist: 20, big: 40, r: 2, keyed: true }).n;
    const step = shaft({ mat: "steel", d: 20, bend: 50, twist: 20, big: 40, r: 2 }).n;
    const slot = shaft({ mat: "steel", d: 20, bend: 50, twist: 20, keyed: true }).n;
    expect(both.kf).toBeCloseTo(Math.max(step.kf, slot.kf), 2);
    expect(both.kfs).toBeCloseTo(Math.max(step.kfs, slot.kfs), 2);
    bad("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, big: 40, r: 2, keyed: true });
    // The thin side is d. The other way round, the thin side would go unchecked.
    refused("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, big: 10, r: 1 }, /big can't be 10.*20/);
  });
  it("won't be asked to be weaker than the job (A21)", () => {
    for (const safe of [0.5, 0, 0.99, 1e-6]) refused("shaft", { mat: "steel", d: 20, bend: 150, twist: 0, safe }, /safe can't be/);
    bad("shaft", { mat: "steel", d: 20, bend: 150, twist: 0, safe: 1 });
    good("shaft", { mat: "steel", d: 30, bend: 150, twist: 0, safe: 1 });
    expect(byHand(20, 150, 0).safe).toBeLessThan(1);
    expect(byHand(30, 150, 0).safe).toBeGreaterThan(1);
  });
  it("shears wood along its grain (A32)", () => {
    // C18 pine may have 18 MPa in bending and 3.4 in shear (EN 338), so with 5.74 for bending it's 1.08 for shear. A round bar has 16T/πd³.
    const shear = (T: number, d: number) => (16e3 * T) / (Math.PI * d ** 3);
    const may = (5.74 * 3.4) / 18;
    const r = bad("shaft", { mat: "pine", d: 24, bend: 0, twist: 5 });
    held("16T/πd³ against EN 338's C18", ["shear", 1.842, r.n.shear, 0.1], ["margin", may / shear(5, 24), r.margin, 1.5]);
    expect.soft(r.says).toMatch(/grain/);
    bad("shaft", { mat: "pine", d: 28, bend: 0, twist: 5 });
    good("shaft", { mat: "pine", d: 30, bend: 0, twist: 5 });
    good("shaft", { mat: "pine", d: 24, bend: 0, twist: 2.5 });
  });
  it("counts a twist that stays on a plastic shaft, and says if it holds when it comes off", () => {
    // Printed PLA holds 1.3 MPa for years, half of it across its layers, and half of that again in shear: 0.325.
    const shear = (T: number) => (16e3 * T) / (Math.PI * 1000);
    expect(shear(0.06)).toBeLessThan(0.325);
    expect(shear(0.07)).toBeGreaterThan(0.325);
    good("shaft", { mat: "pla", d: 10, bend: 0, twist: 0.06 });
    expect.soft(bad("shaft", { mat: "pla", d: 10, bend: 0, twist: 0.07 }).says).toMatch(/\(steady: no\), it holds/);
    good("shaft", { mat: "pla", d: 10, bend: 0, twist: 0.07, steady: "no" });
    bad("shaft", { mat: "pla", d: 10, bend: 0, twist: 5, steady: "no" });
  });
  it("says it's strong enough when it only winds up (AN2)", () => {
    const given = { mat: "al7075", d: 5, bend: 0.00389, twist: 0.362, length: 25, rpm: 600, hours: 20000 };
    const r = bad("shaft", given);
    // TL/GJ with G = 71.7 / 2.66 GPa, against a degree in 20 times its width (Machinery's Handbook).
    held("TL/GJ", ["degrees", ((362 * 25) / ((71700 / 2.66) * ((Math.PI * 5 ** 4) / 32))) * (180 / Math.PI), r.n.wind, 3], ["margin", 0.79, r.margin, 1]);
    expect.soft(r.says).toMatch(/strong enough.*winds up.*\(may\)/);
    good("shaft", { ...given, may: 1 });
    bad("shaft", { ...given, may: 0.1 });
    // One that's too weak as well mustn't be called strong.
    expect.soft(sum("shaft", { ...given, bend: 5 }).says).not.toMatch(/strong enough/);
  });
  it("reads or turns down what it's told about strength and surface (W3, WW9)", () => {
    const thin = { mat: "steel", d: 12, bend: 15, twist: 10 };
    bad("shaft", { ...thin, bend: 1500, twist: 1000, sy: "235 MPa" });
    expect(sum("shaft", { ...thin, uts: "410 MPa" }).margin).toBe(sum("shaft", { ...thin, uts: 410 }).margin);
    bad("shaft", { ...thin, uts: "410 MPa" });
    refused("shaft", { ...thin, sy: "unknown" }, /sy can't be unknown.*MPa/);
    refused("shaft", { ...thin, swing: "yes" }, /swing can't be yes.*N·m/);
    expect(sum("shaft", { ...thin, swing: "5 N·m" }).margin).toBeLessThan(sum("shaft", thin).margin);
    refused("shaft", { mat: "steel", d: 12, bend: 15, twist: 10, finish: "painted" }, /finish can't be painted.*polished.*ground.*machined.*rolled.*forged/);
    const need = (finish: string) => sum("shaft", { mat: "steel", d: 12, bend: 15, twist: 10, finish }).n.need;
    expect(need("turned")).toBe(need("machined"));
    expect(need("hot rolled")).toBe(need("rolled"));
    expect(need("polished")).toBeLessThan(need("ground"));
    expect(need("machined")).toBeLessThan(need("rolled"));
    expect(need("rolled")).toBeLessThan(need("forged"));
  });
  it("says how far apart its bearings may be when nobody says how long it is", () => {
    const given = { mat: "steel", d: 12, bend: 6, twist: 1, rpm: 3000 };
    const r = good("shaft", given);
    const most = Number(/under ([\d,]+) mm/.exec(r.says)?.[1].replace(",", ""));
    // A bare rod whips at (π/L)² (d/4) √(E/ρ), and it should turn at half of that.
    held("(π/L)² (d/4) √(E/ρ)", ["mm", 1000 * Math.sqrt((Math.PI ** 2 * 0.003 * Math.sqrt(210e9 / 7850)) / (3000 * 2 * (Math.PI / 30))), most, 3]);
    expect.soft(r.says).toMatch(/\(length\)/);
    good("shaft", { ...given, length: most });
    bad("shaft", { ...given, length: most * 1.05 });
    expect.soft(good("shaft", { mat: "steel", d: 12, bend: 6, twist: 14, rpm: 3000 }).says).toMatch(/winds up/);
    const slow = good("shaft", { mat: "steel", d: 12, bend: 6, twist: 1, length: 400 });
    const top = Number(/under ([\d,]+) rpm/.exec(slow.says)?.[1].replace(",", ""));
    good("shaft", { mat: "steel", d: 12, bend: 6, twist: 1, length: 400, rpm: top });
    bad("shaft", { mat: "steel", d: 12, bend: 6, twist: 1, length: 400, rpm: top * 1.05 });
  });
  it("counts a wheel on it, and says how heavy one may be", () => {
    // Dunkerley: 1/N² adds up. A wheel halfway along springs on 48EI/L³.
    const I = (Math.PI * 0.008 ** 4) / 64;
    const L = 0.5;
    const alone = (Math.PI / L) ** 2 * 0.002 * Math.sqrt(210e9 / 7850);
    const wheel = (kg: number) => Math.sqrt((48 * 210e9 * I) / L ** 3 / kg);
    const both = (kg: number) => 30 / Math.PI / Math.sqrt(1 / alone ** 2 + 1 / wheel(kg) ** 2);
    const given = { mat: "steel", d: 8, bend: 0.5, twist: 0.5, length: 500, rpm: 1500 };
    const r = good("shaft", given);
    held("Dunkerley by hand", ["bare", (alone * 30) / Math.PI, r.n.whip], ["with 60 g halfway along", both(0.06), sum("shaft", { ...given, wheel: 0.06 }).n.whip]);
    expect.soft(r.says).toMatch(/\(wheel\)/);
    expect(both(0.05)).toBeGreaterThan(3000);
    expect(both(0.08)).toBeLessThan(3000);
    good("shaft", { ...given, wheel: 0.05 });
    bad("shaft", { ...given, wheel: 0.08 });
  });
  it("says when a keyway or a step would undo it", () => {
    expect(byHand(20, 50, 20).safe).toBeGreaterThan(1.5);
    expect(byHand(20, 50, 20, 2.14, 3).safe).toBeLessThan(1.5);
    expect.soft(good("shaft", { mat: "steel", d: 20, bend: 50, twist: 20 }).says).toMatch(/keyway \(keyed: yes\).*step.*isn't enough/);
    bad("shaft", { mat: "steel", d: 20, bend: 50, twist: 20, keyed: "yes" });
    expect.soft(good("shaft", { mat: "steel", d: 30, bend: 50, twist: 20 }).says).not.toMatch(/keyway/);
    good("shaft", { mat: "steel", d: 30, bend: 50, twist: 20, keyed: "yes" });
    good("shaft", { mat: "steel", d: 30, bend: 50, twist: 20, big: 60 });
    // Only just: a sharp step out to three times its width undoes this one, and a keyway doesn't.
    const near = { mat: "steel", d: 12, bend: 6, twist: 8, length: 200, rpm: 600 };
    held("the sum by hand", ["safety", 1.5, byHand(12, 6, 8, 2.7, 2.2).safe, 3]);
    expect.soft(good("shaft", near).says).toMatch(/plain bar: with a big, sharp step \(big\) where it works hardest it isn't enough/);
    bad("shaft", { ...near, big: 36 });
    good("shaft", { ...near, keyed: "yes" });
  });
});

describe("a wide shaft that spins fast", () => {
  // CodeCogs, rotating discs and cylinders, equation 45, as in Timoshenko's Strength of Materials, part II: the middle of a long solid bar that spins has (3 - 2ν) / (8 (1 - ν)) of ρv². That's a little more than a flat disc's (3 + ν) / 8.
  const middle = (rho: number, squash: number, d: number, rpm: number) => (rho * ((Math.PI * d * rpm) / 60000) ** 2 * (3 - 2 * squash)) / (8 * (1 - squash)) / 1e6;
  it("bursts from the middle", () => {
    // Mild steel gives at 235 MPa and may have 0.6 of that. 100 mm at 40,000 rpm goes round at 209 m/s.
    const steel = { mat: "steel", d: 100, bend: 1, twist: 1, rpm: 40000 };
    const r = bad("shaft", steel);
    held("Timoshenko's spinning bar", ["MPa", middle(7850, 0.3, 100, 40000), r.n.spun], ["margin", (0.6 * 235) / middle(7850, 0.3, 100, 40000), r.margin]);
    expect.soft(r.says).toMatch(/goes round at 209 m\/s.*pulls it apart.*It can burst and throw pieces/);
    good("shaft", { ...steel, rpm: 38500 });
    bad("shaft", { ...steel, rpm: 39500 });
    // It's the wide part of a step that goes first.
    held("Timoshenko's spinning bar", ["MPa in the wide part", middle(7850, 0.3, 100, 40000), bad("shaft", { ...steel, d: 60, big: 100, r: 5 }).n.spun]);
    // Printed PLA holds 1.3 MPa for years, and half of that across its layers.
    const pla = bad("shaft", { mat: "pla", d: 60, bend: 0.1, twist: 0.05, rpm: 30000 });
    held("Timoshenko's spinning bar", ["margin", 0.65 / middle(1240, 0.36, 60, 30000), pla.margin, 2]);
    expect(bad("shaft", { mat: "pine", d: 60, bend: 0.1, twist: 0.05, rpm: 30000 }).says).toMatch(/burst/);
  });
  it("may have twice that with a slot in it", () => {
    const given = { mat: "steel", d: 100, bend: 1, twist: 1, rpm: 30000 };
    expect(good("shaft", given).says).not.toMatch(/burst/);
    held("a hole in the middle doubles it", ["MPa", 2 * middle(7850, 0.3, 100, 30000), bad("shaft", { ...given, keyed: "yes" }).n.spun]);
  });
  it("says nothing of it at ordinary speeds", () => {
    const r = good("shaft", { mat: "steel", d: 12, bend: 6, twist: 8, length: 200, rpm: 600 });
    expect(r.says + JSON.stringify(r.sums)).not.toMatch(/apart|burst/);
    good("shaft", { mat: "pine", d: 50, bend: 0.5, twist: 0.5, rpm: 3000 });
  });
});

describe("a wheel that spins fast", () => {
  it("is pulled apart as the textbooks say", () => {
    const PSI = 6894.757 / 1e6;
    // CodeCogs, rotating discs: 10 in across with a 2 in hole, 10,000 rpm, 0.28 lb/in³ and 0.3, gives 16,500 lb/in².
    const rim = (Math.PI * 0.254 * 10000) / 60;
    held("CodeCogs, rotating discs and cylinders, https://codecogs.com/library/engineering/materials/rotating-discs-and-cylinders.php", ["lb/in² at the hole", 16500, spun(7750, rim, 0.3, 0.2) / PSI]);
    // Lobben's Machinists' and Draftsmen's Handbook: a cast-iron flywheel at 0.26 lb/in³ may turn 20832 over its inches in rpm, from 800 lb/in² in its rim.
    held("Lobben, https://runeberg.org/lobben/0379.html", ["lb/in² in a thin rim", 800, spun(7197, (Math.PI * 0.0254 * 20832) / 60, 0.3) / PSI]);
    // By hand: solid right through it's (3 + 0.3)/8, a pinhole doubles that, and a thin rim has all of ρv².
    held("(3+ν)/8, (3+ν)/4 and 1 times ρv²", ["solid", 0.4125 * 78.5, spun(7850, 100, 0.3, 0)], ["pinhole", 0.825 * 78.5, spun(7850, 100, 0.3, 1e-6)], ["thin rim", 78.5, spun(7850, 100, 0.3)]);
  });
});

describe("gear teeth", () => {
  const tips = (module: number, teeth: number, rpm: number) => (Math.PI * module * (teeth + 2) * rpm) / 60000;
  it("fails one that would burst", () => {
    // ρv²: printed PLA has 1,240 kg/m³ and holds 1.3 MPa for years, steel 7,850 and 141.
    const most = { pla: Math.sqrt(1.3e6 / 1240), steel: Math.sqrt(141e6 / 7850) };
    held("√(σ/ρ)", ["m/s for PLA", 32.4, most.pla], ["m/s for steel", 134, most.steel]);
    for (const [mat, rpm, torque] of [
      ["pla", 9000, 0.05],
      ["steel", 30000, 0.5],
    ] as const) {
      const given = { module: 2, teeth: 100, width: 20, mat, torque, rpm };
      const r = bad("gear", given);
      const stuff = mat === "pla" ? [1240, 1.3] : [7850, 141];
      held("ρv² at the tips", ["margin", stuff[1] / ((stuff[0] * tips(2, 100, rpm) ** 2) / 1e6), r.margin]);
      expect.soft(r.says).toMatch(/pulls it apart.*burst/);
      const edge = (most[mat] * 60000) / (Math.PI * 204);
      good("gear", { ...given, rpm: Math.floor(edge * 0.98) });
      bad("gear", { ...given, rpm: Math.ceil(edge * 1.02) });
    }
  });
  it("counts the other wheel when it's the one that bursts", () => {
    const given = { module: 1, teeth: 20, width: 10, mat: "steel", torque: 0.002, mate: 200, mateMat: "pla" };
    const edge = (32.4 * 60000) / (Math.PI * 20 * 1.01);
    good("gear", { ...given, rpm: Math.floor(edge * 0.97) });
    expect.soft(bad("gear", { ...given, rpm: Math.ceil(edge * 1.03) }).says).toMatch(/other wheel's rim/);
  });
  it("counts the teeth of a smaller wheel it meets", () => {
    // Lewis: 2000T/d on a tooth, over width × module × Y, times (3.05 + V)/3.05. Shigley's table 14-2 has 0.245 for 12 teeth.
    const V = (Math.PI * 200 * 40) / 60000;
    const lewis = (((3.05 + V) / 3.05) * 10) / (8 * 0.245);
    const given = { module: 1, teeth: 200, width: 8, mat: "petg", torque: 1, rpm: 40, mate: 12 };
    const r = bad("gear", given);
    held("Lewis by hand", ["MPa in the small wheel's teeth", lewis, Number(r.value)]);
    expect.soft(r.says).toMatch(/other wheel's teeth/);
    // The very same pair, asked about from the other side.
    const back = sum("gear", { ...given, teeth: 12, mate: 200, torque: (1 * 12) / 200, rpm: (40 * 200) / 12 });
    expect(back.margin).toBeCloseTo(r.margin, 6);
    good("gear", { ...given, mate: 200 });
    // When it jams, the small one's teeth see the same push.
    const jam = { module: 1.5, teeth: 60, width: 12, mat: "nylon", torque: 0.4, rpm: 40, mate: 12, hours: 20 };
    expect(sum("gear", { ...jam, jam: 12 }).margin).toBeCloseTo(sum("gear", { ...jam, teeth: 12, mate: 60, torque: 0.08, rpm: 200, jam: 2.4 }).margin, 6);
  });
  it("counts what the other wheel is made of (W30)", () => {
    const given = { module: 1.5, teeth: 20, width: 12, mat: "steel", torque: 2, rpm: 120, mate: 60 };
    const r = bad("gear", { ...given, mateMat: "tpu" });
    expect.soft(r.margin).toBeLessThan(0.1);
    bad("gear", { ...given, torque: 0.5, mateMat: "tpu" });
    expect.soft(good("gear", { ...given, torque: 0.5 }).says).toMatch(/\(mateMat: nylon\) it isn't enough/);
  });
  it("says what it took for a wheel nobody described", () => {
    const given = { module: 1, teeth: 200, width: 8, mat: "petg", torque: 1, rpm: 40 };
    expect.soft(good("gear", given).says).toMatch(/\(mate: 12\) it isn't enough/);
    // Steel hardly gives, so the same push lands on a smaller patch: pressure goes up by nearly √2.
    const near = { module: 1.5, teeth: 20, width: 12, mat: "nylon", rpm: 120, mate: 60 };
    const push = [0.4, 0.5, 0.6, 0.7, 0.8].map((torque) => ({ ...near, torque })).find((g) => sum("gear", g).ok && !sum("gear", { ...g, mateMat: "steel" }).ok);
    if (push) expect.soft(sum("gear", push).says).toMatch(/\(mateMat: steel\) it isn't enough/);
  });
});

describe("a lead screw", () => {
  /** Rubbing its thread needs before it stays put: the slope of a ramp wrapped round it, times cos 15° for a trapezoidal thread. Shigley's equation 8-3. */
  const needs = (d: number, pitch: number, starts = 1) => (pitch * starts * Math.cos(Math.PI / 12)) / (Math.PI * (d - pitch / 2));
  // Steel on bronze has 0.10 to 0.16 with machine oil and 0.15 to 0.23 dry (Shigley's table 8-5, as https://amesweb.info/Screws/screw-nut-collar-friction-table.aspx has it). Acetal with PTFE has 0.08 to 0.14 on stainless (Thomson's lead screw catalogue).
  it("won't be counted on to hold what oil would let slip (A28)", () => {
    held("lead cos 15° / πd", ["10 by 3", 0.1085, needs(10, 3), 0.1], ["8 by 2", 0.0878, needs(8, 2), 0.1], ["10 by 2", 0.0683, needs(10, 2), 0.1]);
    const given = { d: 10, pitch: 3, load: 200, length: 300 };
    for (const more of [{}, { nutMat: "plastic", nut: 15 }]) {
      const r = good("leadscrew", { ...given, ...more });
      held("lead cos 15° / πd", ["rubbing it needs", needs(10, 3), r.n.needs, 0.1]);
      expect.soft(r.n.holds).toBe(0);
      expect.soft(r.says).toMatch(/don't count on it.*brake/);
      expect.soft(r.says).not.toMatch(/It holds/);
      expect.soft(r.sums?.find(([k]) => k === "Holds by itself")?.[1]).not.toMatch(/^yes/);
      // Asked straight out, it fails, and every way out holds.
      const f = bad("leadscrew", { ...given, ...more, hold: "yes" });
      expect.soft(f.says).toMatch(/brake/);
    }
    // 8 by 2 needs 0.088: more than bronze can lose to oil, less than plastic can.
    const fine = good("leadscrew", { d: 8, pitch: 2, load: 200, length: 300, hold: "yes" });
    expect.soft(fine.n.holds).toBe(1);
    expect.soft(fine.says).toMatch(/over people/);
    bad("leadscrew", { d: 8, pitch: 2, load: 200, length: 300, hold: "yes", nutMat: "plastic" });
    good("leadscrew", { d: 10, pitch: 2, load: 200, length: 300, hold: "yes", nutMat: "plastic" });
  });
  it("never lets one hold anything over people without a brake", () => {
    for (const given of [
      { d: 8, pitch: 2 },
      { d: 10, pitch: 3 },
      { d: 8, pitch: 2, starts: 4 },
      { d: 20, pitch: 2, nutMat: "plastic" },
      { d: 16, pitch: 4, ball: "yes" },
    ]) {
      const r = sum("leadscrew", { ...given, load: 100, length: 200 });
      expect.soft(r.says).toMatch(/brake/);
      expect.soft(r.limits).toMatch(/never let it alone hold anything over people/i);
    }
  });
  it("holds only while its friction would be enough at two thirds of what's said", () => {
    for (const [d, pitch] of [
      [8, 1.5],
      [8, 2],
      [10, 2],
      [10, 3],
      [12, 3],
      [16, 4],
      [20, 4],
    ])
      for (const starts of [1, 2])
        for (const friction of [0.05, 0.1, 0.15, 0.3]) {
          const need = needs(d, pitch, starts);
          for (const [nutMat, least] of [
            ["bronze", 0.1],
            ["plastic", 0.08],
          ] as const) {
            const sure = Math.min(least, (friction * 2) / 3);
            expect.soft(sum("leadscrew", { d, pitch, starts, load: 50, length: 100, friction, nutMat }).n.holds, `${d} by ${pitch}, ${starts}, ${friction}, ${nutMat}`).toBe(need <= sure ? 1 : 0);
          }
        }
    // A ball screw rolls, so it never holds. A plain one in its place does.
    const ball = bad("leadscrew", { d: 16, pitch: 4, load: 100, length: 200, ball: "yes", hold: "yes" });
    expect.soft(ball.says).toMatch(/runs back down/);
    expect.soft(ball.fixes?.some((f) => f.change.ball === "no" && f.margin >= 1)).toBe(true);
  });
  it("turns down friction nothing has (WW8)", () => {
    for (const friction of [15, 1.01, 0]) refused("leadscrew", { d: 8, pitch: 2, load: 60, length: 200, friction }, /friction can't be/);
    refused("leadscrew", { d: 8, pitch: 2, load: 60, friction: 15 }, /length/);
    good("leadscrew", { d: 8, pitch: 2, load: 60, length: 200, friction: 0.15 });
    // Shigley's equation 8-1, with 15° flanks: Fd/2 × (l + πfd sec)/(πd − fl sec).
    const [F, l, d, f, sec] = [60, 2, 7, 0.15, 1 / Math.cos(Math.PI / 12)];
    held("Shigley, equation 8-1", ["N·m to lift", ((F * d) / 2000) * ((l + Math.PI * f * d * sec) / (Math.PI * d - f * l * sec)), sum("leadscrew", { d: 8, pitch: 2, load: 60, length: 200, friction: 0.15 }).n.raise, 0.01]);
  });
  it("asks how long it is, because a long one bows out (W9)", () => {
    refused("leadscrew", { d: 8, pitch: 2, load: 600, nut: 15 }, /length/);
    refused("leadscrew", { d: 10, pitch: 3, load: 200 }, /length/);
    // Euler: π²EI/L² on the 6 mm core, and half of that to use.
    const euler = (L: number, c = 1) => (c * Math.PI ** 2 * 210e3 * ((Math.PI * 6 ** 4) / 64)) / L ** 2;
    const r = bad("leadscrew", { d: 8, pitch: 2, load: 600, nut: 15, length: 600 });
    held("Euler", ["N", euler(600), r.n.buckle], ["margin", euler(600) / 2 / 600, r.margin]);
    good("leadscrew", { d: 8, pitch: 2, load: 600, nut: 15, length: 320 });
    bad("leadscrew", { d: 8, pitch: 2, load: 600, nut: 15, length: 340 });
    const light = good("leadscrew", { d: 8, pitch: 2, load: 100, nut: 15, length: 600 });
    expect.soft(light.says).toMatch(/\(ends: loose\) it isn't enough/);
    held("Euler, with one end loose", ["margin", euler(600, 0.25) / 2 / 100, bad("leadscrew", { d: 8, pitch: 2, load: 100, nut: 15, length: 600, ends: "loose" }).margin]);
    // Nobody said how fast. What it says it may do, it may.
    const top = Number(/under ([\d,]+) rpm/.exec(light.says)?.[1].replace(",", ""));
    good("leadscrew", { d: 8, pitch: 2, load: 100, nut: 15, length: 600, rpm: top });
    bad("leadscrew", { d: 8, pitch: 2, load: 100, nut: 15, length: 600, rpm: top * 1.06 });
  });
  it("won't cut threads that can't fit (W28)", () => {
    refused("leadscrew", { d: 8, pitch: 20, load: 60, length: 200 }, /20 mm apart don't fit on a 8 mm screw.*starts/);
    good("leadscrew", { d: 8, pitch: 2, starts: 10, load: 60, length: 200 });
  });
  it("says when a plastic nut would wear out", () => {
    // 2F/πdh for each thread: a 15 mm nut has seven and a half of them.
    const press = (F: number) => (F * 2) / (Math.PI * 7 * 1 * 15);
    expect(press(1200)).toBeGreaterThan(5);
    expect(press(1200)).toBeLessThan(11);
    expect.soft(good("leadscrew", { d: 8, pitch: 2, load: 1200, nut: 15, length: 100 }).says).toMatch(/\(nutMat: plastic\) it isn't enough/);
    bad("leadscrew", { d: 8, pitch: 2, load: 1200, nut: 15, length: 100, nutMat: "plastic" });
  });
});

describe("a belt", () => {
  it("fails pulleys that would touch, and says how far apart they have to be (W28)", () => {
    const given = { kind: "gt2-2", width: 6, small: 20, big: 60, centres: 20, torque: 0.12, rpm: 300 };
    const r = bad("belt", given);
    // 20 and 60 teeth 2 mm apart go round 12.73 and 38.2 mm, and half of both is 25.5.
    expect.soft(r.says).toMatch(/12\.7 and 38\.2 mm across/);
    expect.soft(r.fixes?.[0]?.change.centres).toBeGreaterThan(25.46);
    good("belt", { ...given, centres: 27 });
    bad("belt", { ...given, centres: 25 });
    bad("belt", { kind: "flat", width: 25, small: 50, big: 100, centres: 60, torque: 1, rpm: 1000 });
  });
  it("won't run one faster than ordinary pulleys stand", () => {
    // Gates: grey cast-iron pulleys balanced standing still go up to 6,500 ft/min, 33 m/s. SDP/SI has the same for HTD belts.
    const speed = (rpm: number) => (Math.PI * ((20 * 2) / Math.PI) * rpm) / 60000;
    expect(speed(60000)).toBeCloseTo(40, 9);
    const given = { kind: "gt2-2", width: 6, small: 20, big: 60, centres: 120, torque: 0.001 };
    expect.soft(bad("belt", { ...given, rpm: 60000 }).says).toMatch(/40 m\/s/);
    good("belt", { ...given, rpm: 49000 });
    bad("belt", { ...given, rpm: 50000 });
    bad("belt", { kind: "flat", width: 25, small: 200, big: 200, centres: 600, torque: 1, rpm: 12000 });
  });
  it("turns down friction nothing has", () => {
    const given = { kind: "flat", width: 25, small: 50, big: 100, centres: 300, torque: 1, rpm: 1000 };
    for (const friction of [30, 1.2, 0]) refused("belt", { ...given, friction }, /friction can't be/);
    good("belt", { ...given, friction: 0.5 });
    // Euler's belt: a grip of e^(fθ). By hand, with 0.3 and 100 N of stretch.
    const wrap = Math.PI - 2 * Math.asin(50 / 600);
    const most = (2 * 100 * (Math.exp(0.3 * wrap) - 1)) / (Math.exp(0.3 * wrap) + 1);
    const r = sum("belt", { ...given, tension: 100, friction: 0.3 });
    held("Euler's belt", ["N it can pull", most, r.n.most], ["margin", most / (1.2 * 40), r.margin]);
  });
});

describe("springs", () => {
  const push = { wire: 1, outside: 10, coils: 10, free: 30, load: 25 };
  const twist = { wire: 1.2, outside: 12, turns: 5, arm: 25, pin: 7, torque: 0.2 };
  it("turns down one with no coils left to spring, and a lightest load above the heaviest (W28)", () => {
    refused("spring", { ...push, coils: 2 }, /coils/);
    refused("spring", { ...push, low: 40 }, /low can't be 40.*25/);
    refused("twistspring", { ...twist, low: 0.5 }, /low can't be 0.5.*0.2/);
    good("spring", { ...push, low: 24 });
    good("twistspring", { ...twist, low: 0.19 });
  });
  it("says that one worked over and over would snap", () => {
    // Zimmerli: 241 MPa of swing about 379 lasts for ever. Music wire of 1 mm breaks at 2,211 MPa, 0.67 of that in shear (Shigley, 10-3 to 10-9).
    const D = 9;
    const wahl = (4 * D - 1) / (4 * D - 4) + 0.615 / D;
    const half = (wahl * 8 * 12.5 * D) / Math.PI;
    const Su = 0.67 * 2211;
    const safe = 1 / (half / (241 / (1 - 379 / Su)) + half / Su);
    const r = bad("spring", { ...push, low: 0 });
    held("Zimmerli and Goodman by hand", ["safety", safe, r.n.tired], ["margin", safe / 1.2, r.margin]);
    expect.soft(good("spring", push).says).toMatch(/\(low: 0\) it isn't enough/);
    expect.soft(good("twistspring", twist).says).toMatch(/\(low: 0\) it isn't enough/);
    bad("twistspring", { ...twist, low: 0 });
  });
  it("says what it took for the wire and the ends", () => {
    const says = good("spring", push).says;
    expect.soft(says).toMatch(/\(mat: stainless\) it isn't enough/);
    expect.soft(says).toMatch(/\(ends: plain\) it isn't enough/);
    bad("spring", { ...push, mat: "stainless" });
    bad("spring", { ...push, ends: "plain" });
    expect.soft(good("twistspring", twist).says).toMatch(/\(mat: stainless\) it isn't enough/);
    bad("twistspring", { ...twist, mat: "stainless" });
    // One with plenty in hand says none of it.
    expect.soft(good("spring", { ...push, load: 5 }).says).not.toMatch(/isn't enough/);
  });
  it("says how thick a pin may be when nobody gives one", () => {
    const { pin: _, ...bare } = twist;
    const most = Number(/under ([\d.]+) mm/.exec(good("twistspring", bare).says)?.[1]);
    expect(most).toBeGreaterThan(7);
    good("twistspring", { ...bare, pin: most });
    bad("twistspring", { ...bare, pin: most * 1.04 });
  });
});

describe("a ball bearing", () => {
  it("owns up to the hours nobody asked for (WW6)", () => {
    const given = { code: "608", radial: 120, rpm: 1500, axial: 400 };
    const r = bad("bearing", given);
    expect.soft(r.says).not.toMatch(/You asked for/);
    expect.soft(r.says).toMatch(/didn't say how long.*\(hours\).*5,000/);
    // ISO 281 by hand: 12.4 × 400 / 1370 is 3.62, between 3.45 where Y is 1.15 and 5.17 where it's 1.04, so 1.139. X is 0.56.
    const P = 0.56 * 120 + 1.139 * 400;
    held("ISO 281 by hand", ["hours", ((3336 / P) ** 3 * 1e6) / (60 * 1500), r.n.hours, 2]);
    expect.soft(bad("bearing", { ...given, hours: 6000 }).says).toMatch(/You asked for 6,000/);
    good("bearing", { ...given, hours: 2000 });
  });
  it("says when knocks would undo it", () => {
    expect.soft(good("bearing", { code: "608", radial: 350, rpm: 1500 }).says).toMatch(/\(rough: yes\) it isn't enough/);
    bad("bearing", { code: "608", radial: 350, rpm: 1500, rough: "yes" });
    expect.soft(good("bearing", { code: "608", radial: 150, rpm: 1500 }).says).not.toMatch(/rough/);
  });
  it("won't spin one faster than its grease and seals stand", () => {
    // NSK lists contact seals and shields in grease: 6000 at 22,000 and 30,000 rpm, 6200 at 18,000 and 28,000, 6800 at 24,000 and 34,000. SKF has 608-2RS1 at 22,000 and 6202-2RSH at 13,000, Schaeffler 6206-2RSR at 6,700.
    for (const [code, sealed] of [
      ["6000", 22000],
      ["6200", 18000],
      ["608", 22000],
      ["6202", 13000],
      ["6206", 6700],
    ] as const) {
      good("bearing", { code: `${code}-2RS`, radial: 20, rpm: sealed * 0.75, hours: 100 });
      bad("bearing", { code: `${code}-2RS`, radial: 20, rpm: sealed * 1.02, hours: 100 });
      bad("bearing", { code, radial: 20, rpm: sealed * 1.02, hours: 100 });
    }
    good("bearing", { code: "6000ZZ", radial: 20, rpm: 27000, hours: 100 });
    bad("bearing", { code: "6000ZZ", radial: 20, rpm: 30500, hours: 100 });
    expect.soft(bad("bearing", { code: "608", radial: 5, rpm: 200000 }).says).toMatch(/200,000/);
  });
});

/** m/s at the rim of something this wide. */
const rimOf = (across: number, rpm: number) => (Math.PI * across * rpm) / 60000;
/** How much is left in hand when it's stretched by its own weight: its density times its speed squared in a thin ring, less in a flat disc. Steel and aluminium from their standards: 0.6 of the 235 and 240 MPa they give at. PLA that has to hold for good: 1.3 MPa. */
const whole = (mat: "steel" | "al" | "pla" | "pine", v: number, shape = 1) => {
  const [rho, may] = { steel: [7850, 141], al: [2700, 144], pla: [1240, 1.3], pine: [460, 0.1263] }[mat];
  return may / ((shape * rho * v * v) / 1e6);
};

describe("balancing something that would fly apart (A29)", () => {
  const fly = { kg: 2, rpm: 30000, at: 100, kind: "flywheel", across: 250, off: 0.0001, goes: 2 };
  it("fails it, however well it's balanced", () => {
    // The reporter's own sum: a solid steel disc at 393 m/s has 499 MPa in its middle, and mild steel breaks at 360.
    const v = rimOf(250, 30000);
    held("(3 + 0.3)/8 × 7850 × 393²", ["MPa", 499, 0.4125 * 7850e-6 * v * v]);
    expect.soft(bad("balance", fly).says).toMatch(/^Its rim goes round at 393 m\/s.*burst.*\(mat\).*PLA/);
    held(
      "ρv² by hand",
      ["thin steel ring", whole("steel", v), bad("balance", { ...fly, mat: "steel" }).margin],
      ["steel, no hole", whole("steel", v, 3.3 / 8), bad("balance", { ...fly, mat: "steel", hole: 0 }).margin],
      ["steel, 10 mm hole", whole("steel", v, (3.3 + 0.7 * 0.04 ** 2) / 4), bad("balance", { ...fly, mat: "steel", hole: 10 }).margin],
      ["printed PLA", whole("pla", v), bad("balance", fly).margin],
    );
  });
  it("draws the line where the ring gives out", () => {
    for (const [mat, v] of [
      ["pla", 32.4],
      ["steel", 134],
      ["al", 230.9],
    ] as const) {
      expect(whole(mat, v)).toBeCloseTo(1, 1);
      const edge = (v * 60000) / (Math.PI * 250);
      good("balance", { ...fly, mat, rpm: Math.floor(edge * 0.99) });
      const r = bad("balance", { ...fly, mat, rpm: Math.ceil(edge * 1.01) });
      expect.soft(r.fixes?.some((f) => "rpm" in f.change)).toBe(true);
    }
  });
  it("says what it took it to be made of, and only when that matters", () => {
    const fan = { kg: 1.2, rpm: 3000, at: 90, off: 0.0005, across: 200 };
    expect(whole("pla", rimOf(200, 3000))).toBeGreaterThan(1);
    expect(whole("pine", rimOf(200, 3000))).toBeLessThan(1);
    expect.soft(good("balance", fan).says).toMatch(/solid print in PLA.*\(mat: pine\).*burst/);
    bad("balance", { ...fan, mat: "pine" });
    expect.soft(good("balance", { ...fan, mat: "pla" }).says).toMatch(/Print it solid and lying flat/);
    expect.soft(good("balance", { ...fan, mat: "al" }).says).not.toMatch(/burst|PLA/);
    expect.soft(good("balance", { ...fan, rpm: 300 }).says).not.toMatch(/burst|PLA/);
    // Nobody said how wide it is, so its rim is where the weight goes, and it may well be wider.
    const open = without(fan, "across");
    expect.soft(good("balance", open).says).toMatch(/\(across\).*burst/);
    bad("balance", { ...open, across: 400 });
    expect.soft(good("balance", { ...open, mat: "al" }).says).not.toMatch(/\(across\)/);
  });
  it("lets a print go faster if it only spins for minutes", () => {
    const given = { ...fly, rpm: 3000 };
    expect.soft(bad("balance", given).says).toMatch(/\(steady: no\), it holds/);
    good("balance", { ...given, steady: "no" });
    // PLA may have 16 MPa for a short while.
    const edge = (Math.sqrt(16e6 / 1240) * 60000) / (Math.PI * 250);
    good("balance", { ...fly, steady: "no", rpm: Math.floor(edge * 0.99) });
    expect.soft(bad("balance", { ...fly, steady: "no", rpm: Math.ceil(edge * 1.01) }).says).not.toMatch(/steady/);
  });
  it("holds a grinding wheel to its label, or to the weakest there are (W17)", () => {
    const wheel = { kg: 2, rpm: 6000, at: 80, off: 0.02, kind: "grinding wheel", across: 200 };
    const r = bad("balance", wheel);
    // ISO 21940-11: G 1 lets 2 kg be 9549 × 1 × 2 / 6000 = 3.18 g·mm out, and it's 40.
    held("ISO 21940-11", ["g·mm it may be out", (9549 * 2) / 6000, r.n.may], ["margin", 3.183 / 40, r.margin]);
    for (const kind of ["grinder", "grinding disc", "a grinding wheel"]) expect(sum("balance", { ...wheel, kind }).margin).toBeCloseTo(r.margin, 9);
    // ANSI B7.1, in Machinery's Handbook: 5,500 ft/min for the weakest, unless its maker says more.
    const true_ = { ...wheel, off: 0.0002 };
    const edge = (5500 * 0.3048) / 60 / rimOf(200, 1);
    expect.soft(good("balance", { ...true_, rpm: Math.floor(edge * 0.99) }).says).toMatch(/label.*\(most\)/);
    expect.soft(bad("balance", { ...true_, rpm: Math.ceil(edge * 1.01) }).says).toMatch(/grinding wheel.*burst.*\(most\)/);
    good("balance", { ...true_, rpm: 4400, most: 4400 });
    expect.soft(bad("balance", { ...true_, rpm: 4500, most: 4400 }).says).toMatch(/4,400/);
    refused("balance", without(wheel, "across"), /\(across\).*\(most\)/);
    good("balance", { ...without(true_, "across"), rpm: 2000, most: 4400 });
  });
  it("judges a spindle as a spindle (W17)", () => {
    const given = { kg: 2, rpm: 6000, at: 80, off: 0.005, kind: "motor spindle", across: 200, mat: "steel" };
    held("ISO 21940-11, G 2.5", ["margin", (9549 * 2.5 * 2) / 6000 / 10, bad("balance", given).margin]);
    good("balance", { ...given, off: 0.0035 });
    expect(sum("balance", { ...given, kind: "fly wheel" }).margin).toBeCloseTo(sum("balance", { ...given, kind: "flywheel" }).margin, 9);
  });
  it("owns up to how far off centre it took it to be", () => {
    // 0.1 mm of 2 kg is 200 g·mm, and G 6.3 at 600 rpm allows 9549 × 6.3 × 2 / 600 = 200.5.
    const given = { kg: 2, rpm: 600, at: 50 };
    expect.soft(good("balance", given).says).toMatch(/\(off\).*a tenth of a millimetre/);
    expect.soft(good("balance", { ...given, off: 0.1 }).says).not.toMatch(/tenth/);
    bad("balance", { ...given, off: 0.11 });
    expect.soft(bad("balance", { ...given, rpm: 700 }).says).toMatch(/\(off\).*a tenth of a millimetre/);
  });
  it("turns down what can't be", () => {
    refused("balance", { ...fly, hole: 250 }, /hole/);
    refused("balance", { ...fly, mat: "blorp" }, /blorp/);
    refused("balance", { ...fly, most: 0 }, /most/);
  });
});

describe("stopping something that would fly apart, or whose brake gets too hot", () => {
  const spin = { kg: 5, across: 250, rpm: 30000, torque: 50, metal: 5 };
  it("fails it, however fast it stops (A29)", () => {
    const v = rimOf(250, 30000);
    expect.soft(bad("stopping", spin).says).toMatch(/393 m\/s.*burst.*\(mat2\).*PLA/);
    held(
      "ρv² by hand",
      ["all at the rim", whole("steel", v), bad("stopping", { ...spin, mat2: "steel", ring: "yes" }).margin],
      ["nobody said", whole("steel", v), bad("stopping", { ...spin, mat2: "steel" }).margin],
      ["a disc with a hole for its shaft", whole("steel", v, 3.3 / 4), bad("stopping", { ...spin, mat2: "steel", ring: "no" }).margin],
    );
    for (const [mat2, most] of [
      ["pla", 32.4],
      ["steel", 134],
    ] as const) {
      const edge = (most * 60000) / (Math.PI * 250);
      good("stopping", { ...spin, mat2, rpm: Math.floor(edge * 0.99) });
      bad("stopping", { ...spin, mat2, rpm: Math.ceil(edge * 1.01) });
    }
  });
  it("finds the rim of something known only by its kg·m²", () => {
    // A plain disc of 5 kg with 0.4 kg·m² is √(2 × 0.4 / 5) = 0.4 m out to its rim: 25.1 m/s at 600 rpm, and PLA's 32.4 at 773.
    const given = { kg: 5, inertia: 0.4, torque: 4, metal: 1 };
    good("stopping", { ...given, rpm: 760 });
    bad("stopping", { ...given, rpm: 790 });
    good("stopping", { ...given, rpm: 790, across: 500 });
  });
  it("counts the wheels of something that rolls, whose rims go as fast as it does", () => {
    const cart = { kg: 80, wheel: 280, torque: 40, metal: 3, share: 1 };
    good("stopping", { ...cart, speed: 32 });
    expect.soft(bad("stopping", { ...cart, speed: 33 }).says).toMatch(/33 m\/s.*burst/);
    good("stopping", { ...cart, speed: 33, mat2: "al" });
  });
  it("asks for the metal that takes the heat, once anything hangs on it (W27)", () => {
    const given = { kg: 5, across: 250, rpm: 3000, torque: 2, within: 10, stops: 200, area: 100, mat2: "steel" };
    refused("stopping", given, /metal/);
    refused("stopping", without(given, "stops"), /metal/);
    refused("stopping", without(given, "area"), /metal/);
    // Half of 5 kg × 0.125² × 314² / 2 is 1,928 J. On 50 g of steel each stop is 83.6 °C, and in 18 s 100 cm² sheds 1.8 J/°C of 23, so it settles at 1,110 °C hotter: Shigley, section 16-9.
    const E = (0.5 * 5 * 0.125 ** 2 * (100 * Math.PI) ** 2) / 2;
    const rise = E / (0.05 * 461) / (1 - Math.exp((-10 * 0.01 * 18) / (0.05 * 461)));
    held("Shigley, 16-9", ["margin", 230 / rise, bad("stopping", { ...given, metal: 0.05 }).margin]);
    good("stopping", { ...given, metal: 0.4, stops: 20 });
  });
  it("says how much metal the brake needs when nobody asks", () => {
    const given = { kg: 5, across: 250, rpm: 3000, torque: 2, within: 10, mat2: "steel" };
    const E = (0.5 * 5 * 0.125 ** 2 * (100 * Math.PI) ** 2) / 2;
    const r = good("stopping", given);
    const least = Number(r.says.match(/needs ([\d.]+) kg of steel/)?.[1]);
    held("E / (461 J/kg °C × 230 °C)", ["kg", E / (461 * 230), least, 6]);
    good("stopping", { ...given, metal: least });
    bad("stopping", { ...given, metal: least * 0.9 });
    // Nothing worth a word.
    expect.soft(good("stopping", { ...given, rpm: 100 }).says).not.toMatch(/kg of/);
  });
  it("says when its weight at the rim, or a wet road, would undo it", () => {
    const given = { kg: 9, across: 250, rpm: 900, torque: 2, within: 4, mat2: "steel" };
    expect.soft(good("stopping", given).says).toMatch(/\(ring: yes\) it isn't enough/);
    bad("stopping", { ...given, ring: "yes" });
    expect.soft(good("stopping", { ...given, within: 10 }).says).not.toMatch(/ring/);
    const cart = { kg: 80, speed: 7, wheel: 660, torque: 200, metal: 5, within: 4 };
    expect.soft(good("stopping", cart).says).toMatch(/wet.*it isn't enough/);
    bad("stopping", { ...cart, grip: 0.25 });
  });
});

describe("a cam", () => {
  // The smooth way up is 10x³ - 15x⁴ + 6x⁵. Its hardest pull is 10/√3 times the lift over the time squared, 21 and 79 hundredths of the way up.
  const pull = (lift: number, rise: number, rpm: number) => ((10 / Math.sqrt(3)) * (lift / 1000) * ((rpm * Math.PI) / 30) ** 2) / ((rise * Math.PI) / 180) ** 2;
  it("asks what the follower weighs, once that decides whether it stays on (W27)", () => {
    held("10/√3 h ω²/β²", ["times gravity", 235, pull(10, 90, 3000) / 9.80665]);
    refused("cam", { lift: 10, rise: 90, rpm: 3000 }, /235 times.*\(kg\)/);
    const x = 0.7887;
    const up = 10 * (10 * x ** 3 - 15 * x ** 4 + 6 * x ** 5);
    held("what holds it down over 1.05 times what throws it up", ["margin", (0.2 * 9.80665 + up) / (1.05 * 0.2 * pull(10, 90, 3000)), bad("cam", { lift: 10, rise: 90, rpm: 3000, kg: 0.2, spring: 1 }).margin, 2]);
    // Below 191 rpm it drops away more slowly than things fall, whatever the follower weighs.
    expect(1.05 * pull(10, 90, 190)).toBeLessThan(9.80665);
    expect(1.05 * pull(10, 90, 192)).toBeGreaterThan(9.80665);
    good("cam", { lift: 10, rise: 90, rpm: 190 });
    refused("cam", { lift: 10, rise: 90, rpm: 192 }, /\(kg\)/);
    good("cam", { lift: 10, rise: 90, rpm: 192, kg: 0.2 });
  });
  it("asks for the weight wherever something else hangs on it", () => {
    const slow = { lift: 10, rise: 90, rpm: 60 };
    good("cam", slow);
    for (const extra of [{ side: "yes" }, { spring: 1 }, { preload: 5 }, { width: 8 }, { load: 20 }]) refused("cam", { ...slow, ...extra }, /\(kg\)/);
    good("cam", { ...slow, kg: 0.2, width: 8 });
  });
  it("says how thick it has to be when nobody does", () => {
    for (const [mat, load] of [
      ["steel", 30],
      ["pla", 10],
    ] as const) {
      const given = { lift: 10, rise: 90, rpm: 60, kg: 0.2, load, mat };
      const thick = Number(good("cam", given).says.match(/([\d.]+) mm thick/)?.[1]);
      expect(thick, `${mat} is ${thick} mm thick`).toBeGreaterThan(0.5);
      good("cam", { ...given, width: thick });
      bad("cam", { ...given, width: thick * 0.85 });
    }
  });
  it("says when a printed one would give way, and fails one that would burst", () => {
    const given = { lift: 0.5, rise: 90, rpm: 9000, base: 100, kg: 0.01 };
    const v = rimOf(201, 9000);
    expect.soft(good("cam", given).says).toMatch(/\(mat: pla\) it isn't enough/);
    held("ρv²", ["margin", whole("pla", v), bad("cam", { ...given, mat: "pla" }).margin]);
    expect(whole("steel", rimOf(201, 12500))).toBeGreaterThan(1);
    expect(whole("steel", rimOf(201, 13000))).toBeLessThan(1);
    good("cam", { ...given, mat: "steel", rpm: 12500 });
    expect.soft(bad("cam", { ...given, mat: "steel", rpm: 13000 }).says).toMatch(/burst/);
  });
});

describe("a cam that starts and stops", () => {
  it("presses on its nose with the whole spring whenever it's slow", () => {
    // A harmonic lift of 10 mm in 120° pulls hardest at the top: half of 10, times (180 / 120)², is 11.25 mm for each radian squared. So a flat foot sits on a bend of 20 + 10 - 11.25 = 18.75 mm there.
    // The spring pushes 10 N and 5 N/mm, so 60 N at the top. At 2,800 rpm the foot is flung up with 48 N of that, but as it starts and stops the nose has it all.
    const given = { law: "harmonic", flat: "yes", lift: 10, rise: 120, fall: 120, high: 60, base: 20, kg: 0.05, spring: 5, preload: 10, width: 8, mat: "steel" };
    const push = 10 + 5 * 10 + 0.05 * 9.80665;
    // Hertz, a flat on a bend, both of steel: √(N × E / 2(1 - ν²) / (π × width × radius)).
    const press = Math.sqrt((push * (210000 / (2 * (1 - 0.3 ** 2)))) / (Math.PI * 8 * 18.75));
    for (const rpm of [30, 1500, 2800]) {
      const r = good("cam", { ...given, rpm });
      held("Hertz", [`MPa at ${rpm} rpm`, press, r.n.stress], [`N at ${rpm} rpm`, push, r.n.push]);
    }
    // At a speed where it's flung harder than that, the start of the lift counts for more: 0.05 kg × 11.25 mm × ω², on top of the 10.5 N it starts with.
    const flung = 10 + 0.05 * 9.80665 + (0.05 * 11.25 * ((3000 * Math.PI) / 30) ** 2) / 1000;
    held("Newton", ["N at 3,000 rpm", flung, sum("cam", { ...given, rpm: 3000, spring: 5.5 }).n.push, 1.5]);
    // Nothing gets better for turning faster.
    for (const width of [2, 5]) {
      let last = Infinity;
      for (let rpm = 100; rpm <= 2800; rpm += 300) {
        const { margin } = sum("cam", { ...given, rpm, width });
        expect(margin, `${rpm} rpm, ${width} mm`).toBeLessThanOrEqual(last * 1.000001);
        last = margin;
      }
    }
  });
});

describe("noise that deafens at once", () => {
  it("is never nearly all right", () => {
    // 10 dB is ten times the energy. 143 dB through defenders that take off 13 is 130, the most for one bang; 150 is five times that.
    for (const [db, most] of [
      [135, 10 ** -0.5],
      [140, 0.1],
      [150, 0.01],
    ]) {
      const r = bad("ears", { db, hours: 0.0001 }, false);
      expect.soft(r.says).toMatch(/one bang can deafen you/);
      held("3 dB more is twice the energy", [`margin at ${db} dB`, most, r.margin]);
    }
    // And never better than the same noise for as long, only quieter.
    const day = (db: number) => sum("ears", { db, hours: 4, plugs: 17 }).margin;
    for (let db = 90; db < 158; db += 2) expect(day(db + 2), `${db + 2} dB`).toBeLessThan(day(db));
    bad("ears", { db: 131, hours: 1e-9 }, false);
    good("ears", { db: 129, hours: 1e-9 });
  });
});

describe("a rope round a post", () => {
  // Each turn multiplies the pull by e to the power of 2π times how much it rubs.
  const holds = (pull: number, mu: number, turns: number) => pull * Math.exp(2 * Math.PI * mu * turns);
  it("only says it holds a slippery rope when it worked one out (A24)", () => {
    const given = { load: 1000, pull: 60, turns: 2, mu: 0.3 };
    const r = good("capstan", given);
    held("e^(2πμn)", ["N at 0.3", holds(60, 0.3, 2), r.n.hold], ["N at 0.1", 211, holds(60, 0.1, 2)]);
    expect.soft(r.says).not.toMatch(/even if it's slippery/);
    expect.soft(r.says).toMatch(/new or wet.*slide/);
    expect.soft(JSON.stringify(r.sums)).toMatch(/211 N/);
    held("e^(2πμn)", ["margin with nothing said", holds(60, 0.1, 2) / 1000, bad("capstan", without(given, "mu")).margin]);
    // Five turns hold it even at 0.1, so there's nothing to add.
    expect(holds(60, 0.1, 5)).toBeGreaterThan(1000);
    expect.soft(good("capstan", { ...given, turns: 5 }).says).not.toMatch(/slide|slippery/);
    expect.soft(good("capstan", { load: 1000, pull: 60 }).says).toMatch(/even if it's slippery/);
    // Natural rope is never as slippery as that: 0.3 is its worst.
    expect.soft(good("capstan", { ...given, rope: "natural" }).says).not.toMatch(/slide/);
  });
});

describe("a pulley block", () => {
  it("never says it takes 190 N and 190 is what you have (AW6)", () => {
    // Four ropes with a tenth lost at each wheel hold 0.9 + 0.81 + 0.729 + 0.6561 = 3.0951 times the pull.
    const need = (60 * 9.80665) / 3.0951;
    held("60 kg × g / 3.0951", ["N", 190.11, need, 0.01]);
    const r = bad("hoist", { kg: 60, lines: 4, pull: 190 });
    held("as above", ["margin", 190 / need, r.margin, 0.01]);
    expect.soft(r.says).toMatch(/It takes 190\.1 N .* and 190 is what you have/);
    good("hoist", { kg: 60, lines: 4, pull: 191 });
    const rope = bad("hoist", { kg: 60, lines: 4, rope: 7 * 190 });
    expect.soft(rope.says).toMatch(/190\.1/);
    const [needs, may] = [...bad("hoist", { kg: 60, lines: 4, beam: 778.5 }).says.matchAll(/hold ([\d,.]+\d)/g)].map((m) => m[1]);
    expect.soft(needs).not.toBe(may);
  });
  it("names the rope and the hook when nobody says what they hold", () => {
    const r = good("hoist", { kg: 60, lines: 4 });
    const [rope, beam] = [...r.says.matchAll(/([\d,]+) N or more/g)].map((m) => Number(m[1].replace(",", "")));
    held("7 times the pull, and the load with the pull on top", ["N the rope breaks at", (7 * 60 * 9.80665) / 3.0951, rope], ["N on the hook", 60 * 9.80665 * (1 + 1 / 3.0951), beam]);
    good("hoist", { kg: 60, lines: 4, rope, beam });
    bad("hoist", { kg: 60, lines: 4, rope: rope * 0.97, beam });
    bad("hoist", { kg: 60, lines: 4, rope, beam: beam * 0.97 });
  });
  it("won't take ball bearings from somebody who has none (W33)", () => {
    refused("hoist", { kg: 60, lines: 4, wheels: "no ball bearings" }, /wheels/);
    // "Not dry" is read as oil on it now: 0.05 × 500 N × 2 faces × 50 mm is 2.5 N·m, and it wants 12.
    expect.soft(bad("clutch", { outer: 120, inner: 80, press: 500, want: 12, lining: "pad", oil: "not dry" }).says).toMatch(/2\.5 N·m/);
  });
});

describe("a coupling", () => {
  it("owns up to how far out of line it took the shafts to be (WW7)", () => {
    const r = good("coupling", { torque: 4, rpm: 1500 });
    expect.soft(r.says).toMatch(/0\.1 mm to one side \(off\).*0\.3° \(angle\)/);
    expect.soft(r.sums?.map(([k]) => k)).not.toContain("You have");
    const half = good("coupling", { torque: 4, rpm: 1500, off: 0.05 });
    expect.soft(half.says).toMatch(/0\.3° \(angle\)/);
    expect.soft(half.says).not.toMatch(/\(off\)/);
    const all = good("coupling", { torque: 4, rpm: 1500, off: 0.05, angle: 0.3 });
    expect.soft(all.says).not.toMatch(/\(off\)|\(angle\)/);
    expect.soft(all.sums?.map(([k]) => k)).toContain("You have");
    bad("coupling", { torque: 4, rpm: 1500, off: 0.25, angle: 0.3, kind: "jaw" });
  });
  it("picks a bigger one for a one cylinder engine, and says when rough work would need one (W34)", () => {
    const given = { torque: 4, rpm: 1500, load: "smooth", off: 0.05, angle: 0.3, bore: 11 };
    // Machine Design: 1 for smooth work, and 1.5 more for one cylinder, so 10 N·m. KTR's 25 mm one is good for 9 and its 30 mm one for 12.5.
    for (const driver of ["one cylinder engine", "single-cylinder petrol engine", "lawn mower engine", "moped engine"]) expect(good("coupling", { ...given, driver }).n.across, driver).toBe(30);
    expect(good("coupling", { ...given, driver: "engine" }).n.across).toBe(25);
    const quiet = good("coupling", { ...without(given, "load"), bore: 8 });
    expect.soft(quiet.says).toMatch(/\(load: harsh\).*isn't enough/);
    expect.soft(quiet.says).toMatch(/\(driver: engine\).*isn't enough/);
    expect.soft(good("coupling", { ...given, driver: "motor" }).says).not.toMatch(/isn't enough/);
  });
});

describe("a roller bearing", () => {
  it("won't spin faster than its grease and cage stand", () => {
    // INA lists HK0810 at 17,700 rpm in grease, Koyo and NTN at 20,000. NSK has 30205 at 7,100, NTN at 7,300, SKF at 7,500. NSK has NU204ET at 13,000 and N204W at 12,000.
    for (const [code, slowest, quickest] of [
      ["HK0810", 17700, 20000],
      ["30205", 7100, 7500],
      ["NU204", 12000, 13000],
    ] as const) {
      const given = { code, radial: 50, hours: 100 };
      good("roller", { ...given, rpm: slowest * 0.95 });
      expect.soft(bad("roller", { ...given, rpm: quickest * 1.02 }).says).toMatch(/grease/);
    }
    expect.soft(bad("roller", { code: "HK0810", radial: 5, rpm: 200000 }).margin).toBeLessThan(0.1);
  });
  it("owns up to the hours nobody asked for, and to the knocks", () => {
    // ISO 281: (30,800 / 5,000)^(10/3) million turns is 11,900 hours at 600 rpm. Knocks count half as much again, which leaves 3,080.
    const given = { code: "30205", radial: 5000, rpm: 600 };
    const life = (load: number) => ((30800 / load) ** (10 / 3) * 1e6) / (60 * 600);
    const r = good("roller", given);
    held("ISO 281", ["hours", life(5000), r.n.hours], ["with knocks", life(7500), sum("roller", { ...given, rough: "yes" }).n.hours]);
    expect.soft(r.says).toMatch(/\(rough: yes\) it isn't enough/);
    expect.soft(bad("roller", { ...given, rough: "yes" }).says).toMatch(/didn't say.*\(hours\).*5,000/);
    expect.soft(bad("roller", { ...given, hours: 20000 }).says).toMatch(/you want 20,000/);
    expect.soft(good("roller", { ...given, radial: 2000 }).says).not.toMatch(/rough/);
    // "Not smooth" is read as knocks now.
    const knocked = { code: "NU204", radial: 3200, rpm: 1000 };
    expect.soft(bad("roller", { ...knocked, rough: "not smooth" }).margin).toBe(bad("roller", { ...knocked, rough: "yes" }).margin);
  });
  it("says to look up the speed of one it only knows by its loads", () => {
    expect.soft(good("roller", { c: 9000, c0: 9000, radial: 500, rpm: 9000 }).says).toMatch(/how fast its maker lets it turn/);
    expect.soft(good("roller", { c: 9000, c0: 9000, radial: 500, rpm: 200 }).says).not.toMatch(/maker/);
  });
});

describe("how much something shakes", () => {
  it("asks for the unit, because the same number can mean a hundred times as much", () => {
    refused("shaking", { reading: 1.2, rpm: 1500 }, /unit/);
    // 1.2 g at 25 turns a second is 1.2 × 9,807 / 157 = 75 mm/s, where 1.2 mm/s would be fine.
    held("a / ω", ["mm/s", 74.9, bad("shaking", { reading: 1.2, unit: "g", rpm: 1500 }, false).n.mms]);
    good("shaking", { reading: 1.2, unit: "mm/s", rpm: 1500 });
  });
  it("reads metres a second, and millimetres written out (W18, WW1)", () => {
    held("ISO 10816-1, 1.8 mm/s for a small machine", ["margin at 12 mm/s", 1.8 / 12, bad("shaking", { reading: 0.012, unit: "m/s", rpm: 1500 }, false).margin], ["margin at 1.2", 1.5, good("shaking", { reading: 1.2, unit: "mm per second", rpm: 1500 }).margin]);
    good("shaking", { reading: 0.0012, unit: "m/s", rpm: 1500 });
    refused("shaking", { reading: 1.2, unit: "bars", rpm: 1500 }, /unit can't be bars/);
  });
});

describe("gears, racks, worms and chains that turn too fast", () => {
  it("bursts a train of gears", () => {
    // Teeth stand one module proud: 60 of module 2 go at 188.5 m/s where they meet at 30,000 rpm, and the tips of the 20 that they drive a tenth faster.
    const given = { teeth: [[60, 20]], mod: 2, rpm: 30000 };
    const v = rimOf(120, 30000) * 1.1;
    const r = bad("geartrain", given);
    held("ρv²", ["in PLA", whole("pla", v), r.margin], ["in steel", whole("steel", v), bad("geartrain", { ...given, mat: "steel" }).margin], ["in aluminium", whole("al", v), good("geartrain", { ...given, mat: "al" }).margin]);
    expect.soft(r.says).toMatch(/burst.*\(mat\).*PLA/);
    const edge = (32.4 / v) * 30000;
    good("geartrain", { ...given, rpm: Math.floor(edge * 0.99) });
    bad("geartrain", { ...given, rpm: Math.ceil(edge * 1.01) });
    // It turns the wrong teeth down as well, and one change puts both right.
    bad("geartrain", { teeth: [[10, 40]], mod: 4, rpm: 18000 });
    expect.soft(good("geartrain", without(given, "mod")).says).toMatch(/\(mod\).*burst/);
    expect.soft(good("geartrain", { teeth: [[18, 54]], rpm: 900 }).says).not.toMatch(/mod|burst/);
  });
  it("bursts planetary gears", () => {
    // Willis: with the ring held, the arm goes round 60 / (60 + 180) as fast as the sun, and planets of 60 spin back at half the sun's speed. So the sun's tips are the quickest, just.
    const given = { sun: 60, ring: 180, rpm: 30000 };
    const v = rimOf(62, 30000);
    expect(rimOf(120, 7500) + rimOf(62, 15000)).toBeLessThan(v);
    const r = bad("planetary", { ...given, mod: 1 });
    held("ρv²", ["in PLA", whole("pla", v), r.margin], ["in steel at 42,000 rpm", whole("steel", rimOf(62, 42000)), bad("planetary", { ...given, mod: 1, mat: "steel", rpm: 42000 }).margin]);
    good("planetary", { ...given, mod: 1, mat: "steel", rpm: 40000 });
    expect.soft(r.says).toMatch(/burst.*\(mat\).*PLA/);
    good("planetary", { ...given, mod: 1, rpm: 9900 });
    bad("planetary", { ...given, mod: 1, rpm: 10100 });
    // With the sun held and the ring driven, the ring is the quickest. Its teeth and a bit of rim to hold them make it five teeth wider.
    held("ρv²", ["the ring's outside", whole("pla", rimOf(185, 6000)), bad("planetary", { ...given, mod: 1, rpm: 6000, hold: "sun" }).margin]);
    // Small planets on a big arm: with the ring held they go round with it, and spin backwards as they go.
    const arm = 6000;
    const spin = Math.abs(arm - (arm * (1 + 180 / 120) - arm) * (120 / 30));
    held("both together", ["a planet", whole("pla", rimOf(150, arm) + rimOf(32, spin)), bad("planetary", { sun: 120, ring: 180, mod: 1, rpm: arm, hold: "ring", drive: "arm" }).margin]);
    expect.soft(good("planetary", given).says).toMatch(/\(mod\).*burst/);
    expect.soft(good("planetary", { sun: 18, ring: 54, rpm: 1500 }).says).not.toMatch(/mod|burst/);
  });
  it("bursts a rack's gear", () => {
    // Next to no load, because this is about bursting: at 30 m/s printed teeth have 11 times the load on them (Barth, in Shigley 14-1).
    const given = { mod: 2, teeth: 40, torque: 0.01, rpm: 30000 };
    const v = rimOf(84, 30000);
    held("ρv²", ["in PLA", whole("pla", v), bad("rack", given).margin], ["in steel", whole("steel", v), good("rack", { ...given, mat: "steel" }).margin]);
    good("rack", { ...given, rpm: 7200 });
    bad("rack", { ...given, rpm: 7500 });
    good("rack", without(given, "rpm"));
  });
  it("stops a worm where nobody has figures for it", () => {
    // ANSI/AGMA 6034 rates worms up to 6,000 ft/min of sliding, 30 m/s. A thread of module 1 on 22 mm climbs at 2.6°.
    const given = { teeth: 40, mod: 1, d: 22 };
    const edge = (30 / rimOf(22, 1)) * Math.cos(Math.atan(1 / 22));
    good("worm", { ...given, rpm: Math.floor(edge * 0.99) });
    expect.soft(bad("worm", { ...given, rpm: Math.ceil(edge * 1.01) }).says).toMatch(/slides at 30\.\d m\/s/);
    bad("worm", { ...given, rpm: 200000 });
  });
  it("counts how hard a chain pulls on itself", () => {
    // A metre of No. 25 weighs 0.13 kg, so going round at v it's stretched by 0.13 v². It breaks at 3,475 N (ASME B29.1) and may have a seventh of that, over rpm to the 0.04 for tiring.
    const given = { kind: "25", small: 17, big: 17, centres: 150, torque: 0.003 };
    const left = (rpm: number) => 3475 / 7 / rpm ** 0.04 / (0.13 * ((17 * 6.35 * rpm) / 60000) ** 2 + (2000 * Math.PI * 0.003) / (17 * 6.35));
    expect(left(27500)).toBeGreaterThan(1);
    expect(left(28500)).toBeLessThan(1);
    held("q v²", ["margin", left(27500), good("chain", { ...given, rpm: 27500 }).margin], ["margin", left(28500), bad("chain", { ...given, rpm: 28500 }).margin]);
    expect.soft(bad("chain", { ...given, rpm: 40000 }).says).toMatch(/72 m\/s/);
  });
  it("doesn't send anybody to buy gears or a coupling that would burst", () => {
    const gears = good("whichdrive", { torque: 0.5, apart: 1200, rpm: 20000, ratio: 2 });
    expect.soft(gears.says).toMatch(/^Use a toothed belt/);
    expect.soft(gears.sums?.find(([k]) => k === "Gears")?.[1]).toMatch(/^no: .*burst/);
    // KTR's smallest jaw coupling, 14 mm across, may do 30 m/s: 40,900 rpm.
    const line = { torque: 0.1, ratio: 1, apart: 0 };
    good("whichdrive", { ...line, rpm: 40000 });
    bad("whichdrive", { ...line, rpm: 42000 });
    // One that carries 100 N·m is 65 mm across: 8,800 rpm.
    good("whichdrive", { ...line, torque: 100, rpm: 8700 });
    bad("whichdrive", { ...line, torque: 100, rpm: 9000 });
  });
});

describe("what nobody said, and what would undo it", () => {
  it("says so in the answer, and only when it would", () => {
    for (const [id, given, says, harder, easy] of [
      ["clutch", { outer: 120, inner: 80, press: 500, lining: "pad", want: 12 }, /\(oil: yes\) it isn't enough/, { oil: "yes" }, { want: 2 }],
      ["bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }, /\(oil: yes\) it isn't enough/, { oil: "yes" }, { want: 6 }],
      ["chain", { kind: "35", small: 17, big: 51, centres: 300, torque: 16, rpm: 600 }, /\(load: harsh\) it isn't enough/, { load: "harsh" }, { torque: 6 }],
      ["chain", { kind: "35", small: 17, big: 51, centres: 300, torque: 20, rpm: 600 }, /\(driver: engine\) it isn't enough/, { driver: "engine" }, { torque: 6 }],
      ["slip", { on: "rubber", under: "concrete", kg: 20, slope: 15 }, /\(wet: yes\) it isn't enough/, { wet: "yes" }, { slope: 5 }],
    ] as [string, Given, RegExp, Given, Given][]) {
      expect.soft(good(id, given).says, id).toMatch(says);
      bad(id, { ...given, ...harder });
      expect.soft(good(id, { ...given, ...easy }).says, id).not.toMatch(says);
    }
    // One that finds the pull by itself finds a harder one.
    expect.soft(good("bandbrake", { across: 200, wrap: 270, want: 20 }).says).toMatch(/\(oil: yes\) it isn't enough/);
    expect.soft(good("bandbrake", { across: 200, wrap: 270, want: 20, oil: "yes" }).says).not.toMatch(/oil/);
  });
  it("judges the kind that was meant (W34)", () => {
    refused("bush", { kind: "cast nylon", load: 500, bore: 10, length: 10, rpm: 60 }, /both.*nylon/);
    // 500 N on 10 × 10 mm is 5 MPa, and Bunting gives nylon 2.76.
    held("Bunting's PV Data Chart", ["margin", 2.76 / 5, bad("bush", { kind: "nylon", load: 500, bore: 10, length: 10, rpm: 60 }).margin]);
    refused("clutch", { outer: 120, inner: 80, press: 500, want: 12, lining: "carbon steel" }, /lining can't be steel/);
    // Dry iron holds with 0.15 at worst: 0.15 × 500 N × 2 faces × 50 mm.
    held("Shigley, chapter 16", ["margin", 7.5 / 12, bad("clutch", { outer: 120, inner: 80, press: 500, want: 12, lining: "iron" }).margin]);
    const chain = { kind: "35", small: 17, big: 51, centres: 300, torque: 14, rpm: 600 };
    refused("chain", { ...chain, load: "not smooth" }, /load/);
    // Before, the motor in motorbike was read. Now a phrase with a word in it that nobody knows is asked about.
    refused("chain", { ...chain, driver: "motorbike engine" }, /driver can't be motorbike engine\. Use motor, engine/);
    expect(good("chain", { ...chain, driver: "engine" }).margin).toBeLessThan(good("chain", chain).margin);
    // Machinery's Handbook, table 15: 1.7 for harsh work and an engine. The plates may have a seventh of 7,820 N, over 600 to the 0.04.
    const pull = (2000 * Math.PI * 14) / (17 * 9.525);
    held("Machinery's Handbook", ["margin", 7820 / 7 / 600 ** 0.04 / (1.7 * pull), bad("chain", { ...chain, load: "harsh", driver: "engine" }).margin, 2]);
  });
  it("counts what's wet or icy, whichever word says so (W16)", () => {
    const given = { on: "rubber", kg: 20, slope: 20 };
    const wet = (0.3 * Math.cos((20 * Math.PI) / 180)) / 1.5 / Math.sin((20 * Math.PI) / 180);
    for (const under of ["wet concrete", "oily concrete", "damp concrete"]) held("RoyMech: 0.3 for wet rubber, less a third", [under, wet, bad("slip", { ...given, under }).margin]);
    expect(bad("slip", { ...given, under: "concrete", wet: "yes" }).margin).toBeCloseTo(wet, 3);
    refused("slip", { ...given, under: "icy concrete" }, /ice.*mu/);
    good("slip", { ...given, under: "concrete" });
    good("slip", { ...given, under: "wet concrete", slope: 10 });
  });
});

describe("an OK that would have hung on something nobody said", () => {
  /** It says so in the answer, saying it makes it fail, and it says nothing of the kind where it makes no odds. */
  const owns = (id: string, given: Given, says: RegExp, harder: Given, easy?: Given) => {
    expect.soft(good(id, given).says, `${id} ${JSON.stringify(given)}`).toMatch(says);
    const r = bad(id, { ...given, ...harder }, false);
    expect.soft(r.says).not.toMatch(says);
    if (easy) expect.soft(good(id, { ...given, ...easy }).says, `${id} ${JSON.stringify(easy)}`).not.toMatch(says);
    return r;
  };
  it("is louder in a room than out in the open", () => {
    // Half a ball of sound: 88 dB at a metre is 96 of sound power, and 78.5 three metres away. Sabine: 30 m³ that rings for half a second swallows as much as 9.66 m² of open window, so its walls send back 4 / 9.66.
    const power = 88 + 10 * Math.log10(2 * Math.PI);
    const inside = power + 10 * Math.log10(1 / (18 * Math.PI) + 4 / ((0.161 * 30) / 0.5));
    const r = owns("noise", { db: 88, at: 3 }, /In a room \(room: its m³\).*may be too loud/, { room: 30 }, { db: 60 });
    held("Sabine", ["dB in the room", inside, r.n.total, 0.01], ["margin", 10 ** ((80 - inside) / 20), r.margin]);
  });
  it("lets a low hum and an air hole out of a quiet box", () => {
    const given = { mat: "mdf", t: 18, lined: 50, want: 15 };
    const hum = owns("quietbox", given, /low hum \(hz: 125\) it isn't enough/, { hz: 125 }, { want: 5 });
    // The mass law, 20 log(kg/m² × Hz) - 48, for 18 mm at 720 kg/m³. It holds down there. At 500 Hz MDF is on its flat stretch, and keeps in less than the law says.
    held("NRC Building Digest 239", ["dB kept in at 125 Hz", 20 * Math.log10(720 * 0.018 * 125) - 48, hum.n.solid, 0.5]);
    expect.soft(good("quietbox", given).n.solid).toBeGreaterThan(hum.n.solid + 6);
    const hole = owns("quietbox", given, /\(holes: 40\) it isn't enough/, { holes: 40 }, { want: 5 });
    // 40 cm² of the 0.8 m² round a box 40 cm each way is a two hundredth, and that alone lets out all but 23 dB.
    expect(hole.n.kept).toBeLessThan(10 * Math.log10(200));
  });
  it("loses more in a printed worm, and won't hold with two threads", () => {
    const given = { teeth: 40, mod: 1, d: 22, rpm: 1500, torque: 0.2, want: 1.5, hold: "yes" };
    // The easy case was ten times the twist. But 1.5 N·m is 75 N on the wheel, and printed teeth 14.7 mm wide have 75 / (14.7 x 0.39) = 13 MPa from that, which they don't stand for long however hard the worm is turned.
    const printed = owns("worm", given, /\(mu: 0\.2\) it isn't enough/, { mu: 0.2 }, { want: 0.3 });
    // Shigley, equation 13-46: (cos 20° - 0.2 tan λ) / (cos 20° + 0.2 / tan λ), where tan λ is 1 / 22.
    const cos = Math.cos(Math.PI / 9);
    held("Shigley, equation 13-46", ["N·m out", (0.2 * 40 * (cos - 0.2 / 22)) / (cos + 0.2 * 22), printed.n.torque]);
    owns("worm", given, /\(starts: 2\) it isn't enough/, { starts: 2 }, { hold: "no", torque: 0.29 });
    // With nobody saying how hard it's turned, it says how hard to turn it, and that's more for a printed one.
    expect.soft(good("worm", without(given, "torque")).says).toMatch(/^Turn the worm with .*\(mu: 0\.2\) it isn't enough/);
  });
  it("never leaves something that slides on its thread to hold anything over people", () => {
    const fit = /Never trust that over people: fit a brake/;
    expect.soft(good("worm", { teeth: 40, mod: 1, d: 22, rpm: 1500, hold: "yes" }).says).toMatch(fit);
    expect.soft(good("worm", { teeth: 40, mod: 1, d: 22, rpm: 1500 }).says).toMatch(fit);
    expect.soft(good("whichslide", { push: 500, travel: 300, speed: 5, stay: "yes" }).says).toMatch(/^Use a lead screw .*Never trust that over people: fit a brake/);
    expect.soft(good("whichdrive", { torque: 0.5, apart: 60, rpm: 600, ratio: 40, square: "yes", stay: "yes" }).says).toMatch(/^Use a worm gearbox.*Never trust that over people: fit a brake/);
    expect.soft(good("whichslide", { push: 500, travel: 300, speed: 5 }).says).not.toMatch(fit);
  });
  it("holds half as much with one side of a plate, and less with a softer lining", () => {
    const given = { outer: 120, inner: 80, press: 500, want: 9 };
    // Moulded lining rubs 0.2 at worst: 0.2 × 500 N × 50 mm, for each side that rubs.
    held("Shigley, chapter 16", ["with one side", 5 / 9, owns("clutch", given, /\(faces: 1\) it isn't enough/, { faces: 1 }, { want: 4 }).margin]);
    // 500 N over 2π × 40 × 20 mm² is 0.099 MPa at the inside edge. Felt may have 0.06.
    held("Shigley, chapter 16", ["felt", 0.06 / (500 / (2 * Math.PI * 800)), owns("clutch", given, /\(lining: felt\) it isn't enough/, { lining: "felt" }).margin]);
    expect.soft(good("clutch", { ...given, press: 100, want: 0.5 }).says).not.toMatch(/lining/);
    expect.soft(good("bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }).says).toMatch(/\(lining: leather\) it isn't enough/);
    expect.soft(good("bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30, lining: "lining" }).says).not.toMatch(/lining:/);
  });
  it("says what one stop was taken to be", () => {
    // Half of 5 kg × 0.125² m² turning at 900 rpm holds 173.5 J, and 10 g of steel takes 461 J a kilo for each degree.
    const joules = 0.25 * 5 * 0.125 ** 2 * ((900 * Math.PI) / 30) ** 2;
    const wheel = { kg: 5, across: 250, rpm: 900, torque: 2, mat2: "steel" };
    const hot = owns("stopping", { ...wheel, metal: 0.01 }, /printed plastic touches it \(hot: 50\) it's too hot/, { hot: 50 }, { metal: 0.05 });
    held("Shigley, section 16-9", ["°C", 20 + joules / (0.01 * 461), hot.n.peak]);
    expect.soft(good("stopping", { ...wheel, metal: 0.05 }).says).toMatch(/turns, with the power off\. One stop heats the brake to/);
    expect.soft(good("stopping", { ...wheel, metal: 0.05, driven: 0.2 }).says).not.toMatch(/power off/);
    // Tyres that rub 0.5 with three tenths of the weight on them slow it at 0.15 g. With half on them it's a quarter of g.
    const bike = { kg: 90, speed: 5, wheel: 660, torque: 200, within: 3 };
    const light = owns("stopping", bike, /\(share: 0\.3\) it isn't enough/, { share: 0.3 }, { within: 4 });
    held("speed over how fast it slows", ["seconds", 5 / (0.15 * 9.80665), light.n.time], ["and with half", 5 / (0.25 * 9.80665), good("stopping", bike).n.time]);
    expect.soft(good("stopping", bike).says).toMatch(/ m, on the level\./);
  });
  it("lets no less of a cam's follower stick out than has to", () => {
    // The roller hits the guide at the top unless half of it, and half the lift, are out of the guide half way up: 10 mm here.
    // Machinery's Handbook: what's left of the push is 1 - rubbing × tan(angle) × (2 × out + guide) / guide, and half of it has to be.
    const given = { lift: 10, rise: 90, rpm: 60, load: 50, kg: 0.2 };
    const angle = good("cam", given).n.angle;
    const left = (out: number, guide: number) => 1 - 0.15 * Math.tan((angle * Math.PI) / 180) * ((2 * out + guide) / guide);
    held("Machinery's Handbook", ["margin", left(10, 3) / 0.5, bad("cam", { ...given, guide: 3 }).margin, 2]);
    expect(left(0, 3), "it held when none was taken to stick out").toBeGreaterThan(0.5);
    expect(good("cam", { ...given, guide: 20 }).says).toMatch(/\(over\), so it's taken as 10 mm, about the least it can be/);
    expect(good("cam", { ...given, guide: 20, over: 12 }).says).not.toMatch(/over/);
    // Nobody said it presses on something, so it says that it counted nothing.
    expect(good("cam", { lift: 10, rise: 90, rpm: 60, kg: 0.2 }).limits).toMatch(/say how hard \(load\)/);
    expect(good("cam", given).limits).not.toMatch(/\(load\)/);
  });
  it("says which thickness to print only if a print wouldn't burst", () => {
    // 201 mm across at 9,000 rpm is 95 m/s at the edge. A solid print in PLA holds together up to 32.
    const fast = { lift: 0.5, rise: 90, rpm: 9000, base: 100, kg: 0.01 };
    held("π × width × speed", ["m/s", rimOf(201, 9000), 94.7, 0.5]);
    expect.soft(good("cam", fast).says).not.toMatch(/if it's printed/);
    expect.soft(good("cam", { ...fast, rpm: 2000 }).says).toMatch(/if it's printed in PLA/);
  });
  it("says when a harder job would need another drive", () => {
    for (const push of [5, 40, 90, 200, 600, 1500, 3000])
      for (const speed of [20, 400]) {
        const given = { push, travel: 300, speed };
        const pick = (more: Given) => {
          const r = sum("whichslide", { ...given, ...more });
          return r.ok ? r.says.split(". ")[0] : "nothing";
        };
        const now = sum("whichslide", given);
        if (!now.ok) continue;
        expect.soft(/\(load: harsh\) it isn't enough/.test(now.says), `${push} N, harsh: ${now.says}`).toBe(pick({ load: "harsh" }) !== pick({}));
        expect.soft(/\(stay: yes\), it isn't enough/.test(now.says), `${push} N, stay: ${now.says}`).toBe(pick({ stay: "yes" }) !== pick({}));
        expect.soft(/\(within: 0\.2\) it takes something else/.test(now.says), `${push} N, exact: ${now.says}`).toBe(pick({ within: 0.2 }) !== pick({}));
      }
    // A belt lets a lift down as soon as the power goes off.
    expect.soft(good("whichdrive", { torque: 0.4, rpm: 600, ratio: 3, apart: 120 }).says).toMatch(/^Use a toothed belt.*as a lift does \(stay: yes\), it isn't enough/);
    expect.soft(good("whichdrive", { torque: 0.4, rpm: 600, ratio: 3, apart: 120, stay: "no", load: "smooth" }).says).toMatch(/would do as well\.$/);
  });
  it("never does better with more push along a bearing", () => {
    let last = Infinity;
    for (let axial = 0; axial <= 1200; axial += 4) {
      const { margin } = sum("bearing", { code: "625", radial: 585, axial, rpm: 9000, hours: 100 });
      expect(margin, `${axial} N along the shaft`).toBeLessThanOrEqual(last);
      last = margin;
    }
  });
  it("counts a push along a bearing", () => {
    // ISO 281: a 30205 counts 0.4 of what's across it and 1.6 of what's along it. 30,800 N over that, to the 10/3, is its life in millions of turns.
    const taper = owns("roller", { code: "30205", radial: 5000, rpm: 600 }, /\(axial\) it isn't enough/, { axial: 5000 }, { radial: 2000 });
    held("ISO 281", ["hours", ((30800 / 10000) ** (10 / 3) * 1e6) / 36000, taper.n.hours]);
    owns("roller", { code: "NU204", radial: 3000, rpm: 1000 }, /\(axial\) it isn't enough/, { axial: 3000 });
    // A 608 carries 3,336 N turning and 1,370 standing. 12.4 × 250 / 1,370 is 2.26, where ISO 281 counts 0.56 of what's across and 1.29 of what's along.
    const ball = owns("bearing", { code: "608", radial: 250, rpm: 1500 }, /\(axial\) it isn't enough/, { axial: 250 }, { radial: 100 });
    held("ISO 281", ["hours", ((3336 / (0.56 * 250 + 1.288 * 250)) ** 3 * 1e6) / 90000, ball.n.hours, 1.5]);
  });
  it("bends a printed screw", () => {
    // Euler: π² E I / L², on the 6 mm that's left inside its thread. Steel is 210 GPa and printed PLA 2.68 (Bambu Lab's sheet), and half of it is the most to use.
    const bows = (e: number) => (Math.PI ** 2 * e * ((Math.PI * 6 ** 4) / 64)) / 300 ** 2;
    const given = { d: 8, pitch: 2, load: 60, length: 300 };
    held("Euler", ["margin", bows(2680) / 2 / 60, owns("leadscrew", given, /Printed in PLA \(mat: pla\) it isn't enough/, { mat: "pla" }, { load: 5 }).margin]);
    expect(bows(210000) / 2).toBeGreaterThan(60);
  });
  it("warms a printed bearing, and judges a spindle more finely", () => {
    // Printed PLA, PETG and ABS go soft at 50 °C and up.
    owns("bush", { kind: "printed", load: 20, bore: 8, length: 10, rpm: 30 }, /\(temp: 60\), it isn't enough/, { temp: 60 });
    // Oil-filled bronze takes 71 °C, so at 60 it may shed 11 / 51 of the heat.
    const bronze = { kind: "bronze", load: 400, bore: 16, length: 20 };
    const pv = ((400 / 320) * Math.PI * 16 * 600) / 60000;
    held("Bunting's PV Data Chart", ["margin", (1.75 * 11) / 51 / pv, owns("bush", { ...bronze, rpm: 600 }, /\(temp: 60\), it isn't enough/, { temp: 60 }, { rpm: 100 }).margin]);
    // ISO 21940-11: 2.5 mm/s for a spindle and 6.3 for most machines. At 3,000 rpm that's 7.96 and 20.1 µm, and this is 15 out.
    held("ISO 21940-11", ["margin", 2500 / (3000 * (Math.PI / 30)) / 15, owns("balance", { kg: 1, rpm: 3000, at: 50, off: 0.015, mat: "steel" }, /\(kind: spindle\), it isn't enough/, { kind: "spindle" }, { off: 0.005 }).margin]);
  });
  it("says that it took four feet", () => {
    const given = { kg: 8, rpm: 2800, stiff: 25 };
    expect.soft(good("mounts", given).says).toMatch(/^On 4 feet only/);
    expect.soft(good("mounts", { ...given, feet: 4 }).says).toMatch(/^Only/);
    bad("mounts", { ...given, feet: 8 });
  });
});

describe("what it offers for something that would burst", () => {
  it("offers nothing else when that's all that's wrong, and one slower speed", () => {
    for (const [id, given] of [
      ["balance", { kg: 2, rpm: 30000, at: 100, kind: "flywheel", across: 250, off: 0.0001, goes: 2 }],
      ["balance", { kg: 2, rpm: 5000, at: 100, off: 0.0001 }],
      ["stopping", { kg: 5, across: 250, rpm: 30000, torque: 50, metal: 5 }],
      ["stopping", { kg: 5, across: 250, rpm: 4000, torque: 5 }],
      ["geartrain", { teeth: [[60, 20]], mod: 2, rpm: 30000 }],
      ["rack", { mod: 2, teeth: 40, torque: 0.01, rpm: 30000 }],
      ["cam", { lift: 0.5, rise: 90, rpm: 9000, base: 100, kg: 0.01, mat: "pla" }],
    ] as [string, Given][]) {
      const says = bad(id, given).fixes!.map((f) => f.says);
      expect.soft(says.join(" "), `${id}: ${says.join(" / ")}`).not.toMatch(/as well|Stick|Give the brake|teeth/);
      expect
        .soft(
          says.filter((s) => /rpm|a minute/.test(s)),
          `${id}: ${says.join(" / ")}`,
        )
        .toHaveLength(1);
      expect.soft(says.length).toBeLessThanOrEqual(2);
    }
  });
  it("adds what stops it bursting to every other cure", () => {
    // Out of balance as well, and too fast for any print.
    const both = bad("balance", { kg: 1, rpm: 5000, at: 100, off: 0.3 });
    expect(both.fixes![0].says).toMatch(/^Stick .* Make it from .* as well, or it can burst\.$/);
    expect(both.fixes![0].change).toMatchObject({ mat: expect.anything(), goes: expect.anything() });
  });
});
