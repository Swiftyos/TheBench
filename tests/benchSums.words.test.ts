// How the hand sums understand what they're told: names of inputs, units, numbers and words. Each one is held to what somebody would mean by it, worked out first.
// Nothing here may come out kinder than what was said. A wrong word that passes can hurt somebody, and one that's asked about can't.
import { describe, expect, it } from "vitest";
import { SUMS, sum } from "../src/bench/lab/book";
import { work } from "../src/bench/lab/hand";
import { type Answer, answer, type Method } from "../src/bench/lab/life";
import { toolbox } from "../src/bench/studio/tools";

type Given = Record<string, unknown>;
/** What a sum with one input really gets, once it has been read. A plain sum that hands back whatever it's given. */
const got = (says: string, v: unknown, name = "x"): { got: unknown; says: string } => {
  let had: unknown;
  const probe = { id: "probe", name: "Probe", tells: "", needs: { [name]: says }, may: {}, cannot: "", usual: {}, takes: {} };
  const run = (i: Given): Answer => {
    had = i[name];
    return answer({ id: "probe", name: "Probe", how: "", n: {}, checks: [{ v: 1, lim: 2, unit: "", says: "Fine." }] });
  };
  const r = work("probe", { [name]: v }, [{ ...probe, run } as unknown as Method]);
  return { got: had, says: r.says };
};
/** What it says when it can't be read, or nothing if it can. */
const asks = (f: () => unknown): string => {
  try {
    f();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
};
/** OK, FAILS or asks, for a sum with these inputs. */
const verdict = (id: string, given: Given): string => {
  try {
    return sum(id, given).ok ? "OK" : "FAILS";
  } catch {
    return "asks";
  }
};

// Factors from NIST SP 811, appendix B.8 (nist.gov): inch 25.4 mm, foot 304.8 mm, yard 914.4 mm, pound 0.45359237 kg, ounce 28.349523125 g, pound-force foot 1.355818 N·m, pound-force inch 0.1129848 N·m, ounce-force inch 0.007061552 N·m, kilogram-force metre 9.80665 N·m, psi 6894.757 Pa, mile an hour 0.44704 m/s, cubic foot a minute 4.719474e-4 m³/s, °C = (°F - 32) / 1.8.
// A weight pulls down with 9.81 N for each kg, which is what a book for beginners uses.
const READ: readonly (readonly [asked: string, given: string, comesTo: number])[] = [
  // Lengths, asked for in mm, m, cm and thousandths of a mm.
  ["mm tall", "90 cm", 900],
  ["mm tall", "1.8 m", 1800],
  ["mm tall", "0.6 m", 600],
  ["mm tall", "3 ft", 914.4],
  ["mm tall", "24 in", 609.6],
  ["mm tall", "1/2 in", 12.7],
  ["mm tall", '3/8"', 9.525],
  ["mm tall", "1 1/2 in", 38.1],
  ["mm tall", "1-1/2 inches", 38.1],
  ["mm tall", "½ in", 12.7],
  ["mm tall", "1½ in", 38.1],
  ["mm tall", "5' 10\"", 1778],
  ["mm tall", "2'6\"", 762],
  ["mm tall", "6 ft 2 in", 1879.6],
  ["mm tall", "6 feet 2 1/2 inches", 1892.3],
  ["mm tall", "2 yards", 1828.8],
  ["mm tall", "18mm", 18],
  ["mm tall", "18 millimetres", 18],
  ["mm tall", "18 MM", 18],
  ["mm tall", "250 µm", 0.25],
  ["mm tall", "1,200 mm", 1200],
  ["mm", "1.2 m", 1200],
  ["average size, mm", "0.8 cm", 8],
  ["distance between the shafts in mm, 0 if they're in line", "12 cm", 120],
  ["m of pipe", "100 ft", 30.48],
  ["m of pipe", "3000 mm", 3],
  ["m of pipe", "30 metres", 30],
  ["metres above the sea", "1.5 km", 1500],
  ["cm tall", "1.8 m", 180],
  ["cm tall", "5'10\"", 177.8],
  ["µm one coat leaves when dry", "0.06 mm", 60],
  ["µm one coat leaves when dry", "60 microns", 60],
  // Forces. A weight counts for how hard it pulls down.
  ["N in one spot", "1 kN", 1000],
  ["N in one spot", "1.2 kN", 1200],
  ["N in one spot", "400 N", 400],
  ["N in one spot", "400 newtons", 400],
  ["N in one spot", "100 kg", 981],
  ["N in one spot", "20 lb", 88.99482],
  ["N in one spot", "20 lbs", 88.99482],
  ["N in one spot", "500 g", 4.905],
  ["N in one spot", "2 tonnes", 19620],
  ["N in one spot", "10 lbf", 44.48222],
  ["N in one spot", "1,500 N", 1500],
  // Twist.
  ["N·m of bending", "5 Nm", 5],
  ["N·m of bending", "5 N m", 5],
  ["N·m of bending", "5 N·m", 5],
  ["N·m of bending", "5 newton metres", 5],
  ["N·m of bending", "40 N cm", 0.4],
  ["N·m of bending", "400 N·mm", 0.4],
  ["N·m of bending", "12 kg-cm", 1.176798],
  ["N·m of bending", "5 ft-lb", 6.77909],
  ["N·m of bending", "10 in-lb", 1.129848],
  ["N·m of bending", "180 oz-in", 1.27107936],
  // Stress and pressure.
  ["MPa it breaks at", "235 MPa", 235],
  ["MPa it breaks at", "235 N/mm²", 235],
  ["MPa it breaks at", "0.2 GPa", 200],
  ["MPa it breaks at", "36,000 psi", 248.211252],
  ["MPa it breaks at", "36 ksi", 248.211252],
  ["bar inside", "2 bar", 2],
  ["bar inside", "30 psi", 2.0684271],
  ["bar inside", "200 kPa", 2],
  ["bar inside", "0.2 MPa", 2],
  ["bar inside", "500 mbar", 0.5],
  ["bar inside, less than 0 for a vacuum", "-0.9 bar", -0.9],
  ["Pa the filter takes", "0.4 mbar", 40],
  // Shares and percentages.
  ["share of the middle that's filled, 0 to 1", "15%", 0.15],
  ["share of the middle that's filled, 0 to 1", "15 percent", 0.15],
  ["share of the middle that's filled, 0 to 1", "0.15", 0.15],
  ["share lost at each meeting", "2 %", 0.02],
  ["% of full speed", "80%", 80],
  ["percent of carbon", "0.2%", 0.2],
  ["parts in a hundred that should", "99%", 99],
  // Plain numbers.
  ["how many", "1,200", 1200],
  ["how many", "1,200.5", 1200.5],
  ["how many", "12,345,678", 12345678],
  ["how many", "1.5e3", 1500],
  ["how many", "+5", 5],
  ["how many", " 7 ", 7],
  // Warmth.
  ["°C it works at", "60 °C", 60],
  ["°C it works at", "60C", 60],
  ["°C it works at", "140 °F", 60],
  ["°C it works at", "-40 °F", -40],
  ["°C it works at", "−10 °C", -10],
  ["°C it works at", "300 K", 26.85],
  // Time. Hours of running and years on the calendar are kept apart.
  ["hours it should last", "90 min", 1.5],
  ["hours it should last", "2,000 hours", 2000],
  ["hours a day", "8 hours a day", 8],
  ["hours a day", "8 h", 8],
  ["years it should last", "6 months", 0.5],
  ["years it should last", "10 years", 10],
  ["minutes it may take", "2 h", 120],
  ["seconds it has to stop in", "2 min", 120],
  // Speed, flow, power, weight and the rest.
  ["m/s through it", "36 km/h", 10],
  ["m/s through it", "10 mph", 4.4704],
  ["mm a second", "0.1 m/s", 100],
  ["mm a second", "60 mm/s", 60],
  ["litres a minute you want", "0.5 l/s", 30],
  ["litres a minute you want", "1.5 m³/h", 25],
  ["litres a minute you want", "25 L/min", 25],
  ["litres a minute you want", "25 litres per minute", 25],
  ["m³ an hour you want", "100 cfm", 169.901064],
  ["m³ an hour you want", "50 l/s", 180],
  ["W you want", "1.5 kW", 1500],
  ["kW of its motor", "750 W", 0.75],
  ["kg it weighs", "500 g", 0.5],
  ["kg it weighs", "20 lb", 9.0718474],
  ["kg it weighs", "8 oz", 0.226796185],
  ["g on the scales", "0.5 kg", 500],
  ["m² of wall", "10 sq ft", 0.9290304],
  ["cm² of grille", "0.01 m²", 100],
  ["litres in the tank", "0.5 m³", 500],
  ["cm³ its pistons sweep", "0.2 litres", 200],
  ["degrees of slope", "30°", 30],
  ["degrees of slope", "30 deg", 30],
  ["kg/m³ of what it's made of", "1.24 g/cm³", 1240],
  ["dB at your ear", "78 dBA", 78],
  ["V of the battery", "12 V", 12],
];

describe("numbers and their units", () => {
  it.each(READ)("%s: %s is %d", (asked, given, comesTo) => {
    const n = got(asked, given).got;
    expect(typeof n).toBe("number");
    expect(Math.abs((n as number) / comesTo - 1)).toBeLessThan(2e-6);
  });
  it("says so when a weight was turned into how hard it pulls down", () => {
    expect(got("N in one spot", "100 kg").says).toMatch(/100 kg.*981 N/);
    expect(got("N in one spot", "20 lb").says).toMatch(/20 lb.*89 N/);
    expect(got("N in one spot", "1 kN").says).toBe("Fine.");
    expect(got("kg it weighs", "20 lb").says).toBe("Fine.");
  });
  it.each([
    ["N in one spot", "40 mm"],
    ["N in one spot", "5 Nm"],
    ["N in one spot", "3 bar"],
    ["N to squash it by a millimetre", "25 kg"],
    ["mm tall", "5 kg"],
    ["mm tall", "5 N"],
    ["mm tall", "20 mm²"],
    ["N·m of bending", "5 N"],
    ["N·m of bending", "5 kg"],
    ["kg it weighs", "200 N"],
    ["m/s through it", "5 m"],
    ["m of pipe", "5 m/s"],
    ["m² of wall", "20 m"],
    ["m³ an hour you want", "20 m"],
    ["litres in the tank", "25 l/min"],
    ["litres a minute you want", "25 litres"],
    ["hours it should last", "5 years"],
    ["years it should last", "5000 h"],
    ["°C it works at", "2 bar"],
    ["bar inside", "60 °C"],
    ["share lost at each meeting", "2 mm"],
    ["how many", "20%"],
    ["kg/m³ of what it's made of", "5 kg"],
  ])("a unit that doesn't fit is sent back: %s, %s", (asked, given) => {
    expect(asks(() => got(asked, given))).toMatch(/can't be/);
  });
  // These could mean two things: which ton, which gallon, which horsepower, F or C, above nothing or above the air outside.
  it.each([
    ["N in one spot", "2 tons"],
    ["litres a minute you want", "5 gallons a minute"],
    ["W you want", "2 hp"],
    ["°C it works at", "60 degrees"],
    ["°C it works at", "60°"],
    ["bar inside", "3 bar absolute"],
    ["bar inside", "30 psia"],
    ["mm tall", "1/2"],
    ["mm, 6 for M6", "1/4 in"],
    ["how many", "0x10"],
    ["how many", "0b11"],
    ["mm tall", "0x10 mm"],
    ["how many", "1_000"],
    ["how many", "about 5"],
    ["mm tall", "5-10 mm"],
    ["mm tall", "5 to 10"],
    ["mm tall", "~5"],
    ["mm tall", "< 5 mm"],
    ["how many", "twelve"],
    ["how many", "Infinity"],
    ["how many", "several"],
  ])("anything that isn't one plain amount is sent back: %s, %s", (asked, given) => {
    expect(asks(() => got(asked, given))).toMatch(/can't be/);
  });
  it.each(["1,2", "1,25", "0,5", "0,500", "1,2345", "12,34,567", "1.200,5"])("asks what a comma means in %s", (given) => {
    expect(asks(() => got("mm tall", given))).toMatch(/comma/);
    expect(asks(() => got("mm tall", `${given} mm`))).toMatch(/comma/);
  });
});

/** The answer with nothing but its numbers, to see whether two ways of asking came to the same. */
const numbers = (id: string, given: Given): string => {
  const r = sum(id, given);
  return JSON.stringify([r.ok, r.margin, r.n]);
};
const BEAM = { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600 };
const SHELF = { mat: "pine", shape: "bar", wide: 200, how: "shelf", length: 900, spread: 1000 };
const POST = { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 };

describe("a name a sum hasn't got", () => {
  it("is sent back before anything is worked out", () => {
    let ran = false;
    const run = (): Answer => {
      ran = true;
      return answer({ id: "probe", name: "Probe", how: "", n: {}, checks: [{ v: 1, lim: 2, unit: "", says: "Fine." }] });
    };
    const probe = { id: "probe", name: "Probe", tells: "", needs: { x: "mm tall" }, may: { y: "mm wide" }, cannot: "", usual: {}, run } as unknown as Method;
    expect(asks(() => work("probe", { x: 5, colour: "red" }, [probe]))).toBe("probe has no input called colour. It takes x, y");
    expect(ran).toBe(false);
    work("probe", { x: 5, y: null }, [probe]);
    expect(ran).toBe(true);
  });
  it.each(SUMS.map((m) => m.id))("in %s, with every name it does take", (id) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const says = asks(() => sum(id, { ...m.usual, flavour: 5 }));
    expect(says).toMatch(/ha(?:s|ve) no input called flavour\. It takes /);
    for (const k of Object.keys({ ...m.needs, ...m.may })) expect(says).toMatch(new RegExp(`\\b${k}\\b`));
  });
  it("is the only sort a sum can read, because every input it reads is in its list", () => {
    // Water hammer finds what the pipe loses with the pipe sum, which would take these as well. They change the bang by less than 1 in 100, and they're sent back.
    const inside: Record<string, string[]> = { hammer: ["rough", "elbows", "tees", "taps", "k", "ends", "end", "rise"] };
    for (const m of SUMS) {
      const tells: Record<string, string> = { ...m.needs, ...m.may };
      const read = new Set<string>();
      const watch = (i: Given) => new Proxy(i, { get: (o, k, r) => (typeof k === "string" && read.add(k), Reflect.get(o, k, r)) });
      const more = Object.entries(tells).filter(([k]) => m.usual[k] === undefined);
      const one = ([k, says]: [string, string]): Given[] => (/^(?:yes|true)\b/.test(says) ? [{ [k]: true }] : [{ [k]: 1 }, { [k]: 20 }]);
      for (const extra of [{}, ...more.flatMap(one)]) asks(() => m.run(watch({ ...m.usual, ...extra })));
      const hidden = [...read].filter((k) => !(k in tells) && k !== "name" && !inside[m.id]?.includes(k));
      expect(hidden, m.id).toEqual([]);
    }
  });
});

describe("another name for an input", () => {
  // Worked by hand, on a 20 mm square steel arm 600 mm long: it's 13,333 mm⁴, so 400 N at its end sags it 400 x 600³ / (3 x 205,000 x 13,333), 10.5 mm, where a hundredth of its length is 6.
  // A 12 mm steel rod a metre tall and free at the top bows out at π²EI/4L², 527 N. A third of that is 176, and it has 600.
  // A pine shelf 200 x 18 mm: 5WL³/384EI is 10.8 mm of the 4.5 it may sag. A steel strip 40 x 5 mm and 500 long bows out at 3,455 N, a third of it is 1,150, and it has 5,000.
  // An 8 mm screw with threads 2 mm apart is 6 mm at its root, so 600 mm of it bows out at 366 N. Half of that is 183, and it has 600.
  it.each<[id: string, base: Given, other: Given, real: Given, margin: number]>([
    ["beam", { ...BEAM, how: "arm" }, { force: 400 }, { load: 400 }, 0.57],
    ["beam", { ...BEAM, how: "arm" }, { Load: 400 }, { load: 400 }, 0.57],
    ["beam", { ...BEAM, how: "arm" }, { pointLoad: 400 }, { load: 400 }, 0.57],
    ["beam", { ...BEAM, load: 400 }, { support: "cantilever" }, { how: "arm" }, 0.57],
    ["beam", SHELF, { thick: 18 }, { tall: 18 }, 0.44],
    ["beam", SHELF, { thickness: 18 }, { tall: 18 }, 0.44],
    ["beam", SHELF, { height: 18 }, { tall: 18 }, 0.44],
    ["column", POST, { fixity: "free at the top" }, { ends: "flagpole" }, 0.29],
    ["column", { mat: "steel", shape: "bar", wide: 40, length: 500, load: 5000 }, { thickness: 5 }, { tall: 5 }, 0.23],
    ["bolt", { size: 6, mat: "petg", grip: 12 }, { shear: 800, tension: 1500 }, { side: 800, pull: 1500 }, 0.018],
    ["bearing", { code: "608", radial: 120, rpm: 1500 }, { thrust: 400 }, { axial: 400 }, 0.58],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, way: "out", lies: "upright" }, { offset: 250, sides: 1 }, { arm: 250, shape: "one" }, 0.8],
    ["leadscrew", { d: 8, pitch: 2, load: 600, nut: 15 }, { span: 600 }, { length: 600 }, 0.31],
  ])("%s with %o and %o is the same as %o", (id, base, other, real, margin) => {
    const r = sum(id, { ...base, ...other });
    expect(numbers(id, { ...base, ...other })).toBe(numbers(id, { ...base, ...real }));
    expect(r.ok).toBe(false);
    expect(r.margin / margin).toBeCloseTo(1, 1);
    for (const [k, to] of Object.keys(other).map((x, n) => [x, Object.keys(real)[n]])) if (k.toLowerCase() !== to) expect(r.says).toMatch(new RegExp(`I took .*"${k}" as ${to}\\b`));
  });
  // Each sum's own example, with one number under the other name.
  it.each<[id: string, name: string, to: string, v?: number]>([
    ["clutch", "outside", "outer"],
    ["clutch", "inside_diameter", "inner"],
    ["clutch", "clamp_force", "press"],
    ["clutch", "torque", "want", 9],
    ["bandbrake", "drum_diameter", "across"],
    ["bandbrake", "wrap_angle", "wrap"],
    ["bandbrake", "required_torque", "want"],
    ["pipeflow", "inside", "bore"],
    ["pump", "id", "bore"],
    ["pump", "max_head", "lifts"],
    ["pump", "max_flow", "gives"],
    ["hammer", "closing_time", "shuts", 0.4],
    ["jet", "nozzle_diameter", "hole"],
    ["lagging", "pipe_temp", "hot"],
    ["heats", "start_temp", "from"],
    ["heats", "target_temp", "to"],
    ["warmup", "initial_temperature", "from"],
    ["warmup", "final_temperature", "to"],
    ["whichdrive", "gear_ratio", "ratio"],
    ["whichdrive", "distance_between_shafts", "apart"],
    ["whichslide", "stroke", "travel"],
    ["whichslide", "force", "push"],
    ["bush", "shaft_diameter", "bore"],
    ["coupling", "shaft_size", "bore"],
    ["hoist", "falls", "lines"],
    ["capstan", "wraps", "turns", 3],
    ["stopping", "brake_torque", "torque"],
    ["zinc", "life", "years"],
    ["paint", "design_life", "years"],
    ["crack", "flaw_size", "start"],
    ["crack", "stress_range", "swing"],
    ["fatigue", "max_stress", "top"],
    ["fatigue", "min_stress", "low", 2],
    ["wing", "wingspan", "span"],
    ["wing", "chord_length", "chord"],
    ["ears", "noise_level", "db"],
    ["wallheat", "surface_area", "area"],
    ["oring", "cross_section", "thick"],
    ["cam", "stroke", "lift"],
    ["weld", "weld_length", "long"],
    ["tank", "id", "inside"],
    ["worm", "twist", "torque"],
  ])("%s takes %s as %s, and says so", (id, name, to, v) => {
    const { [to]: usual, ...rest } = SUMS.find((m) => m.id === id)!.usual as Given;
    expect(numbers(id, { ...rest, [name]: v ?? usual })).toBe(numbers(id, { ...rest, [to]: v ?? usual }));
    expect(sum(id, { ...rest, [name]: v ?? usual }).says).toMatch(new RegExp(`I took .*"${name}" as ${to}\\b`));
  });
  // A box leg 40 x 40 x 2 mm is 304 mm², so it squashes at 304 x 235, 71,440 N. A metre of it bows out at π² x 205,000 x 73,365 / 1000², 148,400 N, and Johnson's curve makes 62,800 of the two. A third of that is 20,900, and it has 50,000.
  // With the height of the leg taken for a side of its section, it's a box 40 mm by a metre, and that carries 3 times too much.
  it("a leg's height is asked about, unless it's shorter than the leg", () => {
    const leg = { mat: "steel", shape: "box", wide: 40, wall: 2, load: 50000 };
    for (const given of [{ height: 1000 }, { height: 1000, length: 1000 }, { height: "1 m", length: "100 cm" }, { tall: 40, height: 1000 }])
      expect(
        asks(() => sum("column", { ...leg, ...given })),
        JSON.stringify(given),
      ).toMatch(/length.*tall|tall.*length/s);
    expect(sum("column", { ...leg, height: 40, length: 1000 }).margin).toBeCloseTo(20.9 / 50, 1);
    expect(asks(() => sum("column", { ...leg, tall: 1000, length: 1000 }))).toMatch(/one side of its section/);
    expect(asks(() => sum("beam", { ...BEAM, how: "arm", load: 400, tall: undefined, shape: "bar", height: 600 }))).toMatch(/length.*tall/s);
    expect(verdict("beam", { mat: "pine", shape: "bar", wide: 200, how: "shelf", length: 900, spread: 250, height: 18 })).toBe("OK");
  });
  // The same sums with a load they can carry, so that a name taken doesn't turn into a refusal.
  it.each<[string, Given]>([
    ["beam", { ...BEAM, how: "arm", force: 200 }],
    ["beam", { ...SHELF, spread: 250, thickness: 18 }],
    ["column", { ...POST, fixity: "free at the top", load: 150 }],
    ["bearing", { code: "608", radial: 120, rpm: 1500, thrust: 40 }],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, way: "out", offset: 250, sides: 2 }],
  ])("a safe one is still OK: %s %o", (id, given) => {
    expect(verdict(id, given)).toBe("OK");
  });
  // Each of these could be two things, so it's asked about, and the question has the two in it.
  it.each<[string, Given, RegExp]>([
    ["beam", { ...BEAM, how: "arm", weight: 40 }, /load \(.*\).*spread|newtons|kg/s],
    ["beam", { ...BEAM, how: "arm", kg: 40 }, /load \(.*\).*spread/s],
    ["beam", { ...BEAM, how: "arm", mass: 40 }, /load \(.*\).*spread/s],
    ["beam", { ...BEAM, how: "arm", uniform_load: 400 }, /each metre/],
    ["beam", { ...BEAM, how: "shelf", load: 400, depth: 20 }, /tall.*wide/s],
    ["beam", { ...BEAM, how: "shelf", load: 400, overhang: 200 }, /over.*length/s],
    ["bolt", { size: 6, mat: "petg", grip: 12, load: 800 }, /pull.*side/s],
    ["bearing", { code: "608", rpm: 1500, load: 400 }, /radial.*axial/s],
    ["bolt", { size: 6, grip: 12, pull: 150, material: "petg" }, /mat.*grade/s],
    ["key", { d: 12, torque: 30, long: 18, material: "al" }, /mat.*hub/s],
    ["pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, material: "petg" }, /mat.*shaft/s],
    ["thread", { size: 3, into: "insert", deep: 5.7, pull: 200, material: "petg" }, /mat.*grade/s],
    // A fillet's throat is its leg over √2, so a throat of 4 taken for a leg would be a weld of only 0.7 times the metal. The other way round it would be 1.4 times.
    ["weld", { mat: "steel", throat: 4, long: 60, wide: 40, load: 800, arm: 100, way: "out" }, /leg.*throat/s],
    ["leadscrew", { d: 8, lead: 8, starts: 4, load: 60, length: 400 }, /in a turn.*pitch/s],
    ["noise", { db: 70, distance: 3 }, /\(at\).*\(from\)/s],
    ["capstan", { force: 50, turns: 3 }, /\(load\).*\(pull\)/s],
  ])("one that could be two things is asked about: %s %o", (id, given, says) => {
    expect(asks(() => sum(id, given))).toMatch(says);
  });
  it("asks when a name and the other one for it don't agree, and not when they do", () => {
    expect(asks(() => sum("beam", { ...BEAM, how: "arm", load: 40, force: 400 }))).toMatch(/force.*load|load.*force/);
    expect(verdict("beam", { ...BEAM, how: "arm", load: 400, force: "400 N" })).toBe("FAILS");
  });
  // A sum with a thickness of its own keeps it: a glued joint's thick is never its tall.
  it("thick is only how tall it is where the sum has no thick of its own", () => {
    expect(numbers("glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thickness: 4, pull: 100 })).toBe(numbers("glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: 100 }));
    for (const m of SUMS)
      if ({ ...m.needs, ...m.may }.thick && { ...m.needs, ...m.may }.tall)
        expect(
          asks(() => sum(m.id, { ...m.usual, thick: undefined, thickness: 3 })),
          m.id,
        ).not.toMatch(/as tall/);
  });
});

// Finds A1 and AN3 of the answers report, and what I found beside them: inputs that were read but not listed, so a slip in one went through.
describe("the inputs nobody was told about", () => {
  it.each<[id: string, given: Given, want: string]>([
    // 32M/πd³ with 1,500 N·m on 12 mm is 8,840 MPa, and mild steel gives at 235.
    ["shaft", { mat: "steel", d: 12, bend: 1500, twist: 1000, sy: "235 MPa" }, "FAILS"],
    ["shaft", { mat: "steel", d: 12, bend: 15, twist: 10, uts: "410 MPa" }, "FAILS"],
    ["shaft", { mat: "steel", d: 12, bend: 15, twist: 10, sy: "unknown" }, "asks"],
    ["shaft", { mat: "steel", d: 12, bend: 15, twist: 10, swing: "yes" }, "asks"],
    ["shaft", { mat: "steel", d: 12, bend: 6, twist: 8 }, "OK"],
    ["beam", { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900, load: 300, middle: "load is in the middle" }, "asks"],
    ["beam", { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900, load: 300, middle: "no" }, "FAILS"],
    ["beam", { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900, load: 300, middle: "yes" }, "OK"],
  ])("%s %o %s", (id, given, want) => {
    expect(verdict(id, given)).toBe(want);
  });
});

describe("numbers that can't be", () => {
  /** Below nought is somewhere: colder than ice, below the sea, or a pump under the water. */
  const UNDER = /^°C|sea|Less than 0|less than 0|higher|up from level|where it balances|average size|that will do/;
  it.each(SUMS.map((m) => m.id))("%s takes no minus where there's none", (id) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const tells: Record<string, string> = { ...m.needs, ...m.may };
    for (const [k, v] of Object.entries(m.usual))
      if (typeof v === "number" && v > 0 && !UNDER.test(tells[k]))
        expect(
          asks(() => sum(id, { ...m.usual, [k]: -v })),
          `${k} (${tells[k]})`,
        ).not.toBe("");
  });
  // A minus only says which way a load goes. Each of these came back OK with the minus and fails without it.
  it.each<[string, Given, string]>([
    ["bearing", { code: "608", radial: 120, rpm: 1500 }, "axial"],
    ["column", { mat: "steel", shape: "rod", wide: 12, length: 1000 }, "load"],
    ["key", { d: 12, long: 18, hub: "pla" }, "torque"],
    ["bolt", { size: 6, mat: "steel", grip: 12, pull: 1000 }, "side"],
    ["thread", { size: 3, into: "insert", mat: "petg", deep: 5.7 }, "pull"],
    ["glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4 }, "pull"],
  ])("%s %o with a minus on %s", (id, base, k) => {
    const much = { axial: 400, load: 1800, torque: 60, side: 20000, pull: 2000 }[k] as number;
    expect(verdict(id, { ...base, [k]: -much })).toBe("asks");
    expect(verdict(id, { ...base, [k]: `-${much}` })).toBe("asks");
    expect(verdict(id, { ...base, [k]: much })).toBe("FAILS");
  });
  // Three pumps that took -15 pumps, -50 stages and -5 fans, and gave a kinder answer for it.
  it.each<[string, Given, string]>([
    ["pump", { lifts: 6, gives: 60, bore: 25, long: 15, rise: 3, flow: 20, of: "hose" }, "pumps"],
    ["wheelkind", { rpm: 2900, flow: 100, head: 8 }, "stages"],
    ["fanflow", { gives: 100, stalls: 40, face: 110, open: 60, filter: 10, rated: 100 }, "fans"],
  ])("%s needs a whole number of %s%s", (id, base, k) => {
    for (const bad of [-15, -1, 0, 0.5, 1.5, 2.5, "-5", "none", "a few"]) expect(verdict(id, { ...base, [k]: bad }), String(bad)).toBe("asks");
    for (const good of [1, 2, "2", 3]) expect(verdict(id, { ...base, [k]: good }), String(good)).not.toBe("asks");
  });
  // Half a rope or half a screw counted as a whole one, or for more than it is.
  it.each<[string, string]>([
    ["hoist", "lines"],
    ["gasket", "bolts"],
    ["flange", "bolts"],
    ["clutch", "faces"],
    ["drain", "holes"],
    ["chain", "strands"],
    ["chain", "small"],
    ["gear", "teeth"],
    ["boltgroup", "count"],
    ["leadscrew", "starts"],
    ["planetary", "planets"],
    ["mounts", "feet"],
    ["fin", "count"],
    ["bearing", "count"],
  ])("%s has no half %s", (id, k) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const whole = (m.usual[k] as number | undefined) ?? 2;
    expect(asks(() => sum(id, { ...m.usual, [k]: whole + 0.5 }))).toMatch(/a whole number/);
  });
});

/** Another word for the same input, or nothing at all: what the answer says it took, and what the harder one comes to. */
const without = (given: Given, k: string): Given => Object.fromEntries(Object.entries(given).filter(([x]) => x !== k));

describe("an input that would count for nothing", () => {
  const FAN = { gives: 100, stalls: 40, face: 110 };
  const CAM = { lift: 10, rise: 90, rpm: 300 };
  const COOL = { ice: 5, air: 25, area: 1, lag: "polystyrene", lagThick: 40, hours: 12 };
  // Each of these came back OK without a word about the input that wasn't used. With the other half of it, it fails. Worked by hand:
  // 40 litres a minute through 10 m of 15 mm pipe loses about 10 m of push, and the air can only give 10 and has 6 to lift already. A grille of 110 cm² that's 10% open has 11 cm² of hole. 5 litres take 3.6 hours to boil away at 1,000 W.
  // A follower 50 mm out of a 10 mm guide jams: it only slides when the guide is longer than twice what it rubs, 0.15, times what sticks out, 15 mm. Eight screws round 115 mm are 45 mm apart, and a 1 mm lid lifts between them.
  // 1.5 times 60 MPa is 90, and PLA snaps at about 50. 50 litres at 6 bar last about 6 minutes through a 1.5 mm hole, not an hour. 10 kg of food from 90 °C to 4 gives off 3.6 MJ, and 5 kg of ice takes 1.7.
  it.each<[id: string, alone: Given, other: string, left: unknown]>([
    ["suction", { up: 6, needs: 3, flow: 40, bore: 15 }, "long", 10],
    ["fanflow", { ...FAN, filter: 10, rated: 100 }, "open", 10],
    ["fanflow", { ...FAN, open: 60, long: 60 }, "bore", 60],
    ["steam", { watts: 1000, within: 0.1 }, "litres", 5],
    ["cam", { ...CAM, kg: 0.2, over: 50 }, "guide", 10],
    ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5, kind: "rubber", thick: 1 }, "circle", 115],
    ["prove", { load: 40, mat: "al", perDay: 2000, years: 20 }, "stress", 150],
    ["prove", { load: 40, stress: 60 }, "mat", "pla"],
    ["airhole", { bar: 6, hole: 1.5, lasts: 60 }, "tank", 50],
    ["icebox", { ...COOL, from: 90 }, "load", 10],
  ])("%s %o is asked for %s", (id, alone, other, left) => {
    expect(asks(() => sum(id, alone))).toMatch(new RegExp(`only counts with ${other} \\(`));
    expect(verdict(id, { ...alone, [other]: left })).toBe("FAILS");
  });
  it.each<[string, Given, string]>([
    ["hydro", { drop: 18, flow: 240, elbows: 9 }, "long"],
    ["cam", { ...CAM, mat2: "pla" }, "kg"],
    ["shaft", { mat: "steel", d: 12, bend: 6, twist: 8, rpm: 600, wheel: 5 }, "length"],
    ["windpush", { wind: 20, wide: 500, tall: 500, grip: 0.01 }, "mass"],
    ["balancepoint", { span: 1000, chord: 200, wide: 100 }, "long"],
    ["beam", { ...SHELF, tall: 18, spread: 300, at: 100 }, "load"],
  ])("%s %o is asked for %s as well", (id, alone, other) => {
    expect(asks(() => sum(id, alone))).toMatch(new RegExp(`only counts with ${other} \\(`));
  });
  it("what a sum asks for by itself, or takes the hard way", () => {
    // An 8 mm screw 400 mm long whips at about 4,600 turns a minute. How long it is can't be left out now, so the sum itself asks.
    expect(asks(() => sum("leadscrew", { d: 8, pitch: 2, load: 60, rpm: 30000 }))).toMatch(/also needs length \(/);
    expect(verdict("leadscrew", { d: 8, pitch: 2, load: 60, rpm: 30000, length: 400 })).toBe("FAILS");
    // A cam's follower can jump off whatever the cam's made of, so what it weighs is asked for first.
    for (const x of [{ wide: 2 }, { mat: "pla" }, {}]) expect(asks(() => sum("cam", { ...CAM, ...x }))).toMatch(/what it weighs \(kg\)|\(kg\)$/);
    // A step with no radius is taken as sharp, which is the worst it can be, and the answer says so.
    const step = { mat: "steel", d: 12, bend: 6, twist: 8, big: 20 };
    expect(sum("shaft", step).says).toMatch(/You gave no radius for the corner \(r\), so it's taken as sharp/);
    expect(sum("shaft", step).margin).toBeLessThan(sum("shaft", { ...step, r: 2 }).margin);
    // The name of a steel and its figures count together, whichever is worse. By hand, 0.6 + 1.37/6 is well over the 0.6 that no home welder should touch.
    expect(verdict("preheat", { steel: "s355", thick: 20, warm: 20, c: 0.6 })).toBe("FAILS");
  });
  it.each<[string, Given, string, string]>([
    ["shaft", { mat: "steel", d: 12, bend: 6, twist: 8, length: 200, rpm: 600, wheel: 1, wheels: [{ kg: 1, at: 50 }] }, "wheel", "wheels"],
    ["hammer", { bore: 20, wall: 2, long: 30, speed: 1, flow: 30 }, "speed", "flow"],
    ["spring", { wire: 1, outside: 10, coils: 10, free: 30, load: 20, press: 5 }, "load", "press"],
    ["belt", { kind: "gt2-2", width: 6, small: 20, big: 60, centres: 120, rpm: 300, torque: 0.3, watts: 50 }, "torque", "watts"],
    ["shock", { speed: 600, mach: 2 }, "speed", "mach"],
  ])("%s %o says one thing twice, with %s and %s", (id, given, one, two) => {
    expect(asks(() => sum(id, given))).toMatch(new RegExp(`${one} and ${two} are two ways to say one thing.*Give ${one} \\(.*\\) or ${two} \\(`));
    expect(verdict(id, without(given, two))).not.toBe("asks");
  });
  it("a round one has one width", () => {
    // 40 across and 5 tall isn't round. As a 40 mm rod it held, and as a 5 mm one it bows out at 16 N.
    expect(asks(() => sum("column", { ...POST, wide: 40, tall: 5 }))).toMatch(/a rod is round, so it can't be 40 mm wide and 5 mm tall/);
    expect(verdict("column", { ...POST, wide: 5 })).toBe("FAILS");
    expect(verdict("column", { ...POST, wide: 40, tall: 40 })).toBe("OK");
  });
});

describe("what was taken when nobody said", () => {
  // Left out, each of these is OK, and the harder thing it could be fails. So the answer has to say what it took. Say the easier thing, and it stops saying so.
  const UNTOLD: readonly [id: string, given: Given, k: string, harder: unknown, taken: unknown][] = [
    ["bolt", { size: 6, mat: "steel", grip: 12, pull: 5000 }, "grade", "4.6", "8.8"],
    ["thread", { size: 1.5, into: "insert", mat: "petg", deep: 5.7, pull: 200 }, "grade", "4.6", "8.8"],
    ["boltgroup", { size: 5, count: 4, across: 60, up: 40, load: 2000, arm: 150, mat: "steel", thick: 6 }, "grade", "4.6", "8.8"],
    ["boltgroup", { size: 5, across: 60, up: 40, load: 300, arm: 150, mat: "petg", thick: 6 }, "count", 2, 4],
    ["column", { mat: "al", shape: "tube", wide: 20, wall: 1.5, length: 900, load: 600 }, "ends", "flagpole", "pins"],
    ["fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5 }, "load", "twist", "bend"],
    ["thread", { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 200 }, "steady", true, false],
    ["glue", { glue: "epoxy", lap: 3, wide: 25, mat: "petg", thick: 4, pull: 200 }, "steady", true, false],
    ["glue", { glue: "epoxy", lap: 3, wide: 25, mat: "petg", thick: 4, pull: 200 }, "repeats", true, false],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, arm: 250, way: "out" }, "shape", "one", "two"],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, arm: 250, shape: "two", way: "out" }, "repeats", "on and off", "no"],
    ["weld", { mat: "steel", leg: 6, long: 60, wide: 40, load: 800, arm: 250, shape: "two", way: "out" }, "repeats", "both ways", "no"],
    ["shaft", { mat: "steel", d: 10.8, bend: 6, twist: 8, length: 200, rpm: 600 }, "keyed", true, false],
    ["shaft", { mat: "steel", d: 12, bend: 12, twist: 8, length: 200, rpm: 600 }, "finish", "rolled", "machined"],
    ["bearing", { code: "608", radial: 120, axial: 400, rpm: 1500, hours: 2000 }, "rough", true, false],
    ["roller", { code: "NU204", radial: 3750, rpm: 1000 }, "rough", true, false],
    ["leadscrew", { d: 6.4, pitch: 2, starts: 4, load: 60, length: 400, rpm: 300, motor: 0.4, nut: 15 }, "ends", "loose", "single"],
    ["creep", { mat: "pine", stress: 4, sag: 2, may: 4.4, years: 10 }, "place", "outside", "indoors"],
    ["snapfit", { mat: "petg", long: 15, thick: 2, wide: 8, catch: 1.2 }, "often", true, false],
    ["spring", { wire: 1, outside: 10, coils: 10, free: 30, load: 25 }, "mat", "stainless", "music"],
    ["spring", { wire: 1, outside: 10, coils: 10, free: 30, load: 25 }, "ends", "plain", "ground"],
    ["twistspring", { wire: 1.2, outside: 12, turns: 5, arm: 25, pin: 7, torque: 0.2 }, "mat", "stainless", "music"],
    ["coupling", { torque: 250, rpm: 1500, off: 0.05, angle: 0.3, bore: 11 }, "load", "harsh", "smooth"],
    ["coupling", { torque: 250, rpm: 1500, off: 0.05, angle: 0.3, bore: 11 }, "driver", "one cylinder", "motor"],
    ["coupling", { torque: 250, rpm: 1500, off: 0.05, angle: 0.3, bore: 11 }, "back", true, false],
    ["chain", { kind: "35", small: 17, big: 51, centres: 300, torque: 20, rpm: 600 }, "load", "harsh", "smooth"],
    ["chain", { kind: "35", small: 17, big: 51, centres: 300, torque: 20, rpm: 600 }, "driver", "engine", "motor"],
    ["clutch", { outer: 120, inner: 80, press: 500, want: 9 }, "oil", true, false],
    ["clutch", { outer: 180, inner: 80, press: 500, want: 12 }, "lining", "iron", "lining"],
    ["bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }, "oil", true, false],
    ["bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }, "lining", "iron", "lining"],
    ["stopping", { kg: 5, across: 250, rpm: 3000, torque: 2, metal: 0.4, within: 10 }, "ring", true, false],
    ["whichdrive", { torque: 0.4, rpm: 600, ratio: 3, apart: 120 }, "stay", true, false],
    ["whichslide", { push: 40, travel: 300, speed: 75, within: 0.2 }, "stay", true, false],
    ["slip", { on: "rubber", under: "concrete", kg: 20, slope: 15 }, "wet", true, false],
    ["balance", { kg: 1.2, rpm: 3000, at: 90, off: 0.08, across: 200, wide: 20, goes: 1 }, "kind", "grinder", "machine"],
    ["skinlayer", { speed: 15, long: 0.3, wide: 1.2, sides: 2, stands: 4 }, "trip", true, false],
    ["fastwing", { chord: 120, span: 100, thick: 6.8, fins: 4, mach: 1.5, push: 200 }, "shape", "curved", "diamond"],
    ["wing", { span: 1200, chord: 200, mass: 1.1, speed: 12 }, "foil", "flat", "2412"],
    ["airhole", { bar: 6, hole: 1.5, gives: 125 }, "kind", "rounded", "sharp"],
    ["jet", { bar: 2, hole: 6, high: 1, angle: 3.5, reach: 8 }, "kind", "tube", "rounded"],
    ["hammer", { bore: 10, wall: 1, long: 10.5, flow: 15, shuts: 1, bar: 3, rated: 10 }, "of", "steel", "copper"],
    ["pipeflow", { bore: 15.2, long: 30, bar: 2, flow: 25 }, "of", "galvanised", "plastic"],
    ["pump", { lifts: 3.9, gives: 60, bore: 25, long: 15, rise: 3, flow: 20 }, "of", "galvanised", "plastic"],
    ["suction", { up: 3, needs: 3, flow: 90, bore: 25, long: 6 }, "of", "galvanised", "plastic"],
    ["hydro", { drop: 6.3, flow: 240, bore: 63, long: 60, stream: 900 }, "of", "galvanised", "plastic"],
    ["key", { d: 12, torque: 10, long: 20 }, "hub", "pla", "steel"],
    ["oring", { thick: 2.62, deep: 2.05, wide: 3.6, bar: 1.5 }, "moves", "slides", "still"],
    ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5 }, "kind", "jointing", "rubber"],
    ["gasket", { inside: 88, outside: 100, bar: 1, bolts: 8, size: 5 }, "kind", "thin jointing", "rubber"],
    ["gasket", { inside: 80, outside: 300, bar: 1, bolts: 8, size: 5, kind: "rubber", circle: 115, thick: 6 }, "grade", "4.6", "8.8"],
    ["flange", { mat: "steel", bore: 60, outside: 120, circle: 95, thick: 8, inner: 62, outer: 78, bar: 1.5, bolts: 6, size: 6, wall: 3 }, "kind", "jointing", "rubber"],
    ["flange", { mat: "steel", bore: 60, outside: 120, circle: 95, thick: 12, inner: 62, outer: 78, bar: 1.5, bolts: 4, size: 5, wall: 3, kind: "thick jointing" }, "grade", "4.6", "8.8"],
    ["dome", { mat: "acrylic", wide: 400, thick: 4, bar: 0.3, kind: "ball", tall: 100 }, "from", "outside", "inside"],
    ["dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.6, from: "outside" }, "kind", "dished", "ball"],
    ["opening", { mat: "steel", inside: 600, wall: 1, bar: 1.7, hole: 20, neck: 1 }, "weld", "not checked", "all checked"],
    ["exchanger", { hotIn: 80, hotFlow: 4, coldIn: 15, coldFlow: 8, area: 0.6, hotOf: "wort", coldOf: "water", hotWant: 35 }, "kind", "parallel", "counter"],
    ["welding", { metal: "mild steel", thick: 1.05, joint: "corner", long: 600, amps: 120 }, "outside", true, false],
    ["welding", { metal: "mild steel", thick: 3, joint: "corner", long: 600, amps: 120 }, "holds", "a life", "nothing much"],
    ["weldcheck", { looks: "groove", size: 0.3, thick: 5 }, "holds", "a life", "a load"],
    ["sure", { tried: 59, passed: 59 }, "holds", "a life", "a load"],
  ];
  it.each(UNTOLD)("%s %o says what it took for %s, because with %s it fails", (id, given, k, harder, taken) => {
    const g = without(given, k);
    expect(verdict(id, { ...g, [k]: harder })).not.toBe("OK");
    // Asking for it is as good as saying what was taken, and so is taking the harder one.
    if (verdict(id, g) !== "OK") return;
    const r = sum(id, g);
    // Some sums say it themselves, in their own words: "That's dry. With oil on it (oil: yes) it isn't enough." Then it isn't said again.
    expect(r.says).toMatch(new RegExp(`That's .*\\(${k}[: ]`));
    expect(r.says).toMatch(/isn't enough\./);
    expect([...r.says.matchAll(/\((\w+: [^)]*)\)/g)].filter(([, x]) => x.startsWith(`${k}: ${harder === true ? "yes" : harder}`)).length).toBeLessThan(2);
    const said = sum(id, { ...g, [k]: taken });
    // A hole that misses every seam, the usual one, has no word of its own.
    if (id !== "opening") expect(numbers(id, { ...g, [k]: taken })).toBe(numbers(id, g));
    expect(said.says).not.toMatch(new RegExp(`\\(${k}[: ]`));
  });
  it("nearly all of these are still OK when it's left out", () => {
    expect(UNTOLD.filter(([id, given, k]) => verdict(id, without(given, k)) === "OK").length).toBeGreaterThan(45);
  });
  it("a reading of how much it shakes brings its own unit, or it's asked for", () => {
    // 1.2 mm/s is under the 1.8 of ISO 10816's class I. 1.2 m/s² at 1,500 turns a minute, 157 radians a second, is 1.2/157 of a metre a second, 7.64 mm/s, and over the 4.5 where the same class breaks itself.
    expect(asks(() => sum("shaking", { reading: 1.2, rpm: 1500 }))).toMatch(/also needs unit \(mm\/s/);
    expect(verdict("shaking", { reading: 1.2, unit: "mm/s", rpm: 1500 })).toBe("OK");
    expect(verdict("shaking", { reading: "1.2 mm/s", rpm: 1500 })).toBe("OK");
    expect(verdict("shaking", { reading: "1.2 m/s2", rpm: 1500 })).toBe("FAILS");
    expect(sum("shaking", { reading: "1.2 m/s2", rpm: 1500 }).n.mms).toBeCloseTo(1200 / ((1500 * 2 * Math.PI) / 60), 6);
    expect(verdict("shaking", { reading: "1.2 inches", rpm: 1500 })).toBe("asks");
  });
  it("a load on plastic counts as one that stays, and the answer says it would hold if it doesn't", () => {
    const lid = { mat: "acrylic", shape: "square", wide: 300, thick: 5, bar: 0.02 };
    expect(sum("plate", lid).ok).toBe(false);
    expect(sum("plate", lid).says + sum("plate", lid).limits).toMatch(/If it comes off again \(steady: no\), it holds\./);
    expect(verdict("plate", { ...lid, steady: "no" })).toBe("OK");
  });
});

describe("a name that covers a weaker sort", () => {
  // The answer is worked out for the usual one. Where the weaker one would fail, that's said first, and not only in the notes.
  // 120 N at the end of a 20 mm square arm 100 mm long is 12 N·m over 1,333 mm³, 9 MPa. Epoxy may have 11.4 and what a resin printer makes 5.7. At 40 N it's 3 MPa, and either will do.
  it("resin on a part that only epoxy can carry", () => {
    // That's for a load that comes off again. One that stays may be far less, for either of them.
    const arm = { shape: "bar", wide: 20, tall: 20, how: "arm", length: 100, may: 20, steady: "no" };
    expect(verdict("beam", { ...arm, load: 120, mat: "resinstd" })).toBe("FAILS");
    expect(sum("beam", { ...arm, load: 120, mat: "resin" }).ok).toBe(true);
    expect(sum("beam", { ...arm, load: 120, mat: "resin" }).says).toMatch(/\(mat: resinstd\) it isn't enough\./);
    expect(sum("beam", { ...arm, load: 40, mat: "resin" }).says).not.toMatch(/resinstd/);
    expect(sum("beam", { ...arm, load: 40, mat: "resin" }).limits).toMatch(/^This is for epoxy, the sort you pour\./);
    expect(sum("beam", { ...arm, load: 40, mat: "epoxy" }).limits).not.toMatch(/the sort you pour/);
  });
  it.each<[string, RegExp]>([
    ["polystyrene", /eps.*hips/],
    ["foam", /eps.*xps/],
    ["304L", /a sixth weaker/],
    ["duralumin", /Never weld it/],
    ["birch", /Say pine, which is weaker/],
    ["hardwood", /./],
    ["plastic", /./],
    ["metal alloy", /./],
    ["scaffold board", /./],
  ])("%s is asked about", (mat, says) => {
    expect(asks(() => sum("beam", { ...BEAM, how: "arm", load: 40, mat }))).toMatch(says);
  });
});

describe("a list sent as text", () => {
  it.each<[id: string, k: string, text: unknown, list: unknown]>([
    ["life", "history", "0, 1, 0, 1, 0, 2, 0, 1, 0", [0, 1, 0, 1, 0, 2, 0, 1, 0]],
    ["life", "history", "[0, 1, 0, 1, 0, 2, 0, 1, 0]", [0, 1, 0, 1, 0, 2, 0, 1, 0]],
    ["shaft", "wheels", "[{kg: 2, at: 100}]", [{ kg: 2, at: 100 }]],
    ["shaft", "wheels", [{ kg: "2 kg", at: "10 cm" }], [{ kg: 2, at: 100 }]],
    ["quietbox", "size", "500 x 500 x 400", [500, 500, 400]],
    [
      "geartrain",
      "teeth",
      "18/54, 20/60",
      [
        [18, 54],
        [20, 60],
      ],
    ],
    ["noise", "db", "78 and 80", [78, 80]],
    ["batch", "sizes", "20.02, 19.97, 20.05, 20.01, 19.96, 20.03", [20.02, 19.97, 20.05, 20.01, 19.96, 20.03]],
  ])("%s takes %s as %o", (id, k, text, list) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const base = id === "geartrain" ? { rpm: 3000 } : m.usual;
    expect(numbers(id, { ...base, [k]: text })).toBe(numbers(id, { ...base, [k]: list }));
  });
  it.each<[string, Given]>([
    ["beam", { ...BEAM, how: "arm", load: 400, length: [600] }],
    ["beam", { ...BEAM, how: "arm", load: 400, length: "600, 700" }],
    ["beam", { ...BEAM, how: "arm", load: 400, mat: { name: "steel" } }],
    ["shaft", { mat: "steel", d: 12, bend: 6, twist: 8, length: 200, wheels: "2 kg at 100" }],
    ["shaft", { mat: "steel", d: 12, bend: 6, twist: 8, length: 200, wheels: [{ mass: 2, at: 100 }] }],
    ["life", { mat: "pla", history: [0, 1, "lots", 1, 0], dt: 0.01, per: 1, hours: 1, years: 1 }],
    ["quietbox", { mat: "mdf", t: 18, size: [500, 500], lined: 50, holes: 20, want: 10 }],
  ])("a list where one number goes, or half a list, is asked about: %s %o", (id, given) => {
    expect(verdict(id, given)).toBe("asks");
  });
});

describe("a question that says what the word could be", () => {
  const P = { mat: "acrylic", shape: "square", wide: 300, thick: 8, bar: 0.06 };
  const T = { mat: "steel", inside: 500, wall: 3, bar: 1.9, long: 1500, holds: "water" };
  const G = { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5 };
  const B = { width: 6, small: 20, big: 60, centres: 120, torque: 0.3, rpm: 300 };
  it.each<[id: string, given: Given, both: RegExp]>([
    ["beam", { ...BEAM, load: 400, how: "clamped" }, /one end \(arm\), which is far weaker, or at both ends \(fixed\)/],
    ["beam", { ...BEAM, load: 400, how: "wall mounted" }, /\(arm\).*\(fixed\)/],
    ["beam", { ...BEAM, load: 400, how: "welded both ends" }, /fixed only if neither end can tip at all.*shelf/],
    ["beam", { ...BEAM, load: 400, how: "arm", mat: "polystyrene" }, /eps for the white foam, or hips for solid sheet, which is far stronger/],
    ["column", { ...POST, ends: "fixed" }, /flagpole if its top is free to move, one clamped .*, and clamped if both ends/],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, arm: 120, repeats: "cyclic" }, /on and off if .*, and both ways if .*harder/],
    ["fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, way: "vertical" }, /along if .*, and across if .*far weaker/],
    ["leadscrew", { d: 8, pitch: 2, load: 100, length: 300, ends: "fixed at both ends" }, /loose \(.*single \(.*pair \(.*both \(/],
    ["belt", { ...B, kind: "GT3" }, /gt2-2, gt2-3 or gt2-5, by how far apart/],
    ["belt", { ...B, kind: "timing belt" }, /printed on its back/],
    ["coupling", { torque: 4, rpm: 1500, off: 0.05, angle: 0.3, bore: 11, driver: "petrol engine" }, /one cylinder for .*, and engine for one with more/],
    ["tank", { ...T, ends: "domed" }, /ball for .*, ellipse for .*, dished for .*, and flat/],
    ["tank", { ...T, weld: "x-rayed" }, /all checked if .*, spots checked if .*, and not checked if/],
    ["plate", { ...P, edge: "held at the corners" }, /On two sides only it's a shelf: use beam/],
    ["dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.9, from: "vacuum inside" }, /pushed from outside. Say outside or inside/],
    ["gasket", { ...G, kind: "paper" }, /fibre if .*, and jointing if .*far harder/],
    ["oring", { thick: 2.62, deep: 2.05, wide: 3.6, moves: "dynamic" }, /slides if .*, and turns if/],
    ["rust", { years: 30, thick: 1, place: "desert" }, /\(dry\) or .*\(damp\)/],
    ["rust", { years: 30, thick: 1, place: "mostly dry" }, /damp for a shed, rain for outside, or coast/],
    ["drag", { speed: 20, wide: 500, tall: 500, shape: "cylinder" }, /bar if .*, and can if/],
    ["drag", { speed: 20, wide: 500, tall: 500, shape: "parachute" }, /chute for a flat one, and canopy for .*twice as much/],
    ["rubber", { rubber: "epdm", touches: "water and oil" }, /both water and engine oil.*Ask about each/],
    ["welding", { metal: "mild steel", thick: 5, holds: "a life", by: "a guy with a welder" }, /me if .*, or a firm if/],
    ["roller", { code: "6204", radial: 3200, rpm: 1000 }, /ball bearing. Use bearing/],
    ["bearing", { code: "NU204", radial: 3200, rpm: 1000 }, /roller bearing. Use roller/],
  ])("%s %o", (id, given, both) => {
    expect(asks(() => sum(id, given))).toMatch(both);
  });
  it("m1.5 is a tooth size, and M6 a thread", () => {
    const gear = { mat: "pla", teeth: 20, width: 12, torque: 0.3, rpm: 120, mate: 60 };
    expect(numbers("gear", { ...gear, module: "m1.5" })).toBe(numbers("gear", { ...gear, module: 1.5 }));
    expect(numbers("bolt", { size: "M6", mat: "petg", grip: 12, pull: 100 })).toBe(numbers("bolt", { size: 6, mat: "petg", grip: 12, pull: 100 }));
  });
  // 20 kg on a slope of 20 degrees slides with 67 N and presses with 184. Rubber on dry concrete holds 0.6 of that, 111 N, and on wet or oiled concrete 0.2, 37 N.
  it.each<[string, string]>([
    ["concrete floor", "OK"],
    ["wet concrete", "FAILS"],
    ["greasy concrete floor", "FAILS"],
    ["muddy concrete", "FAILS"],
    ["icy concrete", "asks"],
  ])("ground that's %s: %s", (under, want) => {
    const box = { on: "rubber", kg: 20, slope: 20, under };
    expect(verdict("slip", box)).toBe(want);
    // Saying that it isn't wet doesn't dry it.
    if (want === "FAILS") expect(verdict("slip", { ...box, wet: "no" })).toBe("FAILS");
  });
});

describe("the tool a connected app calls", () => {
  const shut = async (): Promise<never> => {
    throw new Error("a sum needs nothing from the shop");
  };
  const tool = toolbox(shut).find((t) => t.name === "work_out");
  const call = async (id: string, inputs: Given) => tool?.run({ sum: id, inputs }, {});
  it("sends back a name the sum hasn't got, with those it has and no verdict", async () => {
    const r = await call("beam", { ...BEAM, how: "arm", load: 40, colour: "red" });
    expect(r?.failed).toBe(true);
    expect(r?.say).toMatch(/^Sorry, beam, shelf or arm has no input called colour\. It takes mat, shape, wide/);
    expect(r?.say).toMatch(/It needs:\n- mat: /);
    expect(r?.say).not.toMatch(/^(?:OK|FAILS)\b/m);
  });
  it("says what it took another name as, and a weight for how hard it pulls down", async () => {
    const r = await call("beam", { ...BEAM, how: "arm", force: "100 kg" });
    expect(r?.say).toMatch(/^FAILS\. .*100 kg.*981 N/);
    expect(r?.say).toMatch(/I took "force" as load/);
  });
  it("passes on what was taken when nobody said", async () => {
    const r = await call("bearing", { code: "608", radial: 120, axial: 400, rpm: 1500, hours: 2000 });
    expect(r?.say).toMatch(/^OK\. .*That's with a smooth load\. With knocks \(rough: yes\) it isn't enough\./);
  });
});

/** The first report's own inputs, word for word. Each came back OK, or as something it isn't. Beside each is the right answer that the report worked out: a margin, or that it has to be asked about. */
describe("what the first report sent, just as it was sent", () => {
  const ARM = { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600, how: "arm" };
  const LEG = { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 };
  const TANK = { mat: "steel", wall: 3, bar: 1.9, weld: "not checked" };
  const LID = { mat: "acrylic", shape: "square", wide: 300, thick: 8, bar: 0.04 };
  const FINS = { mat: "al", kind: "flat", thick: 2, tall: 25, wide: 100, count: 10, hot: 60, air: 25, need: 20, base: 100 };
  const FILLET = { metal: "mild steel", thick: 5, holds: "a life", amps: 200 };
  const PAIR = { one: "stainless", two: "aluminium", ratio: 5 };
  const CARD = { mat: "mdf", inside: 200, wall: 20, bar: 0.05, ends: "flat", holds: "water" };
  const each = (id: string, base: Given, k: string, words: readonly string[], want: number | "asks"): [string, Given, number | "asks"][] => words.map((w) => [id, { ...base, [k]: w }, want]);
  it.each<[id: string, given: Given, want: number | "asks"]>([
    // W1. Names it didn't know counted for nothing. 400 N on a 600 mm arm is 240 N·m, and over 1,333 mm³ that's 180 MPa, where S235 may have 141.
    ["beam", { ...ARM, force: 400 }, 0.573],
    ["beam", { ...ARM, weight: 40 }, "asks"],
    ["beam", { ...ARM, kg: 40 }, "asks"],
    ["beam", { ...ARM, uniform_load: 400 }, "asks"],
    ["bolt", { size: 6, mat: "petg", grip: 12, shear: 800, tension: 1500 }, 0.0181],
    ["bearing", { code: "608", radial: 120, rpm: 1500, thrust: 400 }, 0.577],
    ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 800, offset: 250, sides: 1 }, 0.797],
    ["leadscrew", { d: 8, pitch: 2, load: 600, nut: 15, span: 600 }, 0.305],
    ["column", { ...LEG, fixity: "free at the top" }, 0.293],
    // W5. Brackets were thrown away before anybody read them.
    ...each("beam", { ...ARM, load: 400 }, "how", ["fixed (at one end)", "fixed (one end)", "arm (held at one end)"], 0.573),
    ...each("beam", { ...ARM, load: 400 }, "how", ["fixed (cantilever)", "shelf (held at one end)"], "asks"),
    ["column", { ...LEG, ends: "clamped (at the foot only)" }, "asks"],
    ...each("beam", { ...ARM, load: 40 }, "mat", ["polystyrene (white foam)", "wood (balsa)", "aluminium (cast)"], "asks"),
    ["beam", { ...ARM, load: 40, shape: "square bar (hollow)" }, "asks"],
    // W6. "Never lets up" is the tool's own wording, and it was read as never.
    ["thread", { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 200, steady: "never lets up" }, 0.607],
    ["glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: 250, steady: "never lets up" }, 0.853],
    ["plate", { mat: "acrylic", shape: "round", wide: 120, thick: 8, load: 500, spot: 30, steady: "no let up" }, 0.462],
    // W7. Anything that began with not was dropped.
    ["column", { ...LEG, ends: "not held at the top" }, "asks"],
    ["weld", { mat: "steel", leg: 4, long: 60, load: 2000, shape: "two", wide: 40, arm: 100, repeats: "not steady" }, "asks"],
    ["bolt", { size: 6, mat: "steel", grip: 12, pull: 5000, grade: "not marked" }, 0.655],
    ["fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5, way: "not along" }, "asks"],
    ["roller", { code: "NU204", radial: 3200, rpm: 1000, rough: "not smooth" }, 0.895],
    // W8. The word dry was found, and nothing else was read.
    ...each("rust", { years: 30, thick: 1 }, "place", ["not dry", "never dry", "mostly dry", "dry but salty", "dry dock"], "asks"),
    ["zinc", { coat: "plated", place: "not dry", years: 30 }, "asks"],
    ["unlike", { ...PAIR, place: "not dry" }, "asks"],
    ["creep", { mat: "pine", stress: 4, sag: 2, may: 5, years: 10, place: "not indoors" }, "asks"],
    // W10. The first word it knew won. 0.29 m³ of air at that pressure holds about 56,000 J, and water next to nothing.
    ["tank", { ...TANK, inside: 500, long: 1500, ends: "ellipse", holds: "water with air on top" }, "asks"],
    ["tank", { ...TANK, inside: 250, long: 500, ends: "one flat, one dished" }, "asks"],
    ["tank", { mat: "steel", inside: 600, wall: 0.6, bar: 1.8, long: 1000, ends: "ellipse", holds: "water", weld: "not all checked" }, "asks"],
    // W11. With a vacuum inside, the push comes from outside.
    ...each("dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.9, kind: "ball", tall: 20 }, "from", ["vacuum inside", "inside is a vacuum"], "asks"),
    // W14. Held at its corners it sags 0.0257 q a⁴ / D, about 5.5 mm, and it may bulge 3 (Timoshenko's plate on four posts).
    ...each("plate", LID, "edge", ["held at the corners", "held on two sides", "held on one side", "held loosely", "not held"], "asks"),
    // W15. A minus only says which way it goes.
    ["bearing", { code: "608", radial: 120, rpm: 1500, axial: -400 }, "asks"],
    ["column", { ...LEG, load: -1800 }, "asks"],
    ["key", { d: 12, torque: -30, long: 18, hub: "al" }, "asks"],
    ["bolt", { size: 6, mat: "steel", grip: 12, pull: 1000, side: -20000 }, "asks"],
    // W19. One word of each phrase was read, and EPDM swells up in oil and in petrol.
    ...each("rubber", { rubber: "epdm" }, "touches", ["oily water", "water and oil", "mineral oil brake fluid"], "asks"),
    ["rubber", { touches: "petrol with ethanol", hot: 40 }, "asks"],
    // W20. Anything with liner in it counted as lined.
    ...each("tank", CARD, "lined", ["without a liner", "liner missing", "the lining has come off", "unlined"], 0),
    ...each("tank", CARD, "lined", ["needs a liner", "could be painted later"], "asks"),
    ["plate", { mat: "mdf", shape: "square", wide: 200, thick: 18, water: 300, lined: "without a liner" }, 0],
    // W21. The word fan was found in "no fan".
    ...each("fin", FINS, "blown", ["no fan", "fanless", "without a fan", "fan off", "no wind"], 0.585),
    // W22, W24 and W26.
    ...each("welding", FILLET, "by", ["me, in my garage", "a hobby welder", "not a professional"], 0),
    ...each("unlike", { ...PAIR, place: "coast" }, "apart", ["unpainted", "bolted without plastic washers", "paint is scratched off"], 0.375),
    ["prove", { load: 40, mat: "al", stress: 50, perDay: 20, years: 1, look: "no dye" }, "asks"],
    // W31. Most people mean the white foam, and the sum took solid sheet.
    ...each("beam", { shape: "bar", wide: 100, tall: 50, length: 300, load: 100, how: "shelf" }, "mat", ["polystyrene", "foam"], "asks"),
    // W32. "Car" was found in carton. A cone or half a ball with its flat side first is pushed with 0.5 x 1.2 x 20² x 1.17 x 0.785, which is 221 N.
    ["drag", { shape: "carton", speed: 20, wide: 500, tall: 500, push: 40 }, 0.633],
    ...each("drag", { speed: 20, wide: 500, tall: 500, push: 40 }, "shape", ["cardboard", "caravan"], "asks"),
    ["drag", { shape: "cone, base first", speed: 20, across: 1000, push: 150 }, "asks"],
    ["drag", { shape: "dome, flat side first", speed: 20, across: 1000, push: 100 }, "asks"],
    ["drag", { shape: "square bar", speed: 20, across: 100, tall: 2000, push: 70 }, "asks"],
    // W33. The good word was found in a phrase that says it isn't there.
    ["hoist", { kg: 60, lines: 4, rise: 2, rope: 5500, pull: 180, wheels: "no ball bearings" }, "asks"],
    ["noise", { db: 78, from: 1, at: 3, where: "bedroom next to the workshop" }, "asks"],
    ["icebox", { ice: 5, air: 25, area: 1, lag: "no polystyrene", lagThick: 40, hours: 12 }, "asks"],
    ["paint", { place: "rain", years: 10, kind: "no epoxy", coats: 2, each: 65 }, "asks"],
    ["clutch", { outer: 120, inner: 80, press: 500, want: 9, oil: "not dry" }, 0.444],
    ["drain", { across: 580, deep: 0.8, hole: 13, within: 20, kind: "not rounded" }, "asks"],
    // WW13. Sixteen to a computer, and nothing to anybody else.
    ["beam", { ...ARM, load: "0x10" }, "asks"],
  ])("%s %o: %s", (id, given, want) => {
    if (want === "asks") return expect(asks(() => sum(id, given))).toMatch(/can't be|Give it in|Say which|I can't work with|I don't know/);
    const r = sum(id, given);
    expect(r.ok).toBe(false);
    // Never kinder than the report's right answer, which has three figures.
    expect(r.margin).toBeLessThanOrEqual(want * 1.0021);
  });
  // The words beside them that were right already, and still have to be.
  it.each<[id: string, given: Given, want: "OK" | "FAILS"]>([
    ["rubber", { rubber: "epdm", touches: "motor oil" }, "FAILS"],
    ["rubber", { rubber: "epdm", touches: "olive oil" }, "FAILS"],
    ["rubber", { rubber: "epdm", touches: "hot water" }, "OK"],
    ["rubber", { rubber: "epdm", touches: "silicone grease" }, "OK"],
    ["unlike", { ...PAIR, place: "coast", apart: "plastic washers" }, "OK"],
    ["drag", { speed: 20, across: 1000, push: 100, shape: "dome, round side first" }, "OK"],
    ["drag", { speed: 20, across: 1000, push: 100, shape: "cup, hollow side first" }, "FAILS"],
    ["tank", { ...CARD, lined: "painted with epoxy" }, "OK"],
    ["welding", { ...FILLET, by: "a coded welder" }, "OK"],
  ])("%s %o is still %s", (id, given, want) => {
    expect(verdict(id, given)).toBe(want);
  });
  it("says which way round a cone goes, and what a bar is", () => {
    const box = { speed: 20, across: 1000, push: 150 };
    for (const shape of ["cone, base first", "dome, flat side first", "cone backwards", "cone with its base to the wind"]) expect(asks(() => sum("drag", { ...box, shape }))).toMatch(/disc if a flat side goes first, and cup if a hollow one does/);
    for (const shape of ["square bar", "flat bar", "hexagonal bar"]) expect(asks(() => sum("drag", { ...box, shape }))).toMatch(/A bar here is a round one, and one with corners drags more/);
  });
});

describe("figures that can't be under one, or over it", () => {
  // A hole or a corner only ever raises the stress. Bronze on steel rubs with 0.15 of what presses it, and nothing here rubs with more than all of it.
  it.each<[id: string, given: Given, k: string, over: number, most: number]>([
    ["fatigue", { mat: "petg", top: 3, perDay: 274, years: 10, thick: 5 }, "kt", 0.5, 1],
    ["drop", { kg: 0.5, height: 1000, stiff: 60, mat: "petg", per: 0.2 }, "kt", 0.2, 1],
    ["coupling", { torque: 4, rpm: 1500, off: 0.05, angle: 0.3, bore: 11 }, "factor", 0.2, 1],
    ["leadscrew", { d: 8, pitch: 2, load: 60, length: 400 }, "friction", 15, 1],
    ["pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg", push: 55 }, "friction", 15, 1],
    ["bolt", { size: 6, mat: "steel", grip: 12, side: 1500 }, "grips", 20, 1],
    ["bolt", { size: 6, mat: "steel", grip: 12, pull: 1000 }, "dry", 20, 1],
    ["snapfit", { mat: "petg", length: 20, wide: 8, thick: 2, catch: 1 }, "friction", 40, 1],
    ["windpush", { wind: 20, wide: 1000, tall: 2000, mass: 30, foot: 800 }, "grip", 40, 1],
    ["fatigue", { mat: "steel", top: 150, perDay: 500, years: 10, thick: 5 }, "thousand", 90, 1],
  ])("%s %o: %s of %d is sent back, and %d isn't", (id, given, k, over, most) => {
    expect(asks(() => sum(id, { ...given, [k]: over }))).toMatch(new RegExp(`${k} can't be ${over}\\..*and 1 at the ${over > 1 ? "most" : "least"}`));
    expect(asks(() => sum(id, { ...given, [k]: most }))).toBe("");
  });
  it("says what to do about a minus", () => {
    expect(asks(() => sum("bearing", { code: "608", radial: 120, rpm: 1500, axial: -400 }))).toMatch(/axial can't be -400\. If the minus only says which way it goes, leave it out\. It's N along the shaft/);
    expect(asks(() => sum("beam", { ...BEAM, how: "arm", load: 40, temp: -300 }))).toMatch(/Nothing gets that cold/);
  });
});

/** The same amount written another way, by what the input is asked for in. Every factor is from NIST SP 811, as above. */
const OTHERWISE: readonly (readonly [asked: RegExp, ways: readonly ((n: number) => string)[]])[] = [
  [/^mm² /, [(n) => `${n / 100} cm²`]],
  [/^mm a second/, [(n) => `${n / 10} cm/s`, (n) => `${n / 1000} m/s`]],
  [/^mm(?: |$)/, [(n) => `${n / 10} cm`, (n) => `${n / 1000} m`, (n) => `${n / 304.8} ft`, (n) => `${n} mm`]],
  [/^cm² /, [(n) => `${n * 100} mm²`]],
  [/^m² /, [(n) => `${n * 1e4} cm²`]],
  [/^m \w/, [(n) => `${n * 100} cm`, (n) => `${n * 1000} mm`, (n) => `${n / 0.3048} ft`]],
  [/^N·m/, [(n) => `${n * 100} N cm`, (n) => `${n * 1000} N·mm`, (n) => `${n} Nm`]],
  [/^N to squash/, [(n) => `${n} N/mm`, (n) => `${n * 1000} N/m`]],
  [/^N /, [(n) => `${n / 1000} kN`, (n) => `${n} newtons`]],
  [/^MPa(?! .*for each newton)/, [(n) => `${n} N/mm²`, (n) => `${n / 1000} GPa`]],
  [/^bar /, [(n) => `${n * 100} kPa`, (n) => `${n / 10} MPa`]],
  [/^kg (?!of air a second)/, [(n) => `${n * 1000} g`, (n) => `${n / 0.45359237} lb`]],
  [/^°C (?!.*(?:for each|warmer|colder|rise))/, [(n) => `${n * 1.8 + 32} °F`, (n) => `${n + 273.15} K`]],
  [/^W (?!it )/, [(n) => `${n / 1000} kW`]],
  [/^litres a minute/, [(n) => `${n / 60} l/s`, (n) => `${(n * 60) / 1000} m³/h`]],
  [/^m\/s/, [(n) => `${n * 3.6} km/h`, (n) => `${n * 1000} mm/s`]],
  [/^hours/, [(n) => `${n * 60} minutes`]],
  [/^minutes/, [(n) => `${n / 60} hours`, (n) => `${n * 60} s`]],
  [/^seconds/, [(n) => `${n / 60} minutes`]],
  [/^years/, [(n) => `${n * 12} months`]],
  [/^share/, [(n) => `${n * 100}%`]],
  [/turns a minute|^how fast .* turns$/, [(n) => `${n} rpm`]],
];

describe("each sum's own example, with its numbers in other units", () => {
  // A screw's size is a name, as in M6, and not a length anybody would write in feet.
  const NAMES = new Set(["size", "code", "kind"]);
  const near = (a: unknown, b: unknown): boolean => a === b || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)));
  it.each(SUMS.map((m) => m.id))("%s", (id) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const tells: Record<string, string> = { ...m.needs, ...m.may };
    const plain = sum(id, m.usual);
    for (const [k, v] of Object.entries(m.usual)) {
      if (typeof v !== "number" || NAMES.has(k)) continue;
      for (const way of OTHERWISE.find(([r]) => r.test(tells[k]))?.[1] ?? []) {
        const said = way(v);
        const r = sum(id, { ...m.usual, [k]: said });
        expect(r.ok, `${k}: ${said}`).toBe(plain.ok);
        expect(near(r.margin, plain.margin), `${k}: ${said} gives a margin of ${r.margin}, not ${plain.margin}`).toBe(true);
        for (const [x, n] of Object.entries(plain.n)) expect(near(r.n[x], n), `${k}: ${said} gives ${x} ${r.n[x]}, not ${n}`).toBe(true);
      }
    }
  });
  it("covers more than 600 numbers in all", () => {
    let count = 0;
    for (const m of SUMS) for (const [k, v] of Object.entries(m.usual)) if (typeof v === "number" && !NAMES.has(k)) count += OTHERWISE.find(([r]) => r.test({ ...m.needs, ...m.may }[k]))?.[1].length ?? 0;
    expect(count).toBeGreaterThan(600);
  });
  it("a weight where a push is asked for counts for how hard it pulls down, and the answer says so", () => {
    // 100 kg is 981 N. On the 20 mm arm that's 2.45 times the 400 N that already bent it.
    const r = sum("beam", { ...BEAM, how: "arm", load: "100 kg" });
    expect(r.margin).toBeCloseTo(sum("beam", { ...BEAM, how: "arm", load: 981 }).margin, 9);
    expect(r.says).toMatch(/100 kg.*981 N/);
  });
  it("a unit that doesn't fit is asked about, in every sum", () => {
    for (const m of SUMS)
      for (const [k, v] of Object.entries(m.usual)) {
        const says = { ...m.needs, ...m.may }[k];
        if (typeof v !== "number" || !/^(?:mm|N|kg|bar|MPa|°C|W|N·m)\s/.test(says)) continue;
        for (const unit of ["decibels", "litres", "°"])
          expect(
            asks(() => sum(m.id, { ...m.usual, [k]: `${v} ${unit}` })),
            `${m.id}, ${k} (${says}): ${v} ${unit}`,
          ).not.toBe("");
      }
  });
});

describe("every change it offers", () => {
  // The dearest promise a sum makes is "do this and it holds". So each one is put back in, through the same door as the first question, with all the checks there are.
  it.each(SUMS.map((m) => m.id))("%s: put back, it gives what was promised", (id) => {
    const m = SUMS.find((x) => x.id === id) as Method;
    const tells: Record<string, string> = { ...m.needs, ...m.may };
    for (const [k, v] of Object.entries(m.usual)) {
      if (typeof v !== "number") continue;
      for (const f of [0.2, 0.5, 0.8, 1.25, 2, 5]) {
        const given = { ...m.usual, [k]: Number((v * f).toPrecision(3)) };
        let r: Answer;
        try {
          r = sum(id, given);
        } catch {
          continue;
        }
        for (const fix of r.fixes ?? []) {
          for (const x of Object.keys(fix.change)) expect(tells, `${k} ${given[k]}: ${fix.says}`).toHaveProperty(x);
          const again = sum(id, { ...given, ...fix.change });
          expect(Math.abs(again.margin / fix.margin - 1), `${k} ${given[k]}: ${fix.says} ${JSON.stringify(fix.change)} promised ${fix.margin} and gave ${again.margin}`).toBeLessThan(1e-6);
          if (!/(?:It|That) helps, but it isn't enough by itself/.test(fix.says)) expect(again.ok, `${k} ${given[k]}: ${fix.says} ${JSON.stringify(fix.change)}`).toBe(true);
        }
      }
    }
  });
});

/**
 * A phrase, and the word it means. One line for each input: an example where the harder words fail and the easier hold, what each word comes to there, and the phrases for each.
 * "word" has to be read as that word. "word?" may be read as it or asked about, and never as another. "?" could be more than one, so it has to be asked about.
 */
type Row = readonly [id: string, base: Given, k: string, words: Readonly<Record<string, "OK" | "FAILS">>, phrases: Readonly<Record<string, string>>];
/** The phrases of the first report, where they had come out kinder than they're meant or had been turned away for nothing. */
const REPORTED: readonly Row[] = [
  [
    "beam",
    { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600, load: 400 },
    "how",
    { arm: "FAILS", shelf: "OK", prop: "OK", fixed: "OK" },
    { arm: "fixed (at one end) | fixed (one end) | one end free | free at one end", prop: "clamped at one end and propped at the other", shelf: "over two supports", "arm?": "fixed (cantilever) | shelf (held at one end)", "?": "wall mounted | built in | encastre | clamped | welded both ends" },
  ],
  [
    "column",
    { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 },
    "ends",
    { flagpole: "FAILS", pins: "OK", "one clamped": "OK", clamped: "OK" },
    { flagpole: "one end clamped, other free | fixed at the base, free at the top | clamped at the bottom", "flagpole?": "clamped (at the foot only) | not held at the top", "?": "fixed" },
  ],
  ["thread", { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 200 }, "steady", { yes: "FAILS", no: "OK" }, { yes: "never lets up | always | constant | permanent | hanging | for years | 24/7" }],
  ["glue", { glue: "epoxy", lap: 15, wide: 25, mat: "petg", thick: 4, pull: 250 }, "steady", { yes: "FAILS", no: "OK" }, { yes: "never lets up" }],
  ["plate", { mat: "acrylic", shape: "square", wide: 300, thick: 5, bar: 0.02 }, "steady", { yes: "FAILS", no: "OK" }, { yes: "no let up | not brief", no: "brief" }],
  ["bolt", { size: 6, mat: "steel", grip: 12, pull: 5000 }, "grade", { "4.6": "FAILS", "8.8": "OK" }, { "4.6": "not marked" }],
  ["weld", { mat: "steel", leg: 4, long: 60, wide: 40, load: 1400, arm: 120, shape: "two", way: "out" }, "repeats", { "both ways": "FAILS", "on and off": "FAILS", no: "OK" }, { no: "steady | constant | static", "?": "not steady | cyclic | vibration | every day" }],
  ["beam", { mat: "petg", shape: "bar", wide: 30, tall: 25, length: 80, how: "arm", load: 300, may: 20 }, "way", { across: "FAILS", along: "OK" }, { "across?": "not along" }],
  ["fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5 }, "way", { across: "FAILS", along: "OK" }, { along: "along the layer lines", "?": "flat | vertical" }],
  ["roller", { code: "NU204", radial: 3200, rpm: 1000, hours: 5000 }, "rough", { yes: "FAILS", no: "OK" }, { yes: "not smooth" }],
  ["rust", { years: 30, thick: 1 }, "place", { sea: "FAILS", coast: "FAILS", rain: "FAILS", damp: "FAILS", dry: "OK" }, { "?": "not dry | never dry | mostly dry | dry but salty | dry dock | desert" }],
  ["zinc", { coat: "plated", years: 30 }, "place", { rain: "FAILS", dry: "OK" }, { "?": "not dry" }],
  ["unlike", { one: "stainless", two: "aluminium", ratio: 5 }, "place", { coast: "FAILS", dry: "OK" }, { "?": "not dry" }],
  ["creep", { mat: "pine", stress: 4, sag: 2, may: 4.4, years: 10 }, "place", { outside: "FAILS", indoors: "OK" }, { "?": "not indoors" }],
  ["tank", { mat: "steel", inside: 500, wall: 3, bar: 1.9, long: 1500, ends: "ellipse", weld: "not checked" }, "holds", { air: "FAILS", water: "OK" }, { "air?": "water with air on top" }],
  ["tank", { mat: "steel", inside: 250, wall: 3, bar: 1.9, long: 500, weld: "not checked", holds: "water" }, "ends", { flat: "FAILS", dished: "OK" }, { "flat?": "one flat, one dished" }],
  ["tank", { mat: "steel", inside: 500, wall: 3, bar: 1.9, long: 1500, weld: "all checked", holds: "water" }, "ends", { flat: "FAILS", dished: "OK", ellipse: "OK", ball: "OK" }, { ball: "hemisphere", "?": "domed" }],
  ["tank", { mat: "steel", inside: 600, wall: 0.6, bar: 1.8, long: 1000, ends: "ellipse", holds: "water" }, "weld", { "not checked": "FAILS", "spots checked": "FAILS", "all checked": "OK", "no weld": "OK" }, { "no weld": "seamless", "?": "not all checked | x-rayed" }],
  ["dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.9, kind: "ball", tall: 20 }, "from", { outside: "FAILS", inside: "OK" }, { "outside?": "vacuum inside | inside is a vacuum" }],
  ["dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.6, from: "outside" }, "kind", { dished: "FAILS", ellipse: "FAILS", ball: "OK" }, { ball: "hemisphere" }],
  ["plate", { mat: "acrylic", shape: "square", wide: 300, thick: 8, bar: 0.06 }, "edge", { resting: "FAILS", held: "OK" }, { held: "clamped | fixed", resting: "simply supported", "resting?": "held loosely | not held", "?": "held at the corners | held on two sides | held on one side" }],
  ["rubber", { rubber: "epdm" }, "touches", { "engine oil": "FAILS", water: "OK" }, { "engine oil?": "oily water | water and oil | mineral oil brake fluid" }],
  ["tank", { mat: "mdf", inside: 200, wall: 20, bar: 0.05, ends: "flat", holds: "water" }, "lined", { no: "FAILS", yes: "OK" }, { no: "without a liner | liner missing | the lining has come off", "no?": "needs a liner | could be painted later" }],
  ["plate", { mat: "mdf", shape: "square", wide: 200, thick: 18, water: 300 }, "lined", { no: "FAILS", yes: "OK" }, { no: "without a liner | liner missing" }],
  ["fin", { mat: "al", kind: "flat", thick: 2, tall: 25, wide: 100, count: 10, hot: 60, air: 25, need: 20, base: 100 }, "blown", { still: "FAILS", wind: "OK", fan: "OK" }, { still: "no fan | fanless | without a fan | fan off | no wind | natural" }],
  ["welding", { metal: "mild steel", thick: 5, holds: "a life", amps: 200 }, "by", { me: "FAILS", "a firm": "OK" }, { me: "me, in my garage | a hobby welder | not a professional" }],
  ["unlike", { one: "stainless", two: "aluminium", place: "coast", ratio: 5 }, "apart", { no: "FAILS", yes: "OK" }, { no: "unpainted | bolted without plastic washers | paint is scratched off" }],
  ["prove", { load: 40, mat: "al", stress: 50, perDay: 20, years: 1 }, "look", { not: "FAILS", eyes: "FAILS", dye: "OK" }, { "?": "no dye" }],
  ["beam", { shape: "bar", wide: 100, tall: 50, length: 300, load: 100, how: "shelf" }, "mat", { eps: "FAILS", hips: "OK", xps: "FAILS" }, { "eps?": "polystyrene (white foam)", "?": "polystyrene | foam" }],
  [
    "beam",
    { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 400, load: 300, how: "arm" },
    "mat",
    { softwood: "FAILS", pine: "FAILS", al: "FAILS", galv: "FAILS", steel: "OK", stainless: "OK", s355: "OK" },
    { galv: "galvanised", steel: "black steel | bright steel | steel plate | steel angle | steel wire", al: "alu", softwood: "2x4 | c16", "?": "1045 | 2024 | 4140 | 5052 | wood (balsa) | aluminium (cast) | duralumin | 304L | 316L | box section | en8 | birch | mahogany | teak" },
  ],
  [
    "beam",
    { shape: "bar", wide: 20, tall: 20, length: 100, load: 60, how: "arm" },
    "mat",
    { pla: "OK", petg: "OK", hdpe: "FAILS", pom: "OK", acrylic: "OK", polycarbonate: "OK", steel: "OK" },
    { pla: "printed pla", petg: "petg filament", acrylic: "acrylic sheet", hdpe: "hdpe sheet", pom: "delrin rod", polycarbonate: "polycarb", steel: "s355", "?": "polyurethane" },
  ],
  ["drag", { speed: 20, wide: 500, tall: 500, push: 40 }, "shape", { box: "FAILS", sheet: "FAILS", can: "FAILS", bar: "OK", car: "OK", ball: "OK" }, { box: "carton", "box?": "cardboard", "?": "caravan | van | cylinder | tube | motorbike | parachute" }],
  ["hoist", { kg: 60, lines: 4, rise: 2, rope: 5500, pull: 180 }, "wheels", { plain: "FAILS", ball: "OK" }, { "plain?": "no ball bearings" }],
  ["noise", { db: 78, from: 1, at: 3 }, "where", { bedroom: "FAILS", "living room": "FAILS", garden: "FAILS", workshop: "OK" }, { "living room": "kitchen", workshop: "garage", "?": "bedroom next to the workshop" }],
  ["icebox", { ice: 5, air: 25, area: 1, lagThick: 40, hours: 20 }, "lag", { bare: "FAILS", straw: "FAILS", polystyrene: "OK" }, { "?": "no polystyrene" }],
  ["wallheat", { in: 20, out: 0, area: 20, mat: "ply", thick: 12, lagThick: 50 }, "lag", { "mineral wool": "OK", polystyrene: "OK" }, { "mineral wool": "fiberglass | fibreglass" }],
  ["paint", { place: "rain", years: 10, coats: 2, each: 65 }, "kind", { alkyd: "FAILS", epoxy: "OK" }, { "?": "no epoxy" }],
  ["clutch", { outer: 120, inner: 80, press: 500, want: 9 }, "oil", { yes: "FAILS", no: "OK" }, { yes: "not dry" }],
  ["drain", { across: 580, deep: 0.8, hole: 13, within: 20 }, "kind", { sharp: "FAILS", tube: "OK", rounded: "OK" }, { "?": "not rounded" }],
  ["oring", { thick: 2.62, deep: 2.05, wide: 3.6, bar: 1.5 }, "moves", { slides: "FAILS", still: "OK" }, { still: "static", slides: "sliding" }],
  ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5 }, "kind", { jointing: "FAILS", fibre: "OK", rubber: "OK" }, { "?": "cork | paper | ptfe" }],
  ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5, kind: "jointing" }, "grade", { "4.6": "FAILS", "A2-70": "FAILS", "8.8": "FAILS" }, { "8.8": "class 8.8", "A2-70": "A2" }],
  ["bush", { bore: 10, length: 15, load: 200, rpm: 300 }, "kind", { acetal: "FAILS", nylon: "FAILS", igus: "OK", bronze: "OK", cast: "OK", lined: "OK" }, { acetal: "delrin | pom", bronze: "oilite", cast: "cast bronze" }],
  ["coupling", { torque: 4, rpm: 1500, off: 0.05, angle: 0.3, bore: 11 }, "driver", { "one cylinder": "OK", motor: "OK" }, { motor: "stepper | servo" }],
  ["pump", { lifts: 10, gives: 60, rise: 8, bore: 20, long: 20, flow: 25, pumps: 2 }, "way", { side: "FAILS", row: "OK" }, { row: "series", side: "parallel" }],
  ["nozzle", { bar: 8, throat: 3, exit: 4 }, "gas", { helium: "OK", air: "OK", nitrogen: "OK", co2: "OK" }, { co2: "carbon dioxide", nitrogen: "n2" }],
  ["belt", { width: 6, small: 20, big: 60, centres: 120, torque: 0.3, rpm: 300 }, "kind", { "gt2-2": "FAILS", "gt2-3": "OK", htd3: "OK" }, { "gt2-2": "gt2 6mm", "?": "timing belt | t5" }],
  ["leadscrew", { d: 16, pitch: 5, load: 800, rpm: 300, length: 400 }, "ball", { no: "OK", yes: "OK" }, { yes: "ballscrew" }],
  ["pipeflow", { bore: 19, long: 30, flow: 25 }, "of", { galvanised: "OK", hose: "OK", plastic: "OK" }, { hose: "hosepipe", plastic: "upvc | cpvc" }],
  ["fuel", { kwh: 20, damp: 18, share: 0.7, have: 4, hours: 5 }, "fuel", { wood: "FAILS", pellets: "FAILS", charcoal: "OK" }, { pellets: "wood pellets" }],
];
/** Phrases of my own, in the way a person or an app would say them. */
const OWN: readonly Row[] = [
  [
    "beam",
    { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600, load: 400 },
    "how",
    { arm: "FAILS", shelf: "OK", prop: "OK", fixed: "OK" },
    {
      shelf: "supported at both ends",
      "arm?": "sticks straight out of the wall | only one end is held | the far end hangs in mid air | like a diving board | like a balcony",
      "shelf?": "laid across two trestles | sits on a brick at each end | hinged at each end",
      "prop?": "one end welded, the other just resting",
      "fixed?": "both ends set in concrete",
      "?": "on two brackets",
    },
  ],
  [
    "column",
    { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 },
    "ends",
    { flagpole: "FAILS", pins: "OK", "one clamped": "OK", clamped: "OK" },
    { flagpole: "free standing | cantilever", "flagpole?": "like a fence post | sunk in the ground with nothing at the top | neither end is held", "pins?": "hinged top and bottom | ball joints at both ends", "?": "bolted to the floor | table leg | screwed at both ends" },
  ],
  [
    "creep",
    { mat: "pine", stress: 4, sag: 2, may: 4.4, years: 10 },
    "place",
    { outside: "FAILS", covered: "OK", indoors: "OK" },
    { "outside?": "in the garden | on the patio | out in the rain", "covered?": "under a carport", "indoors?": "in the living room | indoors by the window", "?": "in the porch | damp cellar | in a greenhouse | half in, half out" },
  ],
  [
    "fatigue",
    { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5 },
    "way",
    { across: "FAILS", along: "OK" },
    { across: "pulls the layers apart", along: "with the layers", "across?": "at right angles to the layers | straight up through the layers", "along?": "in line with the layers", "?": "printed standing up | 45 degrees | not across | along, mostly | any way" },
  ],
  ["fatigue", { mat: "pla", top: 4, perDay: 50, years: 5, corner: 2, thick: 5 }, "load", { twist: "FAILS", pull: "OK", bend: "OK" }, { twist: "torsion", pull: "tension", "twist?": "twisted back and forth", "bend?": "it flexes", "?": "bent and twisted | pulled and pushed | wrung like a cloth" }],
  [
    "crack",
    { mat: "al", swing: 30, start: 1, perDay: 500, years: 5, wide: 20 },
    "at",
    { edge: "FAILS", inside: "OK", surface: "OK" },
    { edge: "at the edge", surface: "on the face", "edge?": "from the edge inwards", "?": "starts on the rim | in the middle of the plate | right through the middle | in a corner | at a bolt hole" },
  ],
  ["shaft", { mat: "steel", d: 12, bend: 12, twist: 9 }, "keyed", { yes: "FAILS", no: "OK" }, { "yes?": "it has a slot for a key | a keyway is cut in it", "no?": "there's no slot in it | plain round | keyless", "?": "splined | set screw flat" }],
  [
    "bolt",
    { size: 6, mat: "steel", grip: 12, pull: 5000 },
    "grade",
    { "4.6": "FAILS", "5.8": "OK", "A2-70": "OK", "8.8": "OK", "10.9": "OK", "12.9": "OK" },
    { "A2-70": "stainless", "4.6?": "no head markings", "?": "grade 5 | high tensile | 8.8 or maybe 10.9 | something from the shed | 4.8 | A4-80 | cheap ones | mild steel" },
  ],
  [
    "thread",
    { size: 3, mat: "petg", deep: 5.7, pull: 380 },
    "into",
    { self: "OK", tapped: "FAILS", insert: "OK", nut: "OK" },
    { insert: "heat set insert | a brass insert", self: "self tapping screw", nut: "captive nut", tapped: "cut with a tap", "self?": "screwed straight into the plastic", "nut?": "square nut in a slot", "?": "glued in insert | helicoil | blind hole" },
  ],
  ["thread", { size: 3, into: "insert", mat: "petg", deep: 5.7, pull: 200 }, "steady", { yes: "FAILS", no: "OK" }, { "yes?": "under tension the whole time | all day every day | all week | till the end of time | on for a month", "no?": "a quick tug", "?": "it holds up a cupboard | now and again | weekends only" }],
  [
    "weld",
    { mat: "steel", leg: 4, long: 60, wide: 40, load: 1600, arm: 120, way: "out" },
    "shape",
    { one: "FAILS", two: "OK", u: "OK", round: "OK" },
    { round: "all the way round", u: "three sides", "one?": "just the one side | a single bead", "two?": "front and back | both long sides", "?": "tacked in four places | stitch welded | down one edge and across the bottom | L shaped" },
  ],
  [
    "weld",
    { mat: "steel", leg: 4, long: 60, wide: 40, load: 1400, arm: 120, shape: "two", way: "out" },
    "repeats",
    { "both ways": "FAILS", "on and off": "FAILS", no: "OK" },
    { "both ways": "reversing", "both ways?": "swings to and fro | pushes and pulls", "on and off?": "starts and stops", "no?": "it never moves | dead weight", "?": "up and down all day | fluctuating" },
  ],
  ["bearing", { code: "608", radial: 300, rpm: 3000, hours: 2500 }, "rough", { yes: "FAILS", no: "OK" }, { "yes?": "it rattles | hits stones", "no?": "runs like silk | no bumps", "?": "quiet | for a jackhammer | not too bad" }],
  ["spring", { wire: 1, outside: 10, coils: 10, free: 30, load: 23 }, "mat", { stainless: "FAILS", hard: "OK", oil: "OK", music: "OK" }, { music: "piano wire", hard: "carbon steel", "stainless?": "stainless 302", "?": "garden wire | a coat hanger | phosphor bronze | chrome vanadium" }],
  ["spring", { wire: 1, outside: 10, coils: 10, free: 60, load: 15 }, "guided", { no: "FAILS", yes: "OK" }, { "yes?": "it slides on a rod | inside a tube", "no?": "nothing holds it straight | stands by itself | loose", "?": "half of it" }],
  ["leadscrew", { d: 8, pitch: 2, load: 300, length: 600, rpm: 300, nut: 15 }, "ends", { loose: "FAILS", single: "FAILS", pair: "OK", both: "OK" }, { "loose?": "free at the far end", "?": "one end only | held at one end, floating at the other | fixed at both ends | held by the motor | a bearing at each end" }],
  ["leadscrew", { d: 8, pitch: 2, starts: 4, load: 60, length: 400, rpm: 300, motor: 0.15, nut: 15 }, "ball", { no: "FAILS", yes: "OK" }, { "yes?": "with balls in the nut", "no?": "trapezoidal thread | a normal nut", "?": "T8 screw | brass nut | ball bearing at the end" }],
  ["belt", { width: 6, small: 20, big: 60, centres: 120, torque: 0.3, rpm: 300 }, "kind", { "gt2-2": "FAILS", "gt2-3": "OK", htd3: "OK", xl: "OK", htd5: "OK", "gt2-5": "OK" }, { "gt2-3": "3 mm GT2", htd5: "HTD 5M | 5M", "gt2-2": "printer belt", "?": "a rubber band | serpentine | round belt | vee belt | GT3" }],
  ["snapfit", { mat: "petg", long: 15, thick: 2, wide: 8, catch: 1.2 }, "often", { yes: "FAILS", no: "OK" }, { no: "never opened again", "yes?": "opened every day | hundreds of times", "no?": "clipped once and left", "?": "a battery door | once a year" }],
  [
    "glue",
    { lap: 15, wide: 25, mat: "petg", thick: 4, pull: 200 },
    "glue",
    { "hot glue": "FAILS", pva: "FAILS", superglue: "FAILS", epoxy: "OK", "tough epoxy": "OK" },
    { superglue: "cyanoacrylate", pva: "wood glue | white glue", "hot glue": "glue gun", "epoxy?": "JB Weld", "?": "silicone sealant | UHU | the strongest you have | two part glue | contact adhesive | blu tack" },
  ],
  [
    "balance",
    { kg: 2, rpm: 6000, at: 80, off: 0.02, across: 200 },
    "kind",
    { gyroscope: "FAILS", grinder: "FAILS", spindle: "FAILS", motor: "FAILS", fan: "FAILS", propeller: "FAILS", wheel: "OK" },
    { spindle: "CNC router spindle", grinder: "bench grinder", "fan?": "ceiling fan", "propeller?": "drone prop", "wheel?": "bike wheel", "?": "polishing mop | washing machine drum | saw blade | a lathe chuck" },
  ],
  [
    "noise",
    { db: 78, from: 1, at: 3 },
    "where",
    { bedroom: "FAILS", "living room": "FAILS", garden: "FAILS", workshop: "OK" },
    { garden: "on the balcony", "bedroom?": "the baby sleeps there | next to where I sleep | the neighbour's bedroom", "living room?": "open plan office", "?": "kids' room | hotel room | in the shed | school classroom | library" },
  ],
  ["clutch", { outer: 120, inner: 80, press: 500, want: 9 }, "oil", { yes: "FAILS", no: "OK" }, { "yes?": "runs in an oil bath | a wet clutch | there's a bit of grease", "no?": "kept clean | bone dry | oil free", "?": "splashed now and then | it's sealed" }],
  ["clutch", { outer: 120, inner: 80, press: 500, want: 9 }, "lining", { iron: "FAILS", wood: "OK", leather: "OK", lining: "OK", pad: "OK", cork: "OK" }, { iron: "cast iron on cast iron", "cork?": "cork faced", "?": "bicycle brake block | organic | sintered metal | kevlar | ceramic" }],
  ["capstan", { load: 1000, pull: 60, turns: 2 }, "rope", { plastic: "FAILS", natural: "OK" }, { "plastic?": "paracord | climbing rope", "?": "a chain | washing line | kevlar | string" }],
  ["hoist", { kg: 60, lines: 4, rise: 2, rope: 5500, pull: 180 }, "wheels", { plain: "FAILS", ball: "OK" }, { "plain?": "on a bare pin | just a hole on a bolt", "ball?": "ball bearing pulleys", "?": "cheap pulleys from the market | with sealed bearings | nylon wheels | roller blind pulley" }],
  [
    "bush",
    { bore: 10, length: 15, load: 200, rpm: 300 },
    "kind",
    { printed: "FAILS", slick: "FAILS", nylon: "FAILS", acetal: "FAILS", igus: "OK", wood: "OK", bronze: "OK", lined: "OK", cast: "OK" },
    { acetal: "delrin rod", "printed?": "3D printed PLA", "nylon?": "nylon 6", "?": "teflon | hard maple | babbitt | turcite | phosphor bronze | no bush at all" },
  ],
  ["roller", { code: "NU204", radial: 3200, rpm: 1000, hours: 5000 }, "rough", { yes: "FAILS", no: "OK" }, { "yes?": "knocks a bit | bumpy road", "no?": "no shocks at all", "?": "it's on a rock crusher | smooth running motor | like clockwork" }],
  ["pump", { lifts: 10, gives: 60, rise: 5, bore: 20, long: 20, flow: 36, pumps: 2 }, "way", { side: "FAILS", row: "OK" }, { "row?": "one feeding the next | daisy chained", "side?": "both into the same pipe", "?": "back to back | as a pair" }],
  ["pipeflow", { bore: 15, long: 30, bar: 2, flow: 12 }, "of", { concrete: "FAILS", galvanised: "OK", iron: "OK", steel: "OK", copper: "OK", plastic: "OK", hose: "OK" }, { copper: "22 mm copper", "?": "old lead | blue water main | land drain | microbore | bamboo | gutter | my house pipes" }],
  ["pipeflow", { bore: 15, long: 30, bar: 2, flow: 12, of: "plastic" }, "fluid", { oil: "FAILS", sea: "OK", water: "OK" }, { "water?": "rainwater from a butt", "?": "muddy water | warm oil | paint" }],
  ["nozzle", { bar: 6, throat: 3, exit: 3.8, push: 5 }, "gas", { helium: "OK", co2: "OK", argon: "OK", nitrogen: "OK", air: "OK" }, { air: "plain air", "nitrogen?": "bottled nitrogen", "?": "from a soda siphon | balloon gas | laughing gas | shop compressor | natural gas" }],
  ["drag", { speed: 20, wide: 500, tall: 500, push: 40 }, "shape", { sheet: "FAILS", box: "FAILS", can: "FAILS", car: "OK", bar: "OK", ball: "OK" }, { "box?": "shoebox", "bar?": "round post", "?": "a shed door | estate agent's sign | oil drum | like a brick" }],
  ["fall", { mass: 0.4, wide: 200, tall: 150, slow: 12 }, "shape", { cone: "FAILS", ball: "FAILS", can: "FAILS", box: "FAILS", sheet: "FAILS" }, { "can?": "tin can", "ball?": "a tennis ball", "?": "a parcel | book | a tile | paper aeroplane" }],
  ["wing", { span: 1200, chord: 200, mass: 1.1, speed: 9 }, "foil", { "2412": "FAILS", flat: "FAILS", clarky: "FAILS" }, { flat: "a flat board | curved sheet", "?": "like a bird" }],
  ["hydro", { drop: 18, flow: 240, bore: 63, long: 60 }, "wheel", { propeller: "FAILS", crossflow: "OK", pelton: "OK" }, { "?": "an old washing machine motor | Pelton cups | ship's screw" }],
  [
    "oring",
    { thick: 2.62, deep: 2.05, wide: 3.6, inside: 37.7, over: 38.4, lies: "round", gap: 0.05, bar: 1.5 },
    "moves",
    { turns: "FAILS", slides: "FAILS", still: "OK" },
    { "slides?": "a piston going up and down", "turns?": "spins with the shaft", "still?": "sits there for good", "?": "only when I open it | a tap handle | wobbles | twists a little" },
  ],
  ["rubber", { hot: 40, cold: 0, rubber: "epdm" }, "touches", { petrol: "FAILS", "engine oil": "FAILS", outdoors: "OK", water: "OK" }, { water: "hot soapy water", "engine oil": "WD-40", outdoors: "sunshine", "?": "chip fat | sun cream | rain" }],
  ["lipseal", { d: 25, rpm: 4000, temp: 105 }, "rubber", { nitrile: "FAILS", viton: "OK" }, { "?": "the black one | brown rubber | leather" }],
  ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5 }, "kind", { steel: "FAILS", jointing: "FAILS", fibre: "OK", rubber: "OK" }, { rubber: "neoprene sheet", "?": "cereal box card | an old inner tube | blue klinger | instant gasket | graphite foil | brown paper" }],
  [
    "plate",
    { mat: "acrylic", shape: "square", wide: 300, thick: 8, bar: 0.06 },
    "edge",
    { resting: "FAILS", held: "OK" },
    { "resting?": "sits on a ledge all round | just laid on top", "held?": "trapped between two steel rings", "?": "loose in a frame | glued down all round | screwed at four points | siliconed in like a fish tank | one side is free" },
  ],
  ["plate", { mat: "acrylic", wide: 300, thick: 5, bar: 0.012 }, "shape", { square: "FAILS", round: "OK" }, { "?": "porthole | long and thin | A4" }],
  ["plate", { mat: "mdf", shape: "square", wide: 200, thick: 18, water: 300 }, "lined", { no: "FAILS", yes: "OK" }, { yes: "varnished both sides | sealed with epoxy all over", no: "raw | bare wood", "?": "I'll seal it one day | painted, but it's flaking | only the edges aren't | half of it" }],
  ["dome", { mat: "acrylic", wide: 200, thick: 4, bar: 0.9, kind: "ball", tall: 20 }, "from", { outside: "FAILS", inside: "OK" }, { "?": "it's pumped out | sucked in | the sea presses on it | pumped up like a tyre | blown from within | both sides | air pushes out" }],
  [
    "tank",
    { mat: "steel", inside: 600, wall: 0.6, bar: 1.8, long: 1000, ends: "ellipse", holds: "water" },
    "weld",
    { "not checked": "FAILS", "spots checked": "FAILS", "all checked": "OK", "no weld": "OK" },
    { "no weld?": "drawn from one piece", "?": "I welded it myself | riveted | glued | looks fine to me | checked by my dad | rolled and brazed | leak tested with soapy water | mostly checked | a pro did it" },
  ],
  ["tank", { mat: "steel", inside: 500, wall: 3, bar: 1.9, long: 1500, weld: "all checked", holds: "water", ends: "ellipse" }, "holds", { air: "FAILS", water: "OK" }, { "water?": "rain water only", "?": "beer under pressure | half full | water, topped up with air | a bladder | fizzy water | squash" }],
  [
    "tank",
    { mat: "steel", inside: 500, wall: 3, bar: 1.9, long: 1500, weld: "all checked", holds: "water" },
    "ends",
    { flat: "FAILS", dished: "OK", ellipse: "OK", ball: "OK" },
    { "?": "welded on discs | a lid and a bottom | pointed | like a gas bottle | like a drum | pressed steel caps | open at the top | bowls | flat at the bottom, ball on top" },
  ],
  ["opening", { mat: "steel", inside: 600, wall: 1, bar: 1.7, hole: 20, neck: 1 }, "weld", { "not checked": "FAILS", "spots checked": "OK", "all checked": "OK" }, { "not checked?": "nobody has looked", "spots checked?": "x rayed in places", "?": "cuts through the seam | away from the seam | ground flat" }],
  [
    "wallheat",
    { in: 20, out: 0, area: 20, mat: "ply", thick: 12, lagThick: 50 },
    "lag",
    { none: "OK", straw: "OK", "sheep's wool": "OK", "mineral wool": "OK", polystyrene: "OK", polyurethane: "OK", "foil board": "OK" },
    { "mineral wool?": "loft roll", "none?": "nothing yet", "?": "old blankets | egg boxes | sawdust | hempcrete | tin foil" },
  ],
  ["lagging", { d: 22, hot: 60, air: 15, lagThick: 13, long: 10 }, "lag", { none: "FAILS", "mineral wool": "OK", "pipe foam": "OK" }, { none: "nothing on it", "?": "an old towel | grey foam tube | wrapped in tape | buried in the ground" }],
  [
    "fin",
    { mat: "al", kind: "flat", thick: 2, tall: 25, wide: 100, count: 10, hot: 60, air: 25, need: 20, base: 100 },
    "blown",
    { still: "FAILS", wind: "OK", fan: "OK" },
    { "still?": "nothing moves the air | no moving air", "?": "a light breeze | sits in a closed box | the fan comes on when it's hot | moving car | draughty room | computer case" },
  ],
  [
    "exchanger",
    { hotIn: 80, hotFlow: 4, coldIn: 15, coldFlow: 8, area: 0.6, hotOf: "wort", coldOf: "water", hotWant: 35 },
    "kind",
    { parallel: "FAILS", cross: "OK", counter: "OK" },
    { "parallel?": "both flow the same way", "counter?": "in opposite directions", "cross?": "at right angles", "?": "a coil in a bucket | plate type | U shaped" },
  ],
  ["warmup", { kg: 20, from: 15, to: 60, watts: 2000, within: 30 }, "of", { water: "FAILS", ice: "OK", food: "OK", oil: "OK", aluminium: "OK", steel: "OK" }, { ice: "snow", "?": "bath water | an iron pan | a cat | tea | paint" }],
  ["fuel", { kwh: 20, damp: 18, share: 0.7, have: 4, hours: 5 }, "fuel", { wood: "FAILS", pellets: "FAILS", charcoal: "OK", propane: "OK" }, { "?": "old pallets | painted boards | driftwood | MDF scraps | newspaper | railway sleepers | bbq gas | decking offcuts" }],
  [
    "body",
    { people: 2, air: 12, leaks: 20 },
    "doing",
    { "walking fast": "FAILS", walking: "FAILS", "walking slowly": "FAILS", standing: "FAILS", sitting: "FAILS", sleeping: "OK" },
    { "sleeping?": "napping", "walking slowly?": "strolling", "?": "jogging | digging a hole | watching a film | playing chess | riding bikes | crying baby" },
  ],
  ["squeezegas", { from: 0, to: 0.8, litres: 1, stands: 70 }, "pace", { quick: "FAILS", pump: "OK", slow: "OK" }, { "quick?": "in one bang", "slow?": "over an hour | bit by bit", "pump?": "with a foot pump", "?": "normal | a few strokes" }],
  [
    "steam",
    { watts: 1000, from: 15, litres: 5, bar: 2 },
    "bought",
    { no: "FAILS", yes: "OK" },
    { no: "not yet", yes: "yes and it's certified", "no?": "I made it from a gas bottle", "?": "second hand | it was my grandad's | from a shop, but I drilled it | bought, certificate lost | going to buy one | a pressure cooker" },
  ],
  [
    "rust",
    { years: 30, thick: 1 },
    "place",
    { sea: "FAILS", seafront: "FAILS", coast: "FAILS", rain: "FAILS", damp: "FAILS", dry: "OK" },
    { coast: "by the pool", rain: "on a balcony in town", seafront: "on the promenade", damp: "in the loft", "?": "under the sink | in a sealed bag | unheated church | where the gritter goes | dry in summer, wet in winter | in a stable | behind the shower" },
  ],
  ["zinc", { place: "rain", years: 25 }, "coat", { plated: "FAILS", z275: "FAILS", dip: "OK" }, { plated: "cheap plating", dip: "dipped in molten zinc", "?": "shiny silver | same as a bucket | painted with zinc | whatever screws come with | a few microns | chromed" }],
  [
    "unlike",
    { one: "stainless", two: "aluminium", place: "coast", ratio: 5 },
    "apart",
    { no: "FAILS", yes: "OK" },
    { no: "there's a bit of grease between | bolted straight together | one of them is painted | rubber pads, but the bolts go through | clear lacquer, a bit worn", yes: "nylon washers under each head | electrical tape | kept apart by plastic sleeves" },
  ],
  ["paint", { place: "rain", years: 10, coats: 2, each: 65 }, "kind", { alkyd: "FAILS", epoxy: "OK", "zinc rich": "OK" }, { epoxy: "two pack epoxy", "?": "spray can | car paint | hammered finish | red oxide | whatever's in the shed | water based | nail varnish" }],
  ["finish", { use: "slide" }, "way", { sawn: "FAILS", printed: "FAILS", cast: "FAILS", turned: "FAILS", ground: "OK" }, { turned: "on a lathe", "sawn?": "cut with a hacksaw", "printed?": "off the 3D printer", "?": "filed by hand | water jet | hand sanded | bead blasted" }],
  [
    "welding",
    { metal: "mild steel", thick: 5, by: "me", amps: 200 },
    "holds",
    { "a life": "FAILS", "a load": "OK", "nothing much": "OK" },
    { "a life": "my daughter's swing | people stand on it | a car on a jack | it's a roll cage | a trailer hitch | a baby | me", "a load": "a gate", "nothing much?": "just for show", "?": "flower pots | a telly on the wall" },
  ],
  [
    "welding",
    { metal: "mild steel", thick: 5, holds: "a life", amps: 200 },
    "by",
    { me: "FAILS", "a firm": "OK" },
    {
      me: "my mate who's good at it | myself, with a new MIG | my brother in law | in my garage | at home in the shop | with my new welder",
      "a firm?": "a certified welder | the garage down the road",
      "me?": "I'll get it done | in the garage | a guy with a welder",
      "?": "a student | a robot | whoever is cheapest | the shop | somebody I know | maybe a firm | a firm, or me if it's too dear | my uncle, he's a professional welder",
    },
  ],
  ["preheat", { steel: "s355", thick: 30, warm: 20 }, "way", { stick: "FAILS", mig: "FAILS", "dry stick": "FAILS" }, { stick: "6013 rods", "stick?": "old rods", "?": "7018 left open for weeks | fresh from a sealed pack | with gas and wire | oxy acetylene | any" }],
  [
    "weldcheck",
    { size: 0.3, thick: 5, holds: "a load" },
    "looks",
    { crack: "FAILS", "didn't melt in": "FAILS", holes: "OK", groove: "OK", nothing: "OK" },
    { holes: "like bubbles", "crack?": "little holes and a crack", "?": "a hairline | a bit ugly | spatter all over | great | split along the middle | can't see anything wrong" },
  ],
  ["findfault", { mat: "al", thick: 6, find: 8 }, "fault", { "crack inside": "FAILS", "hole inside": "FAILS", crack: "OK" }, { "hole inside": "a bubble in the middle", "layers apart?": "layers coming apart", "?": "it sounds hollow | warped | damp patch | scratches" }],
  [
    "prove",
    { load: 40, mat: "al", stress: 50, perDay: 20, years: 1 },
    "look",
    { not: "FAILS", eyes: "FAILS", dye: "OK" },
    { "eyes?": "torch and magnifying glass", "dye?": "red dye and developer", "?": "a quick glance | never got round to it | xray | my mate had a look | I'll do it later | magnetic powder | dyed hair" },
  ],
  ["sure", { tried: 59, passed: 59 }, "holds", { "a life": "FAILS", "a load": "OK", "nothing much": "OK" }, { "a life": "kids climb on it | somebody hangs from it | a rope bridge", "nothing much": "ornaments", "?": "a bookshelf | my cat sits on it | nobody" }],
  ["trials", { settings: "speed: 40, 60; heat: 200, 215; infill: 20, 40", results: "31, 38, 33, 36" }, "want", { least: "OK", most: "OK" }, { most: "as strong as can be | the biggest number", least: "as low as possible" }],
  ["coupling", { torque: 4, rpm: 1500, off: 0.01, angle: 0.1, bore: 8 }, "load", { harsh: "OK", bumpy: "OK", smooth: "OK" }, { smooth: "even", "harsh?": "shock loads", "?": "it jolts | stone crusher | steady as a rock | knocks a lot | a fan | no jolts" }],
  ["coupling", { torque: 4, rpm: 1500, load: "bumpy", off: 0.05, angle: 0.3, bore: 11 }, "driver", { "one cylinder": "OK", engine: "OK", motor: "OK" }, { "one cylinder": "a lawnmower", "motor?": "brushless motor", "?": "strimmer engine | my car | windmill | drill | steam engine" }],
  ["icebox", { ice: 5, air: 25, area: 1, lagThick: 40, hours: 12 }, "lag", { bare: "FAILS", straw: "OK", cork: "OK", polystyrene: "OK", "foil board": "OK" }, { "?": "double walled, nothing in it | an old coat | packing peanuts | newspapers | plastic only | steel vacuum flask | white packing foam" }],
  ["windpower", { across: 1800, wind: 5, up: 8 }, "year", { no: "OK", yes: "OK" }, { "yes?": "average over the year | yearly mean", "no?": "only today", "?": "in a storm | from the weather site | it's what I measured once" }],
  ["heats", { kg: 2, from: 20, to: 75, watts: 500, share: 0.6, within: 60 }, "of", { ice: "OK", water: "OK", wax: "OK", lead: "OK", tin: "OK" }, { "?": "candle ends | drinks cans" }],
  ["boltgroup", { size: 5, count: 4, across: 60, up: 40, load: 300, arm: 150, mat: "petg", thick: 6 }, "smooth", { no: "OK", yes: "OK" }, { "?": "threads run right through the joint | plain shank where it slides | fully threaded screws | threaded all the way | it's a shoulder bolt" }],
  [
    "boltgroup",
    { size: 5, count: 4, across: 60, up: 40, load: 4000, arm: 150, mat: "steel", thick: 6 },
    "grade",
    { "4.6": "FAILS", "5.8": "FAILS", "8.8": "FAILS", "10.9": "FAILS", "12.9": "OK" },
    { "12.9?": "12.9 cap screws", "4.6?": "4.6 zinc", "8.8?": "class 8.8 plated", "?": "black cap screws | nylon bolts | the ones that came with it" },
  ],
  ["twistspring", { wire: 1.2, outside: 12, turns: 5, arm: 25, pin: 7, torque: 0.2 }, "mat", { stainless: "FAILS", hard: "FAILS", oil: "OK", music: "OK" }, { hard: "hard drawn wire", oil: "oil tempered", "?": "a clothes peg spring | bicycle spoke | fence wire | guitar string" }],
  ["drop", { mat: "petg", kg: 1.2, height: 1000, stiff: 250, per: 0.015, drops: 20, corner: 2 }, "where", { wall: "FAILS", elbow: "FAILS" }, { elbow: "the corner of the bracket | a bent bracket", wall: "an arm growing out of something wide", "?": "where the handle joins | halfway along" }],
  ["planetary", { sun: 18, ring: 54, planets: 3, rpm: 1500, torque: 0.5, drive: "sun" }, "hold", { ring: "OK", arm: "OK" }, { arm: "the carrier plate | planet carrier", ring: "the outer ring", "?": "the outside one | the middle gear | nothing is held" }],
  ["cam", { lift: 10, rise: 90, rpm: 300, kg: 0.2 }, "law", { parabola: "OK", harmonic: "OK", cycloid: "OK", smooth: "OK" }, { "modified sine?": "mod sine", "?": "straight line | like a heart | constant speed | as gentle as it gets" }],
  ["bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }, "both", { yes: "FAILS", no: "OK" }, { "yes?": "forwards and backwards | either way round", "no?": "it never turns back", "?": "only ever clockwise | one way only | it rolls back sometimes" }],
  ["bandbrake", { across: 200, wrap: 270, want: 20, pull: 150, wide: 30 }, "oil", { yes: "FAILS", no: "OK" }, { "no?": "sealed and dry", "yes?": "slightly oily", "?": "spotless | chain oil drips on it | wiped now and then" }],
  ["stopping", { kg: 5, across: 250, rpm: 3000, torque: 2, metal: 0.4, within: 10 }, "ring", { yes: "FAILS", no: "OK" }, { "yes?": "it's a hoop", "?": "like a bicycle wheel | a solid disc | most of it is in the rim | evenly spread | a flywheel" }],
  ["chain", { kind: "25", small: 17, big: 51, centres: 300, torque: 6, rpm: 600 }, "load", { harsh: "FAILS", bumpy: "FAILS", smooth: "OK" }, { bumpy: "light shocks", "bumpy?": "a few bumps", "smooth?": "evenly loaded", "?": "starts with a jerk | runs without a hitch | jolting" }],
  ["whichdrive", { torque: 0.4, rpm: 600, ratio: 3, apart: 120 }, "stay", { yes: "FAILS", no: "OK" }, { "yes?": "it holds a load up with the motor off | mustn't drop when the power goes", "no?": "it can roll back", "?": "it may drift a bit | who cares" }],
  ["whichdrive", { torque: 0.4, rpm: 600, ratio: 3, apart: 120 }, "quiet", { yes: "OK", no: "OK" }, { "yes?": "it's for a bedroom | as quiet as you can | I'd like it quiet", "no?": "noise doesn't matter", "?": "in a factory" }],
  ["hammer", { bore: 20, wall: 1, long: 15, flow: 15, shuts: 0.05, bar: 3, rated: 10 }, "of", { steel: "FAILS", copper: "FAILS", plastic: "OK", hose: "OK" }, { hose: "rubber hose", "?": "speedfit | blue alkathene | chrome tube | aluminium pipe | lead | half copper, half plastic | PEX-AL-PEX" }],
  ["drain", { across: 580, deep: 0.8, hole: 13, within: 20 }, "kind", { sharp: "FAILS", tube: "OK", rounded: "OK" }, { "sharp?": "just drilled", "?": "a hole with a burr on it | a barrel tap | cut with a hole saw | a hose barb | punched with a nail | edges smoothed with sandpaper | a funnel" }],
  ["jet", { bar: 2, hole: 6, high: 1, angle: 35, reach: 16.2 }, "kind", { sharp: "OK", tube: "FAILS", rounded: "OK" }, { "?": "a garden sprayer | a thumb over the hose | hole in the side of a pipe | straight bit of pipe | trumpet shaped | needle" }],
  ["airhole", { bar: 6, hole: 1.5, gives: 125 }, "kind", { rounded: "FAILS", tube: "OK", sharp: "OK" }, { sharp: "a drilled hole", "?": "a split hose | a leaky joint | blow gun | pin prick | long thin tube" }],
  ["skinlayer", { speed: 15, long: 0.3, wide: 1.2, sides: 2, stands: 4 }, "trip", { yes: "FAILS", no: "OK" }, { "yes?": "blunt nose", "?": "the front edge is taped | sharp as a knife | smooth and round | sanded rough | dead flies on it" }],
  ["heatpump", { cold: 4, hot: 25, watts: 40, may: 12 }, "kind", { fridge: "FAILS", "air heat pump": "OK", "ground heat pump": "OK", freezer: "FAILS" }, { freezer: "chest freezer", "?": "a wine cooler | window unit | borehole | from the river" }],
  ["boil", { height: 0, bar: 2, reach: 115 }, "bought", { no: "FAILS", yes: "OK" }, { yes: "yes with papers", "?": "came with the house | built from a beer keg | CE marked | tested by me | off the internet | my own design" }],
  ["stirling", { hot: 350, cold: 40, cc: 30, rpm: 400, need: 0.3, bar: 5 }, "bought", { no: "FAILS", yes: "OK" }, { no: "home made", "?": "a kit | from a museum | partly bought | I'm making it | bought, but I raised the pressure" }],
  ["squeezegas", { from: 0, to: 6, litres: 1, stands: 200 }, "bought", { no: "FAILS", yes: "FAILS" }, { "?": "an old fire extinguisher | soda bottle | plastic pipe | bought for paintball | no idea | sort of" }],
  ["squeezegas", { from: 0, to: 3, litres: 1, stands: 220, bought: true }, "gas", { argon: "FAILS", helium: "FAILS", air: "OK", nitrogen: "OK", "carbon dioxide": "OK" }, { air: "ordinary air", "?": "breath | the fizzy stuff | welding gas | party balloon gas" }],
  ["pistonengine", { cc: 196, rpm: 3600, need: 3500 }, "fuel", { petrol: "OK", diesel: "FAILS" }, { "petrol?": "super unleaded", "?": "E85 | veg oil | petrol or diesel" }],
  ["batch", { sizes: "20.02, 19.97, 20.05, 20.01, 19.96, 20.03, 19.99, 20.04, 19.98, 20.00, 20.06, 19.95", low: 19.8, high: 20.2 }, "sort", { no: "OK", yes: "OK" }, { "?": "I'll check every single one | only the first few | spot checks | when I have time | all measured" }],
  ["sendaway", { wide: 50, tall: 50, wall: 3, shape: "box", hole: 14 }, "coat", { zinc: "FAILS", rubber: "OK" }, { "zinc?": "hot dip galvanizing", "?": "powder coating | anodising | shiny | black oxide" }],
  ["sendaway", { coat: "zinc", wide: 50, tall: 50, wall: 3, hole: 26 }, "shape", { tube: "OK", box: "FAILS" }, { tube: "round pipe", "box?": "square hollow section", "?": "angle iron | a frame of square tube | a sheet" }],
  ["quietbox", { t: 18, size: [500, 500, 400], lined: 50, holes: 20, want: 24 }, "mat", { ply: "FAILS", chipboard: "FAILS", mdf: "FAILS", glass: "FAILS", brick: "FAILS", steel: "FAILS" }, { chipboard: "chipboard", glass: "glass", brick: "bricks", "?": "egg boxes | an old wardrobe | blankets | plasterboard" }],
  ["gear", { module: 1.5, teeth: 20, width: 12, torque: 0.6, rpm: 120, mate: 60 }, "mat", { pom: "FAILS", pla: "FAILS", placf: "FAILS", nylon: "FAILS", brass: "OK", steel: "OK" }, { brass: "brass", pom: "Delrin", placf: "PLA with carbon", "?": "whatever my printer uses | hardwood | metal | tough resin" }],
  ["key", { d: 12, torque: 10, long: 20 }, "hub", { pla: "FAILS", al: "OK", steel: "OK" }, { "al?": "aluminium alloy", "?": "a plastic pulley | cast iron wheel | printed | the same as the shaft | pot metal" }],
  ["pressfit", { d: 22, outside: 34, long: 7, bite: 0.05, mat: "petg", push: 30 }, "shaft", { al: "OK", copper: "OK", steel: "OK" }, { steel: "mild steel bar", copper: "copper pipe", "?": "bearing ring | a wooden dowel | chromed | hollow" }],
  ["worm", { teeth: 40, mod: 1, d: 22, rpm: 1500, torque: 0.2, want: 1.5 }, "hold", { yes: "OK", no: "OK" }, { "yes?": "must not run back", "no?": "it can spin freely", "?": "it lifts a bed | there's a brake as well | only if it's easy | ideally" }],
  ["shaking", { reading: 0.3, rpm: 1500 }, "unit", { "m/s": "FAILS", g: "FAILS", "m/s2": "FAILS", "mm/s": "OK" }, { "mm/s?": "millimetres a second", "m/s?": "metres per second", "?": "inches per second | microns | percent | whatever my phone shows | g rms" }],
  ["life", { mat: "pla", history: [0, 1, 0, 1, 0, 2, 0, 1, 0], dt: 0.01, per: 1, hours: 1, years: 1 }, "way", { across: "FAILS", along: "OK" }, { "across?": "across the lines", "along?": "same way as the lines", "?": "printed upright, pulled upwards | sideways | layers peel" }],
  ["mounts", { kg: 8, rpm: 2800, feet: 4, stiff: 25, out: 40 }, "damping", { "0.01": "OK", "0.05": "OK", "0.1": "OK" }, { "?": "rubber | a lot | springs | medium" }],
];

describe("a phrase never comes out kinder than it's meant", () => {
  const given = (base: Given, k: string, w: string): Given => ({ ...base, [k]: w });
  const read = (id: string, g: Given): string => {
    try {
      return numbers(id, g);
    } catch {
      return "asked";
    }
  };
  it.each([...REPORTED, ...OWN])("%s %o, by its %s", (id, base, k, words, phrases) => {
    const comes = Object.fromEntries(Object.keys(words).map((w) => [w, numbers(id, given(base, k, w))]));
    // What fails here never comes to hold. What holds may fail one day, if the sum comes to count more.
    for (const [w, v] of Object.entries(words)) if (v === "FAILS") expect(verdict(id, given(base, k, w)), w).not.toBe("OK");
    expect(new Set(Object.values(comes)).size).toBeGreaterThan(1);
    for (const [means, all] of Object.entries(phrases))
      for (const phrase of all.split(" | ")) {
        const is = read(id, given(base, k, phrase));
        const word = means.replace(/\?$/, "");
        if (means === "?") expect(is, phrase).toBe("asked");
        else if (means === word) expect(is, phrase).toBe(comes[word]);
        else expect([comes[word], "asked"], phrase).toContain(is);
      }
  });
  it("300 of my own and more, over 60 sums and more, and none of them from the report", () => {
    const list = (rows: readonly Row[]) => rows.flatMap(([id, , k, , phrases]) => Object.values(phrases).flatMap((all) => all.split(" | ").map((p) => `${id}.${k}.${p.toLowerCase()}`)));
    const own = list(OWN);
    expect(own.length).toBeGreaterThan(300);
    expect(new Set(own).size).toBe(own.length);
    expect(new Set(OWN.map(([id]) => id)).size).toBeGreaterThan(60);
    expect(own.filter((p) => new Set(list(REPORTED)).has(p))).toEqual([]);
  });
  it("in most of them the harder word fails where the easier one holds, so a phrase read the kind way would show", () => {
    const both = (rows: readonly Row[]) => rows.filter(([id, base, k, words]) => new Set(Object.keys(words).map((w) => verdict(id, given(base, k, w)))).size > 1).length;
    expect(both(OWN)).toBeGreaterThan(75);
    expect(both(REPORTED)).toBeGreaterThan(35);
  });
});

/** What turns a word round, sets it against another or leaves it open. The kinder word comes first, then the harder one. */
const ROUND: readonly ((kind: string, hard: string) => string)[] = [
  (e) => `not ${e}`,
  (e) => `isn't ${e}`,
  (e) => `anything but ${e}`,
  (e) => `used to be ${e}`,
  (e) => `supposed to be ${e}`,
  (e) => `${e}?`,
  (e) => `kind of ${e}`,
  (e) => `maybe ${e}`,
  (e) => `${e}-ish`,
  (e) => `${e}, unlikely`,
  (e, h) => `${e} or ${h}`,
  (e, h) => `${h} or ${e}`,
  (e, h) => `${e}/${h}`,
  (e, h) => `${h} (${e})`,
  (e, h) => `${h}, not ${e}`,
  (e, h) => `${h} instead of ${e}`,
  (e, h) => `${h} rather than ${e}`,
  (e, h) => `between ${e} and ${h}`,
  (e, h) => `${e} once, now ${h}`,
];
/** A load is the least that "maybe a load" can be, and a crack that somebody only suspects is the one to look for. */
const STILL: Readonly<Record<string, RegExp>> = { holds: /^maybe |-ish$/, fault: /^(?:maybe|kind of) |(?:\?|-ish)$/ };

describe("a word turned round", () => {
  const seen = (id: string, base: Given, k: string, w: string) => verdict(id, { ...base, [k]: w });
  const rows = [...REPORTED, ...OWN].map(([id, base, k, words]) => {
    const list = Object.keys(words);
    const come = (v: string) => list.filter((w) => seen(id, base, k, w) === v).slice(0, 2);
    return [id, k, base, come("OK"), come("FAILS")] as const;
  });
  it.each(rows.filter(([, , , easy, hard]) => easy.length && hard.length))("%s: %s doesn't pass for the kinder word", (id, k, base, easy, hard) => {
    const odd: string[] = [];
    for (const e of easy)
      for (const h of hard)
        for (const f of ROUND) {
          const said = f(e, h);
          if (seen(id, base, k, said) === "OK" && !STILL[k]?.test(said)) odd.push(said);
        }
    expect(odd).toEqual([]);
  });
  // Each phrase beside what it comes to. "asks" is right where nobody can tell which it is.
  const LIFE = { metal: "mild steel", thick: 3, joint: "corner", long: 600, amps: 120, holds: "a life" };
  const LOOK = { size: 0.3, thick: 5 };
  const DISC = { outer: 120, inner: 80, press: 500, want: 9 };
  const PUSHED = { wire: 1, outside: 10, coils: 10, free: 60, load: 15 };
  it.each<[id: string, base: Given, k: string, phrases: Readonly<Record<string, string>>]>([
    ["welding", LIFE, "by", { OK: "a firm | it was a firm | a firm near me | the welding shop", FAILS: "me | not a firm | never a firm | hardly a firm | without a firm", asks: "anything but a firm | used to be a firm | a firm, now me | a firm with me watching | could be a firm | a firm?" }],
    ["welding", { ...LIFE, holds: "a load" }, "metal", { OK: "mild steel | galvanised mild steel | mild steel, galvanised | zinc plated steel", FAILS: "chromed steel | cast iron | aluminium", asks: "steel to aluminium | aluminium/stainless | stainless to mild steel | copper to steel | steel (maybe cast iron)" }],
    [
      "weldcheck",
      LOOK,
      "looks",
      {
        OK: "a groove along the edge | more than one hole | holes less than 1 mm across | no cracks | nothing at all",
        FAILS: "a crack | didn't melt in | no penetration",
        asks: "maybe a groove | groove? | groove? no | no groove | nothing? | used to be a crack | a small groove, no crack | holes, no cracks",
      },
    ],
    ["weldcheck", { ...LOOK, looks: "groove" }, "holds", { OK: "used to hold up a shelf | a load", FAILS: "a person | supposed to hold a person | maybe a person | my kids", asks: "not a person" }],
    ["spring", PUSHED, "guided", { OK: "yes | yes, on a rod", FAILS: "no | no (not really) | n/a | -", asks: "yes-ish | yes, unlikely | yes, but it's missing | yes? | kind of | sort of | no (yes)" }],
    ["clutch", DISC, "oil", { OK: "no | no (no) | no oil at all", FAILS: "yes | yes, a little", asks: "no (yes) | no with yes | no? | hardly" }],
    ["clutch", DISC, "lining", { OK: "wood | leather | pad", FAILS: "iron | cast iron", asks: "wood/iron | iron (leather) | iron with a leather face | cork on iron | leather faced iron" }],
    ["gasket", { inside: 80, outside: 100, bar: 1, bolts: 8, size: 5 }, "kind", { OK: "rubber | fibre", FAILS: "steel", asks: "rubber/steel | rubber on steel | fibre/steel | steel core fibre | rubber coated steel" }],
    ["warmup", { kg: 20, from: 15, to: 60, watts: 2000, within: 30 }, "of", { OK: "oil | food", FAILS: "water", asks: "oil/water | oil and water | food/water | food in water | water (ice)" }],
    // Dipping leaves 55 µm on 3 mm steel by ISO 1461, and plating 5. Rain takes up to 2.1 µm a year by ISO 9223, so 25 years take 52.5.
    ["zinc", { place: "rain", years: 25, thick: 3 }, "coat", { OK: "dip | hot dip galvanised", FAILS: "plated | electro galvanised | Z275 sheet", asks: "dip or plated | plated instead of dip | dip (plated) | electro galvanised, not dipped | maybe dipped | hot dipped later | Z275 or dipped" }],
    // 0.3 mm/s is as smooth as new, and 0.3 m/s is a thousand times that.
    ["shaking", { reading: 0.3, rpm: 1500 }, "unit", { OK: "mm/s | mm per second", FAILS: "m/s | m/s² | g", asks: "m/s (mm/s) | m/s or mm/s | mm/s?" }],
    ["rubber", { rubber: "epdm" }, "touches", { OK: "water | boiling water", FAILS: "petrol | engine oil", asks: "anything but water | used to be water | maybe water | water rather than petrol" }],
    ["unlike", { two: "brass", place: "rain" }, "one", { OK: "zinc plated steel | copper", FAILS: "aluminium", asks: "steel/copper | copper plated steel or aluminium" }],
  ])("%s %o: %s", (id, base, k, phrases) => {
    for (const [want, all] of Object.entries(phrases)) for (const phrase of all.split(" | ")) expect(seen(id, base, k, phrase), phrase).toBe(want);
  });
  it("a blank is nothing said, however it's written, so the answer still says what it took", () => {
    const said = (v: unknown) => sum("clutch", { ...DISC, oil: v }).says;
    expect(said(undefined)).toMatch(/That's dry\. With oil or grease on it \(oil: yes\)/);
    for (const v of ["", " ", "n/a", "N/A", "-", "not applicable", null]) expect(said(v), String(v)).toBe(said(undefined));
    expect(asks(() => sum("clutch", { ...DISC, outer: "n/a" }))).toMatch(/also needs outer/);
  });
});
