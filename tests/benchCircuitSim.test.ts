// The circuit simulator against sums done by hand, worked examples from a textbook, data sheets, and ngspice's answers to the same circuits. Then boards wired wrong on purpose. Set CIRCUIT_TABLE to a path to have the comparison written out.
import { writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { circuit } from "../src/bench/circuit";
import { PARTS } from "../src/bench/catalogue";
import { STARTERS } from "../src/bench/design";
import { boardOf, checkBoard, CIRCUIT_METHODS, ledResistor, mend, nextUp, ohmsIn, packIn, STRANGERS, strangers, type Comp, type Options } from "../src/bench/lab/board";
import * as S from "../src/bench/lab/spice";
const { resistor: R, capacitor: C, inductor: L, volts: V, diode: D, steady, run, respond } = S;
const HAND = "by hand", BOOK = "Sedra and Smith, Microelectronic Circuits, example ", NG = "ngspice 45.2, same circuit";
/** What it should be, what we get, and how many per cent apart they may be. */
type Row = [check: string, want: number, got: number, allow: number, why?: string];
const table: Record<string, unknown>[] = [];
const held = (source: string, ...rows: Row[]) => { for (const [check, want, got, allow, why] of rows) { const off = want ? (got / want - 1) * 100 : got * 100; table.push({ source, check, want, got: Number(got.toPrecision(6)), off: Number(off.toPrecision(3)), allow, why }); expect(Math.abs(off), `${check}: wanted ${want}, got ${got}, ${off.toFixed(3)}% off`).toBeLessThanOrEqual(allow); } };
const took = (what: string, r: S.Run) => { const e = r.energy(); table.push({ source: "energy", check: what, steps: r.steps, ms: Number(r.ms.toFixed(1)), off: e.off }); return Math.abs(e.off); };
afterAll(() => { if (process.env.CIRCUIT_TABLE) writeFileSync(process.env.CIRCUIT_TABLE, JSON.stringify(table, null, 1)); });
const on: S.Wave = { pulse: [0, 1, 0, 1e-9, 1e-9, 1] };

describe("plain parts", () => {
  it("divides volts, load and all", () => { const s = steady([V("V", "a", "0", 10), R("R1", "a", "b", 1000), R("R2", "b", "0", 1000), R("RL", "b", "0", 1000)]); held(HAND, ["10 V through 1k, into 1k with 1k across it", 10 / 3, s.v("b"), 1e-6], ["amps from the source", 10 / 1500, -s.i("V"), 1e-6]); });
  it("charges a capacitor and a coil", () => {
    const c = run([V("V", "a", "0", on), R("R", "a", "b", 1000), C("C", "b", "0", 1e-6)], { until: 5e-3 }), l = run([V("V", "a", "0", on), R("R", "a", "b", 10), L("L", "b", "0", 0.01)], { until: 5e-3 });
    for (const k of [0.5, 1, 2, 3]) held(HAND, [`capacitor after ${k} time constants`, 1 - Math.exp(-k), c.pick(c.v("b"), k * 1e-3), 0.05], [`coil after ${k}`, 0.1 * (1 - Math.exp(-k)), l.pick(l.i("L"), k * 1e-3), 0.05]);
    held(HAND, ["half of what's given turns to heat, whatever the resistor", 0.5e-6 * (1 - Math.exp(-10)), c.energy().heat, 0.05]); expect(took("RC", c)).toBeLessThan(1e-4); expect(took("RL", l)).toBeLessThan(1e-4);
  });
  it("rings as much as its damping says", () => {
    const l = 1e-3, c = 1e-6, w = 1 / Math.sqrt(l * c); for (const z of [0.1, 0.3]) { const go = (o: { tol?: number; step?: number }) => run([V("V", "a", "0", on), R("R", "a", "b", 2 * z * Math.sqrt(l / c)), L("L", "b", "c", l), C("C", "c", "0", c)], { until: 2e-3, ...o }), q = Math.sqrt(1 - z * z), exact = (t: number) => 1 - Math.exp(-z * w * t) * (Math.cos(w * q * t) + (z / q) * Math.sin(w * q * t)), miss = (r: S.Run) => { const v = r.v("c"); return r.t.reduce((a, t, i) => Math.max(a, Math.abs(v[i] - exact(t))), 0); }, usual = go({}), tight = go({ tol: 1e-6 }), dense = go({ tol: 1e-6, step: 5e-7 });
      held(HAND, [`damping ${z}, furthest it's ever off, share of the step`, 0, miss(usual), 0.3], [`   asked to be a hundred times closer`, 0, miss(tight), 0.015], [`   how high it peaks`, 1 + Math.exp((-Math.PI * z) / q), dense.stat(dense.v("c")).high, 0.01]); expect(miss(usual) / miss(tight)).toBeGreaterThan(12); expect(took(`RLC ${z}`, usual)).toBeLessThan(2e-3); expect(took(`RLC ${z}, closer`, tight)).toBeLessThan(1e-4); }
    const t = respond([V("V", "a", "0", 0, { ac: 1 }), R("R", "a", "b", Math.sqrt(l / c) / 5), L("L", "b", "c", l), C("C", "c", "0", c)], { from: 1, to: 1e6, hz: [w / 2 / Math.PI] }); held(HAND, ["gain at resonance is Q", 5, t.size("c")[0], 1e-5], ["a quarter turn late there", -90, t.deg("c")[0], 1e-5]);
    const free = run([C("C", "a", "0", c, { start: 1 }), L("L", "a", "0", l)], { until: (20 * 2 * Math.PI) / w, cold: true }), n = free.t.length - 1; held(HAND, ["a coil and capacitor with no losses, size after 20 swings", 1, Math.hypot(free.v("a")[n], free.i("L")[n] * Math.sqrt(l / c)), 0.05]);
  });
  it("knows its wire", () => held("American wire gauge tables, ohms a kilometre", ["AWG 10", 3.276, S.ohmsPerMetre(10) * 1000, 0.05], ["AWG 18", 20.94, S.ohmsPerMetre(18) * 1000, 0.05], ["AWG 22", 52.94, S.ohmsPerMetre(22) * 1000, 0.05], ["AWG 30", 338.5, S.ohmsPerMetre(30) * 1000, 0.05]));
});

describe("diodes and transistors", () => {
  it("finds where a diode sits", () => {
    let v = 0.6; for (let k = 0; k < 100; k++) { const f = (5 - v) / 1000 - 1e-14 * (Math.exp(v / S.VT) - 1); v -= f / (-1e-3 - (1e-14 / S.VT) * Math.exp(v / S.VT)); } held(HAND, ["5 V through 1k, solved on its own", v, steady([V("V", "a", "0", 5), R("R", "a", "b", 1000), D("D", "b", "0", { is: 1e-14, n: 1 })]).v("b"), 1e-6]);
    const s = steady([V("V", "a", "0", 5), R("R", "a", "b", 1000), D("D", "b", "0", { is: 1e-3 / (Math.exp(0.7 / S.VT) - 1), n: 1 })]); held(`${BOOK}4.4`, ["mA through it", 4.262, s.i("D") * 1000, 0.05], ["volts across it", 0.738, s.v("b"), 0.1]);
  });
  it("lights LEDs as the sheets say", () => { const led = (c: string, v: number, ohm: number) => steady([V("V", "a", "0", v), R("R", "a", "b", ohm), S.led("D", "b", "0", c)]); held("Kingbright WP7113 curves, read at 10 and 20 mA", ["red, volts at 10 mA", 1.9, led("red", 3.3, 140).v("b"), 1], ["blue, volts at 20 mA", 3.3, led("blue", 5, 85).v("b"), 1]); expect(led("red", 5, 330).i("D") * 1000).toBeCloseTo(9.42, 1); });
  it("holds volts with a Zener", () => {
    const z = (vin: number, rl?: number) => steady([V("V", "a", "0", vin), R("R", "a", "b", 500), S.zener("Z", "0", "b", 6.8, { amps: 0.005, ohm: 20 }), ...(rl ? [R("RL", "b", "0", rl)] : [])]).v("b");
    held(`${BOOK}4.7`, ["no load", 6.83, z(10), 0.1], ["half a kilohm, too much for it", 5, z(10, 500), 0.01], ["mV it moves for a volt of supply", 38.5, (z(11) - z(9)) * 500, 8, "the book draws the curve as a straight line through 5 mA. Ours bends, and at 6.4 mA it's stiffer"]); held(HAND, ["the same at 5 mA, where 20 ohms was measured", (20 / 520) * 1000, (z(9.4) - z(9.2)) * 5000, 0.5]);
  });
  it("smooths a rectifier", () => {
    const c = 100 / (2 * 60 * 1e4), w = 2 * Math.PI * 60, off = Math.atan(1 / (w * 1e4 * c)); let lo = -1, hi = 0; for (let k = 0; k < 80; k++) { const a = (lo + hi) / 2; if (Math.cos(a) < Math.cos(off) * Math.exp(-(2 * Math.PI + a - off) / (w * 1e4 * c))) lo = a; else hi = a; }
    const r = run([V("V", "a", "0", { sine: [0, 100, 60] }), D("D", "a", "b", { is: 1e-9, n: 0.05 }), C("C", "b", "0", c, { start: 98 }), R("R", "b", "0", 1e4)], { until: 0.1, cold: true, tol: 1e-6 }), s = r.stat(r.v("b"), 0.05), i = r.stat(r.i("D"), 0.05);
    held(HAND, ["ripple of a perfect rectifier, volts", 100 - 100 * Math.cos(lo), s.high - s.low, 0.3], ["the gulp of current as it catches, mA", (c * w * 100 * Math.sin(-lo) + Math.cos(lo) / 100) * 1000, i.high * 1000, 1]); held(`${BOOK}4.8`, ["ripple, volts", 2, s.high - s.low, 5, "the book lets it drain for the whole cycle"], ["peak mA", 638, i.high * 1000, 3, "and rounds the angle"]); expect(took("rectifier", r)).toBeLessThan(1e-3);
  });
  it("biases an amplifier and gets its gain", () => {
    const m: S.Bipolar = { is: 1.28e-3 / Math.exp(0.7 / S.VT), bf: 100, volts: 40, amps: 0.2, rth: 200 }, stage = [V("VCC", "vcc", "0", 15), R("RB1", "vcc", "b", 1e5), R("RB2", "b", "0", 5e4), R("RC", "vcc", "c", 5e3), R("RE", "e", "0", 3e3), S.npn("Q1", "c", "b", "e", m)], s = steady(stage), gm = (15 - s.v("c")) / 5e3 / S.VT;
    held(`${BOOK}6.10`, ["base, volts", 4.57, s.v("b"), 0.2], ["collector, volts", 8.6, s.v("c"), 0.2], ["emitter, mA", 1.29, s.v("e") / 3, 0.2]); const t = respond([...stage, C("CE", "e", "0", 1), V("VS", "s", "0", 0, { ac: 1 }), C("CC", "s", "b", 1)], { from: 1e3, to: 1e3, hz: [1e3] }); held(HAND, ["gain is slope times collector resistor", gm * 5e3, t.size("c")[0], 0.01], ["and upside down", -180, t.deg("c")[0], 0.01]);
  });
  it("switches with a MOSFET, and loses what it should", () => {
    const m = { ...S.FETS.IRLZ44N, cgd: 1.5e-10, cds: 0 }, g = S.gripOf(m), I = 5, Vd = 24, Rg = 100, top = 5; const r = run([V("VD", "v", "0", Vd), S.amps("I", "v", "d", I), D("DF", "d", "v", { is: 1e-9, n: 1, rs: 0.001 }), V("VG", "g0", "0", { pulse: [0, top, 1e-5, 1e-8, 1e-8, 5e-5, 1e-4] }), R("RG", "g0", "g", Rg), S.nmos("M1", "d", "g", "0", m)], { until: 1e-4 });
    const flat = g.vt + Math.sqrt((2 * I) / g.k), slow = Rg * (m.cgs! + m.cgd) * Math.log((top - g.vt) / (top - flat)) + (Rg * m.cgd * Vd) / (top - flat) + (Rg * m.cgd * Vd) / flat + Rg * (m.cgs! + m.cgd) * Math.log(flat / g.vt), held_ = I * I * (g.rd + 1 / (g.k * (top - g.vt))) * 5e-5; held(`${HAND}, from the gate's charge`, ["heat in one on and off, µJ", (0.5 * Vd * I * slow + held_) * 1e6, r.energy().by.M1.heat * 1e6, 2, "the hand sum draws the edges straight"]); expect(took("MOSFET", r)).toBeLessThan(1e-4);
  });
  it("has the MOSFETs' published resistance", () => { const ohm = (n: string, v: number, i: number) => (steady([V("VG", "g", "0", v), S.amps("I", "0", "d", i), S.nmos("M", "d", "g", "0", S.FETS[n])]).v("d") / i) * 1000, why = "two numbers stand in for the whole curve"; held("data sheets, most it may be, milliohms", ["AO3400A at 4.5 V and 5 A", 32, ohm("AO3400A", 4.5, 5), 15, why], ["AO3400A at 2.5 V and 4 A", 48, ohm("AO3400A", 2.5, 4), 15, why], ["IRLZ44N at 5 V and 25 A", 25, ohm("IRLZ44N", 5, 25), 15, why], ["2N7000 at 4.5 V and 75 mA", 5300, ohm("2N7000", 4.5, 0.075), 15, why]); });
});

describe("amplifiers, regulators and converters", () => {
  const amp = (vin: S.Wave, ac?: number) => [V("VP", "p", "0", 5), V("VN", "n", "0", -5), V("VI", "i", "0", vin, { ac }), R("R1", "i", "m", 1000), R("R2", "m", "o", 10000), S.opamp("U1", "0", "m", "o", "p", "n", { gain: 1e5, gbw: 1e6, slew: 5e5, top: 1.5, bottom: 0.02, amps: 0.03, offset: 0 }), R("RL", "o", "0", 1e4)];
  it("amplifies, clips, tires and slews", () => {
    const t = respond(amp(0, 1), { from: 10, to: 1e6, hz: [10, 1e6 / 11] }), r = run(amp({ pulse: [-0.3, 0.3, 1e-5, 1e-8, 1e-8, 1e-3] }), { until: 6e-5 }), v = r.v("o"); held(HAND, ["ten times, less a hair for finite gain", -2 / (1 + 11 / 1e5), steady(amp(0.2)).v("o"), 1e-3], ["stops 1.5 V short of the top", 3.5, steady(amp(-1)).v("o"), 0.5], ["and 20 mV off the bottom", -4.98, steady(amp(1)).v("o"), 0.5], ["gain where its bandwidth runs out", 10 / Math.SQRT2, t.size("o")[1], 1], ["volts a microsecond, flat out", -0.5, (r.pick(v, 1.6e-5) - r.pick(v, 1.4e-5)) / 2, 1]);
  });
  it("regulates, drops out and heats up", () => { const u = (vin: number, ohm: number) => steady([V("V", "a", "0", vin), S.linear("U", "a", "0", "o", S.LINEARS.L7805), R("R", "o", "0", ohm)]); held(`${HAND}, from the L7805's sheet`, ["9 V in, half an amp out", 5, u(9, 10).v("o"), 0.2], ["its heat, watts", 4 * 0.5 + 9 * 0.006, u(9, 10).heat("U"), 0.1]); expect(u(6, 10).v("o")).toBeLessThan(4.7); expect(u(9, 1).v("o") / 1).toBeLessThan(1.6); });
  it("makes the ripple the buck converter sum says", () => {
    const f = 5e5, l = 22e-6, c = 1e-4, d = 5 / 12, dI = (7 * d) / f / l, go = (step?: number) => run([V("V", "sw", "0", { pwm: [0, 12, f, d, 1e-9] }), L("L", "sw", "o", l, { start: 1 - dI / 2 }), C("C", "o", "0", c, { start: 5 - (dI * (1 - 2 * d)) / (12 * f * c) }), R("R", "o", "0", 5)], { until: 40 / f, cold: true, step }), r = go(1 / f / 40), easy = go(), e = easy.stat(easy.v("o"), 0, 1 / f), i = r.stat(r.i("L"), 0, 1 / f), v = r.stat(r.v("o"), 0, 1 / f); held("Texas Instruments SLVA477", ["amps of ripple in the coil", dI, i.high - i.low, 0.1], ["mV of ripple out", (dI / 8 / f / c) * 1000, (v.high - v.low) * 1000, 0.5], ["   left to pick its own steps", (dI / 8 / f / c) * 1000, (e.high - e.low) * 1000, 1.5]); held(HAND, ["volts out are the share of the time it's on", 5, r.stat(r.v("o")).mean, 0.01]); expect(took("buck, 40 cycles", r)).toBeLessThan(1e-4);
  });
});

describe("motors, batteries and things that click", () => {
  const m = S.spinOf({ volts: 6, stall: 0.13, amps: 0.67, top: 15.7, free: 0.07, tau: 0.05 });
  it("runs a motor up, and stalls it", () => {
    const r = run([V("V", "a", "0", { pulse: [0, 6, 0, 1e-6, 1e-6, 10] }), S.motor("M", "a", "0", { ...m, rub: 0 })], { until: 0.5 }), w = r.v("M.speed"); held(HAND, ["top speed with no rubbing", 6 / m.ke, r.pick(w, 0.5), 0.02], ["two thirds of it after one time constant", 1 - Math.exp(-1), r.pick(w, 0.05) / r.pick(w, 0.5), 0.1]); expect(took("motor", r)).toBeLessThan(1e-3);
    const at = (load: number) => steady([V("V", "a", "0", 6), S.motor("M", "a", "0", m, { load })]); held("Pololu 2368: 6 V, 150 rpm, 70 mA free, 0.67 A stuck", ["rad/s, free", 15.7, at(0).v("M.speed"), 0.1], ["amps, free", 0.07, at(0).i("M"), 0.1], ["amps, stuck", 0.67, at(1).i("M"), 0.1]); held(HAND, ["amps under 0.05 N·m", 0.07 + 0.05 / m.kt, at(0.05).i("M"), 0.01]);
    const jam = run([V("V", "a", "0", 6), S.motor("M", "a", "0", m, { jam: [0.1, 0.3] })], { until: 0.6 }); expect(jam.pick(jam.v("M.speed"), 0.29)).toBeLessThan(0.1); expect(jam.pick(jam.v("M.speed"), 0.6)).toBeGreaterThan(15); expect(took("motor, jammed and freed", jam)).toBeLessThan(1e-3);
  });
  it("sags a battery and runs it down", () => { const s = steady([S.battery("B", "p", "0", { chem: "alkaline", cells: 4, ah: 2.5, ohm: 0.6, charge: 0.5 }), R("R", "p", "0", 5)]), r = run([S.battery("B", "p", "0", { chem: "li", cells: 1, ah: 1, ohm: 0.05 }), S.amps("I", "p", "0", 1)], { until: 1800 }); held(HAND, ["four AA half full, into 5 ohms", (4 * S.cellAt("alkaline", 0.5) * 5) / 5.6, s.v("p"), 1e-3], ["an amp for half an hour from one amp-hour leaves", 0.5, r.pick(r.v("B.charge"), 1800), 0.01]); expect(took("battery", r)).toBeLessThan(1e-4); });
  it("bounces a relay and opens a fuse", () => {
    const r = run([V("V", "v", "0", { pulse: [0, 5, 1e-3, 1e-5, 1e-5, 0.03] }), S.relay("K", "v", "0", "c", "o", "n"), V("VL", "c", "0", 12), R("RL", "o", "0", 120), R("RN", "n", "0", 120)], { until: 0.06 }), v = r.v("o"); let turns = 0; for (let i = 1; i < v.length; i++) if (v[i] > 6 !== v[i - 1] > 6) turns++; expect(turns).toBeGreaterThan(4); expect(r.pick(v, 0.03)).toBeGreaterThan(11.9); expect(r.pick(v, 0.059)).toBeLessThan(0.1);
    const opens = (k: number) => { const f = run([V("V", "v", "0", 12), S.fuse("F", "v", "o", { amps: 5 }), R("R", "o", "0", 12 / (5 * k))], { until: 60 }), i = f.i("F"), n = i.findIndex((a) => a < 0.1); return n < 0 ? Infinity : f.t[n]; }; expect(opens(1)).toBe(Infinity); expect(opens(1.3)).toBe(Infinity); expect(opens(2)).toBeLessThan(5); expect(opens(5)).toBeLessThan(opens(2));
  });
});

describe("the same circuits in ngspice", () => {
  const q: S.Bipolar = { is: 1e-14, bf: 200, vaf: 100, ikf: 0.08, br: 4, rb: 20, rc: 1, re: 0.2, cje: 8e-12, cjc: 4e-12, volts: 1000, amps: 0.2, rth: 200 };
  it("agrees on an amplifier", () => { const t = respond([V("VCC", "v", "0", 12), V("VS", "s", "0", 0, { ac: 1 }), R("RS", "s", "x", 50), C("C1", "x", "b", 1e-5), R("RB1", "v", "b", 47e3), R("RB2", "b", "0", 1e4), R("RC", "v", "c", 4700), R("RE", "e", "0", 1000), C("CE", "e", "0", 1e-4), S.npn("Q1", "c", "b", "e", q)], { from: 1e3, to: 1e3, hz: [1e3] }); held(NG, ["gain in the middle", 223.509, t.size("c")[0], 0.02]); });
  it("agrees on how fast two transistors take turns", () => { const r = run([V("VCC", "v", "0", { points: [[0, 0], [1e-6, 5]] }), R("RC1", "v", "c1", 1000), R("RC2", "v", "c2", 1050), R("RB1", "v", "b1", 47e3), R("RB2", "v", "b2", 47e3), C("C1", "c1", "b2", 1e-8), C("C2", "c2", "b1", 1e-8), S.npn("Q1", "c1", "b1", "0", q), S.npn("Q2", "c2", "b2", "0", q)], { until: 8e-3 }), v = r.v("c1"), ups: number[] = []; for (let i = 1; i < v.length; i++) if (v[i] > 2.5 && v[i - 1] <= 2.5) ups.push(r.t[i - 1] + ((2.5 - v[i - 1]) / (v[i] - v[i - 1])) * (r.t[i] - r.t[i - 1])); held(NG, ["microseconds a turn", 683.901, ((ups[ups.length - 1] - ups[2]) / (ups.length - 3)) * 1e6, 0.05]); expect(took("multivibrator", r)).toBeLessThan(1e-4); });
  it("agrees on a bridge rectifier", () => { const d = { is: 7.03e-9, n: 1.808, rs: 0.034, cj: 1.5e-11 }, r = run([V("V1", "a", "b", { sine: [0, 12, 50] }), D("D1", "a", "p", d), D("D2", "b", "p", d), D("D3", "0", "a", d), D("D4", "0", "b", d), C("C1", "p", "0", 4.7e-4), R("R1", "p", "0", 50)], { until: 0.06 }); held(NG, ["volts at the end", 8.55135, r.pick(r.v("p"), 0.06), 0.05], ["highest", 10.356, r.stat(r.v("p")).high, 0.05]); });
});

describe("the rare ones", () => {
  const go = (t: string, until: number) => run(S.read(t), { until }), top = (l: Float64Array) => Math.max(...l.map(Math.abs));
  it("starts a coil beside a charged capacitor with nothing in it", () => {
    const w = 1 / Math.sqrt(1e-3 * 1e-6), a = go("C1 a 0 1u start=1\nL1 a 0 1m", 1e-3); expect(Math.abs(a.i("L1")[0])).toBeLessThan(1e-6); expect(top(a.v("a"))).toBeCloseTo(1, 2); expect(top(a.i("L1")) / (1e-6 * w)).toBeCloseTo(1, 1);
    const b = go("C1 a 0 100u start=12\nR1 a b 1\nL1 b 0 10m", 0.01); expect(top(b.v("a"))).toBeCloseTo(12, 3); const al = 50, wd = Math.sqrt(1e6 - al * al), at = Math.atan2(wd, al) / wd; expect(top(b.i("L1"))).toBeCloseTo((12 / (wd * 0.01)) * Math.exp(-al * at) * Math.sin(wd * at), 2);
  });
  it("and the other way round, and leaves the rest of the circuit running", () => {
    const a = go("L1 a 0 1m start=1\nC1 a 0 1u", 1e-4); expect(Math.abs(a.v("a")[0])).toBeLessThan(1e-4); expect(top(a.v("a"))).toBeGreaterThan(30); expect(top(a.v("a"))).toBeLessThan(31.7);
    const b = go("V1 s 0 5\nR1 s x 10\nL1 x 0 1m\nC1 y 0 1u start=3\nR2 y 0 1k", 1e-5); expect(b.i("L1")[0]).toBeCloseTo(0.5, 6); expect(b.v("y")[0]).toBeCloseTo(3, 5);
    const c = go("C1 a 0 1u start=5\nC2 a 0 1u\nR1 a 0 1k", 1e-5); expect(c.v("a")[0]).toBeCloseTo(5, 4);
    const d = go("L1 a b 1m start=1\nL2 b 0 1m\nR1 a 0 1", 1e-5); expect(Math.abs(d.i("L2")[0])).toBeCloseTo(1, 4);
  });
  it("never guesses a diode or a number", () => {
    for (const d of ["1N4004", "1N5408", "SS14"]) expect(() => S.read(`V1 a 0 5\nR1 a b 1k\nD1 b 0 ${d}`), d).toThrow(/knows/); const at = (d: string) => steady(S.read(`V1 a 0 20\nR1 a b 1k\nD1 0 b ${d}`)).v("b");
    for (const d of ["5.1V", "zener 5.1", "5V1", "BZX55C5V1", "1N4733", "1N4733A"]) expect(at(d), d).toBeCloseTo(at("5.1V"), 9); expect(at("BZX55C12")).toBeCloseTo(at("12V"), 9); expect(at("5.1V")).toBeGreaterThan(4.6);
    for (const n of ["2,2k", "1.000.000", "1 000"]) expect(() => S.amount(n), n).toThrow(/more than one/); expect(S.amount("10k 1%")).toBe(1e4); expect(S.amount("1 kΩ")).toBe(1000);
  });
  it("runs a battery flat, and says when current has nowhere to go", () => {
    const r = go("X1 b 0 battery cells=1 ah=0.001 ohm=0.1\nR1 b 0 10", 60), v = r.v("b"), q = r.stat(r.i("R1")).mean * 60; expect(v[0]).toBeGreaterThan(4); expect(v[v.length - 1]).toBeLessThan(0.1); expect(q / 3.6).toBeGreaterThan(0.99); expect(q / 3.6).toBeLessThan(1.031);
    expect(steady([S.amps("I", "0", "a", 1e-3)]).stranded).toEqual(["a"]); expect(steady(S.read("V1 a 0 5\nR1 a 0 1k")).stranded).toEqual([]);
    expect(() => CIRCUIT_METHODS.find((m) => m.id === "settled")!.run({ circuit: "I1 0 a 1m\nR1 b 0 1k\nV1 b 0 5", watch: "a" })).toThrow(/nowhere to go/);
  });
});

describe("anything at all", () => {
  it("settles nearly every random board, and its watts add up", () => {
    let seed = 7, none = 0, worst = 0; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)], log = (a: number, b: number) => a * (b / a) ** rnd(), nets = ["0", "v", "a", "b", "c", "d", "e"], at = performance.now();
    for (let n = 0; n < 600; n++) { const parts: S.Part[] = [V("V", "v", "0", pick([3.3, 5, 12]), { ohm: 0.05 })]; for (let k = 0, m = 4 + Math.floor(rnd() * 9); k < m; k++) { const a = pick(nets), c = pick(nets), id = `P${k}`; let b = pick(nets); while (b === a) b = pick(nets); parts.push(pick([() => R(id, a, b, log(1, 1e5)), () => D(id, a, b, pick(Object.values(S.DIODES))), () => S.led(id, a, b, pick(["red", "blue"])), () => S.npn(id, a, b, c, pick(Object.values(S.BIPOLARS))), () => S.nmos(id, a, b, c, pick([S.FETS.AO3400A, S.FETS["2N7000"]])), () => S.linear(id, "v", "0", a === "0" ? "a" : a, S.LINEARS.LM1117), () => S.converter(id, "v", "0", a === "0" ? "b" : a, { out: 5, amps: 2 }), () => S.load(id, a, b, { watts: log(0.05, 5) }), () => S.motor(id, a, b, S.spinOf({ volts: 6, stall: 0.13, amps: 0.67, top: 15.7 })), () => S.pinOut(id, "v", "0", a === "0" ? "c" : a, { ohm: [50, 40], most: 0.04 }, rnd() > 0.5 ? 1 : 0)])()); } try { const s = steady(parts); let heat = 0, given = 0; for (const p of parts) { heat += s.heat(p.id); given += s.given(p.id); } worst = Math.max(worst, Math.abs(heat - given) / Math.max(1e-3, Math.abs(given))); } catch { none++; } }
    table.push({ source: "600 random boards", check: "no answer", got: none, worst, ms: (performance.now() - at) / 600 }); expect(none).toBeLessThanOrEqual(6); expect(worst).toBeLessThan(1e-4);
  });
  it("reads a circuit as SPICE has it", () => {
    for (const [t, v] of [["4.7k", 4700], ["4k7", 4700], ["4R7", 4.7], ["10uF", 1e-5], ["100 nF", 1e-7], ["1M", 1e6], ["1Meg", 1e6], ["5V", 5], [".5", 0.5], ["300mA", 0.3]] as const) expect(S.amount(t)).toBeCloseTo(v, 12); const s = steady(S.read("* a comment\nV1 in 0 12 ; the supply\nR1 in b 100k\nR2 b 0 50k\nR3 in c 5k\nR4 e 0 3k\nQ1 c b e 2N3904")); held(`${HAND}, 0.65 V and a gain of 200`, ["emitter volts of a circuit read from text", ((4 - 0.65) * 3000) / (3000 + 1e5 / 3 / 201), s.v("e"), 1]);
    const r = run(S.read("V1 a 0 PULSE(0 5 1m 1u 1u 1m 4m)\nR1 a 0 1k"), { until: 4e-3 }); expect(r.stat(r.v("a")).mean).toBeCloseTo(1.25125, 3); for (const [bad, why] of [["R1 a b", /what it is/], ["R1 a 0 10\nR1 a 0 5", /two of that name/], ["D1 a b banana", /knows 1N4148/], ["X1 a b supply volts=5", /needs amps/], ["", /nothing/]] as const) expect(() => S.read(bad)).toThrow(why);
  });
});

// ---- boards ----
const c = (ref: string, kind: string, value: string, pins: Record<string, string>): Comp => ({ ref, kind, value, part: value, pins: Object.entries(pins).map(([name, net], i) => ({ no: String(i + 1), name, net })) });
const pico = (p: Record<string, string> = {}) => c("A1", "module", "Raspberry Pi Pico", { VBUS: "VBUS", "3V3": "3V3", GND: "GND", GP0: "", GP20: "", ...p }), driven = [pico({ GP15: "DRV" }), c("R1", "R", "1 kΩ", { 1: "DRV", 2: "BASE" }), c("Q1", "Q", "2N3904", { C: "LOW", B: "BASE", E: "GND" }), c("K1", "K", "5 V relay", { A1: "VBUS", A2: "LOW" })], esp = (net = "5V") => c("U2", "MCU", "ESP32-S3", { "5V": net, GND: "GND" }), buck = (from: string, amps = 3) => c("U1", "REG", `5 V ${amps} A step-down converter`, { "IN+": from, "IN-": "GND", "OUT+": "5V", "OUT-": "GND" });
const am312 = (ref: string) => c(ref, "module", "AM312", { VCC: "3V3", OUT: "OUT", GND: "GND" });
/** What's wrong with each, which finding must say so, and what it must mention. */
const WRONG: [name: string, id: string, says: RegExp, comps: Comp[], o?: Options][] = [
  ["an LED with no resistor", "pin:A1.GP15", /asked for 23 mA/, [pico({ GP15: "LED" }), c("P1", "LED", "red 5 mm LED", { A: "LED", K: "GND" })]],
  ["an LED the wrong way round", "lamp:P1", /wrong way round/, [pico({ GP15: "LED" }), c("R1", "R", "220 Ω", { 1: "LED", 2: "LED_A" }), c("P1", "LED", "red 5 mm LED", { A: "GND", K: "LED_A" })]],
  ["a relay straight from a pin", "pin:A1.GP15", /only good for 12 mA/, [pico({ GP15: "COIL" }), c("K1", "K", "5 V relay", { A1: "COIL", A2: "GND", COM: "", NO: "", NC: "" })]],
  ["a relay with no diode", "kick:Q1", /kicks/, driven], ["a relay with its diode backwards", "diode:D1", /wrong way round/, [...driven, c("D1", "D", "1N4007", { A: "VBUS", K: "LOW" })]],
  ["a transistor with no base resistor", "pin:A1.GP15", /asked for/, [pico({ GP15: "DRV" }), c("Q1", "Q", "2N2222", { C: "LOW", B: "DRV", E: "GND" }), c("K1", "K", "5 V relay", { A1: "VBUS", A2: "LOW" }), c("D1", "D", "1N4007", { A: "LOW", K: "VBUS" })]],
  ["a MOSFET that 3.3 V can't open", "open:Q1", /doesn't open all the way/, [pico({ GP15: "DRV" }), c("Q1", "Q", "IRF520N", { D: "LOW", G: "DRV", S: "GND" }), c("M1", "M", "toy motor, 6 V", { 1: "VBUS", 2: "LOW" }), c("D1", "D", "1N5819", { A: "LOW", K: "VBUS" })]],
  ["a motor that browns out a Raspberry Pi", "sag:U2", /restarts/, [c("G1", "BAT", "2S1P 18650 pack, 3 Ah, with protection board", { "+": "VBAT", "-": "GND" }), buck("VBAT", 2), c("U2", "MCU", "Raspberry Pi 4", { "5V": "5V", GND: "GND", "3V3": "3V3", GPIO12: "PWM", GPIO5: "DIR1", GPIO6: "DIR2" }), c("A1", "HB", "TB6612 motor driver", { VM: "5V", VCC: "3V3", GND: "GND", STBY: "3V3", PWMA: "PWM", IN1A: "DIR1", IN2A: "DIR2", OUT1A: "M1", OUT2A: "M2" }), c("M1", "M", "6 V gearmotor, 3 A", { "+": "M1", "-": "M2" })]],
  ["two servos on a computer's USB port", "sag:U1", /restarts/, [c("U1", "MCU", "ESP32 dev board", { "5V": "5V", GND: "GND", "3V3": "3V3", GPIO12: "S1", GPIO13: "S2" }), c("M1", "module", "SG90 servo", { RED: "5V", BROWN: "GND", ORANGE: "S1" }), c("M2", "module", "SG90 servo", { RED: "5V", BROWN: "GND", ORANGE: "S2" })]],
  ["a 7805 dropping 12 V for a Pi", "heat:U1", /would reach/, [c("X1", "X", "12 V 2 A supply", { "+": "12V", "-": "GND" }), c("U1", "U", "L7805 regulator", { IN: "12V", GND: "GND", OUT: "5V" }), c("U2", "MCU", "Raspberry Pi Zero 2 W", { "5V": "5V", GND: "GND" })]],
  ["a 5 V echo into a 3.3 V pin", "level:A1.GP3", /stands 3.6 V/, [pico({ GP2: "TRIG", GP3: "ECHO" }), c("A2", "module", "HC-SR04", { VCC: "VBUS", TRIG: "TRIG", ECHO: "ECHO", GND: "GND" })]],
  ["a 3.3 V part whose pull-ups go to 5 V", "level:A1.bus", /pulls SDA and SCL up to 5 V/, [pico({ GP4: "SDA", GP5: "SCL" }), c("A2", "module", "SHT31", { VIN: "VBUS", GND: "GND", SDA: "SDA", SCL: "SCL" })]],
  ["I²C with no pull-ups", "rise:SDA", /no pull-up/, [pico({ GP4: "SDA", GP5: "SCL" }), c("A2", "module", "mystery sensor", { VCC: "3V3", GND: "GND", SDA: "SDA", SCL: "SCL" })]],
  ["I²C with pull-ups too strong", "pull:SDA", /sink 6.5 mA/, [pico({ GP4: "SDA", GP5: "SCL" }), c("A2", "module", "SHT31", { VIN: "3V3", GND: "GND", SDA: "SDA", SCL: "SCL" }), c("R1", "R", "470 Ω", { 1: "SDA", 2: "3V3" }), c("R2", "R", "470 Ω", { 1: "SCL", 2: "3V3" })]],
  ["a button across the supply", "short:S2", /straight to ground/, [pico(), c("S2", "PB", "reset button", { 1: "3V3", 2: "GND" })]], ["two outputs tied together", "fight:OUT", /both drive OUT/, [pico({ GP6: "OUT" }), am312("A2"), am312("A3")]],
  ["two supplies joined", "joined:5V", /higher one does all the work/, [c("X1", "X", "5 V 3 A supply", { "+": "5V", "-": "GND" }), c("X2", "X", "6 V 2 A supply", { "+": "5V", "-": "GND" }), esp()]],
  ["grounds that never meet", "grounds", /2 separate grounds/, [pico({ GP12: "S1" }), c("G1", "BAT", "4 × AA, 6 V", { "+": "VS", "-": "VSGND" }), c("M1", "module", "MG90S servo", { RED: "VS", BROWN: "VSGND", ORANGE: "S1" })]],
  ["a battery with no fuse", "fuse:G1", /no fuse/, [c("G1", "BAT", "3S LiPo 1500 mAh", { "+": "VBAT", "-": "GND" }), buck("VBAT"), esp()]], ["a 10 V capacitor on 12.6 V", "cap:C1", /bursts/, [c("G1", "BAT", "3S LiPo 1500 mAh", { "+": "VBAT", "-": "GND" }), c("C1", "C", "470 µF 10 V", { "+": "VBAT", "-": "GND" }), buck("VBAT"), esp()]],
  ["a battery whose minus goes nowhere", "ground:G1", /isn't joined to anything/, [c("G1", "BAT", "2S1P 18650 pack, 3 Ah, with protection board", { "+": "VBAT", "-": "" }), buck("VBAT"), esp()]],
  ["12 V into an ESP32", "volts:U2.5V", /burns out/, [c("X1", "X", "12 V 2 A supply", { "+": "12V", "-": "GND" }), esp("12V")]],
];
describe("boards wired wrong", () => {
  for (const [name, id, says, comps, o] of WRONG) it(`catches ${name}, and its first fix works`, () => {
    const at = performance.now(), all = checkBoard(comps, o), ms = performance.now() - at, f = all.find((x) => x.id === id), had = new Map(all.map((x) => [x.id, x.margin])); table.push({ source: "board", check: name, got: f?.margin, says: f?.says, fix: f?.fixes?.[0]?.says, ms: Number(ms.toFixed(0)) });
    expect(f, `${id} among ${all.filter((x) => !x.ok).map((x) => x.id).join(", ")}`).toBeDefined(); expect(f!.ok).toBe(false); expect(f!.says).toMatch(says); expect(f!.fixes?.length, "a fix").toBeGreaterThan(0); expect(ms).toBeLessThan(1500);
    const m = mend(comps, f!.fixes![0].change, o), after = checkBoard(m.comps, m.o); expect(after.find((x) => x.id === id && !x.ok), "still wrong after its own fix").toBeUndefined(); if (!/gets worse/.test(f!.fixes![0].says)) expect(after.filter((x) => !x.ok && x.margin < (had.get(x.id) ?? 1) * 0.95 && (had.get(x.id) ?? 1) >= 1).map((x) => x.id), "new trouble").toEqual([]);
  });
  it("finds nothing wrong with boards that are right", () => {
    for (const comps of [[pico({ GP15: "LED" }), c("R1", "R", "220 Ω", { 1: "LED", 2: "LED_A" }), c("P1", "LED", "red 5 mm LED", { A: "LED_A", K: "GND" })], [...driven, c("D1", "D", "1N4007", { A: "LOW", K: "VBUS" })], [pico({ GP6: "OUT" }), am312("A2")], [c("X1", "X", "5 V 3 A supply", { "+": "5V", "-": "GND" }), esp()]]) { const f = checkBoard(comps); expect(f.length).toBeGreaterThan(0); expect(f.filter((x) => !x.ok).map((x) => x.says)).toEqual([]); }
  });
  it("knows which volts a dust sensor, a radar, an MP3 board and a micro:bit talk and eat", () => {
    const five = c("X1", "X", "5 V 2 A supply", { "+": "5V", "-": "GND" }), s3 = (pins: Record<string, string>) => c("U2", "MCU", "ESP32-S3", { "5V": "5V", GND: "GND", "3V3": "3V3", ...pins }), bit = (pins: Record<string, string>) => c("U1", "MCU", "BBC micro:bit V2 (nRF52833)", { GND: "GND", "3V3": "3V3", ...pins }), cells = c("G1", "BAT", "2 × AAA, 3 V", { "+": "VBAT", "-": "GND" }), bad = (l: Comp[]) => checkBoard(l).filter((x) => !x.ok && /^(volts|level):/.test(x.id)).map((x) => x.says);
    // Fed 5 V, but all three speak at 3.3, so nothing goes over what a computer's pin stands.
    for (const [v, pin, net] of [["PMS5003 dust sensor", "TX", "DUST"], ["LD2410 presence radar", "OUT", "SEEN"]]) { const l = [five, s3({ GPIO16: net }), c("B1", "module", v, { VCC: "5V", GND: "GND", [pin]: net })]; expect(boardOf(l).unknown, v).toEqual([]); expect(bad(l), v).toEqual([]); }
    const mp3 = (net: string) => c("A1", "module", "DFPlayer Mini sound board", { VCC: "5V", GND: "GND", RX: net, TX: "SAYS" }), uno = c("U1", "MCU", "Arduino Uno", { "5V": "5V", GND: "GND", D11: "TELL", D10: "SAYS" }); expect(bad([five, uno, mp3("TELL_1K"), c("R1", "R", "1 kΩ", { 1: "TELL", 2: "TELL_1K" })])).toEqual([]); expect(bad([five, s3({ GPIO17: "TELL", GPIO16: "SAYS" }), mp3("TELL")])).toEqual([]);
    // Its USB socket takes 5 V. Its battery socket doesn't.
    expect(boardOf([five, bit({ USB: "5V" })]).known.map((x) => x.as)).toContain("BBC micro:bit V2"); expect(bad([five, bit({ USB: "5V" })])).toEqual([]); expect(bad([cells, bit({ BAT: "VBAT" })])).toEqual([]); expect(bad([bit({ P0: "" })])).toEqual([]); expect(bad([five, bit({ BAT: "5V" })])[0]).toMatch(/fed 5 V.*3\.6 V at most.*burns out/);
  });
  it("names the parts it has no figures for, whatever else is fine", () => {
    const feed = c("X1", "X", "5 V 3 A supply", { "+": "5V", "-": "GND" }),
      board = c("U2", "MCU", "ESP32-S3", { "5V": "5V", GND: "GND", "3V3": "3V3", GPIO5: "S", GPIO6: "K" }),
      /* 5 V into a pin that stands 3.6 V. Nobody notices, because nobody knows what Q is. */ gate = c("A1", "module", "XYZ-900 laser gate, 5 V", { VCC: "5V", GND: "GND", Q: "S" }),
      keys = c("S2", "module", "12-key membrane keypad", { R1: "K", C1: "K2" });
    expect(strangers([feed, board])).toBeNull();
    expect(checkBoard([feed, board, gate]).filter((f) => !f.ok)).toEqual([]);
    expect(strangers([feed, board, gate])).toBe("The Bench has no figures for the XYZ-900 laser gate, so the check took it as a small board that draws 50 mA at most. Look up the volts and amps it takes before you connect it.");
    expect(strangers([feed, board, gate, keys])).toBe(
      "The Bench has no figures for the 12-key membrane keypad, so the wiring check left it out. It has none for the XYZ-900 laser gate either, so the check took it as a small board that draws 50 mA at most. Look up the volts and amps each one takes before you connect them.",
    );
    expect(strangers([feed, board, ...[1, 2, 3, 4, 5, 6].map((n) => ({ ...gate, ref: `A${n}`, value: `XYZ-${n} gate` }))])).toMatch(/for the XYZ-1 gate, the XYZ-2 gate, the XYZ-3 gate, the XYZ-4 gate and 2 more, so the check took each as/);
    expect(STRANGERS).toMatch(/no figures/);
  });
  it("doesn't name a part where a wrong guess can't burn or starve anything", () => {
    const feed = c("X1", "X", "5 V 3 A supply", { "+": "5V", "-": "GND" }),
      board = c("U2", "MCU", "ESP32-S3", { "5V": "5V", GND: "GND", "3V3": "3V3", GPIO5: "S", GPIO6: "K", GPIO7: "K2" }),
      odd = (...more: Comp[]) => strangers([feed, board, ...more]),
      knob = (on: string) => c("B1", "module", "knob A", { VCC: on, GND: "GND", OUT: "S" });
    // Fed by the computer's own 3.3 V: 50 mA is more than any of these take.
    expect(odd(knob("3V3"))).toBeNull();
    // The same knob on 5 V, or on a wire that nothing here feeds, could be anything.
    expect(odd(knob("5V"))).toMatch(/for the knob A,/);
    expect(odd(knob("SOMEWHERE"))).toMatch(/for the knob A,/);
    // Only switches: they meet nothing but the computer's pins.
    expect(odd(c("S2", "module", "Key switches in a grid", { R1: "K", C1: "K2" }))).toBeNull();
    expect(odd(c("S2", "module", "Key switches in a grid", { R1: "K", C1: "5V" }))).toMatch(/Key switches/);
    // These say what they are, so nothing has to be guessed.
    expect(odd(c("A2", "module", "DC socket for charging, 5.5 × 2.1 mm, with a nut", { "+": "5V", "-": "GND" }))).toBeNull();
    expect(odd(c("LS1", "module", "3 W speaker, 31 × 28 mm", { "SPK+": "P", "SPK-": "N" }))).toBeNull();
    expect(odd(c("A3", "module", "cooling fan, 5 V, always on", { "+": "5V", GND: "GND" }))).toBeNull();
    // A panel's watts are what it gives, not what it takes.
    expect(odd(c("G2", "module", "2 W solar panel, 5 V", { "PV+": "5V", "PV-": "GND" }))).toMatch(/solar panel/);
  });
  it("counts what a lamp says it takes", () => {
    const board = (watts: number) => [c("X1", "X", "5 V 3 A supply", { "+": "5V", "-": "GND" }), c("U2", "MCU", "ESP32-S3", { "5V": "5V", GND: "GND" }), c("E1", "module", `LED strip, plain white, 5 V, ${watts} W in all`, { "+": "5V", "-": "GND" })];
    expect(strangers(board(5.6))).toBeNull();
    expect(checkBoard(board(5.6)).filter((f) => !f.ok)).toEqual([]);
    // 20 W at 5 V is 4 A, from a supply that gives 3.
    expect(checkBoard(board(20)).filter((f) => !f.ok).length).toBeGreaterThan(0);
  });
  it("knows every part the gadgets use, and copes with all of them", () => {
    for (const comps of [...STARTERS.map((s) => circuit(s.spec)), circuit({ ...STARTERS[0].spec, power: "battery", parts: PARTS.map((p) => p.id) } as (typeof STARTERS)[number]["spec"])] as Comp[][]) { const b = boardOf(comps), at = performance.now(), f = checkBoard(comps); table.push({ source: "gadget", check: `${comps.length} parts`, got: f.filter((x) => !x.ok).length, ms: Number((performance.now() - at).toFixed(0)) }); expect(b.unknown).toEqual([]); for (const x of f) { expect(x.id).not.toMatch(/:failed$/); expect(Number.isFinite(x.value) && Number.isFinite(x.limit), x.id).toBe(true); expect(x.says).not.toMatch(/NaN|undefined|Infinity|!/); } }
  });
  it("copes with a list that makes no sense", () => { expect(checkBoard([])).toEqual([]); const f = checkBoard([c("?", "zzz", "nonsense", { "": "" }), c("R1", "R", "", { 1: "A", 2: "A" }), c("U1", "MCU", "Raspberry Pi 4", {}), pico({ GP15: "COIL" }), c("K1", "K", "4k7", { VCC: "COIL", GND: "" })]); for (const x of f) { expect(x.id).not.toMatch(/:failed$/); expect(x.says).not.toMatch(/NaN|undefined/); } });
  it("copes with real lists damaged at random", () => {
    let seed = 5, worst = 0, none = 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648), pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)], lists = STARTERS.map((s) => circuit(s.spec) as Comp[]), VALUES = ["10 Ω", "4k7", "9 V block", "red LED", "2N7000", "1N4148", "nonsense", "", "12 V 10 A supply", "L298N driver", "5 V 1 A"], KINDS = ["R", "C", "D", "LED", "Q", "K", "M", "module", "BAT", "F", "SW", "X", "HB", "MCU", "zzz"], n = 60, began = performance.now();
    for (let run = 0; run < n; run++) { const list = pick(lists).map((x) => ({ ...x, pins: x.pins.map((p) => ({ ...p })) })), nets = [...new Set(list.flatMap((x) => x.pins.map((p) => p.net)))]; for (let i = 0, m = 1 + Math.floor(rnd() * 5); i < m && list.length; i++) { const x = pick(list), r = rnd(); if (r < 0.25) list.splice(list.indexOf(x), 1); else if (r < 0.6 && x.pins.length) pick(x.pins).net = rnd() < 0.2 ? "" : pick(nets); else if (r < 0.8) x.part = x.value = pick(VALUES); else if (r < 0.9) x.kind = pick(KINDS); else list.push({ ref: `Z${i}`, kind: pick(KINDS), value: pick(VALUES), part: "", pins: [{ no: "1", name: pick(["1", "A", "+", "VCC"]), net: pick(nets) }, { no: "2", name: pick(["2", "K", "-", "GND"]), net: pick(nets) }] }); }
      const at = performance.now(), f = checkBoard(list); worst = Math.max(worst, performance.now() - at); for (const x of f) { if (/:failed$/.test(x.id)) { none++; expect(x.says).toMatch(/no settled state|got stuck|more than \d+ steps/); continue; } expect(Number.isFinite(x.value) && Math.abs(x.value) < 1e6, `${x.id} ${x.says}`).toBe(true); expect(x.says).not.toMatch(/NaN|undefined|Infinity/); } }
    table.push({ source: "board", check: `${n} damaged lists`, got: none, ms: Number(((performance.now() - began) / n).toFixed(0)), worst: Number(worst.toFixed(0)) }); expect(none).toBeLessThanOrEqual(3);
  });
  it("reads values the way people write them", () => { expect(ohmsIn("4k7")).toBe(4700); expect(ohmsIn("220 Ω")).toBe(220); expect(nextUp(181)).toBe(220); expect(packIn("3S LiPo 1500 mAh")).toMatchObject({ cells: 3, ah: 1.5 }); expect(packIn("4 × AA, 6 V")).toMatchObject({ chem: "alkaline", cells: 4 }); });
});
describe("the methods table", () => {
  for (const m of CIRCUIT_METHODS) it(`"${m.name}" runs on its own example`, () => { const f = m.run(m.usual); expect(f.length).toBeGreaterThan(0); for (const x of f) { expect(x.says).not.toMatch(/NaN|undefined|Infinity/); expect(Number.isFinite(x.value)).toBe(true); } expect(m.tells && m.cannot && Object.keys(m.needs).length).toBeTruthy(); });
  it("picks a resistor for an LED", () => { expect(ledResistor(3.3, "red").says).toMatch(/180 Ω/); expect(ledResistor(2.5, "blue").ok).toBe(false); const f = CIRCUIT_METHODS.find((m) => m.id === "settled")!.run({ circuit: "V1 a 0 5\nR1 a b 1k\nR2 b 0 1k", watch: "b", most: 2 })[0]; expect(f.ok).toBe(false); expect(f.value).toBeCloseTo(2.5, 6); expect(() => CIRCUIT_METHODS.find((m) => m.id === "settled")!.run({ circuit: "V1 a 0 5\nR1 a 0 1k", watch: "zz" })).toThrow(/no wire or part called zz/); });
});
