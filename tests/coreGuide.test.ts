// The build guide nobody writes: it comes out of the order a design comes apart in. It has to name every piece, put nothing on before what goes under it, and say things that are true.
import { describe, expect, it } from "vitest";
import { once } from "./coreKit";
import type { Shot } from "../src/bench/core/blocks/arm";
import { guide, side } from "../src/bench/core/guide";
import { lay } from "../src/bench/core/lay";
import { piecesOf, undone } from "../src/bench/core/ready";
import { HOME, rig, type Draft } from "../src/bench/core/rig";
import { run } from "../src/bench/core/runs";
import { isNo, type Made, type Piece } from "../src/bench/core/types";
import { assemble } from "../src/bench/machine/model";
import { stages } from "../src/bench/machine/papers/order";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import type { Vec } from "../src/bench/sim/engine";

const w = await once([{ measure: "throws", want: 5 }]), { g } = w, d = lay("t", w.now.uses, { made: w.now.made });
const built = (x: Draft) => { const r = rig(x); if (isNo(r)) throw new Error(r.no); return assemble(g.k, g.e, r.m, { rough: true }); };
const written = (x: Draft, more: Partial<Parameters<typeof guide>[0]> = {}) => { const { took, tied } = undone(g, x), b = built(x); expect(took.stuck?.says).toBeUndefined(); return { b, took, steps: guide({ d: x, b, order: took.moves.map((m) => ({ pieces: m.parts, way: m.way, undo: m.undo.map((u) => u.tie) })), how: tied.how, ...more }) }; };
const tried = w.design.jobs.map((job) => { const got = w.seen.find((s) => s.job.id === job.id)!.got; return { job, got, worst: got }; }), { b, took, steps } = written(d, { solved: w.design.solved, uses: w.now.uses, tried }), at = (title: RegExp) => steps.findIndex((s) => title.test(s.title)), all = steps.map((s) => `${s.title}. ${s.text}`).join("\n");

describe("a whole design", () => {
  it("has every piece in it that gets bought or made, and none that isn't there", () => {
    const l = piecesOf(d), lent = new Set(d.things.filter((t) => t.thing.from === "given").map((t) => t.thing.id)), want = l.flatMap((x, i) => (lent.has(x.thing!) ? [] : [b.m.items[i].key])), got = new Set(steps.flatMap((s) => s.items ?? []));
    expect(want.filter((k) => !got.has(k))).toEqual([]); const keys = new Set(b.m.items.map((i) => i.key)); expect([...got].filter((k) => !keys.has(k))).toEqual([]);
  });
  it("reads like something a person wrote", () => { expect(all).not.toMatch(/undefined|NaN|\bthe the\b|\ba a\b|\ba [aeio]|\ban? an?\b|\bthrow\.|\blatch\.|\bbase\b|  |\.\./); for (const s of steps) { expect(s.text).toMatch(/^[A-Z].*[.!?]$/); expect(s.title).toMatch(/^[A-Z]/); } });
  it("threads the axle in the order things stand on it, left to right", () => { expect(steps[at(/^Slide in the axle/)].text).toContain(/* Two wide ones on each side of the arm: a plain washer would press into the pine. */ "one side of the stand, an M8 washer, an M8 nut, an M8 nyloc nut, two M8 penny washers, the throwing arm, two M8 penny washers, an M8 nyloc nut, an M8 nut, an M8 washer and the other side of the stand"); });
  it("puts the plates on before the washer and the nut that keep them there, and only says it once for both ends", () => { const l = steps.filter((s) => /plate washer/.test(s.text)); expect(l).toHaveLength(1); expect(l[0].text).toMatch(/both ends of the rod.* plate washers?, an M8 wide washer and an M8 nyloc nut\./); });
  it("names the tool and its size, and says to hold the other nut", () => { for (const s of steps.filter((x) => /Do up/.test(x.text))) { expect(s.text).toMatch(/with a 13 mm spanner/); expect(s.text).toMatch(/second spanner/); } });
  it("cuts and makes first, puts together next, and tries it last", () => { /* A ball that weighs something else wants another arm, so that's found out before anything is cut. */ expect(at(/^Weigh the ball/)).toBe(0); expect(at(/^Cut to length/)).toBe(1); expect(steps[1].text).toMatch(/M8 threaded rod: \d+ mm for the axle and \d+ mm for/); expect(at(/^Make the finger/)).toBeLessThan(at(/^Join/)); expect(at(/^Join/)).toBeLessThan(at(/^Slide in the axle/)); expect(at(/^Try it/)).toBeGreaterThan(at(/^Load it/)); });
  it("says exactly which pieces go on in each step, each of them once", () => {
    const adds = steps.flatMap((s) => s.adds ?? []), lent = new Set(d.things.filter((t) => t.thing.from === "given").map((t) => t.thing.id)), want = piecesOf(d).flatMap((x, i) => (lent.has(x.thing!) ? [] : [b.m.items[i].key]));
    expect({ twice: adds.filter((k, i) => adds.indexOf(k) !== i), never: want.filter((k) => !adds.includes(k)), extra: adds.filter((k) => !want.includes(k)) }).toEqual({ twice: [], never: [], extra: [] }); const on = (title: RegExp, name: RegExp) => steps[at(title)].adds!.filter((k) => name.test(b.m.items.find((i) => i.key === k)!.name)).length;
    /* The axle takes its washers and nuts with it as it goes through. The last of each go on its ends. */ expect([/nyloc/, /M8 washer/, /penny/].map((name) => [on(/^Slide in the axle/, name), on(/^Fit both ends of the axle/, name)])).toEqual([[2, 2], [2, 2], [4, 0]]);
    /* Nothing goes on while it's still being cut or bent. */ for (const s of steps) if (/^(Weigh|Cut|Saw|Make|Bend|Let|Load|Try)/.test(s.title)) expect(s.adds).toBeUndefined();
  });
  it("has the same pieces in its drawings, step by step", () => {
    const l = stages(sceneOf(g.k, { ...b, m: { ...b.m, steps } })), key = (i: number) => b.m.items[i].key; expect(l.length).toBe(steps.length); for (const [n, q] of l.entries()) expect([q.step.title, ...q.adds.map(key).sort()].join()).toBe([steps[n].title, ...[...(steps[n].adds ?? [])].sort()].join());
  });
  it("gives every step a title of its own", () => { expect(new Set(steps.map((x) => x.title)).size).toBe(steps.length); });
  it("puts what comes out by hand each time in last", () => { expect(took.moves[0].parts.join() + took.moves[1].parts.join()).toMatch(/ball/i); expect(took.moves.slice(0, 2).flatMap((m) => m.parts).join()).toMatch(/nail/i); expect(at(/^Slide in the pin/)).toBeGreaterThan(at(/^Slide in the rod through the weight/)); });
  it("is true about the finger: the more it's bent, the lower the ball goes", () => {
    const up = [20, 28, 36].map((bend) => { let angle = NaN; run(g, lay("t", w.now.uses.map((u) => ("bend" in u.sizes ? { ...u, sizes: { ...u.sizes, bend } } : u)), { made: w.now.made }), w.design.jobs[0], { watch: (s, q) => { const ball = q.got<Shot>(s, "throw.ball"), sling = q.got<{ open(): boolean }>(s, "throw.sling"); return () => { if (Number.isNaN(angle) && sling.open()) { const v = ball.v(); angle = (Math.atan2(v[2], v[0]) * 180) / Math.PI; } }; } }); return angle; });
    expect(up[0]).toBeGreaterThan(up[1] + 3); expect(up[1]).toBeGreaterThan(up[2] + 3); expect(all).toMatch(/too high, bend it a little more/);
  });
});

/** Something made of these pieces, standing by itself. */
const thing = (pieces: Piece[], joins: Made["joins"]): Draft => ({ name: "t", things: [], mates: [], members: [{ id: "box", name: "Box", holds: [], own: [{ id: "f", kind: "foot", at: [0, 0, 0] }] }], made: { box: { way: "print", says: "", pieces, joins, grips: [{ how: "rests", holds: [], parts: [], at: [], undo: "hand" }], cost: { buy: 0, hands: 0, machine: 0, kg: 0.1, total: 0 }, proof: [], steps: [], set: [] } } });
const piece = (id: string, name: string, s: Solid, o: Partial<Piece> = {}): Piece => ({ id, name, bits: [{ s, c: "#ccc" }], pose: HOME, kg: 0.02, price: 0, how: "print", ...o }), corner: [number, number][] = [[-25, -15], [25, -15], [-25, 15], [25, 15]];
const tray = cut(box(60, 40, 30, [0, 0, 15]), box(52, 32, 30, [0, 0, 18])), posts = corner.map(([x, y]) => box(8, 8, 30, [x, y, 15])), holes = (r: number, z: number, long: number) => corner.map(([x, y]) => rod(r, long, "z", [x, y, z])), screws = corner.map(([x, y], i) => piece(`s${i}`, "M3 x 10 mm screw", join(rod(1.5, 10, "z", [x, y, 28]), rod(2.8, 3, "z", [x, y, 34.5])), { how: "buy", size: "M3 x 10 mm" }));
const done: Made["joins"][number] = { id: "lid", how: "screw", holds: ["tray", "lid"], parts: screws.map((s) => s.id), at: corner.map(([x, y]) => ({ at: [x, y, 36] as Vec, out: [0, 0, 1] as Vec })), undo: "tool", tool: "hexkeys", size: 2.5 };
describe("a box with something in it", () => {
  const { steps, took } = written(thing([piece("tray", "Tray", cut(join(tray, ...posts), ...holes(1.5, 25, 20))), piece("lid", "Lid", cut(box(60, 40, 3, [0, 0, 31.5]), ...holes(1.7, 31.5, 5))), piece("cell", "Battery", box(20, 10, 10, [0, 0, 8.1]), { how: "buy" }), ...screws], [done]));
  if (process.env.SHOW) console.log(JSON.stringify(took, null, 1), steps);
  it("puts in what goes inside before it's shut, and shuts it with the right key", () => { const all = steps.map((s) => s.text), cell = all.findIndex((t) => /battery/i.test(t)), lid = all.findIndex((t) => /lid/i.test(t)); expect(cell).toBeGreaterThanOrEqual(0); expect(lid).toBeGreaterThan(cell); expect(all[lid]).toMatch(/Put the lid in its place, from above\. Do up four M3 x 10 mm screws with a 2\.5 mm hex key\./); });
});
describe("words for ways", () => { it("says which side things go in from", () => { expect(side([0, 0, 1])).toBe("from above"); expect(side([0, -1, 0])).toBe("from the right"); expect(side([-1, 0, 0])).toBe("from the back"); expect(side([0, 0.7, 0.71])).toBe("from above, at a slant"); }); });
