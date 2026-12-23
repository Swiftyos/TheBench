// When the wind tunnel stops: made-up histories whose averages are known beforehand, then a real block in the real tunnel.
import { beforeAll, describe, expect, it } from "vitest";
import { blow, type Go } from "../src/bench/lab/wind";
import { Tunnel, type Cubes, type Engine } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
/** A tunnel that follows a rule: `f(t)` is the drag, side and lift after `t` trips. */
const TRIP = 1000, like = (f: (t: number) => [number, number, number]): Go => { let t = 0; return (n) => { const l = Array.from({ length: n }, () => f(t++ / TRIP)), mean = (k: number) => l.reduce((a, x) => a + x[k], 0) / n, vary = (k: number) => l.reduce((a, x) => a + (x[k] - mean(k)) ** 2, 0) / n; return { drag: mean(0), side: mean(1), lift: mean(2), shake: Math.sqrt(vary(1) + vary(2)) }; }; };
describe("stops when the average has settled", () => {
  it("waits for the start to die away", () => { const r = blow(like((t) => [1 + 3 * Math.exp(-t / 0.5), 0, 0.2]), TRIP); expect(r.settled).toBe(true); expect(Math.abs(r.drag - 1)).toBeLessThan(0.02); expect(r.trips).toBeGreaterThan(2.5); expect(r.trips).toBeLessThan(3.5); expect(r.lift).toBeCloseTo(0.2, 6); expect(r.shake).toBeCloseTo(0, 6); });
  it("takes a steady wind at its word", () => { const r = blow(like(() => [0.8, 0, 0]), TRIP); expect(r).toMatchObject({ settled: true, trips: 2, drift: 0 }); expect(r.drag).toBeCloseTo(0.8, 9); });
  it("averages over swirls, and says how hard they push", () => { const wave = (t: number, k = 1) => Math.sin((k * t * 2 * Math.PI) / 0.37), r = blow(like((t) => [1 + 0.3 * wave(t, 2), 0.4 * wave(t), 0.3 * wave(t)]), TRIP); expect(r.settled).toBe(true); /* half a trip is 2.7 swirls of drag, so at worst the bit left over adds 0.3 × 0.185 / (π × 0.5) */ expect(Math.abs(r.drag - 1)).toBeLessThan(0.036); /* and a tenth of a trip is over half a swirl, which flattens it to sin(πa)/(πa) of its height, a being 0.1/0.185 */ const flat = (0.3 * Math.sin((Math.PI * 0.1) / 0.185)) / ((Math.PI * 0.1) / 0.185); expect(r.low).toBeGreaterThan(1 - flat - 0.001); expect(r.high).toBeLessThan(1 + flat + 0.001); expect(r.high - r.low).toBeGreaterThan(flat); /* 0.4 and 0.3 together make a swing of 0.5, and a swing strays 0.707 of its height */ expect(r.shake).toBeCloseTo(0.5 / Math.SQRT2, 1); });
  it("gives up on one that keeps changing, and says so", () => { const r = blow(like((t) => [1 + 0.4 * t, 0, 0]), TRIP); expect(r.settled).toBe(false); expect(r.trips).toBe(4); expect(r.drift).toBeGreaterThan(0.05); expect(r.low).toBeLessThan(r.high); });
  it("reports how far along it is, and never goes backwards", () => { const told: number[] = []; blow(like((t) => [1 + t, 0, 0]), TRIP, { tell: (x) => told.push(x) }); expect(told[0]).toBe(0); expect(told).toEqual([...told].sort((a, b) => a - b)); expect(told.at(-1)).toBeLessThan(1); });
});
describe("in the real tunnel", () => {
  it("a block settles at what a run twice as long gives", () => {
    const n: [number, number, number] = [48, 24, 24], on = new Uint8Array(n[0] * n[1] * n[2]); let front = 0; for (let z = 9; z < 15; z++) for (let y = 9; y < 15; y++) { front++; for (let x = 14; x < 20; x++) on[x + n[0] * (y + n[1] * z)] = 1; }
    const c: Cubes = { n, h: 1, lo: [0, 0, 0], count: front * 6, on }, trip = Math.ceil(n[0] / 0.08), run = (o: object) => { const t = new Tunnel(e, c, 0.08, 2e-5, 0.12); try { return blow((k) => t.run(k, front), trip, o); } finally { t.free(); } }, usual = run({}), long = run({ near: 0, most: 8 }); expect(usual.settled).toBe(true); expect(long.trips).toBe(8); expect(Math.abs(usual.drag / long.drag - 1), `${usual.drag.toFixed(3)} after ${usual.trips} trips, ${long.drag.toFixed(3)} after ${long.trips}`).toBeLessThan(0.05);
  }, 120000);
});
