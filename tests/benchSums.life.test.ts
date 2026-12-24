// The sums about how long things last, and a few about water, heat and trials. Each is held to a published figure, or to a sum done by hand that doesn't use the Bench's own code.
// Then come the very inputs that once got an OK for something that isn't, each with a safe neighbour that must still get one.
import { describe, expect, it } from "vitest";
import { sum, SUMS } from "../src/bench/lab/book/index";
import { type Answer, crack, drop, life, span } from "../src/bench/lab/life";
import { left } from "../src/bench/materials/main";
import { toolbox } from "../src/bench/studio/tools";

type Given = Record<string, unknown>;
const KSI = 6.894757;
const HOURS = [1, 8, 19, 24];
/** Within so many per cent of the page, or of the sum by hand. */
const near = (got: number, want: number, per = 1) => expect(Math.abs(got / want - 1) * 100, `${got} where it should be ${want}`).toBeLessThanOrEqual(per);
const usual = (id: string): Given => SUMS.find((m) => m.id === id)?.usual as Given;
const ok = (id: string, given: Given): Answer => {
  const r = sum(id, given);
  expect(r.ok, `${id} ${JSON.stringify(given)} should hold. ${r.says}`).toBe(true);
  return r;
};
/** It has to fail, and every change it offers has to do what it says: put back, it gives the very margin it promised, and it's enough unless it says that it isn't. */
const fails = (id: string, given: Given, cured?: boolean): Answer => {
  const r = sum(id, given);
  expect(r.ok, `${id} ${JSON.stringify(given)} should fail. ${r.says}`).toBe(false);
  for (const f of r.fixes ?? []) {
    const again = sum(id, { ...given, ...f.change });
    expect(again.margin, `${id}, ${f.says}`).toBeCloseTo(f.margin, 9);
    expect(again.ok, `${id}, ${f.says} ${again.says}`).toBe(!/isn't enough by itself/.test(f.says));
  }
  const best = Math.max(0, ...(r.fixes ?? []).map((f) => f.margin));
  if (cured) expect(best, `${id}: nothing offered puts it right. ${r.says}`).toBeGreaterThanOrEqual(1);
  return r;
};
const asks = (id: string, given: Given, about: RegExp) => expect(() => sum(id, given), `${id} ${JSON.stringify(given)}`).toThrow(about);

describe("hot metal", () => {
  // What a metal has left of the stress that bends it for good. EN 1993-1-2:2005, tables 3.1 and C.1, and EN 1999-1-2, table 1a, 6082-T6 hot for up to two hours. The first says in 3.2.1 that it's for heating by 2 to 50 °C a minute.
  const FIRE: [string, number, number[], number[]][] = [
    ["steel", 235, [400, 500, 600, 700, 800], [1, 0.78, 0.47, 0.23, 0.11]],
    ["stainless", 210, [100, 200, 300, 400, 500, 600, 700, 800], [0.82, 0.68, 0.64, 0.6, 0.54, 0.49, 0.4, 0.27]],
    ["al", 240, [100, 150, 200, 250, 300, 350], [0.9, 0.79, 0.65, 0.38, 0.2, 0.11]],
  ];
  it("never lets it carry more than it could in a fire, however few hours a day it's hot", () => {
    for (const [mat, gives, temps, keeps] of FIRE)
      temps.forEach((temp, k) => {
        const most = (gives * keeps[k]) / 1.67; // The Eurocodes' own room, 1.0 on strength and 1.5 or so on loads, is a little less than this.
        for (const hours of HOURS) expect(sum("creep", { mat, stress: 10, temp, hours, years: 5 }).margin * 10, `${mat} at ${temp} °C, ${hours} hours a day`).toBeLessThanOrEqual(most * 1.005);
      });
  });
  it("says no to every hot part that once got an OK", () => {
    for (const hours of HOURS) {
      const r = fails("creep", { mat: "steel", stress: 100, temp: 600, hours, years: 5 }, true);
      expect(r.margin).toBeLessThan((0.47 * 235) / 1.67 / 100);
      expect(r.says).toMatch(/600 °C/);
      expect(r.says).not.toMatch(/doesn't creep|1,000 years/);
      // At 100 °C it may have 187 / 1.67 = 112 MPa by thyssenkrupp's table for lasting loads, and at 200 °C 161 / 1.67 = 96. So the heat has to come down to somewhere between.
      const cool = r.fixes?.find((f) => f.change.temp);
      expect(cool?.change.temp).toBeGreaterThanOrEqual(100);
      expect(cool?.change.temp).toBeLessThan(200);
    }
    // By hand, from the same tables: 0.38 × 240 / 1.67 = 55 MPa, and 0.2 × 240 / 1.67 = 29.
    expect(fails("creep", { mat: "al", stress: 150, temp: 250, hours: 8, years: 5 }).margin).toBeLessThan(55 / 150);
    expect(fails("creep", { mat: "al", stress: 80, temp: 300, hours: 19, years: 5 }).margin).toBeLessThan(29 / 80);
    // 0.4 × 210 / 1.67 = 50 MPa, and that's for minutes.
    expect(fails("creep", { mat: "stainless", stress: 120, temp: 700, hours: 19, years: 5 }).margin).toBeLessThan(50 / 120 + 0.2);
    fails("creep", { mat: "al7075", stress: 200, temp: 250, hours: 8, years: 5 });
    fails("creep", { mat: "brass", stress: 80, temp: 400, hours: 8, years: 5 });
  });
  it("still says yes to what the tables for lasting loads allow", () => {
    // thyssenkrupp's S235 sheet, yield to design with: 187, 161, 143 and 122 MPa at 100, 200, 250 and 300 °C.
    const gives = [187, 161, 143, 122];
    [100, 200, 250, 300].forEach((temp, k) => near(ok("creep", { mat: "steel", stress: 60, temp, hours: 19, years: 5 }).margin * 60, gives[k] / 1.67, 1));
    // EN 1999-1-1, 3.2.2: all of it up to 80 °C, and 80% at 100.
    near(ok("creep", { mat: "al", stress: 110, temp: 80, years: 5 }).margin * 110, 240 / 1.67, 1);
    near(ok("creep", { mat: "al", stress: 110, temp: 100, years: 5 }).margin * 110, (0.8 * 240) / 1.67, 1);
    near(ok("creep", { mat: "stainless", stress: 60, temp: 400, hours: 24, years: 5 }).margin * 60, (0.6 * 210) / 1.67, 1);
    ok("creep", { mat: "brass", stress: 80, temp: 100, hours: 8, years: 5 });
    ok("creep", { mat: "al7075", stress: 200, temp: 80, hours: 8, years: 5 });
  });
  it("counts on nothing past the last figure, or where a metal goes on stretching", () => {
    // A light load passes on 1% of the cold strength, so the heat has to be a check of its own: aluminium is a puddle at 700 °C.
    for (const [mat, last] of Object.entries({ steel: 300, al: 100, stainless: 426, titanium: 315 })) {
      ok("creep", { mat, stress: 5, temp: last, years: 5 });
      for (const temp of [last + 1, last + 60, 700]) {
        const r = fails("creep", { mat, stress: 0.5, temp, hours: 1, years: 5 }, true);
        expect(r.unit).toBe("°C");
        near(r.margin, last / temp, 0.1);
      }
      fails("fatigue", { mat, top: 0.5, perDay: 1, years: 1, temp: last + 1 }, true);
      ok("fatigue", { mat, top: 5, perDay: 1, years: 1, temp: last });
    }
    // ASME III leaves creep out only up to 700 °F for plain steel and 800 °F for 304 (https://www.osti.gov/biblio/946763). At 800 °F 304H may still have 15.2 ksi for 100,000 hours (https://www.osti.gov/servlets/purl/974283, table 1), and the Bench allows less.
    expect(sum("creep", { mat: "stainless", stress: 10, temp: 426, years: 11 }).margin * 10).toBeLessThan(15.2 * KSI);
    expect(sum("creep", { mat: "stainless", stress: 10, temp: 500, years: 11 }).says).toMatch(/goes on stretching/);
  });
  it("doesn't offer thicker metal, or another that's too hot as well, where nothing is counted on", () => {
    // Three times as thick is still metal at 400 °C. Only less heat will do, or a metal that stands it.
    const HOT: [string, Given, string[]][] = [
      ["creep", { mat: "brass", stress: 80, temp: 400, hours: 8, years: 5 }, ["temp"]],
      ["creep", { mat: "steel", stress: 100, temp: 600, hours: 19, years: 5 }, ["temp"]],
      ["creep", { mat: "al", stress: 40, temp: 250, hours: 8, years: 5 }, ["temp", "mat"]],
      ["fatigue", { mat: "steel", top: 60, temp: 600, perDay: 10, years: 5 }, ["temp"]],
      ["fatigue", { mat: "al", top: 20, temp: 250, perDay: 10, years: 5 }, ["temp", "mat"]],
    ];
    for (const [id, given, keys] of HOT) {
      const r = fails(id, given, true);
      expect(r.fixes?.map((f) => Object.keys(f.change)[0]).sort(), `${id} ${JSON.stringify(given)}`).toEqual([...keys].sort());
    }
    // A little too much stress on metal that's only warm is still a matter of thickness.
    expect(fails("creep", { mat: "steel", stress: 110, temp: 200, hours: 8, years: 5 }, true).fixes?.some((f) => f.change.grow)).toBe(true);
  });
  it("knows what hot titanium has left", () => {
    // TIMET, "Properties and processing of TIMETAL 6-4", figure 24: the low edge of 84 tests, ksi, at 23, 93, 204, 316 and 427 °C.
    const at = [23, 93, 204, 316, 427];
    const sheet = [116.2, 101.9, 85, 74.5, 67];
    const bar = [120.4, 103.9, 87.4, 79.3, 72];
    const shares = at.map((_, k) => Math.min(sheet[k] / sheet[0], bar[k] / bar[0]));
    const read = (c: number) => {
      const k = Math.max(
        1,
        at.findIndex((a) => a >= c),
      );
      return shares[k - 1] + ((shares[k] - shares[k - 1]) * (c - at[k - 1])) / (at[k] - at[k - 1]);
    };
    for (let c = 23; c <= 350; c += 3) {
      expect(left("titanium", c), `${c} °C`).toBeLessThanOrEqual(read(c) + 1e-9);
      expect(left("titanium", c), `${c} °C`).toBeGreaterThan(read(c) - 0.03);
    }
    // 895 MPa pulled ÷ 2 is less than 828 ÷ 1.67, so it may have 448 cold.
    const r = fails("creep", { mat: "titanium", stress: 400, temp: 300 }, true);
    near(r.margin, (448 * read(300)) / 400, 2);
    ok("creep", { mat: "titanium", stress: 280, temp: 300 });
    ok("creep", { mat: "titanium", stress: 400, temp: 22 });
  });
  it("knows that zinc and tin don't make the steel under them any stronger when it's hot", () => {
    // thyssenkrupp's S235 sheet: 161 MPa of 235 is left at 200 °C. So galvanised sheet that gives at 140 may have 140 × 161 / 235 / 1.67 = 57 there, and tinplate at 180 may have 74.
    for (const [mat, gives] of [
      ["galv", 140],
      ["tinplate", 180],
    ] as const) {
      const may = (gives * 161) / 235 / 1.67;
      near(ok("creep", { mat, stress: 0.95 * may, temp: 200, hours: 8, years: 5 }).margin, 1 / 0.95, 1.5);
      fails("creep", { mat, stress: 1.05 * may, temp: 200, hours: 8, years: 5 }, true);
      near(sum("creep", { mat, stress: 10, temp: 22, hours: 8, years: 5 }).margin, gives / 1.67 / 10, 1);
    }
  });
  it("doesn't print the cold strength as what breaks a hot part", () => {
    const hot = sum("creep", { mat: "steel", stress: 100, temp: 600 });
    const rows = (hot.sums ?? []).map((r) => r.join(": ")).join(" | ");
    expect(rows).not.toMatch(/breaks it in that time: 235/);
    expect(rows).not.toMatch(/1\.41|2\.35/); // One per cent of the cold strength is no figure to show anybody.
    const warm = (sum("creep", { mat: "steel", stress: 60, temp: 200 }).sums ?? []).find(([k]) => /bends it for good/.test(k))?.[1] ?? "";
    near(Number(warm.match(/\d+/)?.[0]), 161, 1);
    expect(warm).toMatch(/235/);
  });
  it("holds wood to the same room at any hours of the day", () => {
    // Eurocode 5: C18 timber, 18 MPa, for loads that add up to years in the dry, × 0.7 ÷ 1.3, and loads counted 1.35 times: 7.2 MPa at most.
    const most = (18 * 0.7) / 1.3 / 1.35;
    for (const hours of [8, 12, 19, 24]) expect(sum("creep", { mat: "pine", stress: 5, hours, years: 10 }).margin * 5, `${hours} hours`).toBeLessThan(most);
    fails("creep", { mat: "pine", stress: 8, hours: 12, years: 10 }, true);
    ok("creep", { mat: "pine", stress: 5, hours: 12, years: 10 });
  });
});

describe("loads that come and go", () => {
  it("keeps the library's room on the highest stress, and not only on what breaks it", () => {
    // What the library lets them have for a load that comes and goes, MPa: PETG 14 of 40, S235 235 ÷ 1.67, acrylic 14 of 74.
    near(fails("fatigue", { mat: "petg", top: 38, perDay: 1, years: 0.05 }, true).margin, 14 / 38);
    near(fails("fatigue", { mat: "petg", top: 25, perDay: 1, years: 1 }, true).margin, 14 / 25);
    near(fails("fatigue", { mat: "steel", top: 234, perDay: 1, years: 5 }, true).margin, 141 / 234);
    near(ok("fatigue", { mat: "steel", top: 140, perDay: 1, years: 5 }).margin, 141 / 140);
    near(ok("fatigue", { mat: "petg", top: 13, perDay: 1, years: 1 }).margin, 14 / 13);
    fails("fatigue", { mat: "petg", top: 14.2, perDay: 1, years: 1 });
    // Half of it across the layers, and for a metal in twist 0.577 of it.
    fails("fatigue", { mat: "steel", top: 90, perDay: 1, years: 5, load: "twist" });
    near(ok("fatigue", { mat: "steel", top: 80, perDay: 1, years: 5, load: "twist" }).margin, (141 * 0.577) / 80);
    // The simulator's record is held to the same: 20 loads up to 25 MPa.
    const history = Array.from({ length: 41 }, (_, k) => (k % 2 ? 25 : 0));
    near(sum("life", { mat: "petg", history, dt: 60, hours: 0.1, years: 1 }).margin, 14 / 25);
    ok("life", { mat: "petg", history, dt: 60, hours: 0.1, years: 1, per: 0.4 });
    // A load that never changes doesn't tire anything, but it can still be too much.
    expect(life([50, 50, 50], { mat: "pla", dt: 0.01 }).ok).toBe(false);
  });
  it("gives a margin in load, so 1.5 means that half as much again would still last", () => {
    // By hand, Goodman's line for 6082-T6: Ribeiro's 463.9 N^-0.07 each way, × Shigley's 0.814 for 99 in 100 and 0.995 for a machined face; a 1 mm corner on 5 mm by his section 3-18, felt by Neuber's rule.
    const n = 100 * 365.25 * 5;
    const each = 463.9 * n ** -0.07 * 0.814 * 0.995;
    const c = 1 / Math.log(6);
    const kt = (c - 0.2) / (6 * 0.2 * (0.7 - c));
    const kf = 1 + (kt - 1) / (1 + 0.11 / Math.sqrt(1 / 25.4));
    const half = kf * 40;
    const r = ok("fatigue", { mat: "al", top: 80, perDay: 100, years: 5, corner: 1, thick: 5 });
    near(r.margin, 1 / (half / each + half / 300), 0.5);
    near(r.margin, 1.53, 0.5);
    // By hand for the printed one: 4.1 MPa two million times, falling by one in 5.5 (Ezeh and Susmel), and a 2 mm corner on 5 mm that a print feels 1.44 times.
    const takes = 4.1 * (2e6 / (50 * 365.25 * 5)) ** (1 / 5.5);
    near(ok("fatigue", usual("fatigue")).margin, takes / (4 * 1.4425), 0.5);
  });
  it("means it: with that much more load it lasts just the years asked for, and with a hair more it doesn't", () => {
    const cases: [string, Given, (g: Given, by: number) => Given][] = [
      ["fatigue", { mat: "al", top: 80, perDay: 100, years: 5, corner: 1, thick: 5 }, (g, by) => ({ ...g, top: Number(g.top) * by })],
      ["fatigue", usual("fatigue"), (g, by) => ({ ...g, top: Number(g.top) * by })],
      ["fatigue", { mat: "stainless", top: 60, low: -60, perDay: 2000, years: 3 }, (g, by) => ({ ...g, top: 60 * by, low: -60 * by })],
      ["fatigue", { mat: "steel", top: 90, perDay: 10, years: 3, corner: 3, thick: 8 }, (g, by) => ({ ...g, top: 90 * by })],
      ["fatigue", { mat: "petg", top: 9, perDay: 1, years: 1 }, (g, by) => ({ ...g, top: 9 * by })],
      ["life", usual("life"), (g, by) => ({ ...g, per: Number(g.per) * by })],
      ["crack", { mat: "al", swing: 30, start: 1, perDay: 20, years: 5, wide: 20 }, (g, by) => ({ ...g, swing: 30 * by })],
    ];
    for (const [id, given, more] of cases) {
      const r = ok(id, given);
      ok(id, more(given, r.margin * 0.995));
      if (id !== "crack") fails(id, more(given, r.margin * 1.005)); // A crack's margin is a floor, a shade on the careful side.
    }
  });
  it("says how long it should last whenever it says yes, and what else is near its limit", () => {
    expect(ok("fatigue", usual("fatigue")).says).toMatch(/last about \d+ years/);
    const tight = ok("fatigue", { mat: "petg", top: 13, perDay: 1, years: 1 });
    expect(tight.says).toMatch(/years/);
    expect(tight.says).toMatch(/13 MPa.*14/);
  });
  it("doesn't say a year is short of a year", () => {
    const base = { mat: "petg", history: [0, 1, 0, 1, 0], dt: 1, hours: 1 };
    // The load is turned up until it lasts 0.97 to 0.999 of a year.
    let some = 0;
    for (let per = 4; per < 14; per *= 1.001) {
      const r = sum("life", { ...base, per, years: 1 });
      if (r.ok || span(r.n.years) !== "1 year") continue;
      some++;
      expect(r.says).not.toMatch(/about 1 year, short of the 1 year/);
      expect(r.says).toMatch(/just under/);
    }
    expect(some).toBeGreaterThan(3);
    // Nobody asked for five years here.
    expect(sum("fatigue", { mat: "petg", top: 6, perDay: 2000 }).says).not.toMatch(/you asked for/);
    expect(sum("fatigue", { mat: "petg", top: 6, perDay: 2000 }).says).toMatch(/5 years/);
    // The crack sum said it the same way.
    expect(crack({ mat: "al", swing: 60, start: 1, perDay: 100, wide: 20 }).says).not.toMatch(/You asked for/);
  });
  it("says in the headline when a sharp corner, or another load, would undo the OK", () => {
    const given = { mat: "petg", top: 3, perDay: 274, years: 10, thick: 5 };
    expect(ok("fatigue", given).says).toMatch(/sharp.*corner: 0.*isn't enough/);
    fails("fatigue", { ...given, corner: 0 }, true);
    expect(ok("fatigue", { ...given, top: 0.7 }).says).not.toMatch(/sharp/);
    expect(ok("fatigue", { ...given, top: 0.7 }).limits).toMatch(/creep/);
    // A thicker part has a sharper corner for the same radius, and nobody said how thick it is.
    const thin = { mat: "pla", top: 4, perDay: 50, years: 5, corner: 1.5 };
    expect(ok("fatigue", thin).says).toMatch(/5 mm thick.*thick: 20.*isn't enough/);
    fails("fatigue", { ...thin, thick: 20 });
    // A metal that's pushed both ways feels twice the swing.
    const one = { mat: "al", top: 140, perDay: 1000, years: 10 };
    expect(ok("fatigue", one).says).toMatch(/one way.*low: -140.*isn't enough/);
    fails("fatigue", { ...one, low: -140 });
    expect(ok("fatigue", { ...one, top: 40 }).says).not.toMatch(/one way/);
    // Hung on a hook in the evening and still there in the morning: for PETG that's 3.4 MPa, not 14.
    expect(ok("fatigue", { mat: "petg", top: 6, perDay: 1, years: 1 }).says).toMatch(/off again.*3\.4/);
    expect(ok("fatigue", { mat: "petg", top: 3, perDay: 1, years: 1 }).says).not.toMatch(/off again/);
    fails("creep", { mat: "petg", stress: 6, years: 1 });
  });
  it("says that twisted, or pulled apart between its layers, the usual one fails", () => {
    const r = ok("fatigue", usual("fatigue"));
    expect(r.says).toMatch(/load: twist/);
    expect(r.says).toMatch(/way: across/);
    fails("fatigue", { ...usual("fatigue"), load: "twist" });
    fails("fatigue", { ...usual("fatigue"), way: "across" });
  });
  it("won't take a hole or corner that lowers the stress", () => {
    const [first, second] = [
      { mat: "petg", top: 4, perDay: 50, years: 5 },
      { mat: "petg", top: 3, perDay: 274, years: 10, thick: 5 },
    ];
    for (const given of [first, second]) {
      for (const kt of [0.5, 0, 0.99]) asks("fatigue", { ...given, kt }, /kt.*(?:1 or more|and 1 at the least)/);
      ok("fatigue", { ...given, top: 1, kt: 1 });
      expect(sum("fatigue", { ...given, kt: 2 }).margin).toBeLessThan(sum("fatigue", { ...given, kt: 1 }).margin);
    }
  });
});

describe("cracks", () => {
  const A19 = { mat: "steel", swing: 125, start: 1.2, perDay: 500, years: 5, at: "edge", wide: 5 };
  it("never says that dye finds what it can't", () => {
    // NASA-STD-5009: dye is sure to find a crack only from 6.4 mm long.
    const r = fails("crack", A19);
    for (const f of r.fixes ?? []) expect(f.change).not.toHaveProperty("start");
    expect(r.fixes?.length).toBeGreaterThan(0);
    const long = fails("crack", { mat: "steel", swing: 60, start: 14, perDay: 600, years: 5, wide: 200 });
    const dye = long.fixes?.find((f) => f.change.start);
    expect(dye?.change.start).toBeGreaterThanOrEqual(6.4);
    expect(dye?.says).toMatch(/dye/);
    expect(ok("crack", { mat: "steel", swing: 60, start: 1, perDay: 10, years: 5, wide: 200 }).says).toMatch(/flaw takes more than 1,000 years to grow/);
    // Nor what's inside.
    for (const f of fails("crack", { mat: "steel", swing: 60, start: 14, perDay: 900, years: 5, wide: 200, at: "inside" }).fixes ?? []) expect(f.change).not.toHaveProperty("start");
  });
  it("counts the chances to catch it only from when it can be seen", () => {
    // By hand, a wide steel plate with a crack at its edge: Norton's 6.9e-12 and 3, Tada's 1.122. The time left from 6.4 mm.
    const given = { mat: "steel", swing: 60, start: 2, perDay: 700, years: 5, wide: 1e5 };
    const last = (140 / (1.122 * 60)) ** 2 / Math.PI;
    const loads = (from: number) => (from ** -0.5 - last ** -0.5) / (0.5 * 6.9e-12 * (1.122 * 60 * Math.sqrt(Math.PI)) ** 3);
    const r = ok("crack", given);
    near(r.n.years, loads(0.002) / 700 / 365.25);
    const every = r.says.match(/every (.*?): it shows/)?.[1];
    expect(every).toBe(span(loads(0.0064) / 700 / 365.25 / 3));
    // In a strip 5 mm wide it's through before anybody could see it.
    expect(ok("crack", { ...A19, swing: 20 }).says).toMatch(/won't catch it/);
    expect(ok("crack", { ...A19, swing: 20 }).says).not.toMatch(/three chances/);
  });
  it("says that a crack inside is measured from its middle", () => {
    const given = { mat: "al", swing: 35.2, start: 3.59, at: "inside", wide: 10, top: 35.2, perDay: 10, years: 1 };
    const r = ok("crack", given);
    expect(r.says).toMatch(/7\.18 mm/);
    expect(SUMS.find((m) => m.id === "crack")?.needs.start).toMatch(/half its length if it's inside/);
    // By hand, with 3.59 mm as the whole of it: Paris's law added up in 20,000 steps from 1.795 mm to where 35.2 MPa pulls the rest apart, with Fedderson's width. 190,600 of those loads take it to 3.59.
    const loads = (from: number, to: number) => {
      const step = (to - from) / 20000;
      let n = 0;
      for (let a = from + step / 2; a < to; a += step) n += step / 1000 / (1.73e-10 * ((35.2 * Math.sqrt((Math.PI * a) / 1000)) / Math.sqrt(Math.cos((Math.PI * a) / 10))) ** 3);
      return n;
    };
    near(sum("crack", { ...given, start: 3.59 / 2 }).n.cycles, loads(1.795, 5 * (1 - 35.2 / 300)), 0.5);
    near(loads(1.795, 3.59), 190600, 0.5);
  });
  it("keeps the library's room on the metal that's left beside it", () => {
    // By hand: 35.2 MPa over what's left of 10 mm once 7.18 is gone is 125 of 144. At 8.4 mm it's 220.
    const given = { mat: "al", swing: 35.2, start: 3.59, at: "inside", wide: 10, perDay: 10, years: 0.02 };
    near(ok("crack", given).margin, 143.7 / (35.2 / (1 - 0.718)), 1);
    near(fails("crack", { ...given, start: 4.2 }).margin, 143.7 / (35.2 / (1 - 0.84)), 1);
  });
  it("says what it took for the width, and for what stays on between loads", () => {
    const given = { mat: "al", swing: 30, start: 2, perDay: 50, years: 5 };
    const r = ok("crack", given);
    expect(r.says).toMatch(/far wider than the flaw.*isn't enough/);
    const wide = Number(r.says.match(/wide: ([\d.]+)/)?.[1]);
    fails("crack", { ...given, wide });
    expect(ok("crack", { ...given, wide: 400 }).says).not.toMatch(/far wider/);
    const top = Number(r.says.match(/top: ([\d.]+)/)?.[1] ?? 0);
    if (top) fails("crack", { ...given, top });
  });
});

describe("a load that stays", () => {
  it("asks how far it bends at first when it's told how far it may", () => {
    asks("creep", { mat: "petg", stress: 2, may: 1, years: 1 }, /sag/);
    fails("creep", { mat: "petg", stress: 2, may: 1, years: 1, sag: 1 }, true);
    ok("creep", { mat: "petg", stress: 2, may: 4, years: 1, sag: 1 });
    ok("creep", { mat: "petg", stress: 2, years: 1 });
  });
});

describe("dropped", () => {
  it("keeps the library's room, as for any other knock", () => {
    // By hand: 1.2 kg from a metre onto 250 N/mm is 2,437 N. The library's rule for prints names a knock as one of the loads its everyday figure is for.
    const w = 1.2 * 9.80665;
    const force = w * (1 + Math.sqrt(1 + (2 * 1000 * 250) / w));
    near(fails("drop", { mat: "acrylic", kg: 1.2, height: 1000, stiff: 250, per: 0.03, drops: 20 }).margin, 14 / (force * 0.03));
    near(fails("drop", usual("drop"), true).margin, 14 / (force * 0.015));
    near(ok("drop", { ...usual("drop"), per: 0.005 }).margin, 14 / (force * 0.005));
    expect(ok("drop", { ...usual("drop"), per: 0.005 }).says).toMatch(/way: across/);
    fails("drop", { ...usual("drop"), per: 0.005, way: "across" });
  });
  it("lets soft feet squash only as far as they can", () => {
    const given = { mat: "petg", kg: 1.2, height: 1000, stiff: 5000, per: 0.05, pad: 5 };
    // By hand: 71 mm of squash, which no foot has.
    const r = fails("drop", given);
    expect(r.says).toMatch(/71 mm/);
    // With 5 mm of room they go flat, and the part takes the rest: W (h + 5 + F / 5000) = ½ 5 × 5² + F² / (2 × 5000), so F = 10,858 N.
    const flat = fails("drop", { ...given, room: 5 });
    near(flat.n.force, 10858, 0.1);
    const w = 1.2 * 9.80665;
    near(w * (1005 + flat.n.force / 5000), 62.5 + flat.n.force ** 2 / 10000, 0.01);
    near(sum("drop", { ...given, room: 80 }).n.force, w * (1 + Math.sqrt(1 + (2 * 1000) / w / (1 / 5000 + 1 / 5))), 0.1);
    // At the very edge, both ways of working it out agree.
    const free = sum("drop", { ...given, room: 80 }).n.force;
    near(sum("drop", { ...given, room: (free / 5) * (1 - 1e-9) }).n.force, free, 0.1);
    // Feet that fit say how much room they need.
    const soft = ok("drop", { mat: "petg", kg: 0.3, height: 500, stiff: 500, per: 0.05, pad: 20 });
    expect(soft.says).toMatch(/if the feet can squash 1\d mm/);
    expect(ok("drop", { mat: "petg", kg: 0.3, height: 500, stiff: 500, per: 0.05, pad: 20, room: 20 }).says).not.toMatch(/if the feet/);
    // Every cure with feet says how far they squash, and carries that along.
    for (const f of fails("drop", usual("drop")).fixes ?? []) if (f.change.pad) expect(f.change.room).toBeGreaterThan(0);
  });
  it("says when it only looked at what's inside", () => {
    const given = { mat: "petg", kg: 0.3, height: 300, stiff: 10 };
    expect(ok("drop", given).says).toMatch(/whether the .* breaks/);
    // How many drops says nothing by itself, so it's asked what one does to the plastic.
    asks("drop", { ...given, drops: 20 }, /drops .* only counts with per/);
    expect(drop({ mat: "petg", kg: 0.3, height: 300, stiff: 10, per: 0.05 }).says).not.toMatch(/whether the .* breaks/);
  });
});

describe("lids and domes", () => {
  // The library: cast acrylic may have 14 MPa for a load that comes and goes, and 5 for good (igepa's 5 to 10, up to 40 °C). It's 3,300 MPa stiff, and Poisson's ratio is 0.37.
  const round = { mat: "acrylic", shape: "round", wide: 120, thick: 8, load: 500, spot: 30 };
  const square = { mat: "acrylic", shape: "square", wide: 400, thick: 10, edge: "resting", load: 300, spot: 60 };
  it("takes a load on a plastic plate as one that stays, unless it's told that it doesn't", () => {
    // By hand, Timoshenko's round plate resting at its edge: 3 × 500 / (2π × 8²) × (1.37 × ln(60 / 15) + 1) = 10.8 MPa.
    const most = ((3 * 500) / (2 * Math.PI * 64)) * (1.37 * Math.log(4) + 1);
    const r = fails("plate", round, true);
    near(r.margin, 5 / most, 0.5);
    expect(r.says).toMatch(/steady: no\), it holds/);
    for (const steady of ["no", "No", false, "false", "brief"]) near(ok("plate", { ...round, steady }).margin, 14 / most, 0.5);
    fails("plate", { ...round, steady: "yes" });
    // By hand, Roark's square plate, table 11.4, case 1b: 3 × 300 / (2π × 10²) × (1.37 × ln(2 × 400 / (π × 30)) + 0.435) = 4.82 MPa, which is all right for good. It bulges 0.1267 × 300 × 400² / (3,300 × 10³) = 1.84 mm at first, and acrylic goes on giving: 4 mm is the most, and it's past that long before ten years.
    const flat = fails("plate", square, true);
    near(flat.n.stress, ((3 * 300) / (2 * Math.PI * 100)) * (1.37 * Math.log(800 / (Math.PI * 30)) + 0.435), 1);
    expect(flat.unit).toBe("mm");
    near(flat.n.sag, (0.1267 * 300 * 400 ** 2) / (3300 * 1000), 6); // His is for a load on a point. Spread over 60 mm, it bulges a little less.
    expect(flat.n.end).toBeGreaterThan(4);
    expect(flat.says).toMatch(/after ten years.*steady: no\), it holds/);
    ok("plate", { ...square, steady: "no" });
    // Lightly loaded, it's all right either way, and there's nothing to say about it.
    expect(ok("plate", { ...round, load: 200 }).says).not.toMatch(/steady/);
    expect(ok("plate", { ...square, load: 150 }).says).toMatch(/after ten years/);
  });
  it("says so for wood and metal, where a load is taken as one that lets up", () => {
    const ply = { mat: "ply", shape: "square", wide: 600, thick: 12, load: 1400, spot: 100 };
    const r = ok("plate", ply);
    expect(r.says).toMatch(/lets up.*steady: yes\) it isn't enough/);
    fails("plate", { ...ply, steady: "yes" });
    expect(ok("plate", { mat: "steel", shape: "round", wide: 200, thick: 3, load: 500, spot: 40 }).says).not.toMatch(/steady/);
  });
  it("says first that a dome with the pressure outside would cave in", () => {
    const given = { mat: "acrylic", wide: 200, thick: 4, bar: 0.9, kind: "ball", tall: 20 };
    expect(ok("dome", given).says).toMatch(/pressure inside.*from: outside\) it isn't enough/);
    // By hand, ASME's 0.0625 E over (R / t)², with R = (100² + 20²) / 40 + 4 = 264 mm: 0.47 bar at first, and less as the years go by.
    expect(fails("dome", { ...given, from: "outside" }).margin).toBeLessThan((0.0625 * 3300 * 10) / (264 / 4) ** 2 / 0.9);
    expect(ok("dome", { ...given, bar: 0.1 }).says).not.toMatch(/outside/);
  });
  it("says first which way round a coil is taken to run", () => {
    expect(ok("exchanger", usual("exchanger")).says).toMatch(/kind: parallel\) it isn't enough/);
    fails("exchanger", { ...usual("exchanger"), kind: "parallel" });
  });
});

describe("warming and melting", () => {
  const water = { of: "water", kg: 10, from: 15, to: 60, watts: 2000, leaks: 2, within: 30 };
  it("says first what it didn't count", () => {
    expect(ok("warmup", { ...water, panKg: 3 }).says).toMatch(/panKg wasn't counted: it needs pan as well/);
    expect(ok("warmup", { ...water, pan: "steel" }).says).toMatch(/steel it's in isn't counted.*panKg/);
    const both = ok("warmup", { ...water, pan: "steel", panKg: 3 });
    expect(both.says).not.toMatch(/counted/);
    // By hand, 3 kg of steel takes 3 × 452 J for each °C next to the water's 10 × 4,186: 3.2% more.
    near(both.n.minutes / ok("warmup", water).n.minutes, 1.032, 0.3);
  });
  it("asks about wet sand, which takes nearly twice the heat of dry", () => {
    const given = { of: "sand", kg: 10, from: 15, to: 60, watts: 2000, leaks: 2, within: 30 };
    for (const wet of ["wet sand", "damp sand", "sand, waterlogged", "Soaked brick", "wet concrete"]) asks("warmup", { ...given, of: wet }, /Water takes about 5 times the heat/);
    // By hand, 4,186 over the 1,700 that dry wood takes is 2.5.
    asks("warmup", { ...water, pan: "damp wood", panKg: 1 }, /pan can't be damp wood\. Water takes about 2\.5 times/);
    // As it says, given apart: 2 kg of water in 8 kg of sand. By hand, (2 × 4,186 + 8 × 830) / (10 × 830) = 1.81 times.
    const dry = ok("warmup", { ...given, leaks: 0 });
    near(ok("warmup", { ...given, leaks: 0, of: "water", kg: 2, pan: "sand", panKg: 8 }).n.minutes / dry.n.minutes, 1.81, 1.5);
    for (const dryer of ["dry sand", "Sand", "hot water"]) ok("warmup", { ...given, of: dryer, kg: 5 });
  });
  it("isn't taken in by a name inside another name", () => {
    const melt = { ...usual("heats"), to: 250, watts: 2000 };
    asks("heats", { ...melt, of: "lead free solder" }, /Use tin/);
    asks("heats", { ...melt, of: "lead-free solder" }, /Use tin/);
    asks("heats", { ...melt, of: "solder" }, /Use tin/);
    asks("heats", { ...melt, of: "lead free" }, /of can't be lead free/);
    // By hand, kJ to melt a kilo from 20 °C: tin 0.228 × 212 + 59 = 107. Three parts tin to two of lead can't take more than 0.188 × 163 + 45 = 75.
    near(ok("heats", { of: "tin", kg: 1, from: 20, to: 232, ends: "melted", watts: 1000, within: 60 }).n.kj, 107, 6);
    for (const id of ["heats", "warmup"]) for (const name of ["dry ice", "Dry-ice"]) asks(id, { ...usual(id), of: name, from: -80, to: -10 }, /carbon dioxide/);
    asks("warmup", { ...water, of: "lead-free pewter" }, /of can't be/);
    expect(ok("heats", { ...melt, of: "lead sheet", to: 340 }).says).toMatch(/lead/);
    expect(ok("heats", { of: "ice", kg: 1, from: -5, to: 10, watts: 1000, within: 60 }).n.kj).toBeGreaterThan(334);
  });
});

describe("tanks and pumps", () => {
  const G = 9.80665;
  it("won't work a plain hole out for something that only oozes", () => {
    const given = usual("drain");
    expect(ok("drain", { ...given, thick: 5 }).says).toMatch(/thick wasn't counted: it needs long as well/);
    for (const thick of [150, 1000]) asks("drain", { ...given, thick }, /too thick for a hole this small.*long/);
    asks("drain", { ...given, fluid: "oil" }, /too thick for a hole this small.*long/);
    // With a short spout its thickness counts, and it's nowhere near done in time.
    fails("drain", { ...given, thick: 1000, long: 0.05 }, true);
    ok("drain", { ...given, thick: 1000, long: 0.05, within: 150 });
    // By hand: Torricelli's loss, and Sampson's 3 μ Q / r³ for syrup through a hole in a thin wall (1891), added up in steps down to the last centimetre. At the thickest it still takes, leaving that out makes it 6% too quick at most.
    const hole = 0.0065;
    const speed = 0.6076 * Math.sqrt(2 * G * 0.8);
    const time = (nu: number) => {
      let t = 0;
      for (let h = 0.8; h > 0.01; h -= 1e-4) {
        const b = (3 * Math.PI * nu) / hole; // For each kg/m³, as a pressure for each m/s through the hole.
        const s = 0.5 / 0.6076 ** 2;
        t += (1e-4 * (0.29 / hole) ** 2) / ((-b + Math.sqrt(b * b + 4 * s * G * (h - 5e-5))) / (2 * s));
      }
      return t / 60;
    };
    const most = (speed * 2 * hole) / 300; // m²/s where it stops.
    ok("drain", { ...given, thick: most * 1e6 * 0.99 });
    asks("drain", { ...given, thick: most * 1e6 * 1.01 }, /too thick/);
    near(time(1e-9), sum("drain", { ...given, to: 0.01 }).n.minutes, 0.5);
    expect(time(most) / time(1e-9)).toBeLessThan(1.06);
  });
  it("asks for both halves of a point on a pump's or a fan's chart", () => {
    asks("pump", { ...usual("pump"), mid: 30 }, /mid and there go together/);
    asks("pump", { ...usual("pump"), there: 3 }, /mid and there go together/);
    asks("fanflow", { ...usual("fanflow"), mid: 50 }, /mid and there go together/);
    // By hand, with 3 m at 30 litres a minute the curve is a straight line, 6 − 0.1 q. At 24.4 it's 3.56 m, and 15 m of 25 mm hose lose the 0.56: 0.0258 × 600 × 0.83² / 19.6.
    const r = ok("pump", { ...usual("pump"), mid: 30, there: 3 });
    near(r.n.got, 24.4, 0.5);
    near(r.n.head, 6 - 0.1 * r.n.got, 0.01);
    expect(r.margin).toBeLessThan(ok("pump", usual("pump")).margin);
  });
  it("says that water running downhill needs no pump", () => {
    const given = { ...usual("pump"), rough: 0.01 };
    // By hand, Swamee and Jain's formula for what a pipe passes: 25 mm, 15 m long, falling 9.
    const alone = (fall: number, bore = 0.025) => {
      const k = Math.sqrt((G * bore ** 5 * fall) / 15);
      return -0.965 * k * Math.log(1e-5 / (3.7 * bore) + Math.sqrt((3.17 * 1.004e-6 ** 2 * 15) / (G * bore ** 3 * fall))) * 60000;
    };
    const r = ok("pump", { ...given, rise: -9 });
    near(r.n.got, alone(9), 2);
    near(r.margin, alone(9) / 20, 2);
    expect(r.says).toMatch(/runs down by itself.*needs no pump/);
    expect(r.says).not.toMatch(/-\d/);
    expect(JSON.stringify(r.sums)).not.toMatch(/-\d/);
    expect(r.n.watts).toBe(0);
    // It still can't give more than that, whatever the pump.
    expect(fails("pump", { ...given, rise: -9, flow: 200 }, true).says).toMatch(/runs down by itself.*you want 200/);
    // Where the pump does help, it works as ever, and what it gives lies between the two.
    const both = ok("pump", { ...given, rise: -2 });
    expect(both.n.got).toBeGreaterThan(alone(2));
    expect(both.n.watts).toBeGreaterThan(0);
    expect(both.limits).toMatch(/goes on running with the pump off/);
    // Just where the pump stops helping, both ways of working it out agree: 60 litres a minute.
    const edge = (rise: number) => sum("pump", { ...given, rise }).n.got;
    let lo = -3;
    let hi = -2;
    for (let n = 0; n < 40; n++) {
      const mid = (lo + hi) / 2;
      if (sum("pump", { ...given, rise: mid }).n.watts > 0) hi = mid;
      else lo = mid;
    }
    near(edge(lo), 60, 0.01);
    near(edge(hi), 60, 0.01);
  });
  it("counts the fall as well as the pump when a tap is shut at the bottom", () => {
    // By hand: a pump that lifts 60 m and a fall of 40 make 100 m, or 9.8 bar. Hose with nothing printed on it may have 8.
    const given = { lifts: 60, gives: 40, bore: 13, long: 60, rise: -40, flow: 10, of: "hose" };
    near(fails("pump", given, true).n.shut, (100 * 998.2 * G) / 1e5, 0.1);
    ok("pump", { ...given, rated: 12 });
    near(ok("pump", { ...given, rise: 0 }).n.shut, (60 * 998.2 * G) / 1e5, 0.1);
  });
});

describe("steel, welds and zinc", () => {
  // By hand, the welding institute's sum: carbon, a sixth of the manganese, a fifth of the chromium, molybdenum and vanadium, and a fifteenth of the nickel and copper. Over 0.6 it isn't for home.
  const ce = (o: Record<string, number>) => o.c + (o.mn ?? 0) / 6 + ((o.cr ?? 0) + (o.mo ?? 0) + (o.v ?? 0)) / 5 + ((o.ni ?? 0) + (o.cu ?? 0)) / 15;
  it("goes by the worse of the name and the figures", () => {
    const r = fails("preheat", { thick: 5, steel: "steel", c: 0.6, mn: 0.75 }, true);
    expect(r.says).toMatch(/Don't weld this at home\. This steel/);
    expect(r.n.ce).toBeGreaterThanOrEqual(ce({ c: 0.6, mn: 0.75 }));
    fails("preheat", { thick: 5, c: 0.6, mn: 0.75 }, true);
    // S275 may have 0.18 of carbon and 1.5 of manganese, by EN 10025-2, so 0.43.
    near(ok("preheat", { thick: 5, steel: "steel" }).n.ce, ce({ c: 0.18, mn: 1.5 }), 0.01);
    near(ok("preheat", { thick: 5, steel: "steel", c: 0.15, mn: 0.7 }).n.ce, ce({ c: 0.18, mn: 1.5 }), 0.01);
    near(sum("preheat", { thick: 20, steel: "s355", c: 0.2, cr: 0.3, cu: 0.3 }).n.ce, ce({ c: 0.24, mn: 1.37, cr: 0.3, cu: 0.3 }), 0.01);
    // The figure alone, just over what the name allows, already counts.
    expect(sum("preheat", { thick: 20, steel: "s275", c: 0.19 }).n.ce).toBeGreaterThan(sum("preheat", { thick: 20, steel: "s275", c: 0.18 }).n.ce);
    expect(sum("preheat", { thick: 20, steel: "s275", c: 0.18 }).n.ce).toBeCloseTo(sum("preheat", { thick: 20, steel: "s275" }).n.ce, 12);
    // Whatever it offers instead has to be free of the bad figures.
    for (const given of [
      { thick: 20, steel: "s355", c: 0.4 },
      { thick: 20, steel: "s355", mn: 1.6 },
      { thick: 30, steel: "en3", c: 0.3 },
    ])
      fails("preheat", given, true);
  });
  it("asks which steel it is when the name only ends in steel", () => {
    for (const steel of ["1060 steel", "high carbon steel", "high tensile steel", "5160 steel"]) asks("preheat", { thick: 5, steel }, /steel can't be/);
    for (const steel of ["steel", "Steel ", "mild steel", "structural steel"]) ok("preheat", { thick: 5, steel });
    // An old spring is steel too, so an OK for plain "steel" says what it took.
    expect(ok("preheat", { thick: 5, steel: "steel" }).says).toMatch(/because you said only steel/);
    expect(ok("preheat", { thick: 5, steel: "s275" }).says).not.toMatch(/you said only steel/);
  });
  it("asks for the manganese when only the carbon is given", () => {
    // All steel has some: up to 1.65% and it's still called plain carbon steel, and S355 may have 1.6. By hand, 0.25 + 1.4 / 6 = 0.48 has to be warmed at 15 mm, and 0.25 by itself wouldn't.
    asks("preheat", { thick: 15, c: 0.25 }, /mn \(percent of manganese\)/);
    near(fails("preheat", { thick: 15, c: 0.25, mn: 1.4 }, true).n.ce, ce({ c: 0.25, mn: 1.4 }), 0.01);
    // Chrome-moly steel, 0.3 of carbon, 0.5 of manganese, 0.95 of chromium and 0.2 of molybdenum, comes to 0.61. With the first two alone it looks like 0.38, easy to weld.
    expect(ok("preheat", { thick: 5, c: 0.3, mn: 0.5 }).says).toMatch(/no chromium, molybdenum, vanadium, nickel or copper/);
    near(fails("preheat", { thick: 5, c: 0.3, mn: 0.5, cr: 0.95, mo: 0.2 }, true).n.ce, ce({ c: 0.3, mn: 0.5, cr: 0.95, mo: 0.2 }), 0.01);
    expect(ok("preheat", { thick: 5, c: 0.15, mn: 0.5, cr: 0.1 }).says).not.toMatch(/no chromium/);
  });
  it("takes paint over zinc in years, and no coat that isn't there", () => {
    asks("zinc", { coat: 5, place: "coast", years: 50, paint: 80 }, /paint is how many years/);
    asks("zinc", { coat: 5, place: "coast", years: 50, paint: -1 }, /paint is how many years/);
    asks("zinc", { coat: "not galvanised", place: "rain", years: 9 }, /coat can't be/);
    // By hand: 5 µm at 2.1 to 4.2 µm a year is gone in 1.19 years. With ten years of paint over it, 1.5 × (10 + 1.19) = 16.8.
    const bare = fails("zinc", { coat: 5, place: "coast", years: 50 });
    near(bare.n.low, 5 / 4.2, 0.5);
    near(sum("zinc", { coat: 5, place: "coast", years: 50, paint: 10 }).n.low, 1.5 * (10 + 5 / 4.2), 0.5);
    ok("zinc", { coat: "galvanised", place: "rain", years: 9 });
  });
  it("asks when the metal isn't what it's called after", () => {
    asks("welding", { metal: "not galvanised steel", thick: 3, joint: "corner", long: 600, amps: 120 }, /metal can't be/);
    expect(ok("welding", { metal: "mild steel", thick: 3, joint: "corner", long: 600, amps: 120 }).limits).not.toMatch(/zinc off/);
    expect(ok("welding", { metal: "galvanised steel", thick: 3, joint: "corner", long: 600, amps: 120 }).limits).toMatch(/zinc off/);
  });
});

describe("trials and batches", () => {
  it("wants its shares in a hundred", () => {
    asks("sure", { tried: 10, passed: 10, want: 0.99 }, /want is how many in 100/);
    // By hand: ten out of ten could still come from 0.05^(1/10) = 74 good in 100, and showing 99 takes ln 0.05 / ln 0.99 = 299 tests.
    const r = fails("sure", { tried: 10, passed: 10, want: 99 }, true);
    near(r.n.low, 100 * 0.05 ** 0.1, 0.01);
    expect(r.n.need).toBe(299);
    ok("sure", { tried: 299, passed: 299, want: 99 });
    fails("sure", { tried: 298, passed: 298, want: 99 });
    asks("sure", { tried: 59, passed: 59, holds: "not a life" }, /holds can't be not a life/);
    ok("sure", { tried: 59, passed: 59 });
    fails("sure", { tried: 59, passed: 59, holds: "a life" });
  });
  it("asks what 0.08 going wrong means", () => {
    for (const share of [0.08, 0.5, 0.999]) asks("enough", { need: 10, fails: share, make: 11 }, /8% is 8/);
    // By hand, with 8 in 100 going wrong: all 11 good is 0.92^11, and just one bad is 11 × 0.08 × 0.92^10. So it's short 21.8% of the time, and 5% is allowed.
    const short = 1 - 0.92 ** 11 - 11 * 0.08 * 0.92 ** 10;
    near(fails("enough", { need: 10, fails: 8, make: 11 }, true).margin, 0.05 / short, 0.1);
    ok("enough", { need: 10, fails: 0 });
    ok("enough", { need: 10, fails: 1, make: 11 });
    // What it offers never has to be asked about.
    for (let bad = 1; bad < 60; bad += 3) for (const make of [10, 11, 12, 14]) for (const f of sum("enough", { need: 10, fails: bad, make }).fixes ?? []) expect(f.change.fails ?? 1).toBeGreaterThanOrEqual(1);
  });
  it("won't cut a number in two at its comma", () => {
    const given = { low: 1150, high: 1250 };
    for (const sizes of ["1,200, 1,210, 1,195, 1,205", "1,200,1,210,1,195,1,205,1,200", "1,200; 1,210; 1,195; 1,205; 1,200", "20,1 20,2 20,3 20,1 20,2", "20,1; 20,2; 20,3; 20,1; 20,2"]) asks("batch", { ...given, sizes }, /a comma inside a number/);
    near(ok("batch", { ...given, sizes: "1200, 1210, 1195, 1205, 1200" }).n.mean, 1202, 0.01);
    // Commas between numbers are what they always were.
    near(sum("batch", { sizes: "20.1,20.2,20.3,20.1,20.2" }).n.mean, 20.18, 0.01);
    near(sum("batch", { sizes: "100,101,99,100,102" }).n.mean, 100.4, 0.01);
    near(sum("batch", { sizes: "8.8,8.0,5.7; 6.9,7.9,5.6; 7.0,8.0,5.8; 6.7,7.6,8.1; 6.9,7.8,8.8" }).n.mean, (8.8 + 8 + 5.7 + 6.9 + 7.9 + 5.6 + 7 + 8 + 5.8 + 6.7 + 7.6 + 8.1 + 6.9 + 7.8 + 8.8) / 15, 0.01);
    ok("batch", { sizes: "0 1 3 1 0 2 1 0 1 2 1 0", counts: "yes" });
  });
  it("asks about a word among the numbers", () => {
    for (const odd of ["abc", "failed", "n/a", "..."]) asks("batch", { sizes: `20.1, 20.2, ${odd}, 20.3, 20.1, 20.2` }, /I can't read/);
    asks("batch", { sizes: "1: 20.1, 2: 20.2, 3: 20.3, 4: 20.1, 5: 20.2" }, /I can't read/);
    asks("batch", { sizes: "2.01 cm, 2.02 cm, 2.03 cm, 2.01 cm, 2.02 cm" }, /in mm/);
    const plain = sum("batch", { sizes: "20.1, 20.2, 20.3, 20.1, 20.2" });
    for (const same of ["20.1 mm, 20.2 mm, 20.3 mm, 20.1 mm and 20.2 mm", "20.1mm 20.2mm 20.3mm 20.1mm 20.2mm", "[20.1, 20.2, 20.3, 20.1, 20.2]", "20.1, 20.2, 20.3, 20.1, 20.2."]) expect(sum("batch", { sizes: same }).says, same).toBe(plain.says);
    // The sign some keyboards make counts as a minus.
    near(sum("batch", { sizes: "−0.02, 0.01, −0.03, 0.02, −0.01" }).n.mean, -0.006, 0.1);
    asks("trials", { ...usual("trials"), results: "31, 38, failed, 36" }, /I can't read "failed"/);
    ok("trials", { ...usual("trials"), results: "31 N, 38 N, 33 N, 36 N" });
  });
  it("goes for the most when it's at least so much, and says whether it gets there", () => {
    // By hand, from the four results: 34.5 on average, heat moves it 2.5 either way, infill 1 and speed nothing. So the best is 34.5 + 2.5 + 1 = 38, and the least 31.
    const want = (w: string) => ({ ...usual("trials"), want: w });
    for (const w of ["at least 35", "35 or more", "over 35", ">= 35", "min 35", "greater than 35", "higher than 35", "35+"]) {
      const r = ok("trials", want(w));
      expect(r.n.expect, w).toBe(38);
      // It's an average, so some will be under it.
      expect(r.says).toMatch(/at about 38\..*at least 35, and on average that gets there\. Some will come out under it/);
      near(r.margin, 38 / 35, 0.01);
    }
    for (const w of ["at most 35", "35 or less", "under 35", "<35", "up to 35", "lower than 35", "35 max"]) {
      const r = ok("trials", want(w));
      expect(r.n.expect, w).toBe(31);
      expect(r.says).toMatch(/at most 35, and on average that gets there\. Some will come out over it/);
      near(r.margin, 35 / 31, 0.01);
    }
    expect(fails("trials", want("at least 40"), true).says).toMatch(/at least 40, and nothing here gets there: the best is about 38/);
    fails("trials", want("at most 30"), true);
    ok("trials", want("at least 38"));
    ok("trials", want("at most 31"));
    // A plain number is still one to come near, and so is "about 35".
    for (const w of ["35", "about 35", "close to 35"]) expect(ok("trials", want(w)).n.expect).toBe(36);
    for (const w of ["between 30 and 35", "at least", "at least 30 and at most 35", "no more than 35"]) asks("trials", want(w), /want can't be/);
    // Nothing to go by yet, and it still gives the list of trials to make.
    const { results: _, ...before } = usual("trials");
    ok("trials", { ...before, want: "at least 35" });
  });
});

describe("what a connected app is told", () => {
  // A sum by hand needs nothing from the shop.
  const tool = toolbox(() => Promise.reject(new Error("a sum by hand asked for the shop"))).find((t) => t.name === "work_out");
  const told = async (id: string, inputs: Given) => ((await tool?.run({ sum: id, inputs }, {})) as { say: string } | undefined)?.say ?? "there's no such tool";
  const [CURES, HELPS] = ["Would put it right:", "Would help, but not enough by itself:"];
  /** The changes under one heading, as the app would send them back. */
  const under = (say: string, head: string): Given[] =>
    (say.split(`${head}\n`)[1]?.split(/\n(?!- )/)[0] ?? "")
      .split("\n")
      .filter((l) => l.startsWith("- "))
      .map((l) => JSON.parse(l.slice(l.lastIndexOf(" {") + 1)) as Given);
  it("keeps what only helps apart from what puts it right", async () => {
    const given = { mat: "steel", swing: 125, start: 1.2, perDay: 500, years: 5, at: "edge", wide: 5 };
    const say = await told("crack", given);
    expect(say).toMatch(/^FAILS\./);
    const helps = under(say, HELPS);
    expect(helps.length).toBeGreaterThan(0);
    for (const change of helps) expect(sum("crack", { ...given, ...change }).ok, JSON.stringify(change)).toBe(false);
    for (const change of under(say, CURES)) expect(sum("crack", { ...given, ...change }).ok, JSON.stringify(change)).toBe(true);
    expect(under(say, HELPS).length + under(say, CURES).length).toBe(sum("crack", given).fixes?.length);
  });
  it("does the same in every sum that offers something", async () => {
    // Each of these fails in a way of its own, and the headings have to be true for all of them.
    const CASES: [string, Given][] = [
      ["creep", { mat: "steel", stress: 100, temp: 600, hours: 19, years: 5 }],
      ["fatigue", { mat: "petg", top: 38, low: 0, perDay: 100, years: 1 }],
      ["drop", usual("drop")],
      ["plate", { mat: "acrylic", shape: "round", wide: 120, thick: 8, load: 500, spot: 30 }],
      ["enough", { need: 10, fails: 8, make: 11 }],
      ["preheat", { steel: "s355", thick: 20 }],
      ["trials", { ...usual("trials"), want: "at least 40" }],
      ["crack", { mat: "acrylic", swing: 4, start: 3, perDay: 100, years: 5 }],
    ];
    let shown = 0;
    for (const [id, given] of CASES) {
      const say = await told(id, given);
      expect(say, id).toMatch(/^FAILS\./);
      for (const change of under(say, CURES)) expect(sum(id, { ...given, ...change }).ok, `${id} ${JSON.stringify(change)}`).toBe(true);
      for (const change of under(say, HELPS)) expect(sum(id, { ...given, ...change }).ok, `${id} ${JSON.stringify(change)}`).toBe(false);
      shown += under(say, CURES).length + under(say, HELPS).length;
    }
    expect(shown).toBeGreaterThan(CASES.length);
  });
  it("offers nothing when it holds", async () => {
    const say = await told("fatigue", usual("fatigue"));
    expect(say).toMatch(/^OK\./);
    expect(say).not.toContain(CURES);
    expect(say).not.toContain(HELPS);
  });
});

describe("what a crack has to spare", () => {
  it("is how many times the load it would take, no more and no less", () => {
    // It needs no table: run it again with the load that many times bigger, and it only just lasts.
    const FLAWS: Given[] = [
      { mat: "titanium", swing: 26.5, top: 51.3, start: 0.62, perDay: 3.42, years: 5, at: "inside" },
      { mat: "titanium", swing: 67.9, top: 67.9, start: 0.973, perDay: 1.21, years: 1.71, at: "edge" },
      { mat: "steel", swing: 40, top: 60, start: 2, perDay: 100, years: 10, at: "edge", wide: 40 },
      { mat: "al", swing: 12, top: 30, start: 3, perDay: 500, years: 5, at: "surface", wide: 20 },
      { mat: "stainless", swing: 20, top: 20, start: 5, perDay: 40, years: 20, at: "inside", wide: 60 },
    ];
    for (const f of FLAWS) {
      const { margin } = ok("crack", f);
      const loaded = (by: number) => ({ ...f, swing: (f.swing as number) * by, top: (f.top as number) * by });
      ok("crack", loaded(margin * 0.999));
      fails("crack", loaded(margin * 1.005));
      // So more of anything that wears it never looks safer.
      for (const more of [loaded(1.3), { ...f, perDay: 2 * (f.perDay as number) }, { ...f, years: 2 * (f.years as number) }, { ...f, start: 1.2 * (f.start as number) }]) expect(sum("crack", more).margin, JSON.stringify(more)).toBeLessThan(margin * 1.002);
    }
  });
});

describe("what an OK took for granted", () => {
  /** An OK that the harder thing would turn into a no has to say so. One that it wouldn't mustn't fuss. */
  const flips = (id: string, given: Given, harder: Given, about: RegExp) => {
    expect(ok(id, given).says, `${id} ${JSON.stringify(given)}`).toMatch(about);
    fails(id, { ...given, ...harder });
  };
  const calm = (id: string, given: Given, harder: Given, about: RegExp) => {
    ok(id, { ...given, ...harder });
    expect(ok(id, given).says, `${id} ${JSON.stringify(given)}`).not.toMatch(about);
  };
  it("says so when a hot car would be too much for it", () => {
    const [HOT, warm] = [/As hot as a parked car in summer \(temp: 50\) it isn't enough/, { temp: 50 }];
    // By hand: PETG for good may have 3.4 MPa, and in a straight line from all of it at 23 °C to a fifth at 62, where it bends under a small load, there's 45% left at 50, so 1.52.
    flips("creep", { mat: "petg", stress: 2, years: 1 }, warm, HOT);
    calm("creep", { mat: "petg", stress: 1.5, years: 1 }, warm, HOT);
    near(sum("creep", { mat: "petg", stress: 2, years: 1, temp: 50 }).margin, (3.4 * (1 - (0.8 * 27) / 39)) / 2, 0.5);
    flips("creep", { mat: "pla", stress: 1, years: 1 }, warm, HOT);
    calm("creep", { mat: "steel", stress: 100, years: 1 }, warm, HOT);
    flips("fatigue", usual("fatigue"), warm, HOT);
    flips("life", usual("life"), warm, HOT);
    flips("plate", usual("plate"), warm, HOT);
    calm("plate", { mat: "al", shape: "square", wide: 300, thick: 6, water: 300 }, warm, HOT);
    flips("dome", usual("dome"), warm, HOT);
  });
  it("says so when a drilled hole would be too much for it", () => {
    const [HOLE, hole] = [/That's with no hole there\. Beside a drilled one \(kt: 3\) it isn't enough/, { kt: 3 }];
    // Kirsch, 1898: a small round hole makes it three times as much beside it. So 105 MPa in S235 is 315 there, past the 235 where it gives, and 30 is 90, which it may have (141).
    flips("fatigue", { mat: "steel", top: 105, perDay: 113, years: 1 }, hole, HOLE);
    calm("fatigue", { mat: "steel", top: 30, perDay: 10, years: 5 }, hole, HOLE);
    flips("life", usual("life"), hole, HOLE);
    // By hand for a drop: printed PETG may have 14 MPa, so 6 is fine and 18 isn't.
    const soft = { mat: "petg", kg: 0.2, height: 500, stiff: 100 };
    const per = 6 / sum("drop", soft).n.force;
    flips("drop", { ...soft, per }, hole, HOLE);
    calm("drop", { ...soft, per: per / 2 }, hole, HOLE);
  });
  it("says so when somebody's life would ask for more", () => {
    const [LIFE, life] = [/If somebody's is \(holds: a life\) it isn't enough/, { holds: "a life" }];
    // By hand, ln 0.05 / ln 0.999 = 2,995 tests with none failing for a life, and 59 for a load.
    flips("sure", { tried: 59, passed: 59 }, life, LIFE);
    calm("sure", { tried: 2995, passed: 2995 }, life, LIFE);
    flips("welding", { metal: "mild steel", thick: 3 }, life, LIFE);
    flips("weldcheck", { looks: "holes", size: 0.5, thick: 5 }, life, LIFE);
    expect(ok("weldcheck", { looks: "holes", size: 0.5, thick: 5, holds: "a load" }).says).not.toMatch(LIFE);
  });
  it("says so when lost heat would make it late", () => {
    // By hand: a kilo of ice from -10 to 20 °C takes 2,090 × 10 + 334,000 + 4,186 × 20 = 438,600 J, 14.6 minutes at 500 W and 29.2 with half of it lost.
    const ice = { of: "ice", kg: 1, from: -10, to: 20, watts: 500 };
    flips("heats", { ...ice, within: 25 }, { share: 0.5 }, /If half of it misses \(share: 0\.5\) it isn't enough/);
    calm("heats", { ...ice, within: 35 }, { share: 0.5 }, /half of it misses/);
    // By hand: ten litres in a cube has 6 × 0.01^(2/3) = 0.278 m² of outside, and a bare one loses about 10 W from each m² for each °C, so 2.8. It then heads for 20 + 500 / 2.785 = 199.5 °C, and gets from 15 to 90 in 41,860 / 2.785 × ln(184.5 / 109.5) = 7,840 s, 131 minutes.
    const pan = { of: "water", kg: 10, from: 15, to: 90, watts: 500 };
    const late = ok("warmup", { ...pan, within: 120 });
    expect(late.says).toMatch(/That's with no heat lost\. A bare one this big loses about 2\.8 W for each °C over the air \(leaks: 2\.8\), and then it isn't enough/);
    near(fails("warmup", { ...pan, within: 120, leaks: 2.8 }).n.minutes, 131, 0.5);
    expect(ok("warmup", { ...pan, within: 180 }).says).not.toMatch(/no heat lost/);
    expect(ok("warmup", { ...pan, within: 180, leaks: 0 }).says).not.toMatch(/no heat lost/);
    // A hundred litres would never get there: it stops at 20 + 500 / 12.9 = 59 °C.
    expect(ok("warmup", { ...pan, kg: 100 }).says).toMatch(/no heat lost.*\(leaks: 13\)/);
    fails("warmup", { ...pan, kg: 100, leaks: 13 });
    // Something that's cooling is only helped by it.
    expect(sum("warmup", { ...usual("warmup"), from: 90, to: 40, watts: 0 }).says).not.toMatch(/no heat lost/);
  });
  it("says so when a proof load is too light for somebody's life", () => {
    // Twice 40 kg is 80. Aluminium 6082-T6 gives at 240 MPa, and may see nine tenths of that once: 216. A stress of 130 is 195 at one and a half times, and 260 at twice.
    const life = { holds: "a life" };
    expect(ok("prove", { load: 40, mat: "al", stress: 50 }).says).toMatch(/With somebody's life on it, make that 80 kg \(holds: a life\)/);
    expect(ok("prove", { load: 40, mat: "al", stress: 50, ...life }).says).toMatch(/^Test it with 80 kg/);
    flips("prove", { load: 40, mat: "al", stress: 130 }, life, /If somebody's is \(holds: a life\) it isn't enough/);
    expect(ok("prove", { load: 40, mat: "al", stress: 130 }).says).not.toMatch(/make that/);
    flips("prove", { load: 40, times: 1.5 }, life, /If somebody's is \(holds: a life\) it isn't enough/);
    for (const holds of ["a load", "a life", "nothing much"]) expect(ok("prove", { load: 40, holds }).says).not.toMatch(/make that|If somebody's is/);
  });
  it("says so when a narrower part or more load left on would let a crack go", () => {
    // By hand: 1 mm gone out of 1.5 leaves a third, so 60 MPa becomes 180, over the 141 steel may have. With 180 as its highest it's the same.
    const flaw = { mat: "steel", swing: 60, start: 1, perDay: 10, years: 5 };
    const r = ok("crack", flaw);
    const wide = Number(/With only ([\d.]+) mm across there \(wide: \1\) it isn't enough/.exec(r.says)?.[1]);
    expect(wide).toBeGreaterThanOrEqual(1.5);
    fails("crack", { ...flaw, wide });
    flips("crack", { ...flaw, wide: 100 }, { top: 180 }, /so its highest is 180 MPa \(top: 180\), it isn't enough/);
    expect(ok("crack", { ...flaw, wide: 100, swing: 10, top: 10 }).says).not.toMatch(/isn't enough/);
  });
  it("says so when the weather would beat a heater, or keep food warm", () => {
    // By hand: 95 W into something that loses 2.25 W for each °C holds it 42 °C over the air, so 62 °C in a room and only 42 in freezing air.
    const sand = { of: "steel", kg: 2, from: 30, to: 54, watts: 95, leaks: 2.25 };
    flips("warmup", sand, { air: 0 }, /In freezing air \(air: 0\) it isn't enough/);
    calm("warmup", { ...sand, to: 40 }, { air: 0 }, /freezing air/);
    // Nothing cools to 30 °C in air of 35.
    flips("warmup", { of: "food", kg: 2, from: 90, to: 30, leaks: 1 }, { air: 35 }, /On a hot day \(air: 35\) it isn't enough/);
    expect(ok("warmup", { of: "food", kg: 2, from: 90, to: 30, leaks: 1, air: 20 }).says).not.toMatch(/hot day/);
  });
  it("says so when a hose would slow a drain too much", () => {
    const HOSE = /With 5 m of hose on it \(long: 5\) it isn't enough/;
    flips("drain", { across: 580, deep: 0.8, hole: 13, within: 30 }, { long: 5 }, HOSE);
    calm("drain", { across: 580, deep: 0.8, hole: 13, within: 60 }, { long: 5 }, HOSE);
  });
});
