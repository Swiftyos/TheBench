import { describe, expect, it } from "vitest";
import { sum, SUMS } from "../src/bench/lab/book";
import { crack } from "../src/bench/lab/life";
import * as said from "../src/bench/lab/said";
import { EVERY, isPrint, named, STUFF } from "../src/bench/lab/stuffs";
import { MAINS } from "../src/bench/materials/main";

// People and AI models don't use the Bench's own words. A sum that guesses at a word it doesn't know gives an answer with no sign that anything's wrong, and that's how something unsafe gets called safe.
const run = (id: string, i: object) => sum(id, i as Record<string, unknown>), no = (id: string, i: object): string => { try { return `it took it: ${run(id, i).says}`; } catch (e) { return (e as Error).message; } };
const arm = { mat: "steel", shape: "bar", wide: 20, tall: 20, length: 600, load: 400 }, /* A box, an I-beam and a tee have to say how tall they are. Left out, it used to count as the width, and an 18 mm shelf 200 wide came out as a solid block. */ leg = { mat: "steel", wide: 20, tall: 20, wall: 1.5, length: 1000, load: 1000 };
const LISTS = Object.entries(said).filter((x): x is [string, Record<string, string>] => typeof x[1] === "object" && x[0] === x[0].toUpperCase());

describe("a word a sum doesn't know", () => {
  it("is asked about, whichever input of whichever sum it's in", () => {
    // These three carry on, but only as the worse case: the load never lets up, the metals touch, and there's no welder.
    const careful: Record<string, unknown> = { "plate.steady": true, "unlike.apart": "no" }; let asked = 0;
    for (const m of SUMS) for (const k of Object.keys({ ...m.needs, ...m.may })) for (const v of ["blorp", "a blorp one", "?", "12 blorps"]) {
      const what = `${m.id}.${k} = ${v}`; asked++; let r; try { r = run(m.id, { ...m.usual, [k]: v }); } catch (e) { expect(e, what).not.toBeInstanceOf(TypeError); expect(e, what).not.toBeInstanceOf(RangeError); expect((e as Error).message, what).not.toMatch(/undefined|NaN|\[object|not a function|reading '/); continue; }
      if (what.startsWith("welding.kit")) expect(r.ok, what).toBe(false); else if (`${m.id}.${k}` in careful) expect(r.says, what).toBe(run(m.id, { ...m.usual, [k]: careful[`${m.id}.${k}`] }).says);
      else if (/^(units\.to|worth\.money) = \?$/.test(what)) expect(r.ok).toBe(true); /* What was measured may be in anything. */ else if (what === "trials.want = 12 blorps") expect(r.says).toBe(run(m.id, { ...m.usual, [k]: 12 }).says); else throw new Error(`${what} is taken as it is: ${r.says}`);
    }
    expect(asked).toBeGreaterThan(2500);
  });
  it("gets told what the input takes", () => {
    expect(no("beam", { ...arm, how: "wobbly" })).toBe("beam, shelf or arm: how can't be wobbly. It's arm (held at one end), shelf (resting on both), fixed (clamped at both) or prop (one of each)");
    expect(no("beam", { ...arm, how: "arm", shape: "channel" })).toMatch(/^beam, shelf or arm: shape can't be channel\. It's bar, rod, tube, box/); expect(no("belt", { kind: "V-belt", width: 6, small: 20, big: 60, centres: 120, torque: 0.12, rpm: 300 })).toMatch(/kind can't be V-belt\. It's flat, gt2-2/);
    expect(no("bolt", { size: "M5", mat: "petg", grip: 12, pull: 150, grade: "grade 8" })).toMatch(/grade can't be grade 8\. It's 4\.6, 5\.8, 8\.8/); // An American grade 8 isn't a class 8.8.
    for (const how of ["clamped", "fixed", "built in", "both"]) expect(no("beam", { ...arm, how }), how).toMatch(how === "fixed" ? /^it took it/ : /how can't be/);
  });
  it("comes out the same as the plain word when it's another name for it", () => {
    for (const how of ["cantilever", "Cantilever", "Arm", "held at one end", "fixed at one end", "a cantilever beam"]) expect(run("beam", { ...arm, how }).says, how).toBe(run("beam", { ...arm, how: "arm" }).says);
    for (const shape of ["pipe", "round tube", "Tube", "a pipe"]) expect(run("column", { ...leg, shape }).says, shape).toBe(run("column", { ...leg, shape: "tube" }).says); for (const shape of ["square tube", "Box section", "SHS"]) expect(run("column", { ...leg, shape }).says, shape).toBe(run("column", { ...leg, shape: "box" }).says);
    const loop = { width: 6, small: 20, big: 60, centres: 120, torque: 0.12, rpm: 300 }; for (const kind of ["GT2", "2GT", "gt2 belt"]) expect(run("belt", { ...loop, kind }).says, kind).toBe(run("belt", { ...loop, kind: "gt2-2" }).says); expect(run("belt", { ...loop, kind: "gt2" }).says).not.toBe(run("belt", { ...loop, kind: "flat" }).says);
  });
  it("stands in one place only in every list, and means what it's listed under", () => {
    for (const [name, list] of LISTS) { const seen = new Map<string, string>(); for (const [key, words] of Object.entries(list)) { expect(said.known(list, key), `${name}: ${key}`).toBe(key); for (const w of words.split("|")) { expect(seen.get(w) ?? key, `${name}: ${w}`).toBe(key); seen.set(w, key); expect(said.known(list, w), `${name}: ${w}`).toBe(key); } } }
    expect(LISTS.map(([n]) => n)).toContain("HELD"); expect(LISTS.length).toBeGreaterThan(17);
  });
});

describe("yes, no and numbers", () => {
  it("reads yes and no however they're said, and asks when it's neither", () => {
    for (const v of [true, 1, "yes", "Y", "true", "1", "yes, a bought one"]) expect(said.yesNo(v), String(v)).toBe(true); for (const v of [false, 0, "no", "N", "none", "false", "0", "not in the rain"]) expect(said.yesNo(v), String(v)).toBe(false);
    for (const v of ["maybe", "not sure", "no idea", "not known", "1/2", "0.5", "10", [[1]], {}, "blorp"]) expect(said.yesNo(v), JSON.stringify(v)).toBeUndefined();
  });
  it("takes a number with a unit that fits what's asked for, and no other", () => {
    const plain = run("beam", { ...arm, how: "arm" }).says; expect(run("beam", { ...arm, how: "arm", wide: "20 mm", tall: "20mm", length: "600 mm", load: "400 N" }).says).toBe(plain); expect(run("beam", { ...arm, how: "arm", load: "400 newtons" }).says).toBe(plain);
    // These were all sent back once, because a number was only read with the unit it's asked for in. They're the same 600 mm and 400 N, or worse, and they're read as that now.
    for (const [k, v] of [["length", "60 cm"], ["length", "0.6 m"], ["load", "0.4 kN"]]) expect(run("beam", { ...arm, how: "arm", [k]: v }).says, `${k} ${v}`).toBe(plain);
    expect(run("beam", { ...arm, how: "arm", length: "2 ft" }).says).toBe(run("beam", { ...arm, how: "arm", length: 609.6 }).says); expect(run("beam", { ...arm, how: "arm", load: "1,000" }).says).toBe(run("beam", { ...arm, how: "arm", load: 1000 }).says); expect(run("beam", { ...arm, how: "arm", load: "40 kg" }).says).toBe(`${run("beam", { ...arm, how: "arm", load: 392.4 }).says} 40 kg pulls down with 392 N.`);
    for (const [k, v] of [["load", "40 mm"], ["length", "60 N"], ["length", "0.6 kg"], ["length", "2 rods"], ["load", "0.4 bar"], ["load", "1,00"]]) expect(no("beam", { ...arm, how: "arm", [k]: v }), `${k} ${v}`).toMatch(new RegExp(`${k} can't be ${v}`));
  });
  it("reads how full a print is as a share or as per cent", () => { const b = { mat: "pla", shape: "bar", wide: 20, tall: 20, how: "arm", length: 100, load: 5, skin: 1.2 }; expect(run("beam", { ...b, fill: 20 }).says).toBe(run("beam", { ...b, fill: 0.2 }).says); for (const fill of [120, -1]) expect(no("beam", { ...b, fill }), String(fill)).toMatch(/fill can't be/); });
  // Pushed both ways, so that tiring decides. One way, 150 MPa is over the 144 this aluminium may have (240 / 1.67), however sure you want to be.
  it("reads how sure to be as a share or as per cent", () => { const f = { mat: "al", top: 100, low: -100, perDay: 20000, years: 5 }; expect(run("fatigue", { ...f, sure: 0.99 }).margin).toBe(run("fatigue", { ...f, sure: 99 }).margin); expect(run("fatigue", { ...f, sure: 99.9 }).margin).toBeLessThan(run("fatigue", { ...f, sure: 90 }).margin); for (const sure of [100, 0.2, 20]) expect(no("fatigue", { ...f, sure }), String(sure)).toMatch(/sure can't be/); });
});

describe("a bar", () => {
  // An arm of 20 x 20 steel, 600 long, with 400 N on its end. I = 20^4/12 = 13,333 mm4. It bends PL^3/3EI = 400 x 600^3 / (3 x 210,000 x 13,333) = 10.29 mm, and an arm may bend a hundredth of its length, 6 mm: 0.58 of what it needs. The stress is 400 x 600 / (20^3/6) = 180 MPa where 141 is allowed.
  it("held at one end isn't one held at both", () => { const r = run("beam", { ...arm, how: "cantilever" }); expect(r.ok).toBe(false); expect(r.margin).toBeCloseTo(0.57, 1); });
  // A tube 20 across with a 1.5 mm wall and 1 m long: I = pi/64 (20^4 - 17^4) = 3,754 mm4, and pi^2 EI/L^2 = 7,780 N. A solid 20 mm square bar would hold 27,635.
  it("that's a pipe is hollow", () => { expect(run("column", { ...leg, shape: "pipe" }).says).toMatch(/bow out at 7,780 N/); expect((Math.PI ** 2 * 210000 * (Math.PI / 64) * (20 ** 4 - 17 ** 4)) / 1e6).toBeCloseTo(7780, -1); });
  it("is hollow when it has a wall, whatever it's called, and asks for the wall of a tube", () => {
    expect(run("column", { ...leg, shape: "rod" }).says).toBe(run("column", { ...leg, shape: "tube" }).says); expect(run("column", { ...leg, shape: "bar" }).says).toBe(run("column", { ...leg, shape: "box" }).says);
    const { wall: _, ...solid } = leg; for (const shape of ["tube", "box", "ibeam", "tee"]) { expect(no("column", { ...solid, shape }), shape).toMatch(/also needs wall \(mm of metal/); expect(no("beam", { ...arm, how: "arm", shape }), shape).toMatch(/also needs wall \(mm of metal/); }
  });
});

describe("a crack in a narrow part", () => {
  // Steel swung by 100 MPa with a 1 mm crack in its edge. Loads until it goes, added up in 200,000 steps outside the Bench with the other of Tada's two formulas, sqrt(2/(pi x) tan(pi x/2)) (0.752 + 2.02x + 0.37(1 - sin(pi x/2))^3) / cos(pi x/2).
  it("goes far sooner than one in a wide part", () => { const lasts = (wide?: number) => crack({ mat: "steel", swing: 100, start: 1, perDay: 100, wide }).n.cycles; for (const [wide, loads] of [[10, 339896], [20, 545151], [1000, 1066409]]) { expect(lasts(wide) / loads, `${wide} mm`).toBeGreaterThan(0.96); expect(lasts(wide) / loads, `${wide} mm`).toBeLessThan(1.01); } expect(lasts(10)).toBeLessThan(0.35 * lasts()); });
  it("says so when nobody said how wide the part is", () => { const c = { mat: "steel", swing: 100, start: 1, perDay: 100, years: 5 }; expect(run("crack", c).limits).toMatch(/far wider than the crack.*say how wide it is/); expect(run("crack", { ...c, wide: 20 }).limits).not.toMatch(/say how wide/); expect(no("crack", { ...c, wide: 1 })).toMatch(/goes right across/); });
  it("takes a long scratch for an edge crack, not a round pit", () => { const c = { mat: "steel", swing: 100, start: 1, perDay: 100, wide: 20 }; expect(run("crack", { ...c, at: "scratch" }).margin).toBe(run("crack", { ...c, at: "edge" }).margin); expect(run("crack", { ...c, at: "edge" }).margin).toBeLessThan(run("crack", { ...c, at: "surface" }).margin); });
});

describe("a material", () => {
  const is = (mat: string) => { const r = run("beam", { ...arm, how: "arm", length: 100, load: 5, mat }); return r.sums![0][1].replace(/^.* bar of (.*), [\d,]+ mm.*$/, "$1"); };
  it("is found by the names people use for it, and never by a part of another", () => {
    for (const [mat, id] of Object.entries({ pp: "pp", polypropylene: "pp", "stainless steel": "stainless", perspex: "acrylic", aluminum: "al", "Aluminium 6063": "extrusion", "6082-T6": "al", plywood: "ply", wood: "pine", poplar: "tulipwood", delrin: "pom", "nylon 6": "pa6bar", pa: "pa", abs: "abs", G10: "fr4", "copper pipe": "coppertube", "carbon fibre tube": "carbontube", mdf: "mdf", OSB: "osb", beech: "beech" })) expect(is(mat).toLowerCase(), mat).toBe(named(id as never).toLowerCase());
    expect(run("beam", { ...arm, how: "arm", mat: "pp" }).ok).toBe(false);
    for (const mat of ["pe", "Fe", "lead", "cast iron", "plastic", "metal", "tube", "sheet", "print", "plate", "fibreglass", "hardwood", "unobtainium", "a", "?"]) expect(no("beam", { ...arm, how: "arm", mat }), mat).toMatch(/^I (?:don't know|can't work with) /);
  });
  it("has one meaning for every other name, and each is really in the library", () => { const seen = new Map<string, string>(); for (const [id, names] of Object.entries(said.ALIKE)) { expect(EVERY as string[], id).toContain(id); for (const n of names.split("|")) { expect(seen.get(n) ?? id, n).toBe(id); seen.set(n, id); if (n in MAINS) expect(n, `${n} has a row of its own`).toBe(id); } } });
  it("says which sort it went by when the name covers a weaker one too", () => { expect(run("beam", { ...arm, how: "arm", mat: "aluminium" }).limits).toMatch(/^This is for aluminium 6082-T6\..*say extrusion\./); expect(run("beam", { ...arm, how: "arm", mat: "al" }).limits).not.toMatch(/This is for/); expect(run("beam", { ...arm, how: "arm", mat: "plywood" }).limits).toMatch(/say softply/); });
  it("from the whole library gives an answer or a plain reason", () => {
    let can = 0; for (const mat of Object.keys(MAINS)) { const s = no("beam", { ...arm, how: "arm", length: 100, load: 5, mat }); if (!/^it took it/.test(s)) expect(s, mat).toMatch(/^Nobody prints a/); else { can++; expect(s, mat).not.toMatch(/undefined|NaN|Infinity/); } } expect(can).toBeGreaterThan(130);
    expect(Object.keys(STUFF).length).toBeLessThan(EVERY.length); expect(new Set(EVERY).size).toBe(EVERY.length); for (const id of Object.keys(MAINS)) expect(EVERY as string[]).toContain(id);
  });
  it("that's printed comes apart sooner between its layers, and a board through its thickness", () => {
    for (const mat of EVERY.filter(isPrint)) { let along; try { along = run("fatigue", { mat, top: 3, perDay: 10, years: 1, way: "along" }); } catch { continue; } expect(run("fatigue", { mat, top: 3, perDay: 10, years: 1, way: "across" }).margin, mat).toBeLessThan(along.margin); }
    for (const mat of ["osb", "chipboard", "mdf", "hardboard"]) expect(run("beam", { ...arm, how: "arm", mat, length: 100, load: 5, way: "across" }).margin, mat).toBeLessThan(0.2 * run("beam", { ...arm, how: "arm", mat, length: 100, load: 5 }).margin);
  });
});

it("offers a change that's just enough, however little is missing", () => {
  // 20 x 20 of steel, 600 long, is as strong as an arm needs to be at 228 N. At 230 N it's a hundredth short, and the next size up cures that.
  const short = run("beam", { ...arm, how: "arm", load: 230 }); expect(short.ok).toBe(false); expect(short.margin).toBeGreaterThan(0.97); expect(short.fixes!.length).toBeGreaterThan(0); expect(short.fixes![0].margin).toBeGreaterThanOrEqual(1);
});
