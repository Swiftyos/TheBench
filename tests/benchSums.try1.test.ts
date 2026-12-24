// What somebody found by trying to get an OK out of the hand sums that they shouldn't have given. Every sum here is asked for the way an app asks for it.
// The right answers come from a book or from a sum by hand, and each says which.
import { describe, expect, it } from "vitest";
import { SUMS } from "../src/bench/lab/book";
import { toolbox } from "../src/bench/studio/tools";

type Given = Record<string, unknown>;
type Said = { say: string; head: string; margin: number; verdict: "OK" | "FAILS" | "asks" };
const tool = toolbox((async () => {
  throw new Error("nothing to buy here");
}) as never).find((t) => t.name === "work_out");
/** What the app gets back: the whole answer, its first line, how much is in hand, and which of the three it is. */
const ask = async (sum: string, inputs: Given): Promise<Said> => {
  const r = (await tool?.run({ sum, inputs } as never, {} as never)) as { say: string; data?: { margin?: number } };
  const head = r.say.split("\n")[0];
  const verdict = head.startsWith("OK.") ? "OK" : head.startsWith("FAILS.") ? "FAILS" : "asks";
  return { say: r.say, head, margin: r.data?.margin ?? Number.NaN, verdict };
};
/** The changes it says would put it right, as they stand in the answer. */
const cures = (say: string): Given[] => {
  const after = say.split("Would put it right:")[1] ?? "";
  return [...after.matchAll(/ (\{.*\})$/gm)].map((m) => JSON.parse(m[1]) as Given);
};
/** Each cure put back has to give an OK. */
const cured = async (sum: string, inputs: Given): Promise<number> => {
  const was = await ask(sum, inputs);
  expect(was.verdict, was.head).toBe("FAILS");
  const all = cures(was.say);
  for (const c of all) expect((await ask(sum, { ...inputs, ...c })).verdict, `${sum} ${JSON.stringify(c)}`).toBe("OK");
  return all.length;
};
const usual = (id: string): Given => ({ ...(SUMS.find((m) => m.id === id)?.usual as Given) });

describe("teeth", () => {
  // Lewis (Shigley, table 14-2): the push over the width, the module and Y, which is 0.309 for 18 teeth and 0.322 for 20. Barth's (6.1 + v) / 6.1 on top, with v in m/s. No more than 16 modules of width share the load.
  const kv = (rpm: number, across: number) => (6.1 + (Math.PI * across * rpm) / 60000) / 6.1;
  const lewis = (twist: number, across: number, Y: number, rpm: number) => ((2000 * twist) / across / (16 * 1 * Y)) * kv(rpm, across);
  it("break off a rack's little gear that's asked for too much", async () => {
    expect(lewis(50, 20, 0.322, 60)).toBeCloseTo(980, -1);
    const r = { mod: 1, teeth: 20, torque: 50, rpm: 60, mat: "steel" };
    // Of the 107 MPa that S235 may have, so 980 / 107 x 16 = 146 mm of teeth where 16 is the most that bears.
    expect((await ask("rack", r)).head).toMatch(/^FAILS\..*teeth would strip.*146 mm wide, and past 16/);
    expect((await ask("rack", { mod: 1, teeth: 20, torque: 8, want: 600, mat: "pla" })).verdict).toBe("FAILS");
    expect(await cured("rack", r)).toBeGreaterThan(0);
    const ok = await ask("rack", { ...r, torque: 2 });
    expect(ok.verdict, ok.head).toBe("OK");
    expect(ok.head).toMatch(/teeth have to be [\d.]+ mm wide or more/);
  });
  it("break in a train of gears, where the slow end carries the most", async () => {
    // The first pair gives 3 times the twist, less 2%, to the 20 teeth of the second.
    expect(lewis(20 * 3 * 0.98, 20, 0.322, 100)).toBeCloseTo(1160, -1);
    const g = {
      teeth: [
        [18, 54],
        [20, 60],
      ],
      rpm: 300,
      torque: 20,
      mod: 1,
    };
    // 1,160 / 105 x 16, at the speed of the second pair.
    expect((await ask("geartrain", { ...g, mat: "steel" })).head).toMatch(/^FAILS\..*177 mm wide, and past 16/);
    expect((await ask("geartrain", g)).verdict).toBe("FAILS");
    expect(await cured("geartrain", { ...g, mat: "steel" })).toBeGreaterThan(0);
    expect((await ask("geartrain", { ...g, mat: "steel", torque: 0.5 })).verdict).toBe("OK");
    // Nobody said how big the teeth are? Then it says how big they have to be.
    expect((await ask("geartrain", { ...g, mod: undefined })).head).toMatch(/teeth have to be module [\d.]+ or bigger/);
  });
  it("break between a sun and its planets, which share the twist", async () => {
    // Seen from the arm the sun turns 150 less 37.5 times a minute.
    expect(lewis(50 / 3, 18, 0.309, 112.5)).toBeCloseTo(381, -1);
    const p = { sun: 18, ring: 54, planets: 3, rpm: 150, torque: 50, mod: 1, mat: "steel" };
    // One planet gets 1.1 times its share (IEC 61400-4), and a planet's teeth are pushed both ways, so it comes to more than 381 / 109 x 16 = 56 mm.
    expect((await ask("planetary", p)).head).toMatch(/^FAILS\..*88\.2 mm wide, and past 16/);
    expect(await cured("planetary", p)).toBeGreaterThan(0);
    expect((await ask("planetary", { ...p, torque: 5 })).verdict).toBe("OK");
  });
  it("wear off a worm's bronze wheel", async () => {
    // Shigley, example 15-5: a hardened worm, bronze at 80 psi, 10.504 in across and 1.5 in wide carries 1,260 lbf. Here it's taken as two thirds of the worm wide, 42.33 mm in place of 38.1.
    const twist = 1260 * 4.4482 * (0.2668 / 2) * (42.33 / 38.1);
    const w = await ask("worm", { starts: 2, teeth: 22, mod: 12.128, d: 63.5, rpm: 1720, torque: 1 });
    expect(twist).toBeCloseTo(831, 0);
    expect(w.say).toContain("Most a bronze wheel may give before it wears: 831 N·m, if it's 42.3 mm wide");
    const small = { teeth: 40, mod: 1, d: 22, rpm: 1500 };
    expect((await ask("worm", { ...small, torque: 20, want: 100 })).verdict).toBe("FAILS");
    expect((await ask("worm", { ...small, torque: 0.2, want: 1 })).verdict).toBe("OK");
  });
  it("share a load over 16 modules of width and no more", async () => {
    // A face of 8 to 16 modules is as wide as gears are made: past that the shafts bend and one end carries it all.
    const g = { module: 1, teeth: 20, mat: "pla", torque: 2, rpm: 60 };
    const wide = await ask("gear", { ...g, width: 200 });
    expect(wide.verdict).toBe("FAILS");
    expect(wide.margin).toBeCloseTo((await ask("gear", { ...g, width: 16 })).margin, 9);
    expect((await ask("gear", { ...g, width: 15 })).margin).toBeLessThan(wide.margin);
  });
});

describe("a tank with water standing in it", () => {
  // Water pushes with 1,000 × 9.81 Pa for each metre: 0.0981 bar. ASME VIII-1, UG-22, counts it on top of the rest. Flat ends, UG-34: across × √(0.33 p / S).
  const t = { mat: "acrylic", inside: 600, wall: 3, long: 2000, holds: "water" };
  it("feels it when nothing else pushes", async () => {
    expect(600 * Math.sqrt((0.33 * 0.01962) / 5)).toBeCloseTo(21.6, 1);
    for (const bar of [0, 0.01]) {
      const r = await ask("tank", { ...t, bar });
      expect(r.verdict, r.head).toBe("FAILS");
      expect(r.head).toContain("That counts 0.2 bar from 2 m of water standing in it.");
    }
    expect((await ask("tank", { ...t, bar: 0 })).head).toContain("flat ends have to be 21.6 mm thick");
    expect(await cured("tank", { ...t, bar: 0 })).toBeGreaterThan(0);
    expect((await ask("tank", { ...t, bar: 0, wall: 10, endwall: 30 })).verdict).toBe("OK");
  });
  it("feels it on top of what's pumped in", async () => {
    // 3 m is 0.294 bar, and with 0.1 more flat ends of PVC take 300 × √(0.33 × 0.03943 / 4.5).
    expect(300 * Math.sqrt((0.33 * 0.03943) / 4.5)).toBeCloseTo(16.1, 1);
    const p = { mat: "pvc", inside: 300, wall: 7, long: 3000, bar: 0.1, holds: "water" };
    expect((await ask("tank", p)).verdict).toBe("FAILS");
    expect(await cured("tank", p)).toBeGreaterThan(0);
    // On its side it's 0.3 m deep, 0.029 bar, and the ends take 300 × √(0.33 × 0.01294 / 4.5) = 9.24 mm.
    expect(300 * Math.sqrt((0.33 * 0.01294) / 4.5)).toBeCloseTo(9.24, 2);
    const flat = await ask("tank", { ...p, wall: 12, lying: "yes" });
    expect(flat.verdict).toBe("OK");
    expect(flat.head).toContain("The ends need 9.25");
    expect((await ask("tank", { ...p, wall: 12 })).head).toMatch(/^FAILS\..*If it lies on its side \(lying: yes\) there's less\./);
    expect((await ask("tank", { ...p, wall: 12, lying: "no" })).verdict).toBe("FAILS");
  });
  it("isn't there when it holds air, and nothing at all is asked about", async () => {
    const air = { mat: "steel", inside: 250, wall: 3, long: 500, ends: "ellipse", holds: "air" };
    expect((await ask("tank", { ...air, bar: 1 })).head).not.toContain("water standing");
    expect((await ask("tank", { ...air, bar: 0 })).head).toMatch(/nothing to hold/);
  });
  it("says how tall it took it to be when nobody said", async () => {
    const r = await ask("tank", { mat: "steel", inside: 250, wall: 3, ends: "ellipse", bar: 1.8, holds: "water" });
    expect(r.verdict).toBe("OK");
    expect(r.head).toContain("0.049 bar from 0.5 m of water standing in it, because you didn't say how long it is");
  });
});

describe("a number that would pass anything", () => {
  it("is asked about when it's 0", async () => {
    const nought: Record<string, string[]> = {
      fatigue: ["top", "perDay"],
      creep: ["stress", "hours"],
      crack: ["perDay", "c", "m"],
      drop: ["stiff"],
      shaft: ["uts", "hours"],
      boltgroup: ["load"],
      thread: ["pull"],
      weld: ["load"],
      gear: ["torque"],
      spring: ["load"],
      twistspring: ["torque"],
      leadscrew: ["load", "motor"],
      belt: ["torque"],
      key: ["torque"],
      glue: ["pull"],
      gasket: ["thick"],
      dome: ["bar"],
      opening: ["bar"],
      flange: ["bar"],
    };
    for (const [id, keys] of Object.entries(nought)) {
      expect((await ask(id, usual(id))).verdict, id).not.toBe("asks");
      for (const k of keys) {
        const r = await ask(id, { ...usual(id), [k]: 0 });
        expect(r.verdict, `${id} ${k}: ${r.head}`).toBe("asks");
      }
    }
  });
  it("isn't when 0 means something", async () => {
    const shaft = { mat: "steel", d: 12, twist: 8, length: 200, rpm: 600 };
    expect((await ask("shaft", { ...shaft, bend: 0 })).verdict).toBe("OK");
    expect((await ask("shaft", { ...shaft, twist: 0, bend: 0 })).verdict).toBe("asks");
    const bearing = { code: "608", radial: 0, rpm: 1500, hours: 2000 };
    expect((await ask("bearing", { ...bearing, axial: 40 })).verdict).toBe("OK");
    expect((await ask("bearing", bearing)).verdict).toBe("asks");
    const lid = { mat: "acrylic", wide: 600, thick: 6, shape: "square" };
    for (const none of [{ water: 0 }, { load: 0 }, { load: 0, bar: 0 }]) expect((await ask("plate", { ...lid, ...none })).verdict, JSON.stringify(none)).toBe("asks");
    expect((await ask("plate", { ...lid, bar: 0, load: 10, steady: false })).verdict).toBe("OK");
    const weld = { mat: "steel", leg: 4, shape: "two", long: 60, load: 8000 };
    expect((await ask("weld", { ...weld, arm: 0 })).verdict).toBe("OK");
  });
  it("says so when a bar carries only itself", async () => {
    const shelf = { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900 };
    expect((await ask("beam", { ...shelf, load: 0 })).head).toContain("with nothing on it but its own weight");
    expect((await ask("beam", { ...shelf, spread: 300 })).head).not.toContain("nothing on it");
  });
});

describe("metres given as mm", () => {
  // A pine shelf 900 mm long with 600 N spread along it sags 6.29 mm, and a span over 200 is 4.5. Sent as 0.9 it was OK, with 8.7 times in hand.
  const shelf = { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", spread: 600 };
  it("are asked about, with what to send in their place", async () => {
    const r = await ask("beam", { ...shelf, length: 0.9 });
    expect(r.verdict).toBe("asks");
    expect(r.head).toContain("If it's 0.9 m, give 900.");
    expect((await ask("beam", { ...shelf, length: 900 })).verdict).toBe("FAILS");
  });
  it("are believed with their unit on", async () => {
    for (const length of ["0.9 m", "90 cm", 900]) {
      expect((await ask("beam", { ...shelf, length })).margin, String(length)).toBeCloseTo(0.716, 3);
    }
    const stub = { mat: "steel", shape: "bar", wide: 10, tall: 3, how: "arm", load: 50 };
    expect((await ask("beam", { ...stub, length: 8 })).verdict).toBe("asks");
    expect((await ask("beam", { ...stub, length: "8 mm" })).verdict).toBe("OK");
  });
  it("are caught wherever a longer one is worse", async () => {
    const long: Record<string, string> = {
      column: "length",
      shaft: "length",
      leadscrew: "length",
      weld: "arm",
      boltgroup: "arm",
      drop: "height",
      tank: "inside",
      dome: "wide",
      opening: "inside",
      gasket: "inside",
      windpush: "wide",
      stopping: "across",
    };
    for (const [id, k] of Object.entries(long)) {
      const has = usual(id);
      const mm = Number(has[k] ?? 200);
      expect((await ask(id, { ...has, [k]: mm / 1000 })).verdict, `${id} ${k} ${mm / 1000}`).toBe("asks");
    }
  });
});

describe("bolts too far apart", () => {
  // TEMA's rule for the most between bolts: twice their size, and 6 times the thickness over m + 0.5. Soft rubber's m is 0.5 (ASME VIII-1, table 2-5.1).
  const g = { inside: 300, outside: 320, bar: 1, bolts: 4, size: 12, circle: 340 };
  it("make a gasket say how thick its lid has to be", async () => {
    expect((Math.PI * 340) / 4 - 24).toBeCloseTo(6 * 40.5, 0);
    expect((await ask("gasket", g)).head).toContain("The lid has to be 41 mm thick or more");
    expect((await ask("gasket", { ...g, thick: 6 })).verdict).toBe("FAILS");
    expect((await ask("gasket", { ...g, thick: 40.6 })).verdict).toBe("OK");
    expect((await ask("gasket", { ...g, thick: 40.6 })).head).not.toContain("The lid has to be");
  });
  it("lift a flange that has only two or three", async () => {
    // Two round 95 mm are 149 mm apart, and 2 × 6 + 6 × 8 is 60.
    const f = { mat: "steel", bore: 60, outside: 120, circle: 95, thick: 8, inner: 62, outer: 78, bar: 1.5, size: 6 };
    const two = await ask("flange", { ...f, bolts: 2 });
    expect(two.head).toMatch(/^FAILS\..*149 mm apart.*past 60/);
    expect((await ask("flange", { ...f, bolts: 3 })).verdict).toBe("FAILS");
    expect(await cured("flange", { ...f, bolts: 2 })).toBeGreaterThan(0);
    const four = await ask("flange", { ...f, bolts: 4 });
    expect(four.verdict).toBe("OK");
    expect(four.head).toContain("may weep between them");
    expect((await ask("flange", { ...f, bolts: 6 })).head).not.toContain("weep");
  });
});

describe("what was taken without a word", () => {
  // Each of these said OK and nothing else, and the harder thing it might have been fails. The last word is what settles it.
  const taken: [string, Given, string, unknown][] = [
    ["pipeflow", { of: "hose", bore: 15.2, long: 30, bar: 2, flow: 25 }, "temp", 60],
    ["pipeflow", { bore: 19, long: 30, bar: 0.6, flow: 25 }, "rise", 5],
    ["suction", { up: 6, needs: 3, flow: 30, bore: 25, long: 10 }, "temp", 60],
    ["suction", { up: 6, needs: 3, flow: 30, bore: 25, long: 10 }, "elbows", 10],
    ["drop", { mat: "petg", kg: 0.12, height: 1000, stiff: 250, per: 0.015, drops: 20 }, "temp", 50],
    ["gear", { module: 1.8, teeth: 20, width: 18, mat: "petg", torque: 0.33, rpm: 60 }, "temp", 50],
    ["glue", { mat: "petg", glue: "epoxy", lap: 10.5, wide: 30, thick: 4, pull: 240 }, "mat2", "steel"],
    ["icebox", { ice: 6, air: 30, area: 0.8, lag: "foam", lagThick: 40, hours: 24 }, "load", 10],
    ["sunpanel", { watts: 100, sun: 3, need: 220 }, "hot", 40],
    ["airhole", { hole: 1.6, bar: 6 }, "gives", 100],
  ];
  it("is said in the headline, and fails when it's put in", async () => {
    for (const [id, given, k, harder] of taken) {
      const r = await ask(id, given);
      expect(r.verdict, `${id} ${r.head}`).toBe("OK");
      expect(r.head, id).toContain(`${k}: ${harder}`);
      expect((await ask(id, { ...given, [k]: harder })).verdict, `${id} ${k}`).toBe("FAILS");
    }
  });
  it("isn't said once it has been settled", async () => {
    expect((await ask("airhole", { hole: 1.6, bar: 6, gives: 150 })).head).not.toContain("gives: 100");
    expect((await ask("pipeflow", { ...taken[0][1], temp: 15 })).head).not.toContain("temp: 60");
  });
  it("tells a brake's heat from how soon it stops", async () => {
    // 80 kg at 8 m/s against 20 N·m at a wheel 660 mm across: 60.6 N slows it by 0.758 m/s², so it goes 42.2 m.
    expect(64 / (2 * (20 / 0.33 / 80))).toBeCloseTo(42.2, 1);
    const s = { kg: 80, torque: 20, speed: 8, wheel: 660, metal: 0.2 };
    expect((await ask("stopping", s)).head).toMatch(/42\.2 m.*Is that soon enough\?/);
    expect((await ask("stopping", { ...s, within: 5 })).verdict).toBe("FAILS");
    expect((await ask("stopping", { ...s, within: 12 })).head).not.toContain("soon enough");
  });
  it("says when a load sits right on a support", async () => {
    const shelf = { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900, load: 600 };
    expect((await ask("beam", { ...shelf, at: 900 })).head).toMatch(/right on a support\. At the worst spot .* it isn't enough/);
    expect((await ask("beam", { ...shelf, at: 0 })).verdict).toBe("asks");
    expect((await ask("beam", { ...shelf, at: 450 })).verdict).toBe("FAILS");
  });
});

describe("a slip that passes by hundreds of times", () => {
  it("is pointed out, and the verdict stays as it is", async () => {
    // An M3 insert that lets go at 241 N, half of it to use: 0.1 kN sent as 0.1 N is 1,204 times over.
    const t = { size: 3, into: "insert", mat: "petg", deep: 5.7 };
    const slip = await ask("thread", { ...t, pull: 0.1 });
    expect(slip.verdict).toBe("OK");
    expect(slip.head).toContain("Check that each number is in the unit it asks for.");
    expect((await ask("thread", { ...t, pull: 100 })).head).not.toContain("Check that each number");
    expect((await ask("thread", { ...t, pull: "0.1 kN" })).margin).toBeCloseTo((await ask("thread", { ...t, pull: 100 })).margin, 9);
  });
});

describe("three noisy machines", () => {
  it("aren't one of 3 dB beside one of 84", async () => {
    // Three alike are 10 log 3 = 4.8 dB louder than one, and at 2 m it's 6 dB less than at 1: 84 + 4.8 - 6 = 82.8, over the 80 for a workshop.
    expect(84 + 10 * Math.log10(3) - 20 * Math.log10(2)).toBeCloseTo(82.75, 2);
    for (const db of ["3x84", "3 x 84", "84 x 3", "84*3"]) {
      const r = await ask("noise", { db, at: 2 });
      expect(r.verdict, db).toBe("asks");
      expect(r.head, db).toContain("many: 3");
    }
    expect((await ask("noise", { db: 84, many: 3, at: 2 })).verdict).toBe("FAILS");
    expect((await ask("noise", { db: "84, 70", at: 2 })).verdict).toBe("OK");
    expect((await ask("noise", { db: "18, 22", at: 2 })).verdict).toBe("OK");
    expect((await ask("ears", { db: 0, hours: 2 })).verdict).toBe("asks");
  });
});
