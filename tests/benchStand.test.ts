// Does it stand, and what tips it over? Held against sums done by hand, against the simulator pushing the same things over, and against the cures themselves: what a finding says to do has to put it right.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { stand } from "../src/bench/lab/any/stand";
import type { Use } from "../src/bench/lab/any/safe";
import { assemble, Maker, type Built } from "../src/bench/machine/model";
import { ball, box, rod, type Solid } from "../src/bench/machine/solid";
import { STUFF, type Mat } from "../src/bench/machine/stuff";
import type { Engine, Vec } from "../src/bench/sim/engine";
import { exactly } from "../src/bench/draw/build";
import { drawnOf, ideaFrom } from "../src/bench/draw/idea";
import { design } from "../src/bench/things/free";
import { leans, rest } from "../src/bench/things/rest";
import { play, tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
type Joint = { joint: "hinge" | "slide"; axis: Vec; at: Vec; lo: number; hi: number };
type Bit = [name: string, s: Solid, mat: Mat, on?: Joint];
/** Something made of a few pieces. Each piece that moves gets a link of its own. Pieces with the same name are copies of one. */
const thing = (name: string, bits: Bit[], o: { use?: Partial<Use>; bears?: Built["m"]["bears"]; hung?: boolean } = {}): Built => { const m = new Maker("test", name, "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), body = m.link("body"), id = (n: string) => `p${bits.findIndex((b) => b[0] === n)}`; for (const [n, s, mat, j] of bits) { const l = j ? m.link(n, { on: body, ...j }) : body; m.made(l, id(n), n, s, mat); m.m.items.at(-1)!.piece = id(n); } m.m.name = name; m.m.use = { ask: name, ...o.use } as never; if (o.bears) m.m.bears = o.bears; if (o.hung) m.m.hung = true; return assemble(k, e, m.m); };
const row = (b: Built, id: string) => stand(b).find((f) => f.id === `stand-${id}`), deg = (up: number, along: number) => (Math.atan2(up, along) * 180) / Math.PI, G = 9.80665, /** The first force it names. */ newton = (t: string) => Number(/([\d.,]+) N\b/.exec(t)![1].replace(",", ""));
/** A block standing on the floor: front to back, left to right, up. */ const block = (x: number, y: number, z: number, at: Vec = [0, 0, 0]): Solid => box(x, y, z, [at[0], at[1], at[2] + z / 2]);
const kg = (mat: Mat, mm3: number) => STUFF[mat].rho * mm3 * 1e-9;

describe("tilting it", () => {
  it("falls when its weight passes its edge", () => {
    // 100 deep, 60 wide, 200 tall: over the 60 mm side at atan(30 / 100).
    const f = row(thing("block", [["block", block(100, 60, 200), "pine"]]), "tilt")!; expect(f.ok).toBe(true); expect(f.value).toBeCloseTo(deg(30, 100), 0); expect(f.value).toBeLessThanOrEqual(deg(30, 100));
    // The push at the top: weight times 30 over 200.
    const N = (kg("pine", 100 * 60 * 200) * G * 30) / 200; expect(newton(f.says)).toBeCloseTo(N, 1);
  });
  it("counts what's heavy, not what's big", () => {
    // A steel foot 10 thick under a pine post: 0.785 kg at 5 mm, 0.8 kg (500 kg/m³) or so at 210.
    const b = thing("lamp", [["foot", block(100, 100, 10), "steel"], ["post", block(40, 40, 400, [0, 0, 10]), "pine"]]), a = kg("steel", 1e5), c = kg("pine", 64e4), high = (a * 5 + c * 210) / (a + c); expect(row(b, "tilt")!.value).toBeCloseTo(deg(50, high), 0);
  });
  it("gives the same number as the page", () => {
    for (const b of [thing("block", [["block", block(100, 60, 200), "pine"]]), thing("stool", [["seat", block(300, 300, 20, [0, 0, 400]), "pine"], ...([[-1, -1], [-1, 1], [1, -1], [1, 1]] as const).map(([x, y]): Bit => ["leg", rod(15, 400, "z", [x * 110, y * 110, 200]), "pine"])]), thing("cone", [["cone", rod(60, 90, "z", [0, 0, 45]), "pla"]])]) expect(Math.abs(row(b, "tilt")!.value - leans(b).deg)).toBeLessThan(0.11);
  });
  it("asks more of what's hot", () => {
    const post = (name: string) => row(thing(name, [["post", block(60, 60, 260), "steel"]]), "tilt")!; expect(post("vase").limit).toBe(10); expect(post("vase").ok).toBe(true); const c = post("candle holder"); expect(c.limit).toBe(15); expect(c.ok).toBe(false);
  });
  it("sees a thing that can't stand at all", () => {
    const f = row(thing("bird", [["foot", block(40, 40, 10), "pine"], ["body", block(200, 60, 60, [90, 0, 10]), "pine"]]), "tilt")!; expect(f.ok).toBe(false); expect(f.value).toBe(0); expect(f.says).toMatch(/^It can't stand: its weight is \d+ mm outside what it stands on, so it falls forwards by itself/);
  });
});

describe("what it says to do works", () => {
  const post = (foot: [number, number], extra: Bit[] = []) => thing("post", [["post", block(foot[0], foot[1], 500), "pine"], ...extra]);
  it("a foot", () => {
    const f = row(post([50, 50]), "tilt")!; expect(f.ok).toBe(false); expect(f.piece).toBe("p0"); const fix = f.fixes![0], w = Number(fix.change.wide ?? fix.change.deep); expect(w).toBeGreaterThan(50); const after = row(fix.change.add === "foot" ? thing("post", [["post", block(50, 50, 500, [0, 0, 12]), "pine"], ["foot", block(w, w, 12), "pine"]]) : post([w, w]), "tilt")!; expect(after.ok).toBe(true); expect(after.value).toBeLessThan(16);
  });
  it("a foot under what sticks out", () => {
    // A case that leans back on a strip under its back edge, 8 mm off the floor in front.
    const box_ = (more: Bit[] = []) => thing("room sensor", [["strip", block(10, 90, 8, [-12, 0, 0]), "rubber"], ["case", block(34, 90, 60, [0, 0, 8]), "pla"], ...more]), f = row(box_(), "tilt")!; expect(f.ok).toBe(false); expect(f.says).toMatch(/^It can't stand: .* Put a foot under its front\. The case is 8 mm off the floor there\.$/); const { x, y, tall, to } = f.fixes![0].change as Record<string, number | string>; expect(to).toBe("p1"); expect(tall).toBe(8);
    const foot: Bit = ["foot", block(8, 90, Number(tall), [Number(x) - 4, 0, 0]), "rubber"]; void y; expect(row(box_([foot]), "tilt")!.ok).toBe(true);
  });
  it("a weight", () => {
    const f = row(post([70, 70]), "tilt")!; expect(f.ok).toBe(false); const fix = f.fixes!.find((x) => x.change.add === "weight")!; expect(fix).toBeTruthy(); const m = Number(fix.change.kg), t = m / 7850 / (0.056 * 0.0875) * 1000; void t; const thick = (m / 7850 / (0.07 * 0.07)) * 1000, b = thing("post", [["weight", block(70, 70, thick), "steel"], ["post", block(70, 70, 500 - thick, [0, 0, thick]), "pine"]]); expect(row(b, "tilt")!.ok).toBe(true);
  });
  it("legs set wider", () => {
    const four = (x: number, y: number) => thing("side table", [["top", block(300, 300, 20, [0, 0, 700]), "oak"], ...([[-1, -1], [-1, 1], [1, -1], [1, 1]] as const).map(([a, b]): Bit => ["leg", block(30, 30, 700, [a * x, b * y, 0]), "pine"])]); const f = row(four(90, 90), "tilt")!; if (f.ok) expect(f.value).toBeGreaterThanOrEqual(10); const g = row(four(50, 90), "tilt")!; expect(g.ok).toBe(false); expect(g.says).toMatch(/Set the legs \d+ mm further out/); const out = Number(g.fixes![0].change.out); expect(row(four(50 + out, 90), "tilt")!.ok).toBe(true); expect(row(four(50 + out - 12, 90), "tilt")!.ok).toBe(false);
  });
});

describe("with something on it", () => {
  const table = (out: number, load?: Built["m"]["bears"]) => thing("table", [["top", block(600, 600, 20, [0, 0, 700]), "pine"], ...([[-1, -1], [-1, 1], [1, -1], [1, 1]] as const).map(([x, y]): Bit => ["leg", block(40, 40, 700, [x * (300 - out - 20), y * (300 - out - 20), 0]), "pine"])], { bears: load });
  it("takes what a sum by hand says at its edge", () => {
    // Legs 100 in from the edge, books 100 in: right over the legs, so no lever at all.
    expect(row(table(100, { what: "books", kg: 20, says: "books" }), "load")).toBeUndefined();
    // Legs 200 in: books hang 100 outside, and the table's weight holds 100 inside.
    const b = table(200, { what: "books", kg: 20, says: "books" }), own = b.kg, f = row(b, "load")!; expect(f.unit).toBe("kg"); expect(f.value).toBeCloseTo((own * 100) / 100, 0); expect(f.ok).toBe(own >= 20); expect(f.ok).toBe(false); expect(f.fixes!.length).toBeGreaterThan(0);
  });
  it("lets somebody sit on the edge", () => {
    const stool = (r: number) => thing("stool", [["seat", rod(160, 25, "z", [0, 0, 437]), "pine"], ...[0, 1, 2, 3].map((i): Bit => ["leg", rod(15, 425, "z", [r * Math.cos((i * Math.PI) / 2), r * Math.sin((i * Math.PI) / 2), 212]), "pine"])], { bears: { what: "a person", kg: 100, says: "a person" } }); const wide = row(stool(140), "load")!; expect(wide.ok).toBe(true); expect(wide.unit).toBe("N"); const thin = row(stool(70), "load")!; expect(thin.ok).toBe(false); expect(thin.says).toMatch(/tips/);
  });
  it("lets somebody lean back", () => {
    const chair = (back: number): Built => thing("chair", [["seat", block(420, 420, 20, [0, 0, 430]), "pine"], ...([-1, 1] as const).flatMap((y): Bit[] => [["front leg", block(35, 35, 430, [190, y * 190, 0]), "pine"], ["back leg", block(35, 35, 430, [back, y * 190, 0]), "pine"]]), ["back rest", block(20, 420, 450, [-200, 0, 450]), "pine"]], { bears: { what: "a person", kg: 100, says: "a person" } }); const ok = row(chair(-190), "back")!; expect(ok.ok).toBe(true); const bad = row(chair(0), "back")!; expect(bad.ok).toBe(false); const need = Number(bad.fixes![0].change.back); expect(row(chair(-need), "back")!.ok).toBe(true);
  });
});

describe("with everything open", () => {
  const box4 = (mat: Mat, d = 400): Bit[] => [["side", block(d, 18, 900, [0, -200, 0]), mat], ["side", block(d, 18, 900, [0, 200, 0]), mat], ["top", block(d, 420, 18, [0, 0, 900]), mat], ["base", block(d, 382, 18, [0, 0, 20]), mat], ["back", block(6, 420, 900, [-d / 2, 0, 0]), mat]];
  it("finds the drawer that pulls it over", () => {
    const chest = (weight: number) => thing("drawers", [...box4("pine"), ["drawer", block(380, 380, 200, [0, 0, 640]), weight > 5 ? "steel" : "cardboard", { joint: "slide", axis: [1, 0, 0], at: [0, 0, 0], lo: 0, hi: 0.35 }]]); const heavy = row(chest(50), "open")!; expect(heavy.ok).toBe(false); expect(heavy.says).toMatch(/drawer/); expect(heavy.fixes![0].says).toMatch(/wall/); expect(row(chest(1), "open")?.ok ?? true).toBe(true);
    // By hand: the drawer's middle goes from 0 to 350 in front.
    const b = chest(50), D = b.bulk[5].kg, W = b.kg - D, c = (W * b.com[0] * 1000 * (b.kg / W) - 0) / 1; void c; const x = b.m.items.slice(0, 5).reduce((a, it, i) => a + it.at[0] * b.bulk[i].kg, 0), mid = (x + D * 350) / (W + D), front = 200, z = (b.com[2] * 1000 * b.kg) / b.kg; expect(heavy.value).toBeCloseTo(Math.max(0, Math.floor(deg(front - mid, z) * 10) / 10), 0);
  });
  it("swings an arm to where it's worst", () => {
    const lamp = (long: number) => thing("lamp", [["foot", rod(100, 15, "z", [0, 0, 7.5]), "steel"], ["post", rod(8, 400, "z", [0, 0, 215]), "steel"], ["arm", block(long, 20, 20, [long / 2, 0, 0]), "steel", { joint: "hinge", axis: [0, 0, 1], at: [0, 0, 415], lo: -Math.PI, hi: Math.PI }]]), b = lamp(350), f = row(b, "open"), t = row(b, "tilt")!; if (f) expect(f.value).toBeLessThanOrEqual(t.value); expect(t.ok || !!f).toBe(true);
    // Reaching backwards is just as bad as reaching forwards: it's round.
    const m = b.bulk.reduce((a, x) => a + x.kg, 0), far = (b.bulk[2].kg * 175) / m, high = b.com[2] * 1000; expect(Math.min(f?.value ?? 90, t.value)).toBeCloseTo(deg(100 * Math.cos(Math.PI / 32) - far, high), -0.3);
  });
});

describe("when it isn't there to stand", () => {
  it("goes by where a drawing says it goes", () => {
    // A shelf 200 deep on a thin back board: it would fall over at once on a floor, and never on a wall.
    const at = (where: string) => { const i = ideaFrom(`// Shelf\nplace("${where}");\npiece("back board", "wood") translate([0, 9, 100]) cube([400, 18, 200], center = true);\npiece("shelf board", "wood") translate([0, -100, 209]) cube([400, 200, 18], center = true);`, { thing: "shelf" }), { m } = design(exactly(k, drawnOf(i)), { color: "#fff", accent: "#000", label: "" }, { name: "shelf", kernel: k, known: { ask: i.ask, works: i.works, where: i.where } }); return stand(assemble(k, e, m)); };
    expect(at("floor").find((f) => f.id === "stand-tilt")!.ok).toBe(false); for (const where of ["wall", "ceiling", "hand", "worn", "ground"]) expect(at(where), where).toEqual([]);
  });
  it("says nothing about what's hung, held or balanced, and little about what rolls", () => {
    const post: Bit[] = [["post", block(20, 20, 500), "pine"]]; expect(stand(thing("hook", post, { hung: true }))).toEqual([]); for (const where of ["wall", "hand", "body", "water", "hung"] as const) expect(stand(thing("handle", post, { use: { where } as never }))).toEqual([]);
    const marble = stand(thing("marble", [["marble", ball(20, [0, 0, 20]), "glass"]])); expect(marble.map((f) => [f.id, f.advice])).toEqual([["stand-rolls", true]]); const roller = stand(thing("roller", [["roller", rod(20, 300, "x", [0, 0, 20]), "steel"]])); expect(roller.map((f) => [f.id, f.ok || !!f.advice])).toEqual([["stand-rolls", true], ["stand-tilt", true]]);
    expect(stand(thing("cushion", [["cushion", block(40, 40, 400), "canvas"]]))).toEqual([]); expect(row(thing("shelf", [...post, ["wall bracket", block(30, 30, 5, [0, 0, 300]), "steel"]]), "tilt")!.ok).toBe(true);
  });
});

describe("the simulator agrees", () => {
  it("about the push that tips it", () => {
    for (const [name, bits] of [["block", [["block", block(100, 60, 200), "pine"]]], ["lamp", [["foot", block(120, 100, 10), "steel"], ["post", block(40, 40, 400, [0, 0, 10]), "pine"]]], ["stool", [["seat", block(300, 300, 20, [0, 0, 400]), "pine"], ...([[-1, -1], [-1, 1], [1, -1], [1, 1]] as const).map(([x, y]): Bit => ["leg", block(30, 30, 400, [x * 80, y * 120, 0]), "pine"])]]] as [string, Bit[]][]) {
      const b = thing(name, bits); rest(b.m); const c = assemble(k, e, b.m), f = row(c, "tilt")!, tall = (c.hi[2] - c.lo[2]) / 1000, F = (c.kg * G * leans(c).edge) / 1000 / tall, across = c.hi[0] - c.lo[0] > c.hi[1] - c.lo[1] || name === "block"; expect(newton(f.says) / F, name).toBeGreaterThan(0.93); expect(newton(f.says) / F, name).toBeLessThan(1.07);
      /** Leant on harder and harder at the top for two seconds, then held. How far over it is at the end. */ const over = (part: number) => { const s = play(c), n = F * part; for (let t = 0; t < 700; t++) { const p = n * Math.min(1, t / 400); s.w.push(0, [0, 0, c.hi[2] / 1000], name === "stool" ? [p, 0, 0] : across ? [0, p, 0] : [p, 0, 0]); s.w.step(0.001, 5); if (Math.acos(Math.min(1, s.turn[8])) > 0.8) break; } const a = (Math.acos(Math.min(1, s.turn[8])) * 180) / Math.PI; s.free(); return a; };
      // Its feet in the simulator are little balls 1.5 mm in from the edge, so it goes a little sooner there.
      expect(over(0.85), `${name}, a push of ${(F * 0.85).toFixed(2)} N`).toBeLessThan(3); expect(over(1.05), `${name}, a push of ${(F * 1.05).toFixed(2)} N`).toBeGreaterThan(40);
    }
  });
});
