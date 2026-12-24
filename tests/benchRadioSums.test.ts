// The sums behind transmitters, against textbooks and against themselves: a signal made sample by sample, spoiled and read back has to go wrong as often as the theory says.
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { cheby, ells, IDEAL, lowPass, match, through } from "../src/bench/radio/match";
import { faintest, LORA, needs, send, spill, wrong, type Sig, type Way } from "../src/bench/radio/signal";
import { cableLoss, cx, db, hertz, skin, swr, track, trackFor, type Cx } from "../src/bench/radio/sums";
import { Engine } from "../src/bench/sim/engine";
let e: Engine; beforeAll(async () => { e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); });
/** Reads it back, or sees how wide it spreads, after what's in its way. */
const hear = (s: Sig, way: Way) => send(e, s, { ...way, hear: true }).heard, spread = (s: Sig, way: Way) => spill(s, send(e, s, { ...way, spectrum: true }));
const near = (got: number, want: number, by: number, what = "") => expect(Math.abs(got / want - 1), `${what}: got ${got}, want ${want}`).toBeLessThan(by);

it("knows lines, skins and cables", () => {
  near(skin(1e9) * 1e6, 2.09, 0.01, "skin of copper at 1 GHz, µm"); near(track(3.0, 1.6, 4.4).ohms, 50.6, 0.02, "3 mm track on 1.6 mm FR4"); near(trackFor(50, 1.6, 4.4), 3.06, 0.02, "50 ohm track, mm"); near(track(1, 1, 1).ohms, 126.5, 0.01, "square strip in air, Hammerstad and Jensen");
  near(cableLoss("rg58", 100, 1e8), 14.8, 1e-6); near(cableLoss("lmr400", 100, 1e9), 13.5, 1e-6); near(cableLoss("lmr400", 100, 4.5e8), 8.9, 0.03, "LMR-400 at 450 MHz, its sheet"); near(swr([25, 0]), 2, 1e-9); near(swr([75, 0], 75), 1, 1e-4);
  expect(hertz("868 MHz")).toBe(868e6); expect(hertz("2.4GHz")).toBe(2.4e9); expect(hertz("no idea")).toBeNull();
});
it("fits any load to 50 ohms exactly, with perfect parts", () => {
  // Pozar's example 5.1: 200 - j100 to 100 ohms at 500 MHz takes 38.8 nH and 0.92 pF, or 46.1 nH and 2.61 pF.
  const p = ells([200, -100], 100, 5e8), v = p.map((n) => n.map((b) => `${b.way} ${b.kind} ${(b.v * (b.kind === "coil" ? 1e9 : 1e12)).toFixed(2)}`).join(", ")); expect(p).toHaveLength(2); near(p.find((n) => n[0].kind === "coil")![0].v, 38.8e-9, 0.01, v.join(" | ")); near(p.find((n) => n[0].kind === "coil")![1].v, 0.92e-12, 0.01, v.join(" | ")); near(p.find((n) => n[0].kind === "cap")![0].v, 2.61e-12, 0.01); near(p.find((n) => n[0].kind === "cap")![1].v, 46.1e-9, 0.01);
  let goes = 0; for (const z of [[12, -80], [5, 30], [300, 200], [80, -10], [50, 90], [2, 0]] as Cx[]) for (const n of ells(z, 50, 868e6)) { const t = through(n, z, 868e6, 868e6, 50, IDEAL); expect(t.z[0]).toBeCloseTo(50, 5); expect(t.z[1]).toBeCloseTo(0, 5); expect(t.gain).toBeCloseTo(0, 6); goes++; } expect(goes).toBeGreaterThan(12);
});
it("builds filters to Chebyshev's table, and they stop what they should", () => {
  // Pozar table 8.4, 0.5 dB ripple, and Matthaei for 0.1 dB.
  const g = cheby(3, 0.5); near(g[0], 1.5963, 1e-3); near(g[1], 1.0967, 1e-3); near(g[2], 1.5963, 1e-3); const h = cheby(5, 0.1); [1.1468, 1.3712, 1.975, 1.3712, 1.1468].forEach((x, i) => near(h[i], x, 1e-3));
  // A five-part 0.1 dB filter at three times its corner: Chebyshev's polynomial says 57.1 dB.
  const s = lowPass({ hz: 1e7, parts: 5, corner: 1e7, exact: true, real: IDEAL }), T = Math.cosh(5 * Math.acosh(3)), want = db(1 + (10 ** 0.01 - 1) * T * T); near(s.stops[1], want, 1e-3, "dB off the third harmonic"); near(-through(s.net, [50, 0], 1e7, 1e7, 50, IDEAL).gain, 0.1, 0.02, "ripple at the corner");
  const real = lowPass({ hz: 868e6, parts: 5 }); expect(real.loses).toBeGreaterThan(0.1); expect(real.loses).toBeLessThan(1.5); expect(real.stops[0]).toBeGreaterThan(18);
});
it("finds real parts for a real antenna over its whole band", () => {
  const z = (hz: number): Cx => { const w = 2 * Math.PI * hz; return cx.add([18, 0], [0, w * 9e-9 - 1 / (w * 1.6e-12)]); }, m = match(z, { hz: 868e6, band: 4e6 }); expect(m.length).toBeGreaterThan(1); expect(m[0].back).toBeLessThan(-10); expect(m[0].gains).toBeGreaterThan(1); expect(m[0].heat).toBeGreaterThan(0.05); expect(m[0].says).toMatch(/nH|pF/);
});
it("reads signals back as often wrong as the textbooks say", () => {
  const at: [Sig, number, number][] = [[{ mod: "bpsk", rate: 1e6 }, 4, 0.12], [{ mod: "qpsk", rate: 1e6 }, 4, 0.12], [{ mod: "psk8", rate: 1e6 }, 7, 0.15], [{ mod: "qam16", rate: 1e6 }, 8, 0.15], [{ mod: "qam64", rate: 1e6 }, 12, 0.15], [{ mod: "fsk", rate: 1e5 }, 7, 0.2]];
  for (const [s, noise, by] of at) near(hear(s, { count: 12000, noise }).wrong, wrong(s, noise), by, `${s.mod} at ${noise} dB`);
  for (const s of [{ mod: "bpsk", rate: 1e6 }, { mod: "gfsk", rate: 1e6 }, { mod: "msk", rate: 1e6 }, { mod: "ook", rate: 4e3 }, { mod: "ofdm", rate: 6e6 }, { mod: "lora", rate: 1e3, sf: 7 }] as Sig[]) expect(hear(s, { count: 200 }).wrong, s.mod).toBeLessThan(0.002);
  // Smoothed frequency shift, read simply, needs about 14 dB for one in a thousand, as Bluetooth receivers do.
  const g: Sig = { mod: "gfsk", rate: 1e6 }; let lo = 8, hi = 20; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (hear(g, { count: 12000, noise: m }).wrong > 1e-3) lo = m; else hi = m; } expect(hi).toBeGreaterThan(11.5); expect(hi).toBeLessThan(16.5);
}, 60000);
it("hears LoRa under the noise, down to Semtech's own limits", () => {
  for (const sf of [7, 9]) { const s: Sig = { mod: "lora", rate: 1, sf }, bw = 125e3, eb = (snr: number) => snr + db(2 ** sf / sf); expect(hear(s, { count: 60, noise: eb(LORA[sf] + 1) }).wrong, `sf ${sf} just above`).toBeLessThan(0.05); expect(hear(s, { count: 60, noise: eb(LORA[sf] - 6) }).wrong, `sf ${sf} well below`).toBeGreaterThan(0.3); expect(bw).toBe(125e3); }
  // The SX1276 sheet says -123 dBm at SF7 and -136 at SF12 in 125 kHz.
  near(faintest({ mod: "lora", rate: 5470, sf: 7 }), -124.5, 0.015); near(faintest({ mod: "lora", rate: 250, sf: 12 }), -137, 0.015); expect(needs({ mod: "bpsk", rate: 1e6 })).toBeCloseTo(6.8, 1);
});
it("knows how much room a signal takes, and what a pushed amplifier does to it", () => {
  const q: Sig = { mod: "qpsk", rate: 2e6, soft: 0.35 }, f: Sig = { mod: "gfsk", rate: 1e6 }, o: Sig = { mod: "ofdm", rate: 6e6 }, count = 2000, clean = spread(q, { count }), hot = spread(q, { count, bend: { drive: 1 } }), bit = spread(f, { count }); near(clean.wide, 1.2e6, 0.06, "99% of 1 Mbaud QPSK, soft 0.35"); expect(clean.next).toBeGreaterThan(35); expect(hot.next).toBeLessThan(clean.next - 5); near(bit.wide, 1.05e6, 0.12, "99% of Bluetooth's 1 Mb/s"); expect(Math.abs(spread(f, { count, bend: { drive: 3 } }).next - bit.next)).toBeLessThan(0.5);
  expect(send(e, o, { count: 60 }).peaks).toBeGreaterThan(8); expect(send(e, f, { count }).peaks).toBeLessThan(0.01); expect(send(e, { mod: "ssb", rate: 0 }).peaks).toBeCloseTo(3.01, 1);
  const out = (drive: number) => hear(o, { count: 60, bend: { drive } }).evm!; expect(out(-10)).toBeLessThan(0.06); expect(out(0)).toBeGreaterThan(0.12);
});
