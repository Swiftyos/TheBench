// When the wind tunnel stops: made-up histories whose averages are known beforehand, then a real block in the real tunnel.
import { beforeAll, describe, expect, it } from "vitest";
import { blow, type Go } from "../src/bench/lab/wind";
import { Tunnel, type Cubes, type Engine } from "../src/bench/sim/engine";
import { FAMILIES } from "../src/bench/machine";
import { filled, outside, rubbing, study } from "../src/bench/studio/study";
import { make, tools } from "./machineKit";

let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
/** A tunnel that follows a rule: `f(t)` is the drag, side and lift after `t` trips. */
const TRIP = 1000, like = (f: (t: number) => [number, number, number]): Go => { let t = 0; return (n) => { const l = Array.from({ length: n }, () => f(t++ / TRIP)), mean = (k: number) => l.reduce((a, x) => a + x[k], 0) / n, vary = (k: number) => l.reduce((a, x) => a + (x[k] - mean(k)) ** 2, 0) / n; return { drag: mean(0), side: mean(1), lift: mean(2), shake: Math.sqrt(vary(1) + vary(2)) }; }; };
describe("stops when the average has settled", () => {
  it("waits for the start to die away", () => { const r = blow(like((t) => [1 + 3 * Math.exp(-t / 0.5), 0, 0.2]), TRIP); expect(r.settled).toBe(true); expect(Math.abs(r.drag - 1)).toBeLessThan(0.02); expect(r.trips).toBeGreaterThan(2.5); expect(r.trips).toBeLessThan(3.5); expect(r.lift).toBeCloseTo(0.2, 6); expect(r.shake).toBeCloseTo(0, 6); });
  it("takes a steady wind at its word", () => { const r = blow(like(() => [0.8, 0, 0]), TRIP); expect(r).toMatchObject({ settled: true, trips: 2, drift: 0 }); expect(r.drag).toBeCloseTo(0.8, 9); });
  it("averages over swirls, and says how hard they push", () => { const wave = (t: number, k = 1) => Math.sin((k * t * 2 * Math.PI) / 0.37), r = blow(like((t) => [1 + 0.3 * wave(t, 2), 0.4 * wave(t), 0.3 * wave(t)]), TRIP); expect(r.settled).toBe(true); /* half a trip is 2.7 swirls of drag, so at worst the bit left over adds 0.3 × 0.185 / (π × 0.5) */ expect(Math.abs(r.drag - 1)).toBeLessThan(0.036); /* and a tenth of a trip is over half a swirl, which flattens it to sin(πa)/(πa) of its height, a being 0.1/0.185 */ const flat = (0.3 * Math.sin((Math.PI * 0.1) / 0.185)) / ((Math.PI * 0.1) / 0.185); expect(r.low).toBeGreaterThan(1 - flat - 0.001); expect(r.high).toBeLessThan(1 + flat + 0.001); expect(r.high - r.low).toBeGreaterThan(flat); /* 0.4 and 0.3 together make a swing of 0.5, and a swing strays 0.707 of its height */ expect(r.shake).toBeCloseTo(0.5 / Math.SQRT2, 1); });
  it("gives up on one that keeps changing, and says so", () => { const r = blow(like((t) => [1 + 0.4 * t, 0, 0]), TRIP); expect(r.settled).toBe(false); expect(r.trips).toBe(4); expect(r.drift).toBeGreaterThan(0.05); expect(r.low).toBeLessThan(r.high); });
  it("says so when the sums break, and gives no number", () => { expect(() => blow(like(() => [NaN, 0, 0]), TRIP)).toThrow(/broke up/); });
  it("reports how far along it is, and never goes backwards", () => { const told: number[] = []; blow(like((t) => [1 + t, 0, 0]), TRIP, { tell: (x) => told.push(x) }); expect(told[0]).toBe(0); expect(told).toEqual([...told].sort((a, b) => a - b)); expect(told.at(-1)).toBeLessThan(1); });
});
describe("air rubbing along a body", () => {
  it("is what's in the books for a flat plate", () => { /* Schlichting's line gives 0.00447 at a Reynolds number of a million, and 0.00300 at ten million */ expect(rubbing(1, 1, 15)).toBeCloseTo(0.00447, 5); expect(rubbing(1, 10, 15)).toBeCloseTo(0.003, 5); });
  it("knows the outside of a tube and a ball", () => {
    const make = (n: number, f: (x: number, y: number, z: number) => boolean): Cubes => { const on = new Uint8Array(n ** 3); let count = 0; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) if (f(x + 0.5 - n / 2, y + 0.5 - n / 2, z + 0.5 - n / 2)) { on[i] = 1; count++; } return { n: [n, n, n], h: 1, lo: [0, 0, 0], count, on }; };
    const tube = outside(make(50, (x, y, z) => Math.abs(x) < 20 && Math.hypot(y, z) < 5)), ball = outside(make(50, (x, y, z) => Math.hypot(x, y, z) < 20)); expect(tube / (Math.PI * 10 * 40 + 2 * Math.PI * 25)).toBeGreaterThan(0.85); expect(tube / (Math.PI * 10 * 40 + 2 * Math.PI * 25)).toBeLessThan(1.15); expect(ball / (4 * Math.PI * 400)).toBeGreaterThan(0.85); expect(ball / (4 * Math.PI * 400)).toBeLessThan(1.2);
  });
});
describe("in the real tunnel", () => {
  it("a block settles at what a much longer run gives", () => {
    const n: [number, number, number] = [48, 24, 24], on = new Uint8Array(n[0] * n[1] * n[2]); let front = 0; for (let z = 9; z < 15; z++) for (let y = 9; y < 15; y++) { front++; for (let x = 14; x < 20; x++) on[x + n[0] * (y + n[1] * z)] = 1; }
    const c: Cubes = { n, h: 1, lo: [0, 0, 0], count: front * 6, on }, trip = Math.ceil(n[0] / 0.08), run = (o: object) => { const t = new Tunnel(e, c, 0.08, 2e-5, 0.12); try { return blow((k) => t.run(k, front), trip, o); } finally { t.free(); } }, usual = run({}); expect(usual.settled).toBe(true);
    // A block's wake drifts slowly by itself, so any half trip can be 5% off. The yardstick is everything after the second of twenty trips.
    const t = new Tunnel(e, c, 0.08, 2e-5, 0.12); let long = 0; try { t.run(trip * 2, front); long = t.run(trip * 18, front).drag; } finally { t.free(); } expect(Math.abs(usual.drag / long - 1), `${usual.drag.toFixed(3)} after ${usual.trips} trips, ${long.toFixed(3)} over 20`).toBeLessThan(0.05);
  }, 120000);
});
/** A tube along x with a skin and no ends, `gap` of it cut away round the top. */
const tube = (d: number, long: number, gap = 0) => { const N = 48, positions: number[] = [], triangles: number[] = []; for (let i = 0; i <= N; i++) { const a = Math.PI / 2 + gap / 2 + ((2 * Math.PI - gap) * i) / N; for (const x of [0, long]) positions.push(x, (Math.cos(a) * d) / 2, (Math.sin(a) * d) / 2); if (i < N) { const k = i * 2; triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } return { positions, triangles }; };
describe("what goes into the tunnel", () => {
  it("is solid, however thin its skin and whatever's been left open", () => {
    for (const gap of [0, 0.6]) { const c = filled([tube(100, 400, gap)], 7), want = (Math.PI * 100 ** 2) / 4; expect((c.frontal * 49) / want, `seen from the front, ${gap} open`).toBeGreaterThan(0.93); expect((c.frontal * 49) / want).toBeLessThan(1.15); expect((c.count * 343) / (want * 400), `filled, ${gap} open`).toBeGreaterThan(0.93); expect((c.count * 343) / (want * 400)).toBeLessThan(1.15); }
  });
  it("keeps two things apart when there's room for wind between them", () => { const a = tube(60, 200), b = { ...a, positions: a.positions.map((v, i) => (i % 3 === 1 ? v + 120 : v)) }, one = filled([a], 6), two = filled([a, b], 6); expect(two.count / one.count).toBeGreaterThan(1.8); expect(two.count / one.count).toBeLessThan(2.2); });
  it("is a rocket nose first, and drags what the handbook says", () => {
    const b = make(FAMILIES.rocket), t = b.m.tests.find((x) => x.kind === "tunnel")!; if (t.kind !== "tunnel") throw new Error("no tunnel"); const { findings: [f], sheet: s } = study(e, b, t.id), q = 0.5 * 1.225 * t.speed ** 2;
    // OpenRocket's handbook, body only: base 0.12 + 0.13 M², and skin 1 / (1.5 ln Re - 5.6)² over a wet area of about four lengths over widths.
    const d = Math.sqrt((t.area! * 4) / Math.PI), long = Math.max(...b.bulk.map((x, i) => (/^tube/.test(b.m.items[i].type) ? Math.max(...x.hi.map((v, k) => v - x.lo[k])) : 0))) / 1000, M = t.speed / 340, book = 0.12 + 0.13 * M * M + (4 * long) / d / (1.5 * Math.log((t.speed * long) / 1.5e-5) - 5.6) ** 2, got = f.value / q / t.area!; expect(f.says).toMatch(/Without its fins/); expect(got / book, `${got.toFixed(2)}, the handbook ${book.toFixed(2)}`).toBeGreaterThan(0.7); expect(got / book).toBeLessThan(1.5);
    // Its picture stands up: the wind comes down, the rocket is upright on its own axis, and the thin end is on top.
    const { w, h, hole, flow, place, size } = s!, step = size[1] / h, rows = Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => hole![i + w * j]).reduce((a, x) => a + x, 0)), on = rows.map((x, j) => (x ? j : -1)).filter((j) => j >= 0), z = (j: number) => place!.at[2] + (j + 0.5 - h / 2) * step; expect(flow![(Math.floor(w / 2) + w * (h - 1)) * 2 + 1]).toBeLessThan(-0.7); expect(z(on[on.length - 1]) - z(on[0])).toBeGreaterThan(long * 1000 * 0.95); expect(z(on[0])).toBeGreaterThan(-60); expect(rows[on[on.length - 1]]).toBeLessThan(rows[on[Math.floor(on.length / 2)]]); expect(Math.abs(place!.at[0])).toBeLessThan(step * 2);
  }, 240000);
});
