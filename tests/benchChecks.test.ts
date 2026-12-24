// The guardrail: a design can't count as finished while a part is drawn in another, comes in bits, hangs on nothing, hits something on the job or cooks. One small machine for each fault, and the same machine without it. Then every material and every way of making goes through every check.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { clashes, recorded } from "../src/bench/lab/clash";
import { holds } from "../src/bench/lab/held";
import { fmea, hazards, outing, trees } from "../src/bench/lab/risk";
import { fits } from "../src/bench/lab/stack";
import { whole } from "../src/bench/lab/whole";
import { assemble, type Bit, type Built, Maker } from "../src/bench/machine/model";
import { repaint, rowsOf } from "../src/bench/machine/paint";
import { bearing, M3 } from "../src/bench/machine/shelf";
import { asked } from "../src/bench/machine/inside";
import { printed } from "../src/bench/machine/papers/bed";
import { box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import { type Mat, type Process, STUFF } from "../src/bench/machine/stuff";
import type { Engine } from "../src/bench/sim/engine";
import { misfit, off, strong, trial, worst } from "../src/bench/studio/checks";
import { build } from "../src/bench/studio/plan";
import { studies, study } from "../src/bench/studio/study";
import { find } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const PLAY = { places: ["bench"], start: () => ({ at: [0, 0, 0] }), dt: 0.001, every: 5, sticks: [], skills: [], hint: "", self: [], brain: () => ({ tick() {} }) };
const small = (draw: (m: Maker, on: number) => void, o: { pass?: boolean; rough?: boolean; only?: string } = {}): Built => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", PLAY as never); draw(m, m.link("body")); m.m.fasten = o.pass ?? true; if (o.only) m.m.only = o.only; return assemble(k, e, m.m, { rough: o.rough }); };
const shop = (type: string, s: Solid, more: object = {}) => ({ type, name: type, kg: 0.01, price: 1, bits: [{ s, c: "#333333" }] as Bit[], ...more }) as Parameters<Maker["buy"]>[1];
const deck = (m: Maker, on: number, more: (m: Maker, on: number) => void = () => {}, lift = 0) => { m.made(on, "deck", "Deck", box(100, 80, 40), "petg"); m.made(on, "plate", "Plate", box(60, 40, 4), "petg", { at: [0, 0, 22 + lift] }); more(m, on); };
const stops = (b: Built) => strong(e, b).filter((c) => c.state === "stop").map((c) => [c.id, c.says]);

describe("a design is stopped", () => {
  it("not at all when it's sound, and it says what was looked at", () => {
    const b = small((m, on) => deck(m, on)), all = strong(e, b); expect(worst(all)).toBe("ok"); expect(off(all)).toBe(0); for (const id of ["same", "bits", "slack"]) { const c = all.find((x) => x.id === id)!; expect(c, id).toBeTruthy(); expect([c.group, c.state, c.over], id).toEqual(["rules", "ok", 0]); }
  });
  it("by two parts drawn in the same place", () => {
    const b = small((m, on) => deck(m, on, undefined, -1)); expect(worst(strong(e, b))).toBe("stop"); expect(off(strong(e, b))).toBeGreaterThan(0.4); const [[id, says], ...more] = stops(b); expect(more, "one fault, one row").toEqual([]); expect(id).toBe("same-deck-x-plate"); expect(says).toBe("The deck and the plate are drawn about 1.0 mm into each other. Move one of them, or cut one to go round the other.");
  });
  it("by a part that comes in pieces", () => {
    const b = small((m, on) => deck(m, on, () => { m.made(on, "comb", "Comb", join(box(20, 10, 30, [40, 0, 35]), box(4, 4, 4, [40, 0, 60])), "petg"); })), l = stops(b); expect(l.map((x) => x[0])).toEqual(["bits-comb"]); expect(l[0][1]).toBe("The comb is drawn as two separate pieces. The loose one is 64 mm³. It would come off the printer in bits. Join them up, or take the loose one away.");
  });
  it("by a part that nothing holds", () => {
    const b = small((m, on) => deck(m, on, () => { m.made(on, "flag", "Flag", box(20, 20, 4), "petg", { at: [0, 0, 90] }); })), l = stops(b); expect(l.map((x) => x[0])).toEqual(["slack-flag"]); expect(l[0][1]).toBe("Nothing holds the flag: it doesn't touch anything. Move it up against something, or give it a bracket.");
  });
  it("by two parts that hit each other on the job, and lets it off when the post is out of the way", () => {
    // An arm let go level falls most of a quarter turn. Nothing in the simulator stops it at the post, so the check has to see it.
    const with_ = (post: boolean) => small((m, on) => { m.made(on, "base", "Base", join(box(240, 120, 20, [0, 0, 10]), box(6, 30, 130, [-10, 0, 80])), "petg"); m.corners(on, [240, 120, 20], [0, 0, 10]); if (post) m.made(on, "post", "Post", box(10, 10, 50, [50, 0, 45]), "petg"); const a = m.link("arm", { on, joint: "hinge", axis: [0, 1, 0], at: [0, 0, 120], lo: -0.2, hi: 1.4, damping: 1e-4 }); m.made(a, "lever", "Lever", box(76, 6, 6, [41, 0, 0]), "petg"); }, { pass: false });
    const hit = trial(e, with_(true) as never, { seconds: 2 }).check; expect(hit.state).toBe("stop"); expect(hit.says).toMatch(/^The (lever and the post|post and the lever) ran into each other in the first second, \d\.\d mm deep, as the arm moved\. Give them more room, or stop it going that far\.$/); const free = trial(e, with_(false) as never, { seconds: 2 }).check; expect(free.state, free.says).toBe("ok");
  });
  it("by something shut in a box that gets too hot", () => {
    const hot = (w: number) => { const b = small((m, on) => { deck(m, on); m.test({ kind: "warm", id: "heat", name: "Staying cool", says: "", size: [100, 80, 40], skin: 1, wall: 0.01, room: 25, watts: [{ name: "motor driver", at: [0, 0, 20], size: [30, 20, 5], w, max: 85 }], vent: 0 } as never); }); return strong(e, b).find((c) => c.id === "heat-heat")!; }; expect(hot(9).state).toBe("stop"); expect(hot(9).over).toBeGreaterThan(0); expect(hot(0.5).state).toBe("ok");
  });
});

describe("a design made from scratch", () => {
  // Only what it is, what it sits on and what's said to hold it: nobody wrote any tests down for it.
  const own = (o: { post?: string; foot?: number; high?: number } = {}) => { const { post = "wood glue, and two 4.5 × 60 mm screws", foot = 200, high = 300 } = o, b = small((m, on) => { [["p1", "Base", box(foot, foot, 18, [0, 0, 9]), undefined], ["p2", "Post", box(40, 40, high, [0, 0, 18 + high / 2]), post]].forEach(([id, name, s, fix]) => { m.made(on, id as string, name as string, s as Solid, "pine"); const it = m.m.items.at(-1)!; it.piece = id as string; it.fix = fix as string | undefined; }); m.m.name = "coat stand"; }, { pass: false }); return Object.assign(b, { kernel: k }); };
  const why = (b: Built) => stops(b).map((x) => x[0]);
  it("passes when it stands and every piece is held, and says so", () => { const all = strong(e, own()); expect(worst(all), all.filter((c) => c.state !== "ok").map((c) => c.says).join(" ")).toBe("ok"); for (const id of ["same", "bits", "hold", "stand-tilt"]) expect(all.find((c) => c.id === id)?.state, id).toBe("ok"); });
  it("is stopped by a piece that only sits there, once it's tall enough to fall", () => { expect(why(own({ post: "sits in place" })), "a short one stays put to 7.6°").toEqual([]); const [[id, says], ...more] = stops(own({ post: "sits in place", high: 600 })); expect(id).toBe("hold-p2"); expect(says).toMatch(/^The post only sits on the base, and falls off when it's tilted/); expect(more).toEqual([]); });
  it("is stopped by a foot too small for its height", () => { expect(why(own({ foot: 60, high: 900 }))).toEqual(["stand-tilt"]); expect(why(own({ foot: 400, high: 900 }))).toEqual([]); });
  it("has both looked at in a quick build too, as faults that need no stress study", () => { const b = own({ foot: 60, high: 900 }); expect(strong(e, b, false).filter((c) => c.state === "stop").map((c) => c.id)).toEqual(["stand-tilt"]); expect(stops(b).length).toBe(1); expect(strong(e, b).filter((c) => c.state === "stop").every(misfit)).toBe(true); });
  it("has a study of its own for standing, and what holds it is told with the rest", () => { const b = own({ post: "sits in place", high: 600 }); expect(studies(b).map((s) => s.id)).toEqual(expect.arrayContaining(["stand", "fit"])); expect(study(e, b, "stand").findings.every((f) => f.id.startsWith("stand-"))).toBe(true); expect(study(e, b, "fit", undefined, k).findings[0].id).toBe("hold-p2"); });
  it("says nothing of the kind about a machine with tests of its own", () => { const b = small((m, on) => deck(m, on)); expect(strong(e, b).filter((c) => /^(hold|stand|safe)/.test(c.id))).toEqual([]); expect(studies(b).some((s) => s.id === "stand")).toBe(false); });
});

describe("what isn't known isn't said", () => {
  const flag = (m: Maker, on: number) => deck(m, on, () => { m.made(on, "flag", "Flag", box(20, 20, 4), "petg", { at: [0, 0, 90] }); });
  it("says nothing about what holds a machine the pass doesn't run on", () => { const l = strong(e, small(flag, { pass: false })); expect(l.filter((c) => /^(slack|loose|idle|bare)/.test(c.id))).toEqual([]); expect(l.filter((c) => /^(same|bits)/.test(c.id)).map((c) => c.state)).toEqual(["ok", "ok"]); });
  it("still finds loose parts in a quick build, which has no screws", () => { const b = small(flag, { rough: true }); expect(b.m.slack).toBeUndefined(); expect(stops(b).map((x) => x[0])).toEqual(["slack-flag"]); expect(b.m.items.filter((x) => /^(screw|insert)/.test(x.type)), "and leaves it as it was").toEqual([]); });
  it("leaves machines alone that nobody could build", () => { expect(whole(small((m, on) => deck(m, on, undefined, -1), { only: "It only flies in the simulator." }), k)).toEqual([]); });
  it("leaves the slow checks out when a search only wants the quick ones", () => { expect(strong(e, small((m, on) => deck(m, on, undefined, -1)), false).filter((c) => /^(same|bits|slack|heat)/.test(c.id))).toEqual([]); });
  it("takes every look but the stress studies when a search is after an overlap or a loose part", () => {
    const b = small((m, on) => deck(m, on, undefined, -1)), all = strong(e, b), stopped = all.filter((c) => c.state === "stop"); expect(stopped.length).toBeGreaterThan(0); expect(stopped.every(misfit)).toBe(true); expect(strong(e, b, "fit").filter((c) => c.state === "stop")).toEqual(stopped);
    const bug = build(k, e, find("kit", "bug"), { kg: 0, price: 0 }), t0 = process.cpuUsage(), few = strong(e, bug, "fit"), t1 = process.cpuUsage(t0); expect((t1.user + t1.system) / 1e6, "seconds of processor, where the stress studies take about five").toBeLessThan(3); expect(few.some((c) => c.id === "same")).toBe(true); expect(few.some((c) => /^strength-/.test(c.id) && misfit(c))).toBe(false);
  }, 120000);
});

describe("what's remembered", () => {
  const other = (b: Built, m: Partial<Built["m"]>): Built => ({ ...b, m: Object.assign(Object.create(Object.getPrototypeOf(b.m)), b.m, m) });
  it("stands when only the colours change", () => { const b = small((m, on) => deck(m, on)), rows = rowsOf(b, { color: "#ff501d", accent: "#ceff35" }), blue = repaint(b, { [rows[0].keys[0]]: "#22335f" }); expect(blue).not.toBe(b); expect(blue.m.items.some((x) => x.bits.some((q) => q.c === "#22335f"))).toBe(true); expect(whole(blue, k)).toBe(whole(b, k)); expect(fits(blue)).toBe(fits(b)); });
  it("is asked again when anything else does", () => { const b = small((m, on) => deck(m, on)); expect(worst(strong(e, b))).toBe("ok"); expect(stops(other(b, { slack: [{ i: 1, why: "it doesn't touch anything solid" }] })).map((x) => x[0])).toEqual(["slack-plate"]); expect(worst(strong(e, b)), "and the first one is still sound").toBe("ok"); expect(fits(other(b, { steps: [...b.m.steps] }))).not.toBe(fits(b)); });
});

describe("on a real machine", () => {
  it("adds about a second at most, and nothing the second time", () => {
    const b = build(k, e, find("kit", "vacuum")), took = (f: () => unknown) => { const t = process.cpuUsage(); f(); const d = process.cpuUsage(t); return (d.user + d.system) / 1000; }; strong(e, b, false); const first = took(() => whole(b, k)), again = took(() => whole(b, k)); expect(first, "ms of processor").toBeLessThan(2500); expect(again).toBeLessThan(5);
  }, 60000);
});

describe("every material and every way of making", () => {
  /** A block with a bearing in it, a plate on top and a lever that swings over it, all of the same stuff. */
  const all = (mat: Mat, how?: Process) => small((m, on) => { const l = m.link("arm", { on, joint: "hinge", axis: [0, 0, 1], at: [0, 0, 24], lo: -1, hi: 1 }), made = [m.made(on, "block", "Block", cut(box(80, 60, 30), rod(11, 40)), mat), m.made(on, "plate", "Plate", cut(box(40, 20, 3), rod(1.7, 10)), mat, { at: [-15, 0, 16.5] }), m.made(l, "lever", "Lever", box(50, 8, 4, [25, 0, 0]), mat)]; m.buy(on, bearing(608)); m.buy(on, M3(12), [-15, 0, 18]); m.buy(on, shop("board", box(20, 15, 2), { name: "Board" }), [30, 20, 16.2]); if (how) for (const i of made) i.how = how; });
  const words = (b: Built): string => { const out = [...whole(b, k), ...clashes(k, b, recorded(e, b, 0.5)), ...fits(b), ...holds(k, b), ...fmea(b), ...hazards(b), outing(b), ...strong(e, b).map((c) => c.finding!)]; trees(b); for (const s of studies(b)) out.push(...study(e, b, s.id, () => {}, k).findings); for (const f of out) { expect(Number.isNaN(f.margin), f.name).toBe(false); expect(f.says.length, f.name).toBeGreaterThan(5); } return out.map((f) => `${f.name}: ${f.says} ${f.how}`).join("\n"); };
  it("gets through every check without falling over", () => { for (const mat of Object.keys(STUFF) as Mat[]) { let said = ""; try { said = words(all(mat)); } catch (x) { expect.soft(`${mat}: ${(x as Error).stack?.split("\n").slice(0, 3).join(" ")}`).toBe("no error"); } expect.soft(said, mat).not.toMatch(/undefined|NaN|\[object|null/); } }, 60000);
  it("whichever way it's made", () => { for (const how of ["print", "cut", "saw", "turn", "weld", "sew", "fold", "knit", "cast", "shape", "cook"] as Process[]) for (const mat of ["petg", "steel", "ply", "card"] as Mat[]) { let said = ""; try { said = words(all(mat, how)); } catch (x) { expect.soft(`${mat}, ${how}: ${(x as Error).stack?.split("\n").slice(0, 3).join(" ")}`).toBe("no error"); } expect.soft(said, `${mat}, ${how}`).not.toMatch(/undefined|NaN|\[object|null/); } }, 60000);
});

describe("printing it", () => {
  it("lays each part the way its drawing asks", () => {
    // A plate with a post on it stands best on the plate. Asked for upside down, it needs propping up all round the post, and the study has to say so.
    const made = (note?: string) => small((m, on) => { m.made(on, "stand", "Stand", join(box(60, 60, 4), rod(5, 40, "z", [0, 0, 21])), "petg", { note }); }, { pass: false }), bed = (b: Built) => study(e, b, "making", () => {}, k).findings.find((f) => f.id === "bed")!, note = "Print it upside down";
    expect(bed(made()).limits).toBeUndefined(); const b = made(note), prop = printed(e, b.shapes[0][0], asked(note)).prop / 1000; expect(prop).toBeGreaterThan(50); expect(bed(b).limits).toBe(`The stand needs the most support, about ${Math.round(prop)} cm³ of it.`);
  });
});
