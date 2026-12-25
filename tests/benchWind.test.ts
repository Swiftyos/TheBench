// When the wind tunnel stops: made-up histories whose averages are known beforehand, then a real block in the real tunnel.
import { beforeAll, describe, expect, it } from "vitest";
import { blow, started, type Go } from "../src/bench/lab/wind";
import { Tunnel, type Cubes, type Engine } from "../src/bench/sim/engine";
import { FAMILIES } from "../src/bench/machine";
import { filled, outside, rubbing, study } from "../src/bench/studio/study";
import { make, tools } from "./machineKit";

let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
/** A tunnel that follows a rule: `f(t)` is the drag, side and lift after `t` trips. */
const TRIP = 1000, like = (f: (t: number) => [number, number, number]): Go => { let t = 0; return (n) => { const l = Array.from({ length: n }, () => f(t++ / TRIP)), mean = (k: number) => l.reduce((a, x) => a + x[k], 0) / n, vary = (k: number) => l.reduce((a, x) => a + (x[k] - mean(k)) ** 2, 0) / n; return { drag: mean(0), side: mean(1), lift: mean(2), shake: Math.sqrt(vary(1) + vary(2)) }; }; };
/** The same dice every time. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
/** A made-up wake whose true drag is 1. Swirls come in spells of every length up to six trips, so its average evens out as slowly as a real one: averages over 0.1, 1 and 15 trips stray by 7, 5 and 2.3%, where our plane's strayed by 7, 5 and 2.1% and our rocket's by 11, 5 and 2.3%. */
const wake = (seed: number, big = 1): Go => { const go = dice(seed), bell = () => Math.sqrt(-2 * Math.log(1 - go())) * Math.cos(2 * Math.PI * go()), spells = [[1, 0.05], [4, 0.04], [16, 0.03], [60, 0.02]].map(([long, size]) => ({ keep: Math.exp(-1 / long), size, at: bell() })); return () => { let d = 1; for (const s of spells) { d += big * s.size * s.at; s.at = s.keep * s.at + Math.sqrt(1 - s.keep ** 2) * bell(); } return { drag: d, side: 0, lift: 0, shake: 0 }; }; };
const patient = { wait: Infinity };
describe("stops when the average is sure enough", () => {
  it("leaves the start out", () => { const r = blow(like((t) => [1 + 3 * Math.exp(-t / 0.5), 0, 0.2]), TRIP, patient); expect(r.sure).toBe(true); expect(Math.abs(r.drag - 1)).toBeLessThan(0.02); expect(Math.abs(r.drag - 1)).toBeLessThan(r.give); expect(r.lift).toBeCloseTo(0.2, 6); expect(r.shake).toBeCloseTo(0, 6); });
  it("takes a steady wind at its word", () => { const r = blow(like(() => [0.8, 0, 0]), TRIP, patient); expect(r).toMatchObject({ sure: true, trips: 4 }); expect(r.give).toBeLessThan(1e-9); expect(r.drag).toBeCloseTo(0.8, 9); });
  it("averages over swirls, and says how hard they push", () => { const wave = (t: number, k = 1) => Math.sin((k * t * 2 * Math.PI) / 0.37), r = blow(like((t) => [1 + 0.3 * wave(t, 2), 0.4 * wave(t), 0.3 * wave(t)]), TRIP, patient); /* two trips are 10.8 swirls of drag, so at worst the bit left over adds 0.3 × 0.185 / (π × 2) */ expect(Math.abs(r.drag - 1)).toBeLessThan(0.0089); expect(Math.abs(r.drag - 1)).toBeLessThan(r.give); /* 0.4 and 0.3 together make a swing of 0.5, and a swing strays 0.707 of its height */ expect(r.shake).toBeCloseTo(0.5 / Math.SQRT2, 1); });
  it("gives up on one that keeps changing, and says so", () => { const r = blow(like((t) => [1 + 0.4 * t, 0, 0]), TRIP, patient); expect(r.sure).toBe(false); expect(r.trips).toBe(40); expect(r.give).toBeGreaterThan(0.2); });
  it("stops after four trips when time is up, however unsure", () => { let ms = 0; const slow = () => (ms += 1000), r = blow(like((t) => [1 + 0.4 * t, 0, 0]), TRIP, { wait: 30000, clock: slow }); expect(r.trips).toBe(4); expect(r.sure).toBe(false); let quick = 0; const q = blow(like((t) => [1 + 0.4 * t, 0, 0]), TRIP, { wait: 30000, clock: () => (quick += 250) }); expect(q.trips).toBeGreaterThan(11); expect(q.trips).toBeLessThan(13); });
  it("doesn't trust a drag that holds steady before the wake has begun to swing", () => {
    // Both sides of the wake match at first. The swing grows tenfold a trip, and the drag climbs from 0.81 to 1 as it takes over in the sixth, as a flat plate's does.
    const swing = (t: number) => Math.min(0.02, 1e-7 * 10 ** t), plate = like((t) => [t < 5.3 ? 0.81 : 1, swing(t) * Math.sin(2 * Math.PI * t * 10), 0]), quick = blow(plate, TRIP); expect(quick.trips).toBe(4); expect(quick.drag).toBeCloseTo(0.81, 6); expect(quick.sure).toBe(false); expect(quick.give).toBeGreaterThanOrEqual(0.19 / 0.81 - 0.04); expect(Math.abs(quick.drag - 1)).toBeLessThanOrEqual(quick.give);
    const swings = (t: number) => 1e-7 * 10 ** t, long = blow(like((t) => [t < 5.3 ? 0.81 : 1, Math.min(0.02, swings(t)) * Math.sin(2 * Math.PI * t * 10), 0]), TRIP, patient); expect(long.sure).toBe(true); expect(long.trips).toBeGreaterThan(8); expect(Math.abs(long.drag - 1)).toBeLessThan(Math.max(0.005, long.give));
  });
  it("knows when the start is over", () => {
    const each = (l: number[]) => l.flatMap((x) => Array.from({ length: 10 }, () => x)); expect(started(each([1e-7, 1e-6, 1e-5, 1e-4]))).toEqual({ trips: 3, over: false }); expect(started(each([1e-5, 1e-3, 0.02, 0.018, 0.022]))).toEqual({ trips: 2, over: true }); expect(started(each([1e-5, 1e-3, 0.02, 0.018]))).toEqual({ trips: 2, over: false });
    // One that swings from the first, and one that never does.
    expect(started(each([0.3, 0.02, 0.02, 0.03]))).toEqual({ trips: 0, over: true }); expect(started(each([0, 0, 0, 0]))).toEqual({ trips: 0, over: true });
  });
  it("says so when the sums break, and gives no number", () => { expect(() => blow(like(() => [NaN, 0, 0]), TRIP)).toThrow(/broke up/); });
  it("reports how far along it is, and never goes backwards", () => { const told: number[] = []; blow(like((t) => [1 + t, 0, 0]), TRIP, { ...patient, tell: (x) => told.push(x) }); expect(told[0]).toBe(0); expect(told).toEqual([...told].sort((a, b) => a - b)); expect(told.at(-1)).toBeLessThan(1); });
  it("is right about how sure it is, nine times in ten", () => {
    for (const how of [patient, { most: 4 }]) { const runs = Array.from({ length: 300 }, (_, k) => blow(wake(k + 1), TRIP, how)), right = runs.filter((r) => Math.abs(r.drag - 1) <= r.give * r.drag).length / runs.length; expect(right, JSON.stringify(how)).toBeGreaterThanOrEqual(0.9); }
  });
  it("goes on for longer when the wake is wilder, and ends up nearer than four trips would", () => { const off = (big: number, how: object) => { const l = Array.from({ length: 200 }, (_, k) => blow(wake(k + 1, big), TRIP, how)); return { trips: l.reduce((a, r) => a + r.trips, 0) / l.length, far: Math.sqrt(l.reduce((a, r) => a + (r.drag - 1) ** 2, 0) / l.length) }; }, calm = off(0.2, patient), wild = off(1, patient), short = off(1, { most: 4 }); expect(calm.trips).toBeLessThan(5); expect(wild.trips).toBeGreaterThan(calm.trips * 2); expect(wild.far).toBeLessThan(short.far * 0.75); });
});
describe("air rubbing along a body", () => {
  it("is what's in the books for a flat plate", () => { /* Schlichting's line gives 0.00447 at a Reynolds number of a million, and 0.00300 at ten million */ expect(rubbing(1, 1, 15)).toBeCloseTo(0.00447, 5); expect(rubbing(1, 10, 15)).toBeCloseTo(0.003, 5); });
  it("knows the outside of a tube and a ball", () => {
    const make = (n: number, f: (x: number, y: number, z: number) => boolean): Cubes => { const on = new Uint8Array(n ** 3); let count = 0; for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) if (f(x + 0.5 - n / 2, y + 0.5 - n / 2, z + 0.5 - n / 2)) { on[i] = 1; count++; } return { n: [n, n, n], h: 1, lo: [0, 0, 0], count, on }; };
    const tube = outside(make(50, (x, y, z) => Math.abs(x) < 20 && Math.hypot(y, z) < 5)), ball = outside(make(50, (x, y, z) => Math.hypot(x, y, z) < 20)); expect(tube / (Math.PI * 10 * 40 + 2 * Math.PI * 25)).toBeGreaterThan(0.85); expect(tube / (Math.PI * 10 * 40 + 2 * Math.PI * 25)).toBeLessThan(1.15); expect(ball / (4 * Math.PI * 400)).toBeGreaterThan(0.85); expect(ball / (4 * Math.PI * 400)).toBeLessThan(1.2);
  });
});
describe("in the real tunnel", () => {
  it("a block comes out at what a much longer run gives, and as near as it says", () => {
    const n: [number, number, number] = [48, 24, 24], on = new Uint8Array(n[0] * n[1] * n[2]); let front = 0; for (let z = 9; z < 15; z++) for (let y = 9; y < 15; y++) { front++; for (let x = 14; x < 20; x++) on[x + n[0] * (y + n[1] * z)] = 1; }
    const c: Cubes = { n, h: 1, lo: [0, 0, 0], count: front * 6, on }, trip = Math.ceil(n[0] / 0.08), run = (o: object) => { const t = new Tunnel(e, c, 0.08, 2e-5, 0.12); try { return blow((k) => t.run(k, front), trip, o); } finally { t.free(); } }, usual = run({ wait: Infinity }); expect(usual.sure).toBe(true);
    // A block's wake drifts slowly by itself, so any half trip can be 5% off. The yardstick is everything after the second of twenty trips.
    const t = new Tunnel(e, c, 0.08, 2e-5, 0.12); let long = 0; try { t.run(trip * 2, front); long = t.run(trip * 18, front).drag; } finally { t.free(); } expect(Math.abs(usual.drag / long - 1), `${usual.drag.toFixed(3)} after ${usual.trips} trips, ${long.toFixed(3)} over 20`).toBeLessThan(Math.min(0.05, usual.give * 1.4)); /* the yardstick strays as well */
  }, 120000);
  it("a flat plate face on owns up to how far out it may be after four trips", () => {
    // Its wake hasn't begun to swing by then, so it holds steady at a fifth too little. Over trips 10 to 50 it averages 1.413.
    const n: [number, number, number] = [48, 24, 24], on = new Uint8Array(n[0] * n[1] * n[2]); for (let z = 8; z < 16; z++) for (let y = 8; y < 16; y++) for (let x = 14; x < 16; x++) on[x + n[0] * (y + n[1] * z)] = 1;
    const t = new Tunnel(e, { n, h: 1, lo: [0, 0, 0], count: 128, on }, 0.08, 2e-5, 0.12); try { const r = blow((k) => t.run(k, 64), Math.ceil(n[0] / 0.08)); expect(r.trips).toBe(4); expect(r.sure).toBe(false); expect(1.413 / r.drag).toBeGreaterThan(1.15); expect(Math.abs(r.drag / 1.413 - 1)).toBeLessThan(r.give); } finally { t.free(); }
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
  }, 480000);
});
