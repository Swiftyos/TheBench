// Whole transmitters: that the levels add up, the circuit does what its designer's equations say, nothing leaks past the law without a word, and it reaches as far as the sums allow.
import { appendFileSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { classE, settle, transmit, type Tx } from "../src/bench/radio/chain";
import { edge, horizon, lost, reach, tallFor } from "../src/bench/radio/link";
import { transmitterChecks } from "../src/bench/radio/report";
import { sendOver } from "../src/bench/radio/whatif";
import { AMPS, CHIPS } from "../src/bench/radio/parts";
import { allowed, keepOff, OPEN, stray } from "../src/bench/radio/rules";
import { MODS } from "../src/bench/radio/signal";
import { dbm, watts } from "../src/bench/radio/sums";
import { Engine } from "../src/bench/sim/engine";
let e: Engine; beforeAll(async () => { e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); });
const near = (got: number, want: number, by: number, what = "") => expect(Math.abs(got / want - 1), `${what}: got ${got}, want ${want}`).toBeLessThan(by);
const tell = (t: Tx) => { if (process.env.OUT) appendFileSync(process.env.OUT, `${t.set.mhz} MHz ${t.set.mod} ${t.set.dbm} dBm: ${t.steps.map((s) => `${s.name} ${s.out.toFixed(1)}`).join(" > ")} | ${(t.milliamps).toFixed(0)} mA ${t.hot.toFixed(0)}C evm ${t.evm?.toFixed(3)} next ${t.next.toFixed(0)} wide ${(t.wide / 1e3).toFixed(1)}k hears ${t.faintest.toFixed(0)} reach ${t.reach.town.toFixed(0)}/${t.reach.clear.toFixed(0)} leaks ${t.leaks.map((l) => `${l.dbm.toFixed(0)}<${l.most.toFixed(0)}`).join(" ")} short ${t.short.toFixed(1)} ${t.allowed.ok}\n`); };

describe("the output stage", () => {
  it("gives the watts and the efficiency class E promises", () => {
    // The perfect one is held to the textbook in engine/tests/stage.rs. This is an ordinary one, designed by the engine and checked by the circuit simulator from cold.
    const s = classE(e, { watts: 5, volts: 12, hz: 7.1e6, on: 0.01 }); near(s.watts, 5, 0.03, "watts"); near(s.peak, 3.56 * 12, 0.04, "highest volts across it"); expect(s.good).toBeGreaterThan(0.93); expect(s.slam).toBeLessThan(0.6);
    const worn = classE(e, { watts: 5, volts: 12, hz: 7.1e6, on: 1.5 }); expect(worn.good).toBeLessThan(0.93); expect(worn.good).toBeGreaterThan(0.7);
  });
});
describe("how far it reaches", () => {
  it("agrees with Friis, and with the two-ray sum over ground", () => { near(lost("clear", 1000, 868e6), 91.2, 0.002, "dB over 1 km of clear air at 868 MHz"); near(lost("clear", 1, 2.44e9), 40.2, 0.002); near(lost("ground", 5000, 868e6, [2, 2]), 40 * Math.log10(5000) - 20 * Math.log10(4), 1e-6); near(horizon([1.5, 1.5]) / 1000, 10.1, 0.02, "km to the horizon at head height"); near(reach({ eirp: 0, other: 0, faintest: -91.2, hz: 868e6, spare: 0 }, "clear"), 1000, 0.01); });
  it("never sends through the ground, however strong it is", () => {
    const l = { eirp: 60, other: 2, faintest: -124, hz: 145e6 }; expect(reach(l, "ground")).toBeCloseTo(horizon([1.5, 1.5]), 0); near(reach(l, "clear") / 1000, 719, 0.01, "km to a balloon 30 km up: 4.12 times the two square roots"); expect(edge("clear", [1.5, 1.5], 1.2e6), "to a satellite").toBe(Infinity); expect(reach(l, "indoors"), "no bigger than a building").toBe(300); expect(transmit(e, settle(e, { mhz: 145.5, mod: "fm", ham: true, dbm: 37, far: 20000, place: "ground" })).reach.indoors, "asked for across fields, not indoors").toBe(300); near(horizon([tallFor(20000), tallFor(20000)]), 20000, 0.05);
    const at = (x: Parameters<typeof settle>[1]) => { const t = transmit(e, settle(e, x)); return { t, c: transmitterChecks(t).find((c) => c.id === "reach")! }; }, far = at({ mhz: 145.5, mod: "fm", ham: true, dbm: 37, far: 20000, place: "ground" }); expect(far.c).toMatchObject({ state: "stop" }); expect(far.c.says).toMatch(/ground hides one from the other past 10 km.*both 6 m up/); expect(sendOver(e, far.t, 20000, "ground").hidden).toBeGreaterThan(10000); expect(sendOver(e, far.t, 5000, "ground").hidden).toBeUndefined();
    expect(at({ mhz: 145.5, mod: "fm", ham: true, dbm: 37, far: 5000, place: "ground" }).c.state).toBe("ok"); /* Long waves come back off the sky, so that's a warning. */ expect(at({ mhz: 14.2, mod: "ssb", ham: true, dbm: 38, far: 50000, place: "ground" }).c).toMatchObject({ state: "warn" });
  });
});
describe("the law", () => {
  it("knows its own bands", () => {
    expect(allowed(868.3e6, 125e3, "EU").band?.id).toBe("eu868"); near(dbm(allowed(868.3e6, 125e3, "EU").most), 16.1, 0.01, "14 dBm ERP is 16.1 dBm EIRP"); expect(allowed(869.525e6, 125e3, "EU").band?.id).toBe("eu8694"); expect(allowed(900e6, 1e5, "EU").ok).toBe(false); expect(allowed(915e6, 6e5, "US").most).toBe(4); near(dbm(allowed(915e6, 1e5, "US").most), -1.25, 0.01, "50 mV/m at 3 m");
    expect(allowed(151.88e6, 11e3, "US").band?.id).toBe("usmurs"); expect(allowed(153e6, 11e3, "US").ok, "between MURS channels").toBe(false); expect(allowed(145.5e6, 12e3, "EU").ok).toBe(false); expect(allowed(145.5e6, 12e3, "EU", true).ok).toBe(true); expect(allowed(1575.42e6, 2e6, "EU").says).toMatch(/GPS/); expect(allowed(121.5e6, 1e4, "US", true).ok).toBe(false); near(stray(1.83e9, "US").dbm, -41.2, 0.005, "500 µV/m at 3 m"); near(keepOff(4, 2.44e9), 0.178, 0.02); for (const b of OPEN) expect(b.from).toBeLessThan(b.to);
  });
});
describe("whole transmitters", () => {
  const asks: Parameters<typeof settle>[1][] = [{ far: 2000 }, { far: 100, mhz: 2440 }, { mod: "fm", ham: true, dbm: 37 }, { mod: "cw", mhz: 7.03, ham: true, dbm: 33 }, { mod: "ssb", mhz: 14.2, ham: true, dbm: 38 }, { mod: "ofdm", kbps: 6000, mhz: 2440, dbm: 15 }, { mhz: 433.92, mod: "ook", kbps: 2 }, { where: "US", far: 5000, mhz: 915 }, { mod: "qam16", mhz: 2440, kbps: 4000, dbm: 10 }, { mod: "gfsk", kbps: 50, mhz: 868.3, dbm: 27 }];
  it.each(asks)("adds up from chip to air: %o", (a) => {
    const t = transmit(e, settle(e, a)); tell(t); let l = t.steps[0].out; for (const s of t.steps.slice(1)) { expect(s.out, s.name).toBeCloseTo(l + s.gain, 6); l = s.out; } expect(l).toBeCloseTo(t.eirp, 6); expect(t.short, "short of the power asked for").toBeLessThan(0.6); expect(t.watts).toBeCloseTo(watts(t.dbm), 9);
    // It can't put out more than goes in.
    expect(t.watts).toBeLessThan((t.milliamps / 1000) * t.set.volts); near(t.steps.reduce((q, x) => q + (x.draws ?? 0), 0), t.milliamps, 0.001, "each stage's share of the battery adds up"); for (const k of t.leaks) expect(k.dbm, `harmonic ${k.times}`).toBeLessThan(k.most + 0.01); expect(t.heard.wrong).toBeLessThan(0.002); if (t.evm !== undefined) expect(t.evm).toBeLessThan(0.13); expect(t.hot).toBeLessThan(130); if (t.allowed.band && a.dbm === undefined) { expect(t.eirp).toBeLessThanOrEqual(dbm(t.allowed.band.eirp) + 0.3); if (t.allowed.band.out) expect(t.dbm).toBeLessThanOrEqual(dbm(t.allowed.band.out) + 0.01); } expect(t.reach.clear).toBeGreaterThanOrEqual(t.reach.town);
  });
  it("has parts for every kind of signal", () => { for (const m of MODS) expect(CHIPS.some((c) => c.mods.includes(m.id)), m.id).toBe(true); for (const a of AMPS) { expect(a.good).toBeLessThan(0.95); expect(a.harm).toHaveLength(4); } });
  it("splatters when it's pushed", () => { const s = settle(e, { mod: "ssb", mhz: 14.2, ham: true, dbm: 38 }), ok = transmit(e, s), hard = transmit(e, { ...s, amp: "rd16", dbm: 47 }); expect(hard.short).toBeGreaterThan(3); expect(ok.next).toBeGreaterThan(20); });
});
