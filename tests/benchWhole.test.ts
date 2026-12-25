// Looking at a whole design at once. The engine's own tests say its sums are right. These say the problem is set up right: against sums done by hand, and against each part's own more careful check.
import { describe, expect, it } from "vitest";
import type { Built } from "../src/bench/machine/model";
import things from "../src/bench/draw/things.json";
import { READY } from "../src/bench/ready";
import type { KnownThing } from "../src/bench/studio/known";
import { build, type Plan } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";
import { bodyOf, joined } from "../src/bench/lab/all/body";
import { looksFor, whole } from "../src/bench/lab/all";
import { airAll } from "../src/bench/lab/all/air";
import { heatAll, sources } from "../src/bench/lab/all/heat";
import { pressAll } from "../src/bench/lab/all/press";
import { nice, strongest, under, valueAt, type Whole } from "../src/bench/lab/all/shown";
import { radiosOn } from "../src/bench/lab/all/waves";
import { boxed } from "../src/bench/lab/heat";
import { STUFF } from "../src/bench/machine/stuff";
import { euler, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

const { k, e } = await tools(), ready = (id: string) => build(k, e, READY.find((r) => r.id === `ready:${id}`)!.plan as Plan), dog = ready("robot-dog"), drone = ready("drone"), known = (name: string) => build(k, e, knownPlan((things as KnownThing[]).find((t) => t.name === name)!));
/** One line of the sums under a picture. */ const row = (w: Whole, name: string) => w.sums!.find(([k]) => k === name)![1], number = (s: string) => Number(/-?[\d.]+/.exec(s)![0]);
/** A plain block, corner to corner. */
const block = ([a, b, c]: Vec, [x, y, z]: Vec) => ({ positions: Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [i & 1 ? x : a, i & 2 ? y : b, i & 4 ? z : c])), triangles: Uint32Array.from([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]) });
/** A machine made of plain blocks, for sums somebody can do by hand. */
function blocks(list: { lo: Vec; hi: Vec; mat: string; kg?: number; name?: string }[], more: Record<string, unknown> = {}): Built {
  const box = list.map(({ lo, hi }) => ({ lo, hi })), bulk = list.map(({ lo, hi, mat, kg }) => { const s = hi.map((v, i) => v - lo[i]), volume = s[0] * s[1] * s[2]; return { lo, hi, volume, area: 2 * (s[0] * s[1] + s[1] * s[2] + s[0] * s[2]), kg: kg ?? (volume * 1e-9) * STUFF[mat as keyof typeof STUFF].rho }; }), lo = [0, 1, 2].map((i) => Math.min(...box.map((b) => b.lo[i]))) as Vec, hi = [0, 1, 2].map((i) => Math.max(...box.map((b) => b.hi[i]))) as Vec;
  return { m: { items: list.map((x, i) => ({ key: `b${i}`, type: `b${i}`, name: x.name ?? `Block ${i}`, how: "cut", mat: x.mat, link: 0, at: [0, 0, 0], turn: [0, 0, 0], bits: [{}] })), links: [{ name: "body", parent: -1, joint: "fixed", axis: [0, 0, 1], at: [0, 0, 0], turn: [0, 0, 0], lo: 0, hi: 0, q: 0 }], rotors: [], strips: [], feet: [], wheels: [], packs: [], comps: [], facts: [], tests: [], drives: [], ...more }, shapes: list.map(({ lo, hi }) => [block(lo, hi)]), bulk, rest: [{ at: [0, 0, 0], turn: euler([0, 0, 0]) }], kg: bulk.reduce((a, b) => a + b.kg, 0), com: [0, 0, 0], lo, hi } as unknown as Built;
}

describe("air over all of it", () => {
  it("presses hardest on the face that meets the wind, about as hard as the sum by hand", () => {
    // Air stopped dead presses with half its density times its speed squared: 0.5 × 1.225 × 10² = 61 Pa. The post stands behind the board, out of the wind.
    const b = blocks([{ lo: [100, 0, 0], hi: [115, 120, 120], mat: "pine", name: "Board" }, { lo: [40, 50, 0], hi: [55, 70, 100], mat: "pine", name: "Post" }]), w = airAll(e, b, "front", { speed: 10, work: 4e7 }), row = w.sums!.find(([k]) => k === "Presses hardest on")![1];
    expect(w.says).toMatch(/presses hardest on the board/); expect(row).toMatch(/^Board, /); const pa = Number(/(\d+) Pa/.exec(row)![1]); expect(pa).toBeGreaterThan(61 * 0.8); expect(pa).toBeLessThan(61 * 1.25);
  });
  it("lists the strongest colour on each part, whichever way that part faces", () => { const b = blocks([{ lo: [0, 0, 0], hi: [60, 80, 80], mat: "pine" }]); for (const from of ["front", "side"]) { const w = airAll(e, b, from, { speed: 10, work: 3e7 }), most = w.values.reduce((a, v) => (Number.isNaN(v) ? a : Math.max(a, Math.abs(v))), 0); expect(Math.abs(w.each[0].v) / most).toBeCloseTo(1, 5); } });
  it("feels all of a thin sheet, however thin it is", () => {
    // By hand, for a square plate across the wind: 1.17 × 61.25 Pa × 0.09 m² = 6.4 N. The quick tunnel may be a third out, and says so.
    const push = (t: number) => airAll(e, blocks([{ lo: [0, 0, 0], hi: [t, 300, 300], mat: "al", name: "Sheet" }, { lo: [t, 140, 0], hi: [t + 30, 160, 20], mat: "pine", name: "Lump" }]), "front", { speed: 10, work: 4e7 }), [thin, thick] = [push(0.3), push(3)];
    for (const w of [thin, thick]) { expect(number(row(w, "What faces it"))).toBeCloseTo(900, -1); expect(number(row(w, "Push along the wind")) / 6.4).toBeGreaterThan(0.67); expect(number(row(w, "Push along the wind")) / 6.4).toBeLessThan(1.33); expect(w.says).toMatch(/hardest on the sheet/); }
  });
  it("counts only what's really there of a thin stick, though it's thicker in the tunnel", () => { const w = airAll(e, blocks([{ lo: [0, 0, 0], hi: [4, 4, 800], mat: "pine" }, { lo: [0, 4, 0], hi: [60, 304, 60], mat: "pine" }]), "front", { speed: 10, work: 3e7 }); expect(number(row(w, "What faces it")) / ((4 * 800 + 300 * 60) / 100)).toBeCloseTo(1, 1); });
  it("stands a thing in the wind that's thin all over, and says so when there's nothing to blow on", () => { const w = airAll(e, known("Tarp shelter"), "front", { speed: 10, work: 2e7 }); expect(number(row(w, "Push along the wind"))).toBeGreaterThan(5); expect(w.values.some((v) => v > 0)).toBe(true); expect(() => airAll(e, blocks([{ lo: [0, 0, 0], hi: [100, 0, 100], mat: "al" }]), "front")).toThrow(/too thin/); });
  it("still answers when thin air would shake itself to bits", () => { const w = airAll(e, known("Raised garden bed"), "front", { speed: 10, work: 1e8 }), drag = Number(row(w, "Drag number")); expect(drag).toBeGreaterThan(0.7); expect(drag).toBeLessThan(1.6); }, 60_000);
  it("gives its memory back when it's stopped half way", () => { const b = blocks([{ lo: [0, 0, 0], hi: [60, 80, 80], mat: "pine" }]), stop = (at: number) => (share: number) => { if (share > at) throw new Error("Stopped"); }, room = () => e.x.memory.buffer.byteLength, go = () => { expect(() => airAll(e, b, "front", { speed: 10, work: 3e7, tell: stop(0.1) })).toThrow("Stopped"); expect(() => pressAll(e, b, "rest", { most: 2e4, tell: stop(0.3) })).toThrow("Stopped"); }; go(); const was = room(); for (let i = 0; i < 12; i++) go(); expect(room() - was).toBeLessThan(8e6); });
});
describe("the whole of it as cubes", () => {
  it("fills as much room as the parts do", () => { const b = blocks([{ lo: [0, 0, 0], hi: [100, 40, 20], mat: "al" }, { lo: [0, 0, 20], hi: [20, 40, 60], mat: "pine" }]), body = bodyOf(e, b, 2e4), all = body.share.reduce((a, v) => a + v, 0) * body.room.h ** 3; expect(all / (100 * 40 * 20 + 20 * 40 * 40)).toBeCloseTo(1, 1); expect(joined(body)).toBe(0); });
  it("closes a gap, so that nothing is left floating", () => { const b = blocks([{ lo: [0, 0, 0], hi: [60, 40, 20], mat: "al" }, { lo: [0, 0, 32], hi: [60, 40, 50], mat: "al" }]), body = bodyOf(e, b, 2e4); expect(joined(body)).toBeGreaterThan(0); const { n } = body.room, seen = new Uint8Array(body.share.length), first = body.share.findIndex((v) => v > 0), todo = [first]; seen[first] = 1; while (todo.length) { const c = todo.pop()!; for (const d of [1, -1, n[0], -n[0], n[0] * n[1], -n[0] * n[1]]) if (body.share[c + d] && !seen[c + d]) { seen[c + d] = 1; todo.push(c + d); } } expect(body.share.every((v, c) => !v || seen[c])).toBe(true); });
});
describe("stress over all of it", () => {
  it("agrees with a beam worked out by hand", () => {
    // An aluminium arm sticks 200 mm out of a heavy block that stands on the floor. 40 N down on its last 10 mm. By hand: 6 × F × L / (b × h²), with L from the block's face to the middle of the push.
    const b = blocks([{ lo: [-60, -30, 0], hi: [0, 30, 120], mat: "al" }, { lo: [0, -10, 90], hi: [200, 10, 100], mat: "al" }, { lo: [190, -10, 100], hi: [200, 10, 104], mat: "al" }]), w = pressAll(e, b, "rest", { most: 1.6e5, own: { item: 2, newtons: 40, way: [0, 0, -1] } }), ok = STUFF.al.ok, at = (x: number) => valueAt(w, [x, 0, 99.9]) * ok, hand = (x: number) => (6 * 40 * (0.195 - x / 1000)) / (0.02 * 0.01 ** 2);
    for (const x of [50, 100]) expect(at(x) / hand(x)).toBeGreaterThan(0.8); for (const x of [50, 100]) expect(at(x) / hand(x)).toBeLessThan(1.2);
  });
  it("puts the most in the drone's arms at full throttle, near what their own check says", () => { const w = pressAll(e, drone, "full", { most: 9e4 }); expect(drone.m.items[w.each[0].item].type).toMatch(/^arm/); expect(w.each[0].v).toBeGreaterThan(0.15); expect(w.each[0].v).toBeLessThan(0.6); });
  it("asks three times as much in a bump as standing still", () => { const [a, b] = ["rest", "bump"].map((c) => pressAll(e, dog, c, { most: 2e4 }).each[0].v); expect(b / a).toBeCloseTo(3, 1); });
  it("shares its load over every slat of one name", () => {
    // Five slats on two ledges with 100 kg on them. Each takes 196 N, spread along 400 mm with both ends held fast. By hand: W × L / 12 over b × h² / 6 at the ends, and half that in the middle.
    const slats = [0, 1, 2, 3, 4].map((i) => ({ lo: [i * 100, 0, 100] as Vec, hi: [i * 100 + 80, 480, 112] as Vec, mat: "pine", name: i ? `Slat ${i + 1}` : "Slat" })), b = blocks([{ lo: [0, 0, 0], hi: [480, 40, 100], mat: "pine", name: "Ledge" }, { lo: [0, 440, 0], hi: [480, 480, 100], mat: "pine", name: "Ledge 2" }, ...slats], { bears: { kg: 100, on: "slat" } }); b.m.items.forEach((x, i) => { if (i > 1) x.piece = i === 4 ? "slat-b" : "slat"; });
    const w = pressAll(e, b, "rest", { most: 1.2e5 }), hand = (196 * 0.4) / 24 / ((0.08 * 0.012 ** 2) / 6), mid = [0, 1, 2, 3, 4].map((i) => (valueAt(w, [i * 100 + 40, 240, 111.9]) * STUFF.pine.ok) / hand); for (const v of mid) { expect(v).toBeGreaterThan(0.7); expect(v).toBeLessThan(1.4); }
  });
  it("stands a thing on all of its feet, however thin they are", () => {
    // A plank on two thin pads, one at each end. By hand its own weight bends the middle by w × L² / 8 over b × h² / 6 if its ends may tip, and a third of that if they can't. It's the same when one pad hangs a little over the floor, because the plank leans until that one touches too.
    for (const gap of [0.3, 2.5]) { const b = blocks([{ lo: [0, 0, 4], hi: [600, 60, 24], mat: "pine", name: "Plank" }, { lo: [0, 0, 0], hi: [8, 60, 4], mat: "steel", name: "Pad" }, { lo: [592, 0, gap], hi: [600, 60, 4], mat: "steel", name: "Pad 2" }]); b.com = [0.3, 0.03, 0.014]; const w = pressAll(e, b, "rest", { most: 4e4 }), hand = (STUFF.pine.rho * 9.81 * 0.06 * 0.02 * 0.592 ** 2) / 8 / ((0.06 * 0.02 ** 2) / 6), got = (valueAt(w, [300, 30, 23.9]) * STUFF.pine.ok) / hand; expect(got).toBeGreaterThan(0.3); expect(got).toBeLessThan(1.1); }
    for (const name of ["Skateboard", "Kiln"]) { const x = pressAll(e, known(name), "rest", { most: 1.5e4 }); expect(row(x, "Held")).toBe("Where it touches the floor"); expect(x.each[0].v, name).toBeLessThan(1); }
  });
  it("sees a soft post's overload, though there's steel on both ends of it", () => { for (const mat of ["eva", "rubber", "felt"] as const) { const ok = STUFF[mat].ok, w = pressAll(e, blocks([{ lo: [-10, -10, 0], hi: [50, 50, 10], mat: "steel" }, { lo: [0, 0, 10], hi: [40, 40, 110], mat }, { lo: [-10, -10, 110], hi: [50, 50, 120], mat: "steel" }]), "rest", { most: 2e4, own: { item: 2, newtons: 2 * ok * 0.0016, way: [0, 0, -1] } }); /* Twice what it can take, spread over 40 × 40 mm. */ const mid = valueAt(w, [20, 20, 60]); expect(mid, mat).toBeGreaterThan(1.8); expect(mid, mat).toBeLessThan(2.2); } });
  it("holds a thing by whatever really holds it", () => {
    // A board on top of a post, pushed sideways. In the ground it bends most at its foot: F × L over b × h² / 6. Held against a wall by its back edge it wouldn't bend there at all.
    const post = (use: Record<string, unknown>) => blocks([{ lo: [0, 0, 0], hi: [40, 40, 800], mat: "pine", name: "Post" }, { lo: [-100, -80, 800], hi: [100, 120, 840], mat: "pine", name: "Board" }], { hung: true, use }), ground = pressAll(e, post({ where: "outside" }), "rest", { most: 3e4, own: { item: 1, newtons: 20, way: [1, 0, 0] } }), foot = (valueAt(ground, [39.9, 20, 100]) * STUFF.pine.ok) / ((20 * 0.72) / (0.04 ** 3 / 6)); expect(foot).toBeGreaterThan(0.75); expect(foot).toBeLessThan(1.25); expect(row(ground, "Held")).toBe("By its foot, in the ground");
    for (const [where, by] of [["wall", /back, against the wall/], ["hung", /top, where it hangs/], ["hand", /middle, as if in a hand/], ["body", /middle, as if in a hand/]] as const) expect(row(pressAll(e, post({ where }), "rest", { most: 5e3 }), "Held")).toMatch(by); expect(row(pressAll(e, known("Mailbox"), "rest", { most: 1e4 }), "Held")).toBe("By its foot, in the ground");
  });
  it("weighs what's in the sum, and doesn't judge what nobody has numbers for", () => { const b = blocks([{ lo: [0, 0, 0], hi: [100, 60, 40], mat: "al", kg: 2 }, { lo: [0, 0, 40], hi: [100, 60, 80], mat: "al", kg: 3 }, { lo: [0, 0, 80], hi: [100, 60, 120], mat: "al", kg: 40 }]); b.m.items.forEach((x) => { x.how = "buy"; }); b.m.items[2].own = true; const w = pressAll(e, b, "rest", { most: 5e3 }); expect(w.each).toEqual([]); expect(w.says).toBe("Everything in it is bought, so nobody says how much it can take."); expect(row(w, "Weight")).toBe("5.0 kg, without what you put on it"); });
  it("gives no numbers for what this load only swings or stretches", () => { /* Wool pressed twice as hard as it can take would have to squash by many times its own length. */ const w = pressAll(e, blocks([{ lo: [0, 0, 0], hi: [40, 40, 100], mat: "yarn" }, { lo: [-10, -10, 100], hi: [50, 50, 110], mat: "steel" }]), "rest", { most: 2e4, own: { item: 1, newtons: 2 * STUFF.yarn.ok * 0.0016, way: [0, 0, -1] } }); expect(w.each).toEqual([]); expect(w.values.every(Number.isNaN)).toBe(true); expect(w.bare).toEqual([0, 1]); expect(w.says).toMatch(/no numbers/); expect(w.does).toMatch(/own check/); });
  it("still says too much, however far too much it is", () => {
    // A slim post pushed sideways at its top. By hand 500 N is 6 × F × L / b³ = 39 times what pine can take. It isn't soft or loose, it's broken.
    const b = blocks([{ lo: [-140, -140, 0], hi: [160, 160, 30], mat: "pine", name: "Foot" }, { lo: [0, 0, 30], hi: [20, 20, 1230], mat: "pine", name: "Post" }]); for (const newtons of [100, 500]) { const w = pressAll(e, b, "rest", { most: 3e4, own: { item: 1, newtons, way: [1, 0, 0] } }); expect(w.each[0].v).toBeGreaterThan(newtons / 25); expect(w.does).toMatch(/too much/); }
  });
  it("cuts it again, a little finer, before it gives up on a shape", () => { const w = pressAll(e, known("Headphones"), "rest", { most: 5e4 }); expect(w.each.length).toBeGreaterThan(0); expect(row(w, "Rounds")).toMatch(/ with [\d.]+% /); expect(w.each[0].v).toBeLessThan(0.5); });
  it("holds what's worn by something as big as a hand, however small the cubes are", () => { const l = [1e4, 5e4].map((most) => pressAll(e, known("Armour breastplate"), "rest", { most }).each[0].v); expect(l[0] / l[1]).toBeGreaterThan(0.75); expect(l[0] / l[1]).toBeLessThan(1.33); });
  it("doesn't tip a thing over on a soft tyre", () => { const w = pressAll(e, known("Wheelbarrow"), "rest", { most: 5e4 }); expect(w.each[0].v).toBeLessThan(1); });
  it("lays a load all along a slope, and not on its top edge", () => {
    // A pine seat, 400 mm between two rails, with 100 kg on it. Leaning back five degrees changes what its middle feels by next to nothing.
    const seat = (lean: number) => { const b = blocks([{ lo: [0, 0, 0], hi: [20, 400, 300], mat: "pine", name: "Rail" }, { lo: [380, 0, 0], hi: [400, 400, 300], mat: "pine", name: "Rail 2" }, { lo: [0, 0, 300], hi: [400, 400, 318], mat: "pine", name: "Seat" }], { bears: { kg: 100, on: "seat" } }), rise = (x: number) => (1 - x / 400) * 400 * Math.tan((lean * Math.PI) / 180); b.m.items[2].piece = "seat"; for (const l of b.shapes) for (const s of l) for (let q = 0; q < s.positions.length; q += 3) if (s.positions[q + 2] > 1) s.positions[q + 2] += rise(s.positions[q]); return (valueAt(pressAll(e, b, "rest", { most: 6e4 }), [200, 200, 317.9 + rise(200)]) * STUFF.pine.ok) / 1e6; };
    const flat = seat(0); expect(flat).toBeGreaterThan(0.5); expect(seat(5) / flat).toBeGreaterThan(0.75); expect(seat(5) / flat).toBeLessThan(1.25);
  });
  it("tells the same story in its colours, its list and its words", () => { for (const name of ["Porch swing", "Chair", "Mailbox"]) { const b = known(name), w = pressAll(e, b, "rest", { most: 1.5e4 }), top = w.values.reduce((a, v) => (v > a ? v : a), 0); expect(w.each[0].v).toBeLessThanOrEqual(top); expect(w.each[0].v).toBeLessThan(1); expect(w.hi).toBeGreaterThanOrEqual(w.each[0].v); expect([...w.bare, ...w.each.map((x) => x.item)].sort((p, q) => p - q)).toEqual(b.m.items.map((_, i) => i)); expect(w.says).toContain(w.each[0].v < 0.01 ? "under 1%" : `${Math.round(w.each[0].v * 100)}%`); } });
});
describe("heat in all of it", () => {
  it("lets out exactly the heat that's let go in it", () => {
    // A warm aluminium block in the open is one heat all through: watts over skin over the film of air. 5 W on 100 × 60 × 40 mm.
    const b = blocks([{ lo: [0, 0, 0], hi: [100, 60, 40], mat: "al", name: "Heater" }], { tests: [{ kind: "warm", id: "h", name: "", says: "", size: [1, 1, 1], watts: [{ name: "Heater", w: 5, area: 1, max: 90 }], vent: 0, blown: false, room: 25 }] }), w = heatAll(e, b, "forever"), skin = (2 * (100 * 60 + 60 * 40 + 100 * 40)) / 1e6; expect((w.each[0].v - 25) / (5 / (10 * skin))).toBeCloseTo(1, 1);
  });
  it("is near the careful sum for a box of electronics", () => { const t = dog.m.tests.find((x) => x.kind === "warm")!, careful = t.kind === "warm" ? boxed(e, t).finding.value : 0, w = heatAll(e, dog, "forever", { most: 3e4, only: (s) => /inside/.test(s.from) }); expect((w.each[0].v - 25) / (careful - 25)).toBeGreaterThan(0.7); expect((w.each[0].v - 25) / (careful - 25)).toBeLessThan(1.35); });
  it("isn't as warm when a battery runs out as it would be left running", () => { const [a, b] = ["run", "forever"].map((c) => heatAll(e, dog, c, { most: 1.2e4 }).each[0].v); expect(a).toBeLessThanOrEqual(b + 0.5); });
  it("says which boards it knows nothing about", () => { const { list, unsaid } = sources(e, drone); expect(list.length).toBeGreaterThan(4); expect(unsaid.join()).toMatch(/video/i); expect(whole(k, e, drone, { lens: "heat", case: "run" }).limits).toMatch(/Nobody says/); });
});
describe("radio waves from all of it", () => {
  it("finds the radios, and leaves out what only listens", () => { expect(radiosOn(dog).map((r) => r.name)).toEqual(["Wi-Fi and Bluetooth"]); expect(radiosOn(drone).map((r) => r.name)).toEqual(["Video link"]); });
  it("carries nearly the same every way when nothing metal is near", () => { /* By hand: straight along one of the three rods the other two give 1 each. Half way between two, those give (cos(90° × cos 45°) / sin 45°)² = 0.394 each and the third gives 1, so the field there is √(1.789 / 2) = 0.946 of the most. */ const b = blocks([{ lo: [0, 0, 0], hi: [60, 30, 3], mat: "pla", name: "ESP32-S3 board" }]); b.m.items[0].how = "buy"; const w = whole(k, e, b, { lens: "radio", case: "Wi-Fi and Bluetooth" }), { far, down, round } = w.ball!, level = far.slice((down / 2) * round, (down / 2 + 1) * round); expect(Math.min(...level)).toBeCloseTo(0.946, 2); expect(w.does).toBeUndefined(); });
});
describe("what can be looked at", () => {
  it("offers only what a design has", () => { const b = blocks([{ lo: [0, 0, 0], hi: [100, 60, 40], mat: "pine" }]); expect(looksFor(e, b).map((l) => l.lens)).toEqual(["stress", "air"]); expect(looksFor(e, dog).map((l) => l.lens)).toEqual(["stress", "air", "heat", "radio"]); });
  it("finds the strongest spot at any corner of a part, not only the first", () => { const room = { n: [2, 1, 1] as Vec, h: 10, lo: [100, 0, 0] as Vec }, v = new Float32Array(12).fill(1); v[11] = 7; v[0] = -9; const of = [0, 1]; expect([...strongest(room, of, v)]).toEqual([[0, { v: 1, at: [110, 0, 0] }], [1, { v: 7, at: [120, 10, 10] }]]); expect(strongest(room, of, v, Math.abs).get(0)).toEqual({ v: -9, at: [100, 0, 0] }); });
  it("ends a scale on a round number, and reads a value back where it was put", () => { expect([0.23, 7.1, 180].map(nice)).toEqual([0.25, 8, 200]); expect(under([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.5)).toBe(6); const w = { room: { n: [2, 1, 1] as Vec, h: 10, lo: [0, 0, 0] as Vec }, values: Float32Array.from({ length: 12 }, (_, i) => (i % 3) * 5) }; expect(valueAt(w, [15, 5, 5])).toBeCloseTo(7.5, 5); });
});
