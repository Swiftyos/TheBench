// How the fastening pass holds things together. Small machines first, each with one joint worked out by hand, then a few real ones: every screw has a hole, its own place, a price and a line in the steps.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { said } from "../src/bench/machine/blocks/interview";
import { setPins } from "../src/bench/machine/blocks/kit";
import { SCREWS } from "../src/bench/machine/fasten";
import { assemble, type Bit, type Built, cost, Maker, restOf, rows } from "../src/bench/machine/model";
import { servo, SERVOS, slotted } from "../src/bench/machine/shelf";
import { box, cut, join, rod, type Solid } from "../src/bench/machine/solid";
import { add, type Engine, euler, times, turned, type Vec } from "../src/bench/sim/engine";
import { build, measures, type Plan, trimOf } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
type Shop = Parameters<Maker["buy"]>[1]; type Stuff = Parameters<Maker["made"]>[4];
const shop = (type: string, s: Solid, more: object = {}) => ({ type, name: type, kg: 0.01, price: 1, bits: [{ s, c: "#333333" }] as Bit[], ...more }) as Shop;
/** A small machine with the pass switched on, and `rough` the same without it. */
const pin = (draw: (m: Maker, on: number) => void, o: { hung?: boolean; rough?: boolean } = {}): Built => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never); draw(m, m.link("body")); m.m.fasten = true; m.m.hung = o.hung; return assemble(k, e, m.m, { rough: o.rough }); };
const at = (b: Built, type: string) => { const i = b.m.items.findIndex((x) => x.type === type); if (i < 0) throw Error(`no ${type}: there are ${b.m.items.map((x) => x.type).join(", ")}`); return i; }, fix = (b: Built, type: string) => b.m.items[at(b, type)].fix, types = (b: Built) => b.m.items.filter((x) => SCREWS.test(x.type) || /^foam-tape/.test(x.type)).map((x) => `${x.type} ×${x.count ?? 1}`).sort();
const slack = (b: Built) => (b.m.slack ?? []).map((s) => `${b.m.items[s.i].type}: ${s.why}`);
type Man = { volume(): number; delete(): void; boundingBox(): { min: number[]; max: number[] }; decompose(): Man[]; intersect(m: Man): Man; isEmpty(): boolean };
/** A part as one solid, where it sits when the machine is at rest. */
const solid = (b: Built, i: number): Man => { const { Manifold, Mesh } = k.m as any, it = b.m.items[i], l = restOf(b.m.links)[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)), use = it.how === "buy" ? b.shapes[i] : b.shapes[i].slice(0, 1), parts = use.map((s) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))), raw = parts.length > 1 ? Manifold.union(parts) : parts[0], out = raw.transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, ...t, 1]); for (const p of new Set([...parts, raw])) p.delete(); return out; };
const mm3 = (b: Built, type: string) => { const m = solid(b, at(b, type)); try { return m.volume(); } finally { m.delete(); } };
/** The middle of each screw, nut or insert of a sort, looking down on it, and how high it reaches. */
const spots = (b: Built, type: string) => { const m = solid(b, at(b, type)), l = m.decompose(); try { return l.map((p) => { const { min, max } = p.boundingBox(); return { x: (min[0] + max[0]) / 2, y: (min[1] + max[1]) / 2, lo: min[2], hi: max[2] }; }).sort((p, q) => p.x - q.x || p.y - q.y); } finally { for (const p of l) p.delete(); m.delete(); } };
const block = (m: Maker, on: number, t = 40, mat: Stuff = "petg", w = 100, d = 80) => m.made(on, "deck", "Deck", box(w, d, t), mat), /** 60 × 40 mm, lying on the deck. */ plate = (m: Maker, on: number, t: number, o: { type?: string; mat?: Stuff; high?: number; w?: number; d?: number } = {}) => m.made(on, o.type ?? "plate", "Plate", box(o.w ?? 60, o.d ?? 40, o.high ?? 4), o.mat ?? "petg", { at: [0, 0, (t + (o.high ?? 4)) / 2] });

describe("which way two parts are held", () => {
  it("picks the screw to suit what's behind", () => {
    for (const [say, t, mat, how, bits] of [
      ["thick print", 40, "petg", "four M3 × 12 mm screws into inserts in the deck", ["insert-m3 ×4", "screw-m3x12 ×4"]],
      ["thin print on the ground", 4, "petg", "four M3 × 12 mm countersunk screws through the deck, with nuts on its far side", ["bolt-m3x12-flat ×4", "nut-m3 ×4"]],
      ["plywood", 18, "ply", "four 3.5 × 20 mm wood screws into the deck", ["screw-35x20 ×4"]],
      ["thick aluminium", 10, "al", "four M3 × 10 mm screws into threads cut in the deck", ["screw-m3x10 ×4"]],
      ["thick steel", 10, "steel", "four M3 × 10 mm screws into threads cut in the deck", ["screw-m3x10 ×4"]],
    ] as [string, number, Stuff, string, string[]][]) { const b = pin((m, on) => { block(m, on, t, mat); plate(m, on, t); }); expect(slack(b), say).toEqual([]); expect(fix(b, "plate"), say).toBe(how); expect(types(b), say).toEqual(bits); expect(fix(b, "deck"), say).toBe("screws"); }
  });
  it("only cuts a thread in metal that's thick enough for one", () => {
    const how = (t: number) => fix(pin((m, on) => { block(m, on, t, "al"); plate(m, on, t); m.made(on, "leg", "Leg", box(6, 6, 30), "al", { at: [46, 36, -t / 2 - 15] }); }), "plate"); expect(how(7), "2.2 threads deep and more").toMatch(/threads cut in the deck$/); expect(how(3), "too thin for that").toMatch(/nuts/); expect(how(3)).not.toMatch(/threads/);
  });
  it("puts T-nuts in slots and nowhere else", () => {
    const lay = (axis: "x" | "z", up: number) => pin((m, on) => { m.buy(on, slotted(20, 200, axis), [0, 0, 0]); m.made(on, "plate", "Plate", box(60, 40, 4), "petg", { at: [0, 0, up] }); }), along = lay("x", 12), nut = types(along).find((x) => x.startsWith("tnut"))!.split(" ")[0];
    expect(slack(along)).toEqual([]); expect(fix(along, "plate")).toMatch(/^(two|three|four) M[35] × \d+ mm screws into T-nuts in the slot$/); for (const s of spots(along, nut)) { expect(Math.abs(s.y), "over the middle of the slot").toBeLessThan(0.05); expect(s.hi, "behind its lips").toBeLessThan(10 - 1.7); expect(s.lo, "and not through its floor").toBeGreaterThan(10 - 6.2); }
    expect(types(lay("z", 102)).filter((x) => x.startsWith("tnut")), "there's no slot in its end").toEqual([]);
    for (const mat of ["petg", "ply", "al"] as Stuff[]) expect(types(pin((m, on) => { block(m, on, 20, mat); plate(m, on, 20); })).filter((x) => x.startsWith("tnut")), String(mat)).toEqual([]);
  });
  it("cuts the holes it says", () => {
    // Four 3.5 mm holes through 4 mm of plate, and four 4 mm holes for inserts, 9.2 mm deep, in the block.
    const draw = (m: Maker, on: number) => { block(m, on, 40); plate(m, on, 40); }, a = pin(draw, { rough: true }), b = pin(draw); expect(a.m.slack).toBeUndefined(); expect(types(a)).toEqual([]);
    expect((mm3(a, "plate") - mm3(b, "plate")) / (4 * Math.PI * 1.75 ** 2 * 4)).toBeCloseTo(1, 1); const hole = (mm3(a, "deck") - mm3(b, "deck")) / 4; expect(hole).toBeGreaterThan(Math.PI * 4 * 6); expect(hole).toBeLessThan(Math.PI * 4 * 11);
  });
});

describe("a part's own holes", () => {
  /** A sensor with holes 15 mm out on both sides, 4 mm thick. */
  const sensor = (more: object = {}, z = -2) => shop("sensor", cut(box(40, 20, 4), ...[15, -15].map((x) => rod(1.6, 10, "z", [x, 0, 0]))), { name: "Sensor", mounts: [{ m: 3, flange: 4, holes: [15, -15].map((x) => ({ at: [x, 0, z], into: [0, 0, -1] })), ...more }] });
  it("come before any it would draw itself", () => {
    const b = pin((m, on) => { block(m, on); m.buy(on, sensor(), [0, 0, 22]); }); expect(fix(b, "sensor")).toBe("two M3 × 12 mm screws into inserts in the deck"); const s = spots(b, "screw-m3x12"); expect(s.map((p) => [p.x, p.y].map((v) => Math.round(v * 100) / 100 + 0))).toEqual([[-15, 0], [15, 0]]);
    const none = pin((m, on) => { block(m, on); m.buy(on, shop("sensor", box(40, 20, 4), { name: "Sensor" }), [0, 0, 22]); }); expect(types(none).filter((x) => SCREWS.test(x)), "nobody drills a bought part").toEqual([]);
  });
  it("get countersunk screws where they're asked for, level with the top", () => {
    const b = pin((m, on) => { block(m, on); m.buy(on, sensor({ flat: true }), [0, 0, 22]); }); expect(fix(b, "sensor")).toBe("two M3 × 12 mm countersunk screws into inserts in the deck"); for (const s of spots(b, "bolt-m3x12-flat")) expect(s.hi).toBeLessThan(24.01);
  });
  it("say why when there's nothing behind them", () => {
    const b = pin((m, on) => { block(m, on, 40, "petg", 40, 40); m.buy(on, shop("nema99", box(90, 20, 4), { name: "Motor", kg: 0.3, mounts: [{ m: 3, flange: 4, holes: [40, -40].map((x) => ({ at: [x, 0, -2], into: [0, 0, -1] })) }] }), [0, 0, 22]); }); expect(slack(b)).toEqual(["nema99: neither of its two screw holes has anything to screw into: nothing behind it"]);
  });
  it("take a screw from the far side when the threads are in the part", () => {
    const b = pin((m, on) => { block(m, on, 4); m.buy(on, shop("motor", box(40, 20, 30), { name: "Motor", mounts: [{ m: 3, deep: 8, holes: [12, -12].map((x) => ({ at: [x, 0, -15], into: [0, 0, -1] })) }] }), [0, 0, 17]); }); expect(fix(b, "motor")).toBe("two M3 × 10 mm screws through the deck"); const [s] = spots(b, "screw-m3x10"); expect(s.lo, "the heads are let in, as it stands on the deck").toBeGreaterThan(-2); expect(s.hi, "no deeper than its 8 mm of thread").toBeLessThan(10.01);
  });
  it("turn the screws round where a wheel comes past", () => {
    // A drum turning close behind the wall that a motor is bolted to: caps or nuts on that side would catch it.
    const with_ = (r: number, more: object, z = 9.5) => pin((m, on) => { m.made(on, "wall", "Wall", box(90, 90, 5), "petg"); m.made(on, "leg", "Leg", box(10, 90, 60, [0, 0, -30]), "petg", { at: [40, 0, -2.5] }); const d = m.link("drum", { on, joint: "hinge", axis: [0, 0, 1], lo: -1e9, hi: 1e9 }); m.made(d, "drum", "Drum", box(r * 1.84, r * 0.6, 12, [0, 0, z + 0.5]), "petg"); const nuts = "flange" in more; m.buy(on, shop(nuts ? "nema99" : "gm-99", nuts ? box(56, 56, 5, [0, 0, -2.5]) : box(56, 56, 30, [0, 0, -15]), { name: "Motor", kg: 0.3, mounts: [{ ...more, holes: [1, -1].flatMap((x) => [1, -1].map((y) => ({ at: [x * 15, y * 15, 0], into: [0, 0, 1] }))) }] }), [0, 0, -2.5]); }), nuts = { m: 4, flange: 5 }, threads = { m: 3, deep: 6 };
    expect(fix(with_(12, nuts), "nema99")).toBe("four M4 × 16 mm screws with nuts behind the wall"); expect(fix(with_(24, nuts), "nema99")).toBe("four M4 × 16 mm countersunk screws from the far side of the wall, with nuts on the motor"); expect(fix(with_(24, nuts, 15), "nema99"), "it clears them there").toBe("four M4 × 16 mm screws with nuts behind the wall");
    expect(fix(with_(12, threads), "gm-99")).toBe("four M3 × 10 mm screws through the wall"); const near = with_(24, threads); expect(fix(near, "gm-99")).toBe("four M3 × 10 mm countersunk screws through the wall"); for (const s of spots(near, "bolt-m3x10-flat")) expect(s.hi).toBeLessThan(2.51);
  });
  it("go into a horn that turns all the way round with a gear, and stay clear of the case behind it", () => {
    const geared = (more: object = {}, /** A spacer on the horn, mm thick, with the holes measured from its face. */ up = 0) => pin((m, on) => {
      m.made(on, "deck", "Deck", cut(box(110, 70, 4, [-10, 0, -19.5]), rod(10.5, 90)), "petg"); m.made(on, "leg", "Leg", box(8, 70, 40, [40, 0, -41.5]), "petg"); const s = servo(SERVOS.sts3215); m.buy(on, { ...s, mounts: s.mounts!.map((x) => (x.next ? { ...x, ...more, ...(up && x.holes[0].into[2] > 0 ? { spin: undefined, deep: x.deep! + up, holes: x.holes.map((h) => ({ ...h, at: [h.at[0], h.at[1], h.at[2] + up] as Vec })) } : {}) } : x)) }, [0, 0, 0]);
      const g = m.link("gear", { on, joint: "hinge", axis: [0, 0, 1] }); m.made(g, "gear", "Gear", cut(rod(20, 6, "z", [0, 0, 22.4 + up]), rod(3, 90)), "petg"); if (up) m.made(g, "spacer", "Spacer", cut(rod(9.8, up, "z", [0, 0, 19.4 + up / 2]), rod(3, 90), ...s.mounts!.find((x) => x.next && x.holes[0].into[2] > 0)!.holes.map((h) => rod(1.7, 90, "z", [h.at[0], h.at[1], 0]))), "petg", { fix: "clamped between the horn and the gear" });
    }), good = geared(); expect(slack(good)).toEqual([]); expect(fix(good, "gear")).toMatch(/screws/); expect(crowded(k, good)).toEqual([]);
    expect(slack(geared({ deep: 9 })).join(), "9 mm would reach the case").toMatch(/^servo-sts3215: nothing is screwed to its horn: .*comes round through there/);
    // Through a spacer the thread starts 4 mm further down. It's still the horn that turns with the screws, not the case.
    const lifted = geared({}, 4); expect(slack(lifted)).toEqual([]); expect(fix(lifted, "gear")).toMatch(/screws/); expect(crowded(k, lifted)).toEqual([]);
  });
  it("know which half of a turntable's bearing turns", () => {
    // One bought part, two rings: the lower is screwed down from inside, the upper turns with the plate on it. A wheel lies flat on the upper ring, with its own screws set in level right over it.
    const ring = (z0: number, z1: number) => cut(rod(60, z1 - z0, "z", [0, 0, (z0 + z1) / 2]), rod(35, 40), ...[45, 135, 225, 315].map((a) => rod(2, 40, "z", [47.5 * Math.cos((a * Math.PI) / 180), 47.5 * Math.sin((a * Math.PI) / 180), 0]))), four = (first: number, z: number, up: number) => [0, 90, 180, 270].map((a) => ({ at: [47.5 * Math.cos(((a + first) * Math.PI) / 180), 47.5 * Math.sin(((a + first) * Math.PI) / 180), z], into: [0, 0, up] }));
    const table = (/** Thread in the upper ring, mm. */ deep: number) => pin((m, on) => {
      m.made(on, "deck", "Deck", box(160, 160, 5, [0, 0, -2.5]), "petg"); m.made(on, "leg", "Leg", box(10, 160, 60, [0, 0, -35]), "petg", { at: [75, 0, 0] }); m.buy(on, shop("ring-120", ring(0, 3.8), { name: "Turntable bearing", kg: 0.12, bits: [{ s: ring(0, 3.8), c: "#cccccc" }, { s: ring(4, 8.4), c: "#dddddd" }], mounts: [{ m: 4, deep: 3.6, holes: four(45, 0, -1) }, { m: 4, deep, next: true, holes: four(45, 8.4, 1) }] }), [0, 0, 0]);
      const p = m.link("platter", { on, joint: "hinge", axis: [0, 0, 1] }); m.made(p, "drive-wheel", "Belt wheel", cut(rod(63, 4.2, "z", [0, 0, 10.5]), rod(30, 60)), "petg").mounts = [{ m: 3, flange: 4.2, flat: true, holes: four(0, 12.6, 1) as never }]; m.made(p, "platter", "Plate", rod(125, 8, "z", [0, 0, 16.6]), "petg");
    }), good = table(4.2), long = table(8);
    expect(slack(good)).toEqual([]); expect(fix(good, "drive-wheel")).toMatch(/^four M3 × \d+ mm countersunk screws into inserts in the plate/); expect(fix(good, "ring-120")).toMatch(/screws/); expect(crowded(k, good)).toEqual([]);
    // With threads said to be deeper than the ring is thick, the screws would come out below it, where the other ring stands still.
    expect(slack(long).join()).toMatch(/^ring-120: nothing is screwed to its horn: none of its four screw holes have anything to screw into: the turntable bearing comes round through there/);
  });
});

describe("what's never glued", () => {
  /** 14 mm across the only place where it touches, on a post with no room for a screw. */
  const on = (type: string, mat: Stuff = "petg") => pin((m, l) => { m.made(l, "deck", "Deck", join(box(80, 60, 4), box(3, 14, 20, [0, 0, 12])), "petg"); m.made(l, type, "Thing", box(10, 14, 2), mat, { at: [0, 0, 23] }); });
  it("sticks a badge down, but nothing that comes off, pulls or gets leaned on", () => {
    expect(fix(on("badge"), "badge")).toMatch(/glue|cement/); expect(slack(on("badge"))).toEqual([]);
    for (const t of ["lid", "side-door", "hatch", "servo-clamp", "hinge-leaf", "wall-bracket", "latch", "carry-handle", "tilt-pivot", "hasp", "coat-hook", "corner-plate"]) { const b = on(t); expect(fix(b, t) ?? "", t).not.toMatch(/glue|cement/); expect(slack(b).join(), t).toMatch(new RegExp(`^${t}: `)); }
  });
  it("won't glue nylon", () => { const b = on("badge", "nylon"); expect(fix(b, "badge") ?? "").not.toMatch(/glue|cement/); expect(slack(b)).toHaveLength(1); });
  it("leaves a part alone that says how it's held", () => { const b = pin((m, l) => { block(m, l); m.made(l, "lid", "Lid", box(30, 30, 2), "petg", { at: [0, 0, 21], fix: "it slides into its groove" }); }); expect(fix(b, "lid")).toBe("it slides into its groove"); expect(types(b)).toEqual([]); expect(slack(b)).toEqual([]); });
});

describe("tape, posts and blocks", () => {
  const brick = (kg: number, gap = 1.2) => pin((m, on) => { block(m, on, 6, "petg", 120, 90); m.buy(on, shop("brick", box(80, 50, 20), { name: "Brick", kg }), [0, 0, 13 + gap]); });
  it("goes by weight: more of it for more, and none over half a kilogram", () => {
    // 1 mm foam tape is trusted with a fixed weight per square centimetre, so the pieces grow in step with the load.
    const cm2 = (b: Built) => { const m = /(\w+) pieces? of 1 mm double-sided foam tape, (\d+) × (\d+) mm/.exec(fix(b, "brick") ?? "")!; return ((m[1] === "a" ? 1 : m[1] === "two" ? 2 : m[1] === "three" ? 3 : 4) * +m[2] * +m[3]) / 100; }, [a, c, d] = [0.03, 0.2, 0.45].map((kg) => cm2(brick(kg))); expect([a, c, d]).toEqual([3, 12.5, 26.6]); for (const [kg, area] of [[0.03, a], [0.2, c], [0.45, d]]) expect(area / kg, `${kg} kg`).toBeGreaterThan(55);
    expect(slack(brick(0.6))).toEqual(["brick: it doesn't touch anything, and it's too heavy for tape"]);
  });
  it("fills the gap, and prints a block where tape alone won't reach", () => {
    const b = brick(0.2, 1.2), [t] = spots(b, "foam-tape-1"); expect(t.lo).toBeCloseTo(3, 1); expect(t.hi).toBeCloseTo(4.2, 1); const board = pin((m, on) => { block(m, on, 4, "petg", 80, 60); m.buy(on, shop("board", box(40, 20, 4), { name: "Board" }), [0, 0, 12]); }); expect(fix(board, "board")).toBe("a piece of 1 mm double-sided foam tape, 19 × 20 mm, on the block printed on the deck"); expect(board.bulk[at(board, "deck")].hi[2], "the block stands 7 mm up, a millimetre under the board").toBeCloseTo(9, 1); expect(shattered(k, board), "and is part of the deck").toEqual([]); expect(crowded(k, board)).toEqual([]);
  });
  it("prints posts under a board's own holes, up to 26 mm long", () => {
    const board = (up: number) => pin((m, on) => { block(m, on, 4, "petg", 80, 60); m.buy(on, shop("board", cut(box(50, 30, 1.6), ...[21, -21].flatMap((x) => [11, -11].map((y) => rod(1.35, 10, "z", [x, y, 0])))), { name: "Board", mounts: [{ m: 2.5, flange: 1.6, maybe: true, holes: [21, -21].flatMap((x) => [11, -11].map((y) => ({ at: [x, y, -0.8], into: [0, 0, -1] }))) }] }), [0, 0, 2.8 + up]); });
    for (const up of [8, 20, 25]) { const b = board(up); expect(fix(b, "board"), `${up} mm up`).toMatch(/^four M2\.5 × \d+ mm screws into posts printed on the deck$/); expect(b.bulk[at(b, "deck")].hi[2]).toBeCloseTo(2 + up, 1); expect(shattered(k, b)).toEqual([]); expect(crowded(k, b)).toEqual([]); } expect(fix(board(30), "board") ?? "", "30 mm is too far").not.toMatch(/posts/);
  });
});

describe("the whole machine", () => {
  it("screws the light part to the heavy one", () => {
    const b = pin((m, on) => { m.made(on, "body", "Body", box(100, 80, 4), "petg"); m.made(on, "arm", "Arm", join(box(60, 40, 12), box(20, 40, 60, [0, 0, 30])), "petg", { at: [0, 0, 8] }); }); expect(b.bulk[at(b, "arm")].kg).toBeGreaterThan(b.bulk[at(b, "body")].kg); expect(fix(b, "body")).toMatch(/into inserts in the arm$/); expect(fix(b, "arm")).toBe("screws");
  });
  it("never lets a screw or a nut stick out below the feet", () => {
    // The same plate on the same thin deck: flat on the ground, then on feet 1 and 30 mm high, then on a wall, where there's no ground.
    const on = (foot: number, hung = false) => pin((m, l) => { block(m, l, 4); plate(m, l, 4); if (foot) m.made(l, "foot", "Foot", box(8, 8, foot), "petg", { at: [44, 34, -2 - foot / 2] }); }, { hung }); for (const foot of [0, 1, 30]) { const b = on(foot), floor = -2 - foot; expect(slack(b)).toEqual([]); for (const [i, x] of b.m.items.entries()) if (SCREWS.test(x.type)) { const m = solid(b, i); expect(m.boundingBox().min[2], `${x.type}, feet ${foot} mm high`).toBeGreaterThan(floor - 0.11); m.delete(); } } expect(slack(on(0, true))).toEqual([]);
  });
  it("never puts two screws in one place", () => {
    // Plates of the same size on both faces of a deck would both like the same four corners.
    const b = pin((m, on) => { block(m, on, 8); plate(m, on, 8); m.made(on, "under", "Plate below", box(60, 40, 4), "petg", { at: [0, 0, -6] }); m.made(on, "foot", "Foot", box(10, 10, 30), "petg", { at: [44, 34, -19] }); }), men = b.m.items.flatMap((x, i) => (SCREWS.test(x.type) ? [{ key: x.key, for: x.through!, m: solid(b, i) }] : [])); expect(slack(b)).toEqual([]); expect(men.length).toBeGreaterThanOrEqual(4);
    for (const [i, a] of men.entries()) for (const c of men.slice(i + 1)) { if (a.for.join() === c.for.join()) continue; const both = a.m.intersect(c.m); expect(both.volume(), `${a.key} and ${c.key}`).toBeLessThan(0.01); both.delete(); } for (const a of men) a.m.delete();
  });
  it("says a loose part is loose, with the reason and what hangs on it", () => {
    const b = pin((m, on) => { block(m, on, 6); m.made(on, "bob", "Bob", box(20, 20, 20), "petg", { at: [0, 0, 80] }); m.made(on, "flag", "Flag", box(20, 20, 4), "petg", { at: [0, 0, 92] }); }); expect(slack(b)).toEqual(["bob: it doesn't touch anything"]); expect(b.m.slack![0].with!.map((i) => b.m.items[i].type)).toContain("flag");
  });
  it("puts every screw on the parts list with its price, and in a step", () => {
    const b = pin((m, on) => { block(m, on); plate(m, on, 40); m.made(on, "plate", "Plate", box(60, 40, 4), "petg", { at: [0, 0, -22] }); }), list = rows(b), row = (t: string) => list.find((r) => r.type === t)!; /* the lower plate is what it stands on, so its screws sit flush */ const kinds = ["screw-m3x12", "bolt-m3x12-flat", "insert-m3"]; expect(list.filter((r) => SCREWS.test(r.type)).map((r) => r.type).sort()).toEqual([...kinds].sort()); expect(kinds.map((t) => row(t).qty)).toEqual([4, 4, 8]); for (const t of kinds) { const r = row(t), one = r.price / r.qty; expect(one, t).toBeGreaterThan(0.01); expect(one, t).toBeLessThan(0.5); expect(r.each, t).toBeCloseTo(one, 6); expect(r.kg * r.qty * 1000, `${t}, grams in all`).toBeGreaterThan(1); }
    expect(cost(b)).toBeCloseTo(list.reduce((a, r) => a + r.price, 0), 9); const listed = new Set(b.m.steps.flatMap((s) => s.items ?? [])); for (const x of b.m.items) expect(listed.has(x.type), `${x.type} is in no step`).toBe(true); const text = b.m.steps.map((s) => s.text).join(" "); expect(text).toMatch(/four M3 × 12 mm screws into inserts in the deck/); expect(text).not.toMatch(/undefined|NaN|, second kind/);
  });
});

describe("real machines", () => {
  const plan = (ask: string): Plan => { const told = said(ask); return { v: 1, id: "test", name: "Test", blurb: "", works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [], ask, extras: told.extras, sort: told.sort, way: told.way } as unknown as Plan; };
  for (const ask of ["a robot vacuum", "a small 3D printer", "a pill dispenser"]) it(`${ask}: everything is held, nothing twice, and a quick build measures the same`, () => {
    setPins(true); try {
      const p = plan(ask), b = build(k, e, p); expect(slack(b)).toEqual([]); const hangs = new Map<number, string[]>(); for (const x of b.m.items) { if (SCREWS.test(x.type) || x.fix || x.own) continue; let j = x.link; while (b.m.links[j].joint === "fixed" && b.m.links[j].parent >= 0) j = b.m.links[j].parent; hangs.set(j, [...(hangs.get(j) ?? []), x.type]); } for (const [j, l] of hangs) expect(l.length, `only what the rest of the ${b.m.links[j].name} hangs on needn't say how it's held: ${l.join(", ")}`).toBeLessThanOrEqual(1); const listed = new Set(b.m.steps.flatMap((s) => s.items ?? [])); for (const x of b.m.items) if (SCREWS.test(x.type) && x.through) expect(listed.has(x.type), `${x.type} is in no step`).toBe(true);
      const trim = trimOf(k, e, p, b)!; expect(trim.kg).toBeGreaterThan(0.001); expect(trim.price).toBeGreaterThan(0.1); const q = build(k, e, p, trim), ms = measures(b), qs = measures(q); expect(qs.map((x) => x.id)).toEqual(ms.map((x) => x.id)); for (const [i, m] of ms.entries()) expect(Math.abs(qs[i].value - m.value), `${m.id}: ${qs[i].value} built quickly, ${m.value} in full`).toBeLessThanOrEqual(Math.abs(m.value) * 0.02 + 1e-6);
    } finally { setPins(false); }
  }, 60000);
});
