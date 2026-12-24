// The picture maker, checked against sums done by hand (a pinhole camera, the angle of the sun), Node's own zlib, and colours read off the page's picture of the same thing.
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { Shape } from "../src/bench/geometry";
import { FAMILIES } from "../src/bench/machine";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import type { Built, Shine } from "../src/bench/machine/model";
import { across, cutFor, layered, placed, raw, saw, sawn, type Sawn } from "../src/bench/machine/saw";
import { atRest, painted, slate, tint } from "../src/bench/machine/screens";
import { alone, base64, FROM, live, png, shoot, squash, type Angle, type Picture } from "../src/bench/machine/shoot";
import { euler, EYE, type Mat, type Vec } from "../src/bench/sim/engine";
import { thingOf } from "../src/bench/things";
import { make, play, tools } from "./machineKit";

const box = (x: number, y: number, z: number): Shape => ({ positions: Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [i & 1 ? x / 2 : -x / 2, i & 2 ? y / 2 : -y / 2, i & 4 ? z / 2 : -z / 2])), triangles: Uint32Array.from([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]) });
/** A round bar standing up, with flat ends. */
const bar = (r: number, h: number, n = 64): Shape => { const p: number[] = [], t: number[] = []; for (let i = 0; i < n; i++) for (const z of [-h / 2, h / 2]) p.push(r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI), z); for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; t.push(a, b, a + 1, b, b + 1, a + 1); if (i > 1) t.push(0, a, a - 2, 1, a - 1, a + 1); } return { positions: Float32Array.from(p), triangles: Uint32Array.from(t) }; };
type Thing = { s: Shape; at?: Vec; turn?: Vec; c?: string; shine?: Shine; type?: string; link?: number; lamp?: string };
const span = (p: Float32Array) => { const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return { lo, hi }; };
const scene = (...things: Thing[]) => ({ m: { items: things.map((t, i) => ({ key: `k${i}`, type: t.type ?? `t${i}`, name: "Thing", link: t.link ?? 0, at: t.at ?? [0, 0, 0], turn: t.turn ?? [0, 0, 0], bits: [{ s: {}, c: t.c ?? "#ffffff", shine: t.shine, lamp: t.lamp }] })), screens: [], links: [{ parent: -1 }, { parent: -1 }], play: {} }, lo: [-50, -50, -50], hi: [50, 50, 50], shapes: things.map((t) => [t.s]), bulk: things.map((t) => span(t.s.positions)), rest: [{ at: [0, 0, 0], turn: EYE }, { at: [0, 0, 0], turn: EYE }] }) as unknown as Built;
const at = (p: Picture, x: number, y: number) => { const i = (Math.round(y) * p.w + Math.round(x)) * 4; return [...p.rgba.subarray(i, i + 4)]; }, BACK = [239, 233, 216, 255], DARK = [191, 186, 173, 255], close = (a: number[], b: number[], most: number) => a.forEach((v, i) => expect(Math.abs(v - b[i]), `${a} should be ${b}`).toBeLessThanOrEqual(most)), square = (o: Partial<Angle> = {}): Angle => ({ w: 400, h: 400, ...o }), T = Math.tan((17 * Math.PI) / 180), F = 200 / T;

/** Reads a PNG back, by the book: every check sum, then the filters undone. */
function open(file: Uint8Array): Picture & { kinds: string[] } {
  const b = Buffer.from(file), kinds: string[] = [], data: Buffer[] = []; expect(b.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])); let w = 0, h = 0, n = 0;
  for (let i = 8; i < b.length; ) { const len = b.readUInt32BE(i), kind = b.toString("latin1", i + 4, i + 8), body = b.subarray(i + 8, i + 8 + len); expect(b.readUInt32BE(i + 8 + len)).toBe(crc32(b.subarray(i + 4, i + 8 + len))); kinds.push(kind); if (kind === "IHDR") { w = body.readUInt32BE(0); h = body.readUInt32BE(4); expect(body[8]).toBe(8); n = body[9] === 6 ? 4 : 3; } if (kind === "IDAT") data.push(body); i += 12 + len; }
  const raw = inflateSync(Buffer.concat(data)), row = w * n, out = new Uint8Array(row * h), rgba = new Uint8Array(w * h * 4).fill(255); expect(raw.length).toBe((row + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < row; x++) { const o = y * row + x, a = x < n ? 0 : out[o - n], up = y ? out[o - row] : 0, c = y && x >= n ? out[o - row - n] : 0, p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); out[o] = raw[y * (row + 1) + 1 + x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][raw[y * (row + 1)]]; }
  for (let i = 0; i < w * h; i++) for (let k = 0; k < n; k++) rgba[i * 4 + k] = out[i * n + k]; return { rgba, w, h, kinds };
}
let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("PNG files", () => {
  it("squeeze anything, and come back the same", () => {
    const words = Buffer.from("the quick brown fox jumps over the lazy dog. ".repeat(3000)), far = Buffer.concat([Buffer.from(Array.from({ length: 40000 }, () => dice() * 256)), Buffer.alloc(33000), Buffer.from("again")]), kinds: Uint8Array[] = [new Uint8Array(0), new Uint8Array([5]), new Uint8Array([1, 2]), new Uint8Array(3), new Uint8Array(100000), Uint8Array.from({ length: 70000 }, () => dice() * 256), Uint8Array.from({ length: 90000 }, () => (dice() < 0.99 ? 0 : dice() * 256)), Uint8Array.from({ length: 50000 }, (_, i) => i), words, far, Buffer.concat([far, far]), Uint8Array.from({ length: 66000 }, (_, i) => Math.min(255, Math.floor(-Math.log2(dice()) * 12)))];
    for (const d of kinds) expect(Buffer.compare(inflateSync(squash(d)), Buffer.from(d))).toBe(0); expect(squash(words).length).toBeLessThan(1500); expect(squash(new Uint8Array(100000)).length).toBeLessThan(400);
  });
  it("are proper files at every size, with or without see-through parts", () => {
    for (const [w, h, a] of [[1, 1, 255], [3, 2, 255], [17, 5, 0], [64, 64, 128], [300, 7, 255]]) { const rgba = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? a : dice() * 256)), back = open(png({ rgba, w, h })); expect(back.kinds).toEqual(["IHDR", "sRGB", "IDAT", "IEND"]); expect([back.w, back.h]).toEqual([w, h]); expect(Buffer.compare(back.rgba, rgba)).toBe(0); }
    const p = shoot(scene({ s: bar(50, 100), c: "#ff501d" }), square()), file = png(p); expect(Buffer.compare(open(file).rgba, p.rgba)).toBe(0); expect(Buffer.from(base64(file), "base64").equals(file)).toBe(true); const raw = inflateSync(Buffer.from(file).subarray(8 + 25 + 13 + 8, -16)); expect(file.length).toBeLessThan(deflateSync(raw).length * 1.15); // Nearly as small as zlib makes the same bytes.
  });
});

describe("a picture", () => {
  const cube = scene({ s: box(100, 100, 100), at: [0, 0, 50] });
  it("puts things where a pinhole camera would", () => {
    // 100 mm across, seen square on through 34 degrees. The camera stands back so the near face just fits, then 12% more.
    const away = (0.05 / T + 0.05) * 1.12, half = (F * 0.05) / (away - 0.05), p = shoot(cube, square({ from: [1, 0, 0], floor: false })), edge = (line: number[][]) => { const n = line.findIndex((c) => Math.abs(c[2] - BACK[2]) > 3); return n; };
    const left = edge(Array.from({ length: 400 }, (_, x) => at(p, x, 200))), right = 400 - edge(Array.from({ length: 400 }, (_, x) => at(p, 399 - x, 200))), top = edge(Array.from({ length: 400 }, (_, y) => at(p, 200, y))); expect(half).toBeCloseTo(172.9, 1); for (const got of [200 - left, right - 200, 200 - top]) expect(Math.abs(got - half)).toBeLessThan(1.1); // The line around it is a dot wide.
    const near = shoot(cube, square({ from: [1, 0, 0], floor: false, close: 0.5 })), l2 = edge(Array.from({ length: 400 }, (_, x) => at(near, x, 200))); expect(Math.abs(200 - l2 - (F * 0.05) / (away * 2 - 0.05))).toBeLessThan(1.1);
    const wide = shoot(scene({ s: box(10, 400, 10), c: "#2040c0" }), { w: 600, h: 200, from: [1, 0, 0], floor: false }); expect(at(wide, 300, 100)).not.toEqual(BACK); expect(at(wide, 40, 100)).not.toEqual(BACK); expect(at(wide, 15, 100)).toEqual(BACK); expect(at(wide, 300, 80)).toEqual(BACK);
  });
  it("throws a shadow away from the sun", () => {
    // From straight above, x is up the picture and y to the left. The sun stands at (-1.4, -1.9, 3.4), so the top corner of the cube at (50, 50, 100) lands at (91.2, 105.9) on the ground.
    const away = (0.05 / T + 0.05) * 1.12 * 2, spot = (x: number, y: number) => [200 - (F * y) / (away + 0.05), 200 - (F * x) / (away + 0.05)] as const, p = shoot(cube, square({ from: FROM.above, close: 0.5 })), X = 0.05 + (0.1 * 1.4) / 3.4, Y = 0.05 + (0.1 * 1.9) / 3.4, look = (x: number, y: number) => at(p, ...spot(x, y)); expect([X, Y].map((v) => +(v * 1000).toFixed(1))).toEqual([91.2, 105.9]);
    close(look(X - 0.004, Y - 0.004), DARK, 1); expect(look(X + 0.004, Y - 0.004)).toEqual(BACK); expect(look(X - 0.004, Y + 0.004)).toEqual(BACK); expect(look(-0.09, -0.09)).toEqual(BACK); expect(at(shoot(cube, square({ from: FROM.above, close: 0.5, floor: false })), ...spot(X - 0.004, Y - 0.004))).toEqual(BACK); for (const [from, same] of [[FROM.below, true], [[1, 0, -0.5], true], [[1, 0, 0.5], false]] as [Vec, boolean][]) expect(Buffer.compare(shoot(cube, square({ from, close: 0.5 })).rgba, shoot(cube, square({ from, close: 0.5, floor: false })).rgba) === 0).toBe(same); // Seen from underneath there's no floor in the way.
    expect(Buffer.compare(shoot(scene({ s: box(100, 100, 100), at: [0, 0, -50] }), square({ from: FROM.above, close: 0.5 })).rgba, p.rgba)).toBe(0); // The ground is as low as the machine goes, so sinking it changes nothing.
  });
  it("throws shadows on the machine itself", () => {
    // A slab 20 mm wide floats 100 mm above a plate. Its shadow is on the plate from x = 31.2 to 52.0: moved by 100 × 1.4 / 3.4, and by 102 of them for its top.
    const over = (...t: Thing[]) => shoot(scene({ s: box(300, 300, 10), at: [0, 0, -5], c: "#808080" }, ...t), square({ from: FROM.above, floor: false, fine: 3 })), p = over({ s: box(20, 200, 2), at: [0, 0, 101], c: "#808080" }), bare = over(), away = (0.15 / T - 0.046) * 1.12 + 0.046, look = (x: number) => at(p, 200, 200 - (F * x) / 1000 / away)[1], sunny = at(bare, 200, 200)[1];
    for (const x of [29, 54, -40, 100]) expect(Math.abs(look(x) - sunny), `${x} mm`).toBeLessThan(4); for (const x of [34, 41, 49]) expect(look(x), `${x} mm`).toBeLessThan(sunny - 25);
  });
  it("has the page's colours", () => {
    // The page's own picture of a 100 mm cube in #ff501d, read off tests/look/index.html?cube=1. Its top and left are in the sun, its front in shade.
    const p = shoot(scene({ s: box(100, 100, 100), c: "#ff501d" }), square()); close(at(p, 200, 120), [249, 114, 94, 255], 5); close(at(p, 130, 260), [246, 95, 66, 255], 5); close(at(p, 270, 260), [202, 59, 10, 255], 5); expect(at(p, 3, 3)).toEqual(BACK);
    expect(at(shoot(scene({ s: box(100, 100, 100), c: "silver" }), square()), 200, 120)).toEqual(at(shoot(scene({ s: box(100, 100, 100), c: "#c0c0c0" }), square()), 200, 120)); const lamp = scene({ s: box(100, 100, 100), c: "#300000", shine: "glow", lamp: "tail" }), off = at(shoot(lamp, square()), 270, 260), on = at(shoot(lamp, square({ lamps: { tail: "#ff2010" } })), 270, 260); expect(on[0]).toBeGreaterThan(off[0] + 100); expect(at(shoot(scene({ s: box(100, 100, 100), c: "#300000", shine: "glow" }), square()), 270, 260)[0]).toBeGreaterThan(off[0] + 10); // Without a lamp to switch it, a glowing thing glows.
  });
  it("shows what's in front, and lets glass show what's behind", () => {
    const red = { s: box(20, 20, 20), c: "#d00000" }, wall = (x: number, shine?: Shine): Thing => ({ s: box(10, 100, 100), at: [x, 0, 0], c: "#3060d0", shine }), mid = (...t: Thing[]) => at(shoot(scene(...t), square({ from: [1, 0, 0], floor: false })), 200, 200), alone = mid({ s: box(10, 100, 100), at: [-60, 0, 0], c: "#ffffff" }, red), hid = mid(wall(40), red), back = mid(wall(-40), red); expect(alone[0]).toBeGreaterThan(alone[2] + 80); expect(back[0]).toBeGreaterThan(back[2] + 80); expect(hid[2]).toBeGreaterThan(hid[0] + 40);
    // Nothing hidden may draw its edges on what hides it.
    const face = shoot(scene(wall(40), red), square({ from: [1, 0, 0], floor: false })), marks = new Set(Array.from({ length: 200 }, (_, i) => at(face, 100 + i, 200)[2])); expect(Math.max(...marks) - Math.min(...marks)).toBeLessThan(4);
    // Glass is 72% itself and 28% of what's behind it, so white behind it is 71 brighter than black.
    const pane = (back: string) => at(shoot(scene({ s: box(10, 100, 100), c: "#3060d0", shine: "glass" }), square({ from: [1, 0, 0], floor: false, back })), 200, 200), [white, black] = [pane("#ffffff"), pane("#000000")]; for (const k of [0, 1, 2]) expect(Math.abs(white[k] - black[k] - 0.28 * 255)).toBeLessThan(1.1); expect(mid(wall(40, "glass"), red)[0]).toBeGreaterThan(hid[0] + 20);
    // Two slabs through each other: which is in front changes halfway.
    const cross = shoot(scene({ s: box(4, 200, 60), turn: [0, 0, 30], c: "#d00000" }, { s: box(4, 200, 60), turn: [0, 0, -30], c: "#0000d0" }), square({ from: [1, 0, 0], floor: false })), l = at(cross, 120, 200), r = at(cross, 280, 200); expect(l[0] > l[2]).not.toBe(r[0] > r[2]);
  });
  it("keeps sharp edges sharp and round things round", () => {
    const p = shoot(scene({ s: bar(50, 100), c: "#8090a0" }), square({ from: [1, 0, 0], floor: false })), wide = (F * 0.05) / Math.sqrt(((0.05 / T + 0.05) * 1.12) ** 2 - 0.05 ** 2), row = Array.from({ length: 270 }, (_, i) => at(p, 65 + i, 200)[1]), steps = row.slice(1).map((v, i) => Math.abs(v - row[i])); expect(Math.max(...row) - Math.min(...row)).toBeGreaterThan(40); expect(Math.max(...steps)).toBeLessThan(6); // 64 flat sides, and no stripes.
    expect(wide).toBeCloseTo(139.9, 1); for (const dir of [-1, 1]) { let n = 0; while (at(p, 199.5 + dir * (n + 0.5), 200)[0] !== BACK[0]) n++; expect(Math.abs(n - wide)).toBeLessThan(1.1); }
    const c = shoot(scene({ s: box(100, 100, 100), c: "#8090a0" }), square({ floor: false })), flat = [[150, 230], [150, 280], [130, 250]].map(([x, y]) => at(c, x, y)); for (const f of flat) close(f, flat[0], 4); const across = Array.from({ length: 60 }, (_, i) => at(c, 170 + i, 250)[1]), dip = Math.min(...across.slice(20, 40)); expect(dip).toBeLessThan(Math.min(across[0], across[59]) - 5); // The line along the corner.
  });
  it("pulls apart, bends, and goes close", () => {
    const two = scene({ s: box(20, 20, 20), at: [0, -30, 0], c: "#c00000", type: "left" }, { s: box(20, 20, 20), at: [0, 30, 0], c: "#0000c0", type: "right", link: 1 }), o = { from: [1, 0, 0] as Vec, floor: false, fine: 1 as const }, width = (p: Picture, test: (c: number[]) => boolean) => { let lo = 1e9, hi = -1; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (test(at(p, x, y))) { lo = Math.min(lo, x); hi = Math.max(hi, x); } return [lo, hi]; }, isRed = (c: number[]) => c[0] > c[2] + 60, isBlue = (c: number[]) => c[2] > c[0] + 60, shut = shoot(two, square(o)), apart = shoot(two, square({ ...o, open: 1 }));
    const gap = (p: Picture) => { const [, a] = width(p, isRed), [b, c] = width(p, isBlue), [d] = width(p, isRed); return (b - a) / (c - d); }; expect(gap(apart)).toBeGreaterThan(gap(shut) * 1.15); expect(width(apart, isRed)[0]).toBeGreaterThan(5); expect(width(apart, isBlue)[1]).toBeLessThan(395); // Further apart, and still all in the picture.
    const up = shoot(two, square({ ...o, poses: [{ at: [0, 0, 0], turn: EYE }, { at: [0, 0, 0.06], turn: euler([90, 0, 0]) as Mat }] })); expect(width(up, isBlue)[1]).toBeLessThan(width(shut, isBlue)[1]); const [a, b] = width(shoot(two, square({ ...o, close: "right" })), isBlue); expect((b - a) / 400).toBeGreaterThan(0.45); expect((b - a) / 400).toBeLessThan(0.75); const pair = scene({ s: box(20, 20, 20), at: [-300, 40, 0], c: "#c00000", type: "bolt" }, { s: box(20, 20, 20), at: [300, -40, 0], c: "#0000c0", type: "bolt" }), one = shoot(pair, square({ ...o, close: "bolt" })); expect(isBlue(at(one, 200, 200))).toBe(true); expect(isRed(at(shoot(pair, square({ ...o, from: [-1, 0, 0], close: "bolt" })), 200, 200))).toBe(true); expect(isRed(at(shoot(pair, square({ ...o, from: [0, 0, 1], close: "k0" })), 200, 200))).toBe(true); // The nearest of its kind, or the very one.
    expect(() => shoot(two, square({ close: "wing" }))).toThrow("There's no part called wing.");
    const long = shoot(scene({ s: box(2000, 20, 20), c: "#c00000" }), square({ from: [1, 0.02, 0.1], close: 6, floor: false })); expect(width(long, isRed)[1]).toBeGreaterThan(200); // A bar that runs past the lens is cut there, not lost.
  });
  it("can have a clear back, any size, and nothing in it", () => {
    const p = shoot(cube, square({ back: null })), a = (x: number, y: number) => at(p, x, y)[3]; expect(a(2, 2)).toBe(0); expect(a(200, 200)).toBe(255); expect(new Set(Array.from({ length: 400 }, (_, x) => a(x, 330)))).toContain(51); expect(at(shoot(cube, square({ back: "#102030" })), 2, 2)).toEqual([16, 32, 48, 255]); expect(shoot(cube, { w: 33.4, h: 21, fine: 3 })).toMatchObject({ w: 33, h: 21 }); expect(new Set(shoot(scene(), square()).rgba)).toEqual(new Set(BACK));
    const steps = (fine?: 1 | 2 | 3) => new Set(shoot(cube, square({ back: null, fine })).rgba.filter((_, i) => i % 4 === 3)).size; expect(steps()).toBeGreaterThan(steps(1)); expect(steps(3)).toBeGreaterThan(steps()); // More looks at each dot, more steps between in and out.
    const lost = { at: [NaN, NaN, NaN] as Vec, turn: EYE }; expect(shoot(cube, square({ poses: [lost, lost] }))).toMatchObject({ w: 400, h: 400 }); // A simulation that blew up still gives a picture, of nothing.
  });
});

describe("real machines", () => {
  beforeAll(async () => { await tools(); });
  it("all come out, together and apart, the same every time", () => {
    for (const f of Object.values(FAMILIES)) { const b = make(f); for (const open of [0, 1]) { const p = shoot(b, { w: 160, h: 100, open, floor: false }), on = Array.from({ length: 16000 }, (_, i) => i).filter((i) => p.rgba[i * 4] !== 239 || p.rgba[i * 4 + 2] !== 216), xs = on.map((i) => i % 160), ys = on.map((i) => Math.floor(i / 160)), wide = Math.max(...xs) - Math.min(...xs), tall = Math.max(...ys) - Math.min(...ys); expect(Math.max(wide / 160, tall / 100), `${f.id}, open ${open}`).toBeGreaterThan(0.55); for (const [v, most] of [[Math.min(...xs), 159], [Math.min(...ys), 99]]) expect(v).toBeGreaterThan(0), expect(v).toBeLessThan(most); expect(Math.max(...xs)).toBeLessThan(159); expect(Math.max(...ys)).toBeLessThan(99); expect(Buffer.compare(p.rgba, shoot(b, { w: 160, h: 100, open, floor: false }).rgba)).toBe(0); } }
    const b = make(FAMILIES.drone), s = play(b); s.run(b.m.play.self); for (let i = 0; i < 40; i++) s.go(0.05); const a = shoot(b, { w: 160, h: 100, ...live(s) }); expect(Buffer.compare(a.rgba, shoot(b, { w: 160, h: 100 }).rgba)).not.toBe(0); s.free();
  }, 60000);
  it("take well under a second, even with 200 parts", () => {
    const one = make(FAMILIES.drone), n = Math.ceil(200 / one.m.items.length), many = { ...one, m: { ...one.m, items: Array.from({ length: n }, (_, k) => one.m.items.map((i) => ({ ...i, at: [i.at[0] + 340 * (k % 3), i.at[1] + 340 * Math.floor(k / 3), i.at[2]] }))).flat() }, shapes: Array(n).fill(one.shapes).flat(), bulk: Array(n).fill(one.bulk).flat() } as unknown as Built; expect(many.m.items.length).toBeGreaterThanOrEqual(200);
    let best = Infinity; for (let i = 0; i < 3; i++) { const from = performance.now(); png(shoot(many, { w: 800, h: 600 })); best = Math.min(best, performance.now() - from); } expect(best).toBeLessThan(700);
  }, 30000);
});

describe("screens, painted without a browser", () => {
  const sum = (p: Picture, k = 3) => { let n = 0; for (let i = k; i < p.rgba.length; i += 4) n += p.rgba[i]; return n / 255; }, sheet = (w = 200, h = 200) => slate(w, h), near = (got: number, want: number, share: number) => expect(Math.abs(got / want - 1), `${got} should be ${want}`).toBeLessThan(share);
  const edges = (p: Picture) => { let l = p.w, r = -1, t = p.h, b = -1; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.rgba[(y * p.w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } return { l, r, t, b }; };
  it("cover exactly what they should", () => {
    let { c, pic } = sheet(); c.fillStyle = "#fff"; c.fillRect(10.5, 20, 30, 40); near(sum(pic), 1200, 0.002); expect(at(pic, 10, 30)[3]).toBeGreaterThan(125); expect(at(pic, 10, 30)[3]).toBeLessThan(130); expect(edges(pic)).toEqual({ l: 10, r: 40, t: 20, b: 59 });
    ({ c, pic } = sheet()); c.beginPath(); c.arc(100, 100, 50, 0, 7); c.fill(); near(sum(pic), Math.PI * 2500, 0.004);
    ({ c, pic } = sheet()); c.beginPath(); c.ellipse(100, 100, 60, 40, 0, Math.PI, 0); c.fill(); near(sum(pic), (Math.PI * 60 * 40) / 2, 0.006); expect(edges(pic).b).toBeLessThan(100); // The top half, as a browser draws it.
    ({ c, pic } = sheet()); c.beginPath(); c.roundRect(20, 20, 120, 80, 20); c.fill(); near(sum(pic), 9600 - (4 - Math.PI) * 400, 0.004);
    ({ c, pic } = sheet()); c.lineWidth = 10; c.beginPath(); c.moveTo(50, 50); c.lineTo(110, 130); c.stroke(); near(sum(pic), 1000, 0.02); // 100 long and 10 wide, with square ends
    ({ c, pic } = sheet()); c.translate(100, 100); c.rotate(0.6); c.scale(2, 2); c.fillRect(-20, -15, 40, 30); near(sum(pic), 4800, 0.004); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 200, 200); expect(sum(pic)).toBe(0);
    ({ c, pic } = sheet()); c.beginPath(); c.rect(20, 20, 100, 100); c.rect(50, 50, 40, 40); c.fill("evenodd"); near(sum(pic), 8400, 0.001);
  });
  it("mix colours the way a browser does, and shrug off what they don't know", () => {
    const { c, pic } = sheet(100, 20), g = c.createLinearGradient(0, 0, 100, 0); g.addColorStop(0, "#ff0000"); g.addColorStop(1, "#0000ff"); c.fillStyle = g; c.fillRect(0, 0, 100, 20); close(at(pic, 0, 5), [254, 0, 1, 255], 2); close(at(pic, 50, 5), [126, 0, 129, 255], 3); close(at(pic, 99, 5), [1, 0, 254, 255], 2); c.globalAlpha = 0.5; c.fillStyle = "white"; c.fillRect(0, 0, 100, 20); close(at(pic, 0, 5), [255, 128, 128, 255], 2);
    expect(tint("#ffffffaa")[3]).toBeCloseTo(2 / 3, 5); expect(tint("rgba(255, 0, 51, 0.5)")).toEqual([1, 0, 0.2, 0.5]); expect(tint("lime")).toEqual([0, 1, 0, 1]); const odd = c as unknown as Record<string, (...a: unknown[]) => unknown>; expect(() => { odd.wobble(1, 2); odd.shadowBlur = 4 as never; c.setLineDash([2]); c.save(); c.restore(); c.restore(); }).not.toThrow();
  });
  it("write letters inside the width they say, standing on the line", () => {
    for (const [words, px] of [["10:08", 90], ["Rain, take a coat", 24], ["Tuesday 3 March", 13], ["15° µ € ▲", 40]] as const) for (const weight of [700, 500]) { const { c, pic } = sheet(420, 140); c.font = `${weight} ${px}px "Barlow Condensed"`; const wide = c.measureText(words).width; c.fillText(words, 10, 100); const e = edges(pic); expect(e.l).toBeGreaterThanOrEqual(9); expect(e.r).toBeLessThanOrEqual(10 + wide + 1); expect(e.r - e.l).toBeGreaterThan(wide * 0.8); expect(e.t).toBeGreaterThan(100 - px * 0.8 - 1); }
    const { c, pic } = sheet(300, 100); c.font = "700 40px x"; c.textAlign = "right"; c.fillText("72", 250, 60); expect(edges(pic).r).toBeLessThanOrEqual(250); expect(edges(pic).r).toBeGreaterThan(240); const b = sheet(300, 100); b.c.font = "700 40px x"; b.c.textBaseline = "middle"; b.c.textAlign = "center"; b.c.fillText("H", 150, 50); const e = edges(b.pic); expect(Math.abs((e.l + e.r) / 2 - 150)).toBeLessThan(1.5); expect(Math.abs((e.t + e.b) / 2 - 50)).toBeLessThan(2.5);
  });
  it("land on the machine the right way up and the right way round", () => {
    const { c, pic } = sheet(80, 60); c.fillStyle = "#ff0000"; c.fillRect(0, 0, 40, 60); c.fillStyle = "#0000ff"; c.fillRect(40, 0, 40, 60); c.fillStyle = "#00ff00"; c.fillRect(0, 0, 40, 30); const cube = scene({ s: box(100, 100, 100), c: "#808080" }), b = { ...cube, m: { ...cube.m, screens: [{ name: "a", link: 0, at: [50.5, 0, 0], turn: [90, 0, 90], w: 80, h: 60, px: 80, bg: "#000000" }] } } as unknown as Built;
    for (const from of [[1, 0, 0], [1, 0.5, 0.4], [1, -0.6, 0.2]] as Vec[]) { const p = shoot(b, square({ from, floor: false, screens: { a: pic } })), mid = (hue: number) => { let x = 0, y = 0, n = 0; for (let i = 0; i < p.rgba.length; i += 4) if (p.rgba[i + hue] > 200 && p.rgba[i + ((hue + 1) % 3)] < 60 && p.rgba[i + ((hue + 2) % 3)] < 60) { x += (i / 4) % 400; y += Math.floor(i / 1600); n++; } return { x: x / n, y: y / n, n }; }, [red, green, blue] = [0, 1, 2].map(mid); expect(green.y).toBeLessThan(red.y); expect(green.x).toBeLessThan(blue.x); expect(Math.abs(green.n / red.n - 1)).toBeLessThan(0.12); expect(Math.abs(blue.n / (red.n + green.n) - 1)).toBeLessThan(0.25); }
    expect(at(shoot(b, square({ from: [1, 0, 0], floor: false, screens: {} })), 200, 200)).toEqual([0, 0, 0, 255]); // Nothing to show leaves it the colour it is when it's off.
  });
  it("show the time on a clock that has only just been switched on, and the right one while it runs", async () => {
    const { k, e } = await tools(), b = construct(k, e, compose({ look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, name: "Clock", ask: "an alarm clock", sort: "device", way: "desk box", extras: ["clock", "screen"] } as never)) as Built, still = painted(b), lit = (p: Picture) => { let n = 0; for (let i = 0; i < p.rgba.length; i += 4) if (p.rgba[i] > 180 && p.rgba[i + 1] > 220 && p.rgba[i + 2] < 90) n++; return n; }; expect(Object.keys(still)).toEqual(b.m.screens.map((s) => s.name)); expect(Object.keys(atRest(b)).length).toBeGreaterThan(0);
    const front = square({ from: [1, 0, 0.1], floor: false }), on = shoot(b, front), off = shoot(b, { ...front, screens: {} }); expect(lit(off)).toBe(0); expect(lit(on)).toBeGreaterThan(1500);
    const s = play(b); for (let i = 0; i < 6; i++) s.go(0.05); const now = live(s).screens[b.m.screens[0].name]; expect(now.w).toBe(still[b.m.screens[0].name].w); expect(Buffer.compare(now.rgba, still[b.m.screens[0].name].rgba)).not.toBe(0); expect(lit(now)).toBeGreaterThan(1000); s.free();
  }, 60000);
});

describe("one part by itself", () => {
  it("lies along its length, stands on the ground, isn't turned into its mirror image, and shows its inside when it's cut", () => {
    const bottle = make(thingOf("bottle")!, { ...thingOf("bottle")!.ready[0].set, walls: "double" }); for (const b of [bottle, make(FAMILIES.heli)]) b.m.items.forEach((_, i) => { const a = alone(b, i), long = a.hi.map((v, k) => v - a.lo[k]), was = b.bulk[i].hi.map((v, k) => v - b.bulk[i].lo[k]).sort((p, q) => q - p), [p, q, r] = [0, 3, 6].map((k) => [...a.rest[0].turn].slice(k, k + 3)); expect([long[0], long[2], long[1]].map((v, k) => Math.abs(v - was[k]) < 1e-6)).toEqual([true, true, true]); expect(Math.abs(a.lo[2])).toBeLessThan(1e-9); expect(p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])).toBe(1); });
    const i = bottle.m.items.reduce((a, _, k) => (bottle.bulk[k].hi[2] - bottle.bulk[k].lo[2] > bottle.bulk[a].hi[2] - bottle.bulk[a].lo[2] ? k : a), 0), look = (cut: boolean) => { const { rgba } = shoot(alone(bottle, i), { w: 220, h: 90, from: [0.2, -1, 0.26], cut, back: null, floor: false, snug: true }); let n = 0; for (let k = 3; k < rgba.length; k += 4) if (rgba[k] > 128) n++; return { n, rgba }; }, whole = look(false), half = look(true); expect(whole.n).toBeGreaterThan(220 * 90 * 0.3); expect(half.n).toBeGreaterThan(220 * 90 * 0.3); let other = 0; for (let k = 0; k < half.rgba.length; k += 4) if (Math.abs(half.rgba[k] - whole.rgba[k]) > 12) other++; expect(other).toBeGreaterThan(220 * 90 * 0.1);
    const pale = alone(bottle, i, "#cfccc0"), was = bottle.m.items[i].bits.map((x) => x.c); expect(pale.m.items[0].bits.every((x) => x.c === "#cfccc0")).toBe(true); expect(alone(bottle, i).m.items[0].bits.map((x) => x.c)).toEqual(was); expect(bottle.m.items[i].bits.map((x) => x.c)).toEqual(was);
  });
});

describe("sawing it open", () => {
  /** Signed volume under some triangles. Sewn up with its new face, what's left is closed, so this is what it holds. */
  const under = (s: Shape) => { const { positions: p, triangles: t } = s; let v = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return v / 6; }, holds = (g: Sawn) => under(g.rest) + (g.face ? under(g.face) : 0);
  const area = (s: Shape, n: Vec) => { const { positions: p, triangles: t } = s; let v = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => [...p.subarray(t[i + k] * 3, t[i + k] * 3 + 3)]), u = b.map((q, k) => q - a[k]), w = c.map((q, k) => q - a[k]), one = ((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]) / 2; expect(one).toBeGreaterThan(-1e-6); v += one; } return v; };
  const inside = (a: Shape, b: Shape): Shape => ({ positions: Float32Array.from([...a.positions, ...b.positions]), triangles: Uint32Array.from([...a.triangles, ...b.triangles].map((q, i) => (i < a.triangles.length ? q : q + a.positions.length / 3))) }), turnedIn = (s: Shape): Shape => ({ positions: s.positions, triangles: Uint32Array.from({ length: s.triangles.length }, (_, i) => s.triangles[i - (i % 3) + [0, 2, 1][i % 3]]) });
  it("leaves the right face: a cube, a slant, a hollow, and a lump in a hollow", () => {
    const cube = box(100, 100, 100), n: Vec = [1, 0, 0], g = saw(cube, { n, d: 20 }); expect(area(g.face!, n)).toBeCloseTo(10000, 1); expect(holds(g)).toBeCloseTo(700000, -1); expect(g.deep).toBe(1); expect(g.rim.length % 6).toBe(0); for (let i = 0; i < g.rest.positions.length; i += 3) if (g.rest.triangles.includes(i / 3)) expect(g.rest.positions[i]).toBeLessThanOrEqual(20.001);
    const s: Vec = [Math.SQRT1_2, Math.SQRT1_2, 0], slant = saw(cube, { n: s, d: 0 }); expect(area(slant.face!, s)).toBeCloseTo(100 * 100 * Math.SQRT2, 1); expect(holds(slant)).toBeCloseTo(500000, -1);
    const hollow = inside(cube, turnedIn(box(80, 80, 80))), h = saw(hollow, { n, d: 5 }); expect(area(h.face!, n)).toBeCloseTo(3600, 1); expect(h.deep).toBe(2); expect(holds(h)).toBeCloseTo(55 * 10000 - 45 * 6400, -1); /* The same half as one closed piece. */ expect(under(sawn(hollow, { n, d: 5 }))).toBeCloseTo(55 * 10000 - 45 * 6400, -1); expect(sawn(cube, { n, d: 60 })).toBe(cube);
    const lump = saw(inside(hollow, box(30, 30, 30)), { n, d: 5 }); expect(area(lump.face!, n)).toBeCloseTo(4500, 1); expect(lump.deep).toBe(3);
    expect(saw(cube, { n, d: 60 })).toMatchObject({ rest: cube, face: null }); const none = saw(cube, { n, d: -60 }); expect(none.face).toBeNull(); expect(none.rest.triangles.length).toBe(0); expect(saw(cube, { n, d: 20 }, true).face!.triangles.length).toBe(g.face!.triangles.length);
  });
  it("agrees with the geometry library's own cut on every part of real machines, and knows which have something in them", async () => {
    const { k } = await tools(); let n = 0, worst = 0; const bottle = make(thingOf("bottle")!, { ...thingOf("bottle")!.ready[0].set, walls: "double" }), plank = make(thingOf("bread")!);
    for (const b of [bottle, make(FAMILIES.heli), make(FAMILIES.rocket), make(FAMILIES.jet)]) for (const share of [0.31, 0.5]) { const cut = across(b, share); b.m.items.forEach((_, i) => { const { turn, at } = placed(b, i), c = cutFor(cut, turn, at); for (const s of b.shapes[i]) { const g = saw(s, c); if (!g.face) continue; const whole = new k.m.Manifold(new k.m.Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })), half = whole.trimByPlane([-c.n[0], -c.n[1], -c.n[2]], -c.d), off = Math.abs(holds(g) - half.volume()) / Math.max(1, whole.volume()); worst = Math.max(worst, off); n++; whole.delete(); half.delete(); } }); }
    expect(n).toBeGreaterThan(100); expect(worst).toBeLessThan(1e-5); expect(layered(bottle)).toBe(true); expect(layered(plank)).toBe(false);
  }, 60000);
  it("shows in a picture: the lump inside, in its own colour, from the open side", () => {
    const shell = inside(box(120, 100, 100), turnedIn(box(100, 80, 80))), b = scene({ s: shell, c: "#808080" }, { s: box(40, 40, 40), c: "#ff2010" }) as unknown as Built & { lo: Vec; hi: Vec }; Object.assign(b, { lo: [-60, -50, -50], hi: [60, 50, 50] }); const red = (p: Picture) => { let n = 0; for (let i = 0; i < p.rgba.length; i += 4) if (p.rgba[i] > 120 && p.rgba[i + 1] < 90 && p.rgba[i + 2] < 90) n++; return n; };
    expect(red(shoot(b, square({ floor: false })))).toBe(0); const half = shoot(b, square({ floor: false, cut: true })); expect(red(half)).toBeGreaterThan(2500); expect(red(shoot(b, square({ floor: false, cut: 0.05 })))).toBe(0); expect(across(b).n).toEqual([0, -1, 0]); expect(across({ lo: [-10, -50, 0], hi: [10, 50, 20] } as never).n).toEqual([1, 0, 0]);
    expect(raw("#ff0000")).toBe("#c20000"); expect(parseInt(raw("#101010").slice(1, 3), 16)).toBeGreaterThan(40); // Black goes lighter, or the cut wouldn't show.
  });
});
