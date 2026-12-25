// Two things in one place: parts drawn into each other, parts in loose pieces, and parts that meet as they move. All on small machines with answers worked out by hand. benchClashSlow.test.ts holds the sweep against a slower one on real machines.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { bumps, clashes, crowded, dangling, film, shattered, travels, used, type Pose } from "../src/bench/lab/clash";
import { PLANE } from "../src/bench/machine/families/plane";
import { assemble, type Bit, type Built, Maker, restOf } from "../src/bench/machine/model";
import { ball, box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import { mul, type Engine, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const DEG = 180 / Math.PI, shop = (type: string, s: Solid, more: object = {}) => ({ type, name: type, kg: 0.01, price: 1, bits: [{ s, c: "#333333" }] as Bit[], ...more }) as Parameters<Maker["buy"]>[1];
const small = (draw: (m: Maker, body: number) => void): Built => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never); draw(m, m.link("body")); return assemble(k, e, m.m); };
const type = (b: Built, i: number) => b.m.items[i].type, pairs = (b: Built, l: { a: number; b: number }[]) => l.map((h) => [type(b, h.a), type(b, h.b)].sort().join(" × "));
/** Something on a joint of its own: a hinge about z, or a slide along x. */
const arm = (m: Maker, on: number, o: { lo: number; hi: number; slide?: boolean; at?: Vec; q?: number; name?: string }) => m.link(o.name ?? "arm", { on, joint: o.slide ? "slide" : "hinge", axis: o.slide ? [1, 0, 0] : [0, 0, 1], at: o.at ?? [0, 0, 0], lo: o.lo, hi: o.hi, q: o.q ?? 0 });

describe("parts drawn in the same place", () => {
  const two = (depth: number, wide = 10, o: { type?: string; mat?: "petg" | "tpu" } = {}) => small((m, on) => { m.made(on, "block", "Block", box(20, 20, 20), "petg"); m.made(on, o.type ?? "plate", "Plate", box(wide, wide, 4, [0, 0, 12 - depth]), o.mat ?? "petg"); });
  it("measures how much they share, and how deep", () => {
    const [h, ...more] = crowded(k, two(1)); expect(more).toEqual([]); expect(h.mm3).toBeCloseTo(100, 3); expect(h.deep).toBeCloseTo((2 * 100) / 240, 4); expect([h.lo, h.hi].map((v) => v.map(Math.round))).toEqual([[-5, -5, 9], [5, 5, 10]]); // 10 × 10 × 1 mm shared, 240 mm² of skin
  });
  it("lets faces meet, and a hair of overlap where they do", () => {
    expect(crowded(k, two(0))).toEqual([]); expect(crowded(k, two(-0.1))).toEqual([]); expect(crowded(k, two(0.1, 20)), "40 mm³, but only 0.1 mm deep").toEqual([]); expect(crowded(k, two(1, 2)), "a millimetre deep, but only 4 mm³").toEqual([]); expect(crowded(k, two(0.14, 20)), "56 mm³ and 0.14 mm deep").toHaveLength(1);
  });
  it("counts parts on links that are fixed to each other, and leaves the rest to the sweep", () => {
    const on2 = (joint: "fixed" | "hinge") => small((m, on) => { m.made(on, "block", "Block", box(20, 20, 20), "petg"); const l = m.link("other", { on, joint, axis: [0, 0, 1], lo: -1, hi: 1 }); m.made(l, "plate", "Plate", box(30, 10, 10, [0, 0, 5]), "petg"); });
    expect(pairs(on2("fixed"), crowded(k, on2("fixed")))).toEqual(["block × plate"]); expect(crowded(k, on2("hinge"))).toEqual([]); const b = on2("hinge"); expect(pairs(b, travels(k, b).still)).toEqual(["block × plate"]);
  });
  it("knows what belongs inside what", () => {
    const into = (a: ReturnType<typeof shop>, draw: Solid = box(40, 20, 20), t = "block", mat: "petg" | "tpu" = "petg") => small((m, on) => { m.made(on, t, t, draw, mat); m.buy(on, a, [0, 0, 6]); }), pin = rod(1.5, 12);
    expect(crowded(k, into(shop("screw-m3x12", pin))), "a screw nobody has said anything about").toEqual([]); expect(crowded(k, into(shop("board", box(20, 10, 10)))), "a board in solid plastic").toHaveLength(1);
    const cell = small((m, on) => { m.buy(on, shop("liion-3s2p", box(60, 40, 20))); m.buy(on, shop("screw-m3x12", pin), [0, 0, 10]); }); expect(pairs(cell, crowded(k, cell)), "nothing excuses a screw in a battery").toEqual(["liion-3s2p × screw-m3x12"]);
    const post = (on2: "servo-x" | "made") => small((m, on) => { if (on2 === "made") m.made(on, "block", "Block", box(40, 25, 40), "petg"); else m.buy(on, shop(on2, box(40, 25, 40))); m.buy(on, shop("standoff-35", rod(3, 35)), [18, 0, 0]); }); expect(pairs(post("servo-x"), crowded(k, post("servo-x"))), "a standoff can't go through a servo's case").toHaveLength(1); expect(crowded(k, post("made")), "its fit in what's made is another check's job").toEqual([]);
    const rail = small((m, on) => { m.buy(on, shop("mgn12-300", box(300, 12, 8))); m.buy(on, shop("mgn12-block", box(40, 27, 10)), [0, 0, 5]); }); expect(crowded(k, rail), "a carriage is drawn round its rail").toEqual([]);
    const wheel = small((m, on) => { m.made(on, "wheel", "Wheel", rod(20, 10), "petg"); m.made(on, "tyre", "Tyre", rod(24, 10), "tpu"); }); expect(crowded(k, wheel), "a tyre is stretched over its wheel").toEqual([]);
  });
});

describe("a hand that belts keep level", () => {
  // An arm turns about z with a hand on its end, 100 mm out. The hand reaches 40 mm further, and its belts keep it pointing along x.
  const hand = (wall: [number, number], belts: 0 | 1 | -1) => small((m, on) => { m.made(on, "wall", "Wall", box(10, 10, 10, [...wall, 0]), "petg"); const a = arm(m, on, { lo: 0, hi: 3.1 }); m.made(a, "bar", "Bar", box(80, 10, 4, [50, 0, -20]), "petg"); const h = m.link("hand", { on: a, joint: "hinge", axis: [0, 0, belts || 1], at: [100, 0, 0], lo: -3.1, hi: 3.1, q: 0 }); m.made(h, "tip", "Tip", box(40, 4, 10, [20, 0, 0]), "petg"); if (belts) m.m.links[h].follows = { arm: -belts }; });
  const free = (wall: [number, number], belts: 0 | 1 | -1) => { const b = hand(wall, belts), t = travels(k, b, { only: [1] }); expect(t.still).toEqual([]); const [j] = t.joints; expect(pairs(b, j.hits), `${wall}, ${belts}`).toEqual(j.hits.length ? ["tip × wall"] : []); return j.hits.length ? j.free[1] : Infinity; };
  it("meets a wall where a level hand would, not where a stiff one would", () => {
    // Level, the hand's edge reaches the wall's side when the arm's end is 53 mm up: asin 0.53. Stiff, it meets the wall's corner 24.7° round, and goes 0.7 mm in before that counts.
    for (const belts of [1, -1] as const) { expect(free([110, 60], belts)).toBeGreaterThan(Math.asin(0.53) - 0.002); expect(free([110, 60], belts)).toBeLessThan(Math.asin(0.533) + 0.002); } expect(free([110, 60], 0)).toBeGreaterThan(0.428); expect(free([110, 60], 0)).toBeLessThan(0.442);
  });
  it("clears what only a stiff hand would hit, and hits what only a level one would", () => { expect(free([0, 135], 0)).toBeLessThan(1.6); expect(free([0, 135], 1)).toBe(Infinity); expect(free([-80, 0], 0)).toBe(Infinity); expect(free([-80, 0], 1)).toBeGreaterThan(Math.PI - Math.asin(0.07) - 0.002); expect(free([-80, 0], -1)).toBeLessThan(Math.PI - Math.asin(0.067) + 0.002); });
});

describe("parts in loose pieces", () => {
  const one = (s: Solid) => small((m, on) => { m.made(on, "part", "Part", s, "petg"); });
  it("finds every loose piece and measures it", () => {
    const [l, ...more] = shattered(k, one(join(box(20, 20, 20), box(10, 10, 10, [30, 0, 0]), box(4, 4, 4, [0, 30, 0])))); expect(more).toEqual([]); expect(l.bits.map((x) => Math.round(x.mm3))).toEqual([1000, 64]); expect(l.bits[0].lo.map(Math.round)).toEqual([25, -5, -5]);
  });
  it("sees a part cut in two, and a corner that only touches", () => {
    expect(shattered(k, one(cut(box(40, 20, 4), box(1, 30, 10))))[0].bits.map((x) => Math.round(x.mm3))).toEqual([1560]); // a slot right across: 19.5 × 20 × 4 mm each side
    expect(shattered(k, one(join(box(10, 10, 10), box(10, 10, 10, [10, 10, 0]))))[0].bits.map((x) => Math.round(x.mm3)), "two cubes that meet along one edge").toEqual([1000]);
  });
  it("says nothing of sound parts, bought ones, or dust under a cubic millimetre", () => {
    expect(shattered(k, one(cut(box(40, 20, 4), rod(5, 10))))).toEqual([]); expect(shattered(k, one(cut(box(20, 20, 20), box(10, 10, 10)))), "a hollow is one piece").toEqual([]); expect(shattered(k, one(join(box(20, 20, 20), box(0.9, 0.9, 0.9, [20, 0, 0]))))).toEqual([]); expect(shattered(k, small((m, on) => { m.buy(on, shop("set", join(box(5, 5, 5), box(5, 5, 5, [20, 0, 0])))); }))).toEqual([]);
  });
  /* The rule that keeps a big wing's flaps clear of the piece beside them once cut this one in half, on every plane. */
  it.each(["trainer", "sport", "glider"])("draws a %s's elevator right across in one piece, clear of the rudder and the body", (style) => {
    const p = PLANE.ready[0], set = { ...Object.fromEntries(PLANE.slots.map((s) => [s.id, "usual" in s ? s.usual : undefined])), ...p.set, style, minutes: 12 }, b = assemble(k, e, PLANE.build(set as never, { color: "#eeeeee", accent: "#ff5522", label: "X" }, e, k));
    expect(b.m.items.filter((i) => i.type === "tail-flap")).toHaveLength(1); expect(shattered(k, b).map((l) => type(b, l.i))).toEqual([]);
    const t = travels(k, b), way = t.joints.find((j) => b.m.links[j.joint].name === "tail-flap-l")!; expect(t.still).toEqual([]); expect(way.hits).toEqual([]); expect(way.set.map((q) => Math.round(q * DEG))).toEqual([-26, 26]); expect(way.free).toEqual(way.set);
  }, 60_000);
});

describe("one joint at a time", () => {
  /** An arm 60 mm long and 4 wide, turning about z, with a round post 40 mm out at 60 degrees. */
  const swing = (r: number, more: (m: Maker, on: number, a: number) => void = () => {}) => small((m, on) => { const a = arm(m, on, { lo: -2, hi: 2 }); m.made(a, "lever", "Lever", box(60, 4, 6, [30, 0, 0]), "petg"); m.made(on, "post", "Post", rod(r, 20, "z", [40 * Math.cos(60 / DEG), 40 * Math.sin(60 / DEG), 0]), "petg"); more(m, on, a); });
  it("stops a lever at a post, to the half degree", () => {
    const hair = swing(0.5); expect(travels(k, hair).joints[0].hits, "a 1 mm pin and a lever 6 mm thick share π × 0.25 × 6 = 4.7 mm³ at most, under the 6 that count").toEqual([]); expect(travels(k, hair, { least: 3 }).joints[0].free[1] * DEG).toBeCloseTo(60 - Math.asin(2.5 / 40) * DEG, -0.5); expect(travels(k, hair, { least: 3 }).joints[0].hits[0].mm3).toBeLessThan(4.72);
    for (const r of [0.8, 2, 5, 9]) { const b = swing(r), [j] = travels(k, b).joints, meet = 60 - Math.asin((r + 2) / 40) * DEG; expect(j.free[1] * DEG, `post ${r * 2} mm across, touched at ${meet.toFixed(2)}°`).toBeGreaterThan(meet - 0.05); expect(j.free[1] * DEG).toBeLessThan(meet + 1.6); expect(j.free[0]).toBe(-2); expect(pairs(b, j.hits)).toEqual(["lever × post"]); }
  });
  it("stops a slide at a wall, to a fifth of a millimetre", () => {
    for (const gap of [0.5, 2.8, 30, 147.3]) { const b = small((m, on) => { const a = arm(m, on, { slide: true, lo: 0, hi: 0.2 }); m.made(a, "carriage", "Carriage", box(10, 40, 10), "petg"); m.made(on, "wall", "Wall", box(5, 40, 40, [5 + gap + 2.5, 0, 0]), "petg"); }), [j] = travels(k, b).joints; expect(j.free[1] * 1000, `${gap} mm`).toBeGreaterThan(gap - 0.01); expect(j.free[1] * 1000).toBeLessThan(gap + 0.4); }
  });
  it("finds what's in the way of a joint that can go round more than once, and keeps its own stops", () => {
    // A cobot's joints go a whole turn each way. From 0 the lever meets a post at 60° going up, or at 300° the other way round.
    const TURN = 2 * Math.PI, far = (at: number) => small((m, on) => { const a = arm(m, on, { lo: -TURN, hi: TURN }); m.made(a, "lever", "Lever", box(60, 4, 6, [30, 0, 0]), "petg"); m.made(on, "post", "Post", rod(2, 20, "z", [at * Math.cos(60 / DEG), at * Math.sin(60 / DEG), 0]), "petg"); }), [j] = travels(k, far(40)).joints, wide = Math.asin(4 / 40) * DEG;
    expect(j.set).toEqual([-TURN, TURN]); expect(j.free[1] * DEG).toBeGreaterThan(60 - wide - 0.05); expect(j.free[1] * DEG).toBeLessThan(60 - wide + 1.6); expect(j.free[0] * DEG).toBeLessThan(-(300 - wide) + 0.05); expect(j.free[0] * DEG).toBeGreaterThan(-(300 - wide) - 1.6);
    const [out] = travels(k, far(80)).joints; expect(out.hits).toEqual([]); expect(out.free).toEqual([-TURN, TURN]);
  });
  it("swings a wheel with no stops round once, and is quick about it", () => {
    // A joint that's given no limits has a thousand million either way. Swept from end to end that would never finish.
    const spin = (post: number) => small((m, on) => { const w = m.link("wheel", { on, joint: "hinge", axis: [0, 0, 1], at: [0, 0, 0] }); m.made(w, "spoke", "Spoke", box(60, 4, 6, [30, 0, 0]), "petg"); m.made(on, "post", "Post", rod(2, 20, "z", [post * Math.cos(100 / DEG), post * Math.sin(100 / DEG), 0]), "petg"); }), clear = spin(80), l = clear.m.links[1]; expect([l.lo, l.hi]).toEqual([-1e9, 1e9]);
    const t0 = performance.now(), [free] = travels(k, clear).joints, [stopped] = travels(k, spin(40)).joints; expect(performance.now() - t0, "ms for two wheels").toBeLessThan(3000);
    expect(free.hits).toEqual([]); expect(free.free).toEqual(free.set); expect(free.set.map((x) => x * DEG)).toEqual([expect.closeTo(-180, 6), expect.closeTo(180, 6)]); expect(stopped.hits.length).toBeGreaterThan(0); expect(stopped.free[1] * DEG).toBeCloseTo(100 - Math.asin(4 / 40) * DEG, -0.5);
  }, 10000);
  it("never steps over something thin", () => {
    // Two sheets only share anything for as far as they're thick together, which for 1 mm sheets used to be exactly one step.
    for (const [a1, c1] of [[1, 1], [0.6, 0.6], [0.4, 1.5], [2, 0.5], [3, 3]]) for (const far of [200, 200.37, 201.1, 77.7]) { const b = small((m, on) => { const a = arm(m, on, { slide: true, lo: 0, hi: 0.3 }); m.made(a, "blade", "Blade", box(a1, 20, 20), "petg"); m.made(on, "fin", "Fin", box(c1, 20, 20, [far, 0, 0]), "petg"); }), [j] = travels(k, b).joints, meet = far - (a1 + c1) / 2; expect.soft(j.free[1] * 1000, `${a1} and ${c1} mm, ${meet.toFixed(2)} mm apart`).toBeGreaterThan(meet - 0.01); expect.soft(j.free[1] * 1000, `${a1} and ${c1} mm, ${meet.toFixed(2)} mm apart`).toBeLessThan(meet + 0.4); }
  });
  it("isn't fooled by two parts that touch already", () => {
    // A cup standing on a floor with a ridge just ahead of it, as in the pill dispenser: it slides 160 mm, and only the first few are in the way.
    const b = small((m, on) => { const a = arm(m, on, { slide: true, lo: 0, hi: 0.16 }); m.made(a, "cup", "Cup", box(30, 30, 40, [0, 0, 20]), "petg"); m.made(on, "floor", "Floor", join(box(400, 60, 4, [100, 0, -2]), box(3, 30, 2, [15 + 2.8 + 1.5, 0, 0])), "petg"); }), t = travels(k, b); expect(t.still).toEqual([]); expect(t.joints[0].free[1] * 1000).toBeGreaterThan(2.79); expect(t.joints[0].free[1] * 1000).toBeLessThan(3.2);
  });
  it("lets a shaft turn in its hub, but gives a slide no such excuse", () => {
    const pin = (slide: boolean) => small((m, on) => { const a = arm(m, on, { slide, lo: 0, hi: slide ? 0.02 : 1.5 }); m.made(a, "pin", "Pin", slide ? rod(3, 20, "x") : rod(3, 20), "petg"); m.made(on, "wall", "Wall", slide ? box(4, 30, 30, [20, 0, 0]) : box(20, 20, 6), "petg"); });
    const h = travels(k, pin(false)); expect(h.still).toEqual([]); expect(h.joints[0].free).toEqual(h.joints[0].set); const s = travels(k, pin(true)); expect(s.joints[0].free[1] * 1000).toBeGreaterThan(7.9); expect(s.joints[0].free[1] * 1000, "8 mm to the wall").toBeLessThan(8.6);
  });
  it("won't have a tyre turning inside the body, and lets a cap press its switch", () => {
    const b = small((m, on) => { m.made(on, "body", "Body", box(80, 30, 60), "petg"); const a = arm(m, on, { lo: -1e9, hi: 1e9, at: [0, 18, 0] }); m.made(a, "tyre", "Tyre", rod(20, 8, "y"), "tpu"); }); expect(pairs(b, travels(k, b).still)).toEqual(["body × tyre"]);
    const cap = small((m, on) => { m.buy(on, shop("tact-12", box(12, 12, 6, [10, 0, 0]))); const a = arm(m, on, { slide: true, lo: 0, hi: 0.003 }); m.made(a, "bell-cap", "Bell button", box(2, 30, 30, [2, 0, 0]), "petg"); }); expect(travels(k, cap).joints[0].hits).toEqual([]);
  });
  it("leaves cables, belts and what hangs on a cord alone", () => {
    const b = small((m, on) => { m.made(on, "body", "Body", box(40, 40, 40), "petg"); const c = arm(m, on, { lo: -3, hi: 3, name: "cord" }); m.made(c, "cord", "Cord", box(60, 2, 2, [30, 0, 0]), "nylonskirt"); const n = m.link("nose", { on: c, joint: "hinge", axis: [0, 1, 0], at: [60, 0, 0], lo: -3, hi: 3 }); m.made(n, "nose", "Nose cone", box(20, 20, 20), "petg"); }); expect([...dangling(b)]).toEqual([2]); const t = travels(k, b); expect(t.still).toEqual([]); expect(t.joints.map((j) => j.name)).toEqual(["cord"]);
  });
});

describe("the real run", () => {
  /** Every link's place with the only joint at `q`. */
  const at = (b: Built, q: number): Pose => { const was = b.m.links[1].q; b.m.links[1].q = q; try { return restOf(b.m.links).map((l) => ({ at: mul(l.at, 1e-3), turn: l.turn })); } finally { b.m.links[1].q = was; } };
  const flap = (post: Solid) => small((m, on) => { const a = arm(m, on, { lo: -3, hi: 3 }); m.made(a, "lever", "Lever", box(60, 4, 6, [30, 0, 0]), "petg"); m.made(on, "post", "Post", post, "petg"); });
  it("catches a thin post between two snapshots", () => {
    const b = flap(rod(1, 20, "z", [40, 0, 0])), swing = [-0.6, -0.3, 0.3, 0.6].map((q) => at(b, q)); b.m.links[1].q = -0.6; const hits = bumps(k, b, swing); expect(pairs(b, hits)).toEqual(["lever × post"]); expect(hits[0].first).toBe(2); expect(hits[0].mm3).toBeGreaterThan(6);
    expect(bumps(k, b, swing.slice(0, 2)), "before it gets there").toEqual([]); const [, r] = used(b, swing); expect(r![0]).toBeCloseTo(-0.6, 6); expect(r![1]).toBeCloseTo(0.6, 6);
  });
  it("leaves out what was touching before it moved", () => {
    const b = flap(box(10, 10, 20, [30, 0, 0])), { still } = travels(k, b, { rest: true }); expect(pairs(b, still)).toEqual(["lever × post"]); expect(bumps(k, b, [at(b, 0), at(b, 0.05)], still)).toEqual([]);
  });
  it("looks less and less often at parts that stay jammed together, and still finds how deep", () => {
    // A ball comes in from outside and wanders about in a block for 100 seconds, nearly five metres and never the same way twice. A look at every millimetre would be thousands of them, and a robot that has fallen in a heap has a hundred such pairs.
    const b = small((m, on) => { m.made(on, "block", "Block", box(90, 90, 90), "petg"); m.made(arm(m, on, { lo: -1, hi: 1, slide: true }), "ball", "Ball", ball(8), "petg"); }), I = [1, 0, 0, 0, 1, 0, 0, 0, 1] as Pose[number]["turn"];
    const way = Array.from({ length: 2000 }, (_, n): Pose => { const t = n * 0.05, out = Math.max(0, 0.06 - n * 0.001); return [{ at: [0, 0, 0], turn: I }, { at: [out + 0.03 * Math.sin(t * 1.31), 0.03 * Math.sin(t * 1.73 + 1), 0.03 * Math.sin(t * 0.97 + 2)], turn: I }]; });
    const long = way.reduce((s, p, n) => (n ? s + 1000 * Math.hypot(...p[1].at.map((v, i) => v - way[n - 1][1].at[i])) : 0), 0), [h, ...more] = bumps(k, b, way); expect(long).toBeGreaterThan(4800); expect(more).toEqual([]);
    expect(h.deep).toBeGreaterThan(5.1); expect(h.deep).toBeLessThan(5.34); /* twice its volume over its skin: two thirds of 8 */ expect(h.first).toBeLessThan(60); expect(h.n).toBeGreaterThan(20); expect(h.n).toBeLessThan(300);
  });
  it("doesn't guess where a crank and its rod were between two looks far apart", () => {
    // A crank of 15 mm, a rod of 45 on its pin, and a fork on a slide with 1 mm to spare each side of the rod's end. The rod's end never leaves the slide's line.
    const R = 15, L = 45, rig = (gap: number) => small((m, on) => { const c = arm(m, on, { lo: 0, hi: 0, name: "crank" }), r = arm(m, c, { lo: 0, hi: 0, at: [R, 0, 5], name: "rod" }), p = arm(m, on, { lo: -0.1, hi: 0.1, slide: true, at: [0, 0, 5], name: "fork" }); m.made(c, "crank", "Crank", box(R + 8, 6, 4, [R / 2, 0, 0]), "petg"); m.made(r, "rod", "Rod", join(box(L, 4, 4, [L / 2, 0, 0]), rod(3, 4, "z", [L, 0, 0])), "petg"); m.made(p, "fork", "Fork", join(box(10, 4, 4, [0, 3 + gap + 2, 0]), box(10, 4, 4, [0, -3 - gap - 2, 0])), "petg"); });
    /** Where it really is with the crank at `t`, or with the rod turned back by `f` instead. */ const pose = (t: number, f = Math.asin((R * Math.sin(t)) / L)): Pose => { const z = (a: number): Pose[number]["turn"] => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1], pin: Vec = [R * Math.cos(t), R * Math.sin(t), 5], x = R * Math.cos(t) + Math.sqrt(L * L - (R * Math.sin(t)) ** 2); return [{ at: [0, 0, 0], turn: z(0) }, { at: [0, 0, 0], turn: z(t) }, { at: mul(pin, 1e-3), turn: z(-f) }, { at: mul([x, 0, 5], 1e-3), turn: z(0) }]; };
    const b = rig(1), far = (2.13 * 180) / Math.PI, coarse = Array.from({ length: 12 }, (_, n) => pose(n * 2.13)), even = Array.from({ length: 41 }, (_, n) => pose((n / 40) * 2.13, (n / 40) * Math.asin((R * Math.sin(2.13)) / L))), fine = Array.from({ length: 73 }, (_, n) => pose((n * Math.PI) / 36));
    expect(far).toBeGreaterThan(120); expect(pairs(b, bumps(k, b, even)), "moved evenly it would").toEqual(["fork × rod"]); expect(bumps(k, b, coarse)).toEqual([]); expect(bumps(k, b, fine)).toEqual([]);
    const tight = rig(-0.3); expect(pairs(tight, bumps(k, tight, fine)), "0.3 mm too narrow").toEqual(["fork × rod"]);
  });
  it("moves a crank with everything it takes along, once round, and finds the one place a rod would hit", () => {
    // The same crank, with the rod and the fork led by it from a table every 3°, as the general designer hands them over.
    const R = 15, L = 45, table = (f: (t: number) => number) => Array.from({ length: 121 }, (_, i): [number, number] => [i * 3, f((i * Math.PI) / 60)]), rig = (post?: Vec) => small((m, on) => { const c = arm(m, on, { lo: -5e-5, hi: 5e-5, name: "crank" }), r = arm(m, c, { lo: -5e-5, hi: 5e-5, at: [R, 0, 5], name: "rod" }), p = arm(m, on, { lo: -5e-5, hi: 5e-5, slide: true, at: [R + L, 0, 5], name: "fork" }); m.made(c, "crank", "Crank", box(R + 8, 6, 4, [R / 2, 0, 0]), "petg"); m.made(r, "rod", "Rod", join(box(L, 4, 4, [L / 2, 0, 0]), rod(3, 4, "z", [L, 0, 0])), "petg"); m.made(p, "fork", "Fork", join(box(10, 4, 4, [0, 6, 0]), box(10, 4, 4, [0, -6, 0])), "petg"); if (post) m.made(on, "post", "Post", rod(1, 6, "z", post), "petg");
      m.m.leads = [{ link: p, by: c, table: table((t) => R * Math.cos(t) + Math.sqrt(L * L - (R * Math.sin(t)) ** 2) - R - L) }, { link: r, by: c, table: table((t) => (-(t + Math.asin((R * Math.sin(t)) / L)) * 180) / Math.PI) }]; });
    const { still, joints } = travels(k, rig()); expect(still).toEqual([]); expect(joints).toHaveLength(1); expect(joints[0]).toMatchObject({ name: "crank", hits: [], led: true }); expect((joints[0].set[1] - joints[0].set[0]) * DEG).toBeCloseTo(360, 6); expect(clashes(k, rig()).map((f) => [f.id, f.ok])).toEqual([["clash", true]]);
    // A post of 1 mm beside the rod's middle, 9.5 mm off the line. By hand: half of it, the 6 mm³ that count, is inside the rod with the crank at 41.75°. A pair is looked at again once it has moved 1 mm, at most 3.8° of this crank, and the crank goes 2° at a time, so it may be found that much late and never early.
    const b = rig([22.5, 9.5, 5]), [t] = travels(k, b).joints; expect(pairs(b, t.hits)).toEqual(["post × rod"]); const at = t.hits[0].q * DEG; expect(at).toBeGreaterThan(41.75); expect(at).toBeLessThan(41.75 + 3.8 + 2); expect(clashes(k, b).filter((f) => !f.ok).map((f) => f.id)).toEqual(["clash-crank"]);
  });
  it("looks again whenever a joint has turned 10°, until it has been round three times", () => {
    // A wheel at 8 radians a second, looked at every 5 ms: 2.3° at a time. A look every twentieth of a second alone would be 22.9° apart.
    const b = small((m, on) => { m.made(arm(m, on, { lo: -1e9, hi: 1e9, name: "wheel" }), "wheel", "Wheel", rod(20, 5), "petg"); }), f = film(b), a = (t: number) => 8 * t; let t = 0; const w = { get t() { return t; }, place: () => [0, 0, 0], turn: (i: number) => (i ? [Math.cos(a(t)), -Math.sin(a(t)), 0, Math.sin(a(t)), Math.cos(a(t)), 0, 0, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 0, 1]) };
    expect(f.step).toBeCloseTo(0.005, 9); for (let n = 1; n <= 800; n++) { t = n * f.step; f.look({ w } as never); } const gap = f.when.slice(1).map((x, n) => [x, a(x - f.when[n]) * DEG]), three = (6 * Math.PI) / 8, early = gap.filter(([x]) => x < three), /* its rounds are counted from the first look, at 0.05 s */ late = gap.filter(([x]) => x > three + 0.05 + 0.06);
    expect(Math.max(...early.map(([, d]) => d))).toBeLessThan(10 + 2.3); expect(early.length).toBeGreaterThan(85); expect(Math.min(...late.map(([, d]) => d))).toBeCloseTo(22.92, 1); expect(late.length).toBeLessThan(35); expect(f.poses).toHaveLength(f.when.length);
  });
  it("counts a left and a right one as the same fault", () => {
    // Two flaps, each with a post in its way.
    const b = small((m, on) => { for (const [s, n, side] of [[1, "l", "left"], [-1, "r", "right"]] as const) { m.made(arm(m, on, { lo: -2, hi: 2, at: [0, s * 100, 0], name: `flap-${n}` }), `flap-${n}`, `Flap, ${side}`, box(60, 4, 6, [30, 0, 0]), "petg"); m.made(on, `post-${n}`, `Post, ${side}`, rod(5, 20, "z", [0, s * 100 + 40, 0]), "petg"); } }), at2 = (q: number): Pose => { const was = b.m.links.map((l) => l.q); b.m.links.forEach((l) => { if (l.parent >= 0) l.q = q; }); try { return restOf(b.m.links).map((l) => ({ at: mul(l.at, 1e-3), turn: l.turn })); } finally { b.m.links.forEach((l, i) => (l.q = was[i])); } };
    const bad = clashes(k, b, [at2(0), at2(1), at2(1.5)]).filter((f) => !f.ok); expect(bad.map((f) => f.name).sort()).toEqual(["Parts hit each other", "Room for the flap joints to move"]); expect(bad.find((f) => f.id === "clash-run")).toMatchObject({ value: 1 });
  });
  it("says it in words a person can act on", () => {
    const b = flap(rod(5, 20, "z", [0, 40, 0])), bad = clashes(k, b, [at(b, 0), at(b, 1), at(b, 1.5)]).filter((f) => !f.ok); expect(bad.length).toBeGreaterThan(0); expect(bad.map((f) => `${f.name} ${f.says}`).join(" ")).toMatch(/lever/i); expect(bad.map((f) => f.says).join(" ")).toMatch(/post/); expect(JSON.stringify(bad)).not.toMatch(/NaN|undefined/);
  });
});
