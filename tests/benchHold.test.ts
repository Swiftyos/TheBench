// Is every piece held? Small things made up for the purpose: each one bad in a single way, then put right.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { glueFor, hold, slack, webOf } from "../src/bench/lab/any/hold";
import { firm, read } from "../src/bench/lab/any/words";
import { assemble, Maker, type Built } from "../src/bench/machine/model";
import { ball, box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import type { Mat } from "../src/bench/machine/stuff";
import type { Engine, Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
type Bit = [name: string, s: Solid, mat: Mat, fix?: string];
/** The first piece has no words of its own, as in a finished design. */
const thing = (bits: Bit[], o: { hung?: boolean; screws?: [Solid, number[]][] } = {}): Built => { const m = new Maker("test", "thing", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), on = m.link("body"); bits.forEach(([n, s, mat, fix], i) => { const id = `p${bits.findIndex((b) => b[0] === n) + 1}`; m.made(on, `${id}${n.includes(",") ? `-${i}` : ""}`, n, s, mat); const it = m.m.items.at(-1)!; it.piece = n.includes(",") ? "p1" : id; it.fix = fix; }); for (const [s, through] of o.screws ?? []) { m.buy(on, { type: "wood-screw", name: "Wood screw, 4 × 40 mm", kg: 0.003, price: 0.1, bits: [{ s, c: "#ccc" }] } as never); m.m.items.at(-1)!.through = through; } if (o.hung) m.m.hung = true; return assemble(k, e, m.m); };
const block = (x: number, y: number, z: number, at: Vec = [0, 0, 0]): Solid => box(x, y, z, [at[0], at[1], at[2] + z / 2]);
const why = (b: Built) => slack(b).map((s) => `${b.m.items[s.parts[0]].name} ${s.why}`), says = (b: Built) => hold(b).filter((f) => !f.ok).map((f) => f.says);
const base: Bit = ["base", block(200, 200, 18), "pine"];

describe("reading what's said to hold a piece", () => {
  it("knows what holds and what only rests", () => {
    for (const t of ["wood glue, and two 4.5 × 60 mm screws", "epoxy, in a hole", "contact adhesive and pins", "foam tape", "sewn", "rivets", "its own sticky back", "hooked at both ends", "its neck is stretched over the nozzle", "glued into a slot in the base", "screws into its holder", "scored and slipped", "clear silicone", "runs in a 3.6 mm hole"]) expect(firm(read(t)!), t).toBe(true);
    for (const t of ["sits in place", "stands loose", "sits inside", "lifts off", "lies loose on top"]) expect(firm(read(t)!), t).toBe(false); expect(read("")).toBeNull(); expect(read(undefined)).toBeNull();
    const two = read("wood glue, and two 4.5 × 60 mm screws")!; expect(two.stuck).toBe("pva"); expect(two.pins).toMatchObject({ n: 2, d: 4.5, long: 60, kind: "screw" });
    // Held in a clamp while it dries: that leaves nothing behind.
    const dry = read("wood glue, clamped")!; expect(dry.stuck).toBe("pva"); expect(dry.pins).toBeUndefined(); expect(dry.press).toBeFalsy(); expect(read("clamped to the table")!.press).toBe(true); expect(read("screws into its holder")!.pins).toBeUndefined();
    for (const t of ["linked on", "hangs from the hook by its top ring", "strung on the cord", "woven in and out", "carabiners at both ends", "through the earlobe", "bent over at both ends", "hook and loop tape"]) expect(firm(read(t)!), t).toBe(true);
  });
});

describe("finding where pieces meet", () => {
  it("measures the place they touch", () => {
    const W = webOf(thing([base, ["post", block(40, 30, 300, [0, 0, 18]), "pine", "wood glue"]])), m = W.meets[0]; expect(W.meets.length).toBe(1); expect(m.area).toBeCloseTo(1200, 0); expect(m.at.map((v) => Math.round(v))).toEqual([0, 0, 18]); const [s, l] = [m.spots[0].hu, m.spots[0].hv].sort((a, c) => a - c); expect(s).toBeCloseTo(15, 1); expect(l).toBeCloseTo(20, 1); expect(m.hold?.stuck).toBe("pva");
    // A pin in a hole touches all the way round.
    const P = webOf(thing([["block", cut(block(60, 60, 40), rod(5, 40, "z", [0, 0, 20])), "pine"], ["pin", rod(4.9, 60, "z", [0, 0, 30]), "steel", "epoxy, in a hole"]])).meets[0]; expect(P.area).toBeGreaterThan(2 * Math.PI * 4.9 * 40 * 0.9); expect(P.area).toBeLessThan(2 * Math.PI * 5 * 40 * 1.1);
  });
  it("finds the screws that go through two of them", () => {
    const W = webOf(thing([base, ["post", block(40, 40, 300, [0, 0, 18]), "pine", "wood glue, and one 4 × 40 mm screw"]], { screws: [[rod(2, 40, "z", [0, 0, 20]), [0, 1]]] })), m = W.meets.find((x) => x.pins.length)!; expect(W.pins.size).toBe(1); expect(m.pins[0].d).toBe(4); expect(m.pins[0].long).toBeCloseTo(40, 0); expect(Math.abs(m.pins[0].u[2])).toBeCloseTo(1, 3);
  });
});

describe("what isn't held", () => {
  it("says so when a piece hangs in the air", () => {
    const at = (z: number, fix = "wood glue") => thing([base, ["shelf", block(100, 100, 18, [0, 0, z]), "pine", fix]]); expect(why(at(18))).toEqual([]); expect(hold(at(18))).toHaveLength(1); expect(hold(at(18))[0].ok).toBe(true); expect(why(at(45))).toEqual(["shelf floats"]); expect(says(at(45))[0]).toMatch(/^The shelf touches nothing\. The nearest piece is the base, 27 mm away\. Move it up against the base/); expect(hold(at(45))[0].piece).toBe("p2");
    // Tape is a millimetre or two thick, and something loose drops the last few.
    expect(why(at(20, "foam tape"))).toEqual([]); expect(why(at(24, "foam tape"))).toEqual(["shelf floats"]); expect(why(at(21, "sits in place"))).toEqual([]); expect(why(at(30, "sits in place"))).toEqual(["shelf floats"]);
  });
  it("lets things stand, but not on a knife edge", () => {
    const cup = (x: number, y: number, z: number, at: Vec) => why(thing([base, ["cup", block(x, y, z, at), "oak", "sits in place"]])); expect(cup(60, 60, 90, [0, 0, 18])).toEqual([]); expect(cup(8, 60, 200, [0, 0, 18])).toEqual(["cup tips"]); expect(cup(60, 60, 20, [120, 0, 18])).toEqual(["cup tips"]); expect(cup(60, 60, 20, [70, 0, 18])).toEqual([]);
    const b = thing([base, ["marble", ball(15, [0, 0, 33]), "glass", "sits in place"]]); expect(why(b)).toEqual(["marble rolls"]); expect(says(b)[0]).toMatch(/hollow or a rim/); expect(why(thing([["base", cut(block(200, 200, 40), ball(15.2, [0, 0, 44])), "pine"], ["marble", ball(15, [0, 0, 44]), "glass", "sits in place"]]))).toEqual([]);
  });
  it("sees what only touches from the side, and what slides", () => {
    const side = (fix: string) => thing([["post", block(40, 40, 400), "pine"], ["arm", block(150, 30, 30, [95, 0, 300]), "pine", fix]]); expect(why(side("wood glue"))).toEqual([]); expect(why(side("sits in place"))).toEqual(["arm nothing"]); expect(says(side("sits in place"))[0]).toMatch(/so it drops\. Fix it with wood glue/);
    const wedge: Solid = { k: "cut", of: [block(200, 200, 100), { ...box(400, 400, 100, [0, 0, 100]), turn: [0, 30, 0] } as Solid] } as Solid, b = thing([["wedge", wedge, "pine"], ["tile", { ...box(60, 60, 10, [2.52, 0, 46.8]), turn: [0, 30, 0] } as Solid, "glass", "sits in place"]]); expect(why(b)).toEqual(["tile slides"]);
  });
  it("follows glue from piece to piece, and boards of one box", () => {
    // The top is only held through the post, which is only held by the base.
    const tower = (mid: string) => thing([base, ["post", block(12, 12, 300, [0, 0, 18]), "pine", mid], ["top", block(120, 120, 18, [30, 0, 318]), "pine", "wood glue"]]); expect(why(tower("wood glue, in a hole"))).toEqual([]); expect(why(tower("sits in place"))).toEqual(["post tips"]);
    const crate = thing([["crate, base", block(200, 200, 12), "pine"], ["crate, left side", block(200, 12, 100, [0, 94, 12]), "pine"], ["crate, right side", block(200, 12, 100, [0, -94, 12]), "pine"]]); expect(why(crate)).toEqual([]);
  });
  it("doesn't mind what a hung thing hangs from, or a cloth that drapes", () => {
    expect(why(thing([["ring", block(60, 60, 10, [0, 0, 500]), "pine"], ["cord", rod(1, 200, "z", [0, 0, 400]), "rope", "tied at both ends"], ["star", block(80, 80, 6, [0, 0, 294]), "pine", "glued on"]], { hung: true }))).toEqual([]); expect(why(thing([base, ["cloth", block(300, 60, 1, [0, 0, 18]), "canvas", "sits in place"]]))).toEqual([]);
  });
  it("follows chains up to the hooks in the ceiling", () => {
    // A seat on two chains, linked on to an eye below and a hook in the ceiling above. Nothing here is glued to anything.
    const chain = (y: number): Solid => join(...Array.from({ length: 16 }, (_, i): Solid => cut(box(i % 2 ? 22 : 6, i % 2 ? 6 : 22, 60, [0, y, 75 + i * 50]), box(i % 2 ? 14 : 8, i % 2 ? 8 : 14, 52, [0, y, 75 + i * 50])))), /* A finger through the top link, and a stem up to the ceiling. */ hook = (y: number): Solid => join(box(6, 36, 6, [0, y, 848]), box(6, 6, 60, [0, y + 15, 878])), swing = (fix: string | undefined, hooks = "a hook in the ceiling") => thing([["seat", block(200, 500, 25, [0, 0, 20]), "pine"], ["left chain", chain(230), "steel", fix], ["right chain", chain(-230), "steel", fix], ["left hook", hook(230), "steel", hooks], ["right hook", hook(-230), "steel", hooks]], { hung: true });
    expect(why(swing("linked on"))).toEqual([]); expect(hold(swing("linked on"))[0].ok).toBe(true); const bad = swing("sits in place"); expect(why(bad).length).toBeGreaterThan(0);
    // A link hangs a little clear of what it's linked to, and there's always some play. Half a centimetre isn't play any more.
    const low = (gap: number) => { const b = thing([["seat", block(200, 500, 25, [0, 0, 20 - gap]), "pine"], ["left chain", chain(230), "steel", "linked on"], ["right chain", chain(-230), "steel", "linked on"], ["left hook", hook(230), "steel"], ["right hook", hook(-230), "steel"]], { hung: true }); return why(b); }; expect(low(1.5)).toEqual([]); expect(low(3)).toEqual([]); expect(low(6)).toEqual(["seat floats"]);
  });
  it("holds up whatever is set in the ground, and nothing else", () => {
    const fence = (long: number) => { const b = thing([["left post", block(60, 60, long, [0, 500, long === 900 ? 0 : 600]), "pine"], ["middle post", block(60, 60, 900, [0, 0, 0]), "pine"], ["right post", block(60, 60, 920, [0, -500, -20]), "pine"]], { hung: true }); b.m.use = { where: "outside" }; return why(b); }; expect(fence(900)).toEqual([]); expect(fence(300)).toEqual(["left post floats"]);
  });
  it("says it once for pieces of one kind", () => {
    // Three pegs that each go by a number of their own, and a left and a right rail.
    const l = says(thing([base, ["peg 1", block(20, 20, 60, [-60, 0, 40]), "oak", "wood glue"], ["peg 2", block(20, 20, 60, [0, 0, 40]), "oak", "wood glue"], ["peg 3", block(20, 20, 60, [60, 0, 40]), "oak", "wood glue"], ["left rail", block(150, 20, 20, [0, 90, 30]), "oak", "wood glue"], ["right rail", block(150, 20, 20, [0, -90, 30]), "oak", "wood glue"]])); expect(l).toHaveLength(2); expect(l.some((t) => /^3 of the pegs touch nothing\. The nearest piece is the base, 22 mm away\. Move them/.test(t)), l.join("\n")).toBe(true); expect(l.some((t) => /^The left rail and (the )?right rail touch nothing\./.test(t)), l.join("\n")).toBe(true);
  });
  it("picks a glue that suits both", () => { expect(glueFor("pine", "oak")).toBe("wood glue"); expect(glueFor("glass", "pine")).toBe("a line of clear silicone"); expect(glueFor("canvas", "cotton")).toBe("sew it on"); expect(glueFor("canvas", "pine")).toBe("contact adhesive"); expect(glueFor("steel", "pla")).toBe("epoxy"); });
});
