// How warm things get in a closed box: the sums against published figures, and the guardrail that stops a design when something inside runs too hot. Set HEAT_TABLE to a path to have the comparison written out.
import { readFileSync, writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { airIn, areaOf, boxed, carries, draught, FAN, mixing, settled, skinOf, STILL, THROUGH, walls, type Case, type Warm } from "../src/bench/lab/heat";
import { assemble, Maker, type Test } from "../src/bench/machine/model";
import { box } from "../src/bench/machine/solid";
import type { Engine, Vec } from "../src/bench/sim/engine";
import { strong } from "../src/bench/studio/checks";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
type Row = [check: string, published: number, got: number, allow: number, why?: string]; const table: Record<string, unknown>[] = []; type Box = Test & { kind: "warm" };
const held = (source: string, ...rows: Row[]) => { for (const [check, published, got, allow, why] of rows) { const off = published ? (got / published - 1) * 100 : got; table.push({ source, check, published, got: Number(got.toPrecision(5)), off: Number(off.toFixed(2)), allow, why }); expect.soft(Math.abs(off), `${source}, ${check}: ${got} where it says ${published}`).toBeLessThanOrEqual(allow); } };
afterAll(() => { if (process.env.HEAT_TABLE) writeFileSync(process.env.HEAT_TABLE, JSON.stringify(table, null, 1)); });
/** A box as a machine writes it down, from the same sums the machine uses. */
const shut = (size: Vec, watts: { at: Vec; size: Vec; w: number; max?: number; name?: string }[], o: Partial<Case> = {}): Box => { const c: Case = { size, ...o }, a = airIn(c, watts.reduce((s, w) => s + w.w, 0)); return { kind: "warm", id: "case", name: "Warm things in the case", says: "Everything working at once", size, watts: watts.map((w, i) => ({ max: 75, name: `board ${i + 1}`, ...w })), vent: a.litres, blown: !!o.fan, skin: o.skin, wall: o.wall, rise: a.rise, room: 25 }; };
/** The way a machine works it out while it's being put together, as a share of the way to the limit. */
const share = (t: Box) => { const c: Case = { size: t.size, skin: t.skin, wall: t.wall, fan: t.blown ? t.vent : undefined }, w = t.watts.map((x) => ({ ...x, area: x.area ?? areaOf(x.size) })); return Math.max(...settled(c, w, t.room).map((x, i) => (x - t.room) / (t.watts[i].max - t.room))); }, inside = (t: Box, n?: number) => Number(/[\d.]+/.exec(boxed(e, t, n).finding.sums!.find(([w]) => w === "Air inside")![1])![0]) - 25;

describe("the sums", () => {
  it("lets out what makers of closed plastic boxes publish", () => {
    for (const size of [[200, 150, 100], [90, 60, 30], [500, 400, 200]] as Vec[]) held("Rittal, sheet steel 5.5 and plastic 3.5 W/m²K", [`${size.join(" × ")} mm box, W/m²K`, 3.5, walls({ size }) / skinOf({ size }), 0.5]); expect(THROUGH).toBe(3.5);
    held("By hand", ["skin of a 200 × 150 × 100 mm box, m²", 0.13, skinOf({ size: [200, 150, 100] }), 1e-9], ["10 W in it, shut, °C over the room", 10 / (3.5 * 0.13), airIn({ size: [200, 150, 100] }, 10).rise, 0.5]);
  });
  it("breathes as much as a published worked example", () => {
    // Misale, Electronics Cooling, 1 September 1997: a 100 × 152 × 254 mm case, 30 degrees warmer inside on average, 0.2 m between its vents and 643 mm² of opening, loses 10 W to the air going through.
    const l = draught(643, 200, 30); held("Misale 1997, air-cooled boards in ventilated enclosures", ["heat carried off by air, W", 10, carries(l) * 30, 7, "slots lose 1.7 velocity heads here"]);
    expect(draught(643, 200, 0)).toBe(0); expect(draught(643, 400, 30) / l).toBeCloseTo(Math.SQRT2, 9); expect(draught(1286, 200, 30) / l).toBeCloseTo(2, 9);
  });
  it("warms a bare board as much as one was measured", () => {
    // A Raspberry Pi Zero 2 W, 65 × 30 mm, taking 2.9 W in the open, levels off near 63 °C in a 20-odd degree room.
    held("A bare Pi Zero 2 W at 2.9 W", ["°C over the room", 40, 2.9 / (STILL * areaOf([65, 30, 5])), 25, "STILL is set from this, for a board with its parts on"]);
  });
  it("counts the warm air round a board once", () => {
    // Skins are measured in an open room, with the patch of air a board warms round itself. So in a box as big as a room it has to read just what it read there, and in a small one that much over the air inside.
    const size: Vec = [65, 30, 5], area = areaOf(size), open = 2.9 / (STILL * area), over = (L: number, cubes?: number) => { const c: Case = { size: [L, L, L], wall: 0 }; return settled(c, [{ w: 2.9, area, max: 80, at: [0, 0, L / 2], size }], 0, cubes)[0] - airIn(c, 2.9).rise; };
    held("The same board in the open", ...[150, 300, 1000, 3000].map((L): Row => [`2.9 W in a ${L} mm box, °C over the air inside`, open, over(L), 3, "the patch comes off the study's own cubes"]), ...[500, 2000, 8000].map((n): Row => [`the same in ${n} cubes, 300 mm box`, open, over(300, n), 3]));
  });
  it("knows that heat stays near where it's let go in a long box", () => {
    // Fin theory: along a duct warmth dies away over 1/m, where m = √(UP/kA). An 80 mm block fills this one from side to side, so nothing's left out but the patch it would have in an open room: 1.882 / (4πk × its side), for a cube. An end sends back what its own wall doesn't lose.
    const c: Case = { size: [1500, 80, 80] }, s = 0.08, k = 1.5, w = 2.9, area = 0.01, U = walls(c) / skinOf(c), m = Math.sqrt((4 * U) / (k * s)), root = k * s * s * m, at = (x: number) => settled(c, [{ w, area, max: 80, at: [x, 0, 40], size: [80, 80, 80] }], 0)[0] - w / (STILL * area);
    const middle = (w * (1 - (1 - Math.exp(-m * s)) / (m * s))) / (4 * U * s * s) - (1.88231 * w) / (4 * Math.PI * k * s), near = (Math.exp(-m * 0.01) - Math.exp(-m * 0.09)) / (m * s), end = middle + ((w / (2 * root)) * near * near * (root - U * s * s)) / (root + U * s * s);
    held("Fin theory", ["2.9 W in the middle of a 1.5 m duct, °C over the room", middle, at(0), 5, "the air by the walls is a little cooler than the middle, which the theory leaves out"], ["the same at one end", end, at(-700), 5]); expect(at(0), "far more than if it mixed from end to end").toBeGreaterThan(3 * airIn(c, w).rise);
  });
  it("cuts a wide, thin box no finer than it needs", () => { for (const size of [[1000, 1000, 10], [2000, 1000, 12], [600, 400, 20], [520, 360, 40]] as Vec[]) { const n = Number(boxed(e, { id: "x", name: "X", kind: "warm", says: "x", size, vent: 0, watts: [{ name: "board", w: 3, max: 80, at: [0, 0, size[2] / 2], size: [60, 40, 5] }] } as Test & { kind: "warm" }).finding.how.match(/in ([\d,]+) cubes/)![1].replace(/,/g, "")); expect(n, size.join(" × ")).toBeLessThan(40000); expect(n).toBeGreaterThan(2000); } });
  it("stirs the air as two houses did, and never less than still air", () => {
    // Cheng and others, 2011: K = L² (0.52 × air changes an hour + 0.31), here for a 50 m³ room at five changes an hour.
    const size: Vec = [5000, 4000, 2500], litres = (5 * 50) / 3.6; held("Cheng and others 2011, as quoted", ["mixing, m² an hour", 50 ** (2 / 3) * (0.52 * 5 + 0.31), (mixing(size, litres) / 1200) * 3600, 0.01]); expect(mixing([100, 100, 50])).toBe(1.5); expect(mixing([200, 200, 100], 1.6)).toBeGreaterThan(mixing([200, 200, 100], 0.9));
  });
  it("goes the right way every time", () => {
    const at: Vec = [0, 0, 40], b = [{ at, w: 3, max: 75, area: areaOf([65, 30, 5]) }], t = (c: Partial<Case>, p = b) => settled({ size: [200, 150, 80], ...c }, p)[0], base = t({});
    expect(t({ size: [300, 200, 100] }), "a bigger box").toBeLessThan(base); expect(t({ slots: { mm2: 400, high: 50 } }), "slots").toBeLessThan(base); for (const [small, big] of [[30, 40], [40, 60]] as const) expect(t({ fan: FAN[big] }), `a ${big} mm fan against a ${small}`).toBeLessThan(t({ fan: FAN[small] })); expect(t({ fan: FAN[30] })).toBeLessThan(base); expect(t({ wall: 0.05 }), "a thick wooden wall").toBeGreaterThan(base); expect(t({ skin: 0.8 }), "less skin").toBeGreaterThan(base);
    const by = (x: number) => t({}, [b[0], { at: [x, 0, 40], w: 3, max: 75, area: areaOf([65, 30, 5]) }]); expect(by(20)).toBeGreaterThan(by(60)); expect(by(60), "a warm neighbour counts, near or far").toBeGreaterThan(by(90)); expect(by(90)).toBeGreaterThan(base);
  });
});

describe("the study in little cubes", () => {
  it("loses heat through the walls as fast as the sum says", () => {
    // Warm all over, so what's left is the walls: watts over 3.5 W/m²K and the skin.
    for (const [size, w] of [[[160, 120, 80], 6], [[240, 160, 100], 12], [[400, 300, 60], 9]] as [Vec, number][]) { const t = shut(size, [{ at: [0, 0, size[2] / 2], size, w }]); held("Our own sum, shut box", [`${size.join(" × ")} mm with ${w} W all through it, air over the room, °C`, w / (3.5 * skinOf({ size })), inside(t), 8, "whole degrees on screen, and the middle is a little warmer than the edge"]); }
  });
  it("spreads heat from one small spot as the textbook says", () => {
    // Far from any wall, a ball of radius r giving off w watts in something that carries k is w / (4πkr) warmer than far away. So two spots, one twice as far as the other, differ by w/(4πk) × (1/r − 1/2r).
    // 60,000 cubes in this box are 39 each way, so the spots sit five and ten whole cubes from the heat. Nearer than that a grid of cubes reads high by itself: 4% at three and a half.
    const w = 10, cube = 900 / 39, spot = (n: number, w: number): Warm => ({ at: [n * cube, 0, 450], size: [8, 8, 8], w, area: 1, max: 80 }), [, near, far] = settled({ size: [900, 900, 900] }, [spot(0, w), spot(5, 0), spot(10, 0)], 0, 60000);
    held("Heat from a point, any textbook", ["10 W in still air: 115 mm off against 231 mm, °C", (w / (4 * Math.PI * 1.5)) * (1000 / (5 * cube) - 1000 / (10 * cube)), near - far, 4, "a grid of cubes, and walls not far behind"]);
  });
  it("gives twice the rise for twice the heat, and says what's too hot and what to do", () => {
    const t = (w: number) => shut([100, 80, 40], [{ at: [0, 0, 20], size: [65, 30, 5], w, name: "motor driver" }]), up = (w: number) => boxed(e, t(w)).finding.value - 25; expect(up(3) / up(1.5)).toBeCloseTo(2, 4);
    const hot = boxed(e, t(6)).finding; expect(hot.ok).toBe(false); expect(hot.margin).toBeLessThan(1); expect(hot.says).toMatch(/^The motor driver would settle at \d+ °C and shouldn't pass 75\. It needs a small fan, or a bigger case\.$/); const cool = boxed(e, t(0.5)).finding; expect(cool.ok).toBe(true); expect(cool.margin).toBeGreaterThan(1); expect(cool.says).toMatch(/^The hottest thing inside is the motor driver, at \d+ °C\. It can take 75\.$/);
  });
});

/** Boxes from real machines, as their builds wrote them down on 23 December 2026: thin and crowded ones, big empty ones, and some of each kind of cooling. */
const REAL = JSON.parse(readFileSync(new URL("./jobs/boxes.json", import.meta.url), "utf8")) as { name: string; t: Box }[];
describe("what a machine works out for itself against the study", () => {
  it("is within a few per cent on real machines, so it picks the cooling the study asks for", () => {
    expect(REAL.length).toBeGreaterThan(20); for (const { name, t } of REAL) { if (!t.blown && t.vent) continue; /* slots are worked out from the heat inside, which these have already */ const q = share(t), c = 1 / boxed(e, t).finding.margin; held("Our own study", [`${name}, share of the way to its limit`, c, q, 2, "fewer cubes, in plain code"]); }
  }, 60000);
  it("and on boxes nobody drew", () => {
    let s = 7; const r = (a: number, b: number) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
    for (let n = 0; n < 24; n++) { const size: Vec = [r(90, 320), r(80, 260), r(40, 140)], parts = Array.from({ length: 1 + Math.floor(r(0, 5)) }, () => { const d: Vec = [r(20, 65), r(20, 50), r(4, 12)]; return { at: [r(-1, 1) * (size[0] / 2 - d[0] / 2 - 6), r(-1, 1) * (size[1] / 2 - d[1] / 2 - 6), r(d[2] / 2 + 6, size[2] - d[2] / 2 - 6)] as Vec, size: d, w: r(0.2, 3) }; }), t = shut(size, parts, n % 2 ? { fan: FAN[n % 3 ? 30 : 40] } : {}); held("Our own study", [`box ${n}, ${size.map(Math.round).join(" × ")} mm`, 1 / boxed(e, t).finding.margin, share(t), 2]); }
  }, 60000);
  it("in a few milliseconds", () => { const { t } = REAL.find((x) => x.name === "geck")!; share(t); const was = process.cpuUsage().user; for (let i = 0; i < 10; i++) share(t); expect((process.cpuUsage().user - was) / 10000, "ms of processor for one").toBeLessThan(60); });
});

describe("the guardrail", () => {
  const with_ = (w: number) => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), on = m.link("body"); m.made(on, "block", "Block", box(20, 20, 20), "petg"); m.m.tests.push(shut([100, 80, 40], [{ at: [0, 0, 20], size: [65, 30, 5], w, name: "motor driver" }])); return strong(e, assemble(k, e, m.m) as never).filter((c) => c.id === "heat-case"); };
  it("stops a design that cooks its own driver, however little over it is", () => {
    // Its limit is 75 °C. Find the heat that takes it just past that, by the cubes, and be sure that alone is a stop.
    const t = (w: number) => boxed(e, shut([100, 80, 40], [{ at: [0, 0, 20], size: [65, 30, 5], w, name: "motor driver" }])).finding.margin, just = 2 * t(2); const [over, ...more] = with_(just * 1.01), [under] = with_(just * 0.99), [cool] = with_(just * 0.2); expect(more).toEqual([]);
    expect([over.state, under.state, cool.state]).toEqual(["stop", "ok", "ok"]); expect(over.over).toBeGreaterThan(0); expect([under.over, cool.over]).toEqual([0, 0]); expect(over.says).toMatch(/motor driver would settle at 7\d °C/); expect(cool.says).toMatch(/at \d+ °C\. It can take 75\./);
  });
});
