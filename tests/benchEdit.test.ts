// Changing one piece of a design made from scratch: bigger, another material, out, one more in. What's said has to be what happened, and nothing else may change by the way.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import type { Engine } from "../src/bench/sim/engine";
import { decodePlan, encodePlan, samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { addPiece, dropPiece, ideaOf, onIdea, othersFor, piecesOf, sizePiece, stuffPiece } from "../src/bench/studio/pieces";
import { build, knobs, turn, type Plan } from "../src/bench/studio/plan";
import { couldBe, dims, howMany, look, move, numbered, putIn, resize, restuff, sizeSays, STEP, takeOut, type Seen } from "../src/bench/things/any/edit";
import { SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";
import { STOCK } from "../src/bench/things/parts";
import { OF, type Of } from "../src/bench/things/pieces";
import type { Named } from "../src/bench/things/words";
import { tools } from "./machineKit";

type P = [name: string, on?: string, side?: Named["side"], count?: number];
const idea = (thing: string, way: Idea["way"], of: Of, W: Idea["W"], parts: P[], o: Partial<Idea> = {}): Idea => ({ name: thing, ask: thing, thing, works: "", way, of, W, where: "desk", parts: parts.map(([name, on, side, count]) => ({ name, ...(on ? { on } : {}), ...(side ? { side } : {}), ...(count ? { count } : {}) })), ...o });
// Lists a small model really wrote, all but the coat stand.
const COATS = idea("coat stand", "stand", "wood", [420, 420, 1700], [["base"], ["post", "base", "top"], ["hook", "post", "all four sides", 6], ["finial", "post", "top"]], { where: "floor", bears: { kg: 12, says: "six wet coats", guess: true } });
const LAMP = idea("floor lamp", "stand", "wood", [420, 420, 1550], [["round base"], ["pole", "round base", "top"], ["lampshade", "pole", "top"], ["bulb", "pole", "top"], ["power cord", "round base", "back"], ["switch", "pole", "front"]], { where: "floor" });
const ARMS = idea("desk lamp with two arms", "stand", "steel", [300, 180, 480], [["base"], ["lower arm", "base", "top"], ["upper arm", "lower arm", "top"], ["lamp shade", "upper arm", "top"], ["bulb", "lamp shade", "inside"], ["cable", "base", "back"]]);
const PHONES = idea("headphone stand", "stand", "plywood", [160, 130, 270], [["base"], ["upright", "base", "top"], ["curved top", "upright", "top"]]);
const CAKE = idea("cake stand", "stand", "hardwood", [300, 300, 160], [["foot"], ["stem", "foot", "top"], ["plate", "stem", "top"]]);
const TRIPOD = idea("camera tripod", "stand", "wood", [600, 600, 900], [["legs", undefined, undefined, 3], ["hub", "legs", "top"], ["camera plate", "hub", "top"], ["mounting screw", "camera plate", "top"]]);
const JAR = idea("terrarium", "case", "glass", [240, 260, 380], [["glass base", "", "top"], ["glass walls", "glass base", "all four sides", 4], ["glass lid", "glass walls", "top"], ["soil", "glass base", "inside"], ["moss", "soil", "inside"], ["plant stems", "soil", "inside", 3], ["plant leaves", "plant stems", "around", 6], ["glow crystal", "glass walls", "front"]]);
const RAILS = idea("build platform", "case", "printed plastic", [300, 420, 180], [["base", "", "top"], ["left rail", "base", "left"], ["right rail", "base", "right"], ["heated bed", "left rail", "front"], ["guide rail", "heated bed", "front and back", 2], ["print head", "guide rail", "front"], ["rollers", "guide rail", "top", 2], ["control board", "base", "back"]]);
const ALL = [COATS, LAMP, ARMS, PHONES, CAKE, TRIPOD, JAR, RAILS];
const plan = (made: Idea, tune: Plan["tune"] = {}): Plan => ({ v: 1, ask: made.ask, name: made.name, blurb: "", sort: "thing", way: SCRATCH, extras: [], works: made.works, tune, locked: Object.keys(tune), look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, made, brief: { musts: [], goals: [], loose: [] }, log: [] });
const id = (i: Idea, name: string) => [...look(i).values()].find((p) => p.name.toLowerCase().includes(name))!.id, vol = (p: Seen) => p.size[0] * p.size[1] * p.size[2], ids = (i: Idea) => i.parts.map((p) => p.id), nums = (t: string) => t.match(/\d[\d,]*(?:\.\d+)?(?= mm| ×|$)/g) ?? [];

describe("numbers", () => {
  it("stay with their piece whatever else comes and goes, and are never used twice", () => {
    const a = numbered(COATS); expect(ids(a)).toEqual(["p1", "p2", "p3", "p4"]); expect(numbered(a)).toEqual(a); const b = takeOut(a, "p3").idea; expect(ids(b)).toEqual(["p1", "p2", "p4"]); const c = putIn(b, { name: "umbrella tray", on: "base", side: "top" }); expect(c.id).toBe("p5"); expect(ids(c.idea)).toEqual(["p1", "p2", "p4", "p5"]); expect(c.idea.parts.at(-1)!.name).toBe("umbrella tray");
    const d = takeOut(c.idea, "p5").idea, e = putIn(d, { name: "shelf", on: "post" }); expect(e.id).toBe("p6"); expect(numbered({ ...COATS, parts: [{ name: "base", id: "p2" }, { name: "post" }, { name: "hook" }] }).parts.map((p) => p.id)).toEqual(["p2", "p4", "p3"]);
  });
  it("say it plainly when a piece has gone", () => { for (const x of [resize(COATS, "p99", STEP), restuff(COATS, "p99", "steel"), takeOut(COATS, "p99")]) { expect(x.idea).toBe(COATS); expect(x.says).toBe("That piece isn't in this design any more."); } });
});
describe("any piece of any of them", () => {
  it.each(ALL.map((i) => [i.thing, i] as const))("%s: does what it says, or says why not and leaves it alone", (_, raw) => {
    const i = numbered(raw), before = JSON.stringify(i), was = look(i);
    for (const p of was.values()) {
      const big = resize(i, p.id, STEP); if (big.idea === i) expect(big.says).toMatch(p.circuit ? /part of the electronics\./ : / stays? /); else { const q = look(big.idea).get(p.id)!; expect(vol(q), big.says).toBeGreaterThan(vol(p)); /* Every number it says is what the piece measures now. */ const real = nums(sizeSays(q.shape, q.size)), said = nums(big.says.replace(/^The \d+ /, "").split(" now")[0]); expect(said.length, big.says).toBeGreaterThan(0); for (const n of said) expect(real, big.says).toContain(n); const back = resize(big.idea, p.id, 1 / STEP); if (back.idea !== big.idea) expect(vol(look(back.idea).get(p.id)!), back.says).toBeLessThan(vol(q)); }
      for (const of of couldBe(p).filter((o) => o !== p.of)) { const r = restuff(i, p.id, of); if (r.idea === i) expect(r.says, of).toMatch(/can't be|too thin/); else { const q = look(r.idea).get(p.id)!; expect([of, of === "wood" ? "plywood" : of], r.says).toContain(q.of); expect(r.says).toContain(` ${q.of} now`); } }
      const o = takeOut(i, p.id); if (o.idea === i) expect(o.says).toMatch(/to stay|all there is/); else { const now = look(o.idea); expect(now.has(p.id), o.says).toBe(false); expect(o.says).toMatch(/^Took out the /); for (const q of o.idea.parts) expect(i.parts.find((x) => x.id === q.id)!.name).toBe(q.name); }
    }
    expect(JSON.stringify(i)).toBe(before);
  });
});
describe("a size", () => {
  it("is one a shop sells, and says when that isn't what was asked for", () => {
    const r = resize(PHONES, "p1", { tall: 13 }), t = look(r.idea).get("p1")!.size[2]; expect(t).toBe(15); expect(STOCK.ply).toContain(t); expect(r.says).toContain("Plywood isn't sold 13 mm thick."); expect(resize(PHONES, "p1", { tall: 12 }).says).not.toContain("isn't sold");
    // Bigger makes a board bigger, not thicker.
    const b = look(resize(PHONES, "p1", STEP).idea).get("p1")!, a = look(PHONES).get("p1")!; expect(b.size[2]).toBe(a.size[2]); expect(b.size[0]).toBeGreaterThan(a.size[0]);
  });
  it("is asked for in the numbers somebody would measure", () => {
    expect(dims("disc", [300, 300, 18]).map((d) => [d.name, d.mm, d.sets])).toEqual([["Across", 300, ["wide", "deep"]], ["Thick", 18, ["tall"]]]); expect(dims("rod", [40, 40, 900]).map((d) => d.name)).toEqual(["Thick", "Long"]); expect(dims("board", [300, 600, 18]).map((d) => [d.name, d.mm])).toEqual([["Wide", 600], ["Deep", 300], ["Thick", 18]]); expect(sizeSays("board", [300, 600, 18])).toBe("600 × 300 mm, 18 mm thick"); expect(dims("ball", [80, 80, 80]).length).toBe(1);
    // Round things stay round, whichever side was set.
    const p = look(resize(CAKE, "p3", { wide: 240 }).idea).get("p3")!; expect(p.size[0]).toBeCloseTo(240, 0); expect(p.size[1]).toBeCloseTo(240, 0);
  });
  it("keeps the two of a pair alike", () => {
    let i = numbered(RAILS); const rail = [...look(i).values()].find((p) => p.name === "rail")!.id, n = () => look(i).get(rail)!; expect(n().n).toBe(2); const from = n().size[1]; for (let k = 0; k < 5; k++) { i = resize(i, rail, STEP).idea; expect(n().n).toBe(2); } expect(n().size[1]).toBeGreaterThan(from); const o = takeOut(i, rail); expect([...look(o.idea).values()].some((p) => /^rail|left rail|right rail/i.test(p.name))).toBe(false);
  });
});
describe("a material", () => {
  it("is only offered where it makes sense", () => {
    const l = look(LAMP); expect(couldBe(l.get("p2")!)).toContain("bamboo"); expect(couldBe(l.get("p2")!)).not.toContain("felt"); expect(couldBe(l.get("p4")!)).toEqual([]); expect(restuff(LAMP, "p4", "wood").says).toBe("The bulb comes ready made."); expect(restuff(COATS, "p2", "felt")).toEqual({ idea: COATS, says: "The post can't be felt." }); for (const p of ALL.flatMap((i) => [...look(i).values()])) for (const o of couldBe(p)) expect(o in OF || /soil|water|plants|sand|snow|candle|ice/.test(o), o).toBe(true);
  });
  it("lets go of a thickness that was for the old one", () => { const thick = resize(PHONES, "p1", { tall: 24 }).idea, s = restuff(thick, "p1", "steel").idea; expect(s.parts[0].of).toBe("steel"); expect(look(s).get("p1")!.size[2]).toBeLessThan(10); expect(s.parts[0].size?.[2] ?? null).toBeNull(); });
});
describe("the electronics", () => {
  it("are pieces like the rest when somebody named them, and are called what they were called", () => { const l = look(LAMP); for (const k of ["p4", "p6"]) expect([...l.keys()]).toContain(k); expect(takeOut(LAMP, "p6").says).toMatch(/^Took out the switch\./); expect(howMany(LAMP, "p6", 3).says).toMatch(/^There are 3 switches now, up from 1\./); expect(resize(LAMP, "p6", STEP).says).toMatch(/ It comes ready made\.$/); });
  it("that the circuit put in are left to the circuit, whatever's asked", () => {
    let seen = 0; for (const i of [LAMP, RAILS].map((x) => numbered(x))) for (const p of look(i).values()) { const mine = i.parts.some((q) => q.id === p.id); if (!p.circuit) { expect(mine || !!p.added, p.name).toBe(true); continue; } seen++; expect(mine, p.name).toBe(false); for (const r of [resize(i, p.id, STEP), resize(i, p.id, { wide: 80 }), howMany(i, p.id, 3), move(i, p.id, { side: "left" }), takeOut(i, p.id), restuff(i, p.id, "steel")]) { expect(r.idea, r.says).toBe(i); expect(r.says).toMatch(/part of the electronics\.|has to stay|comes ready made\.|is only an opening\./); } } expect(seen).toBeGreaterThan(2);
  });
});
describe("taking a piece out", () => {
  it("puts what stood on it where it stood, and says so", () => { const r = takeOut(ARMS, "p4"); expect(r.says).toMatch(/^Took out the lamp shade\. The bulb sits on the upper arm now\./); expect(r.idea.parts.find((p) => p.id === "p5")!.on).toBe("upper arm"); });
  it("takes the earth out with what it's in", () => { const r = takeOut(JAR, "p1"); expect(r.says).toMatch(/^Took out the glass base, the soil in it and the moss in it\./); expect(r.idea.parts.map((p) => p.name)).not.toContain("soil"); });
  it("won't take out what the bench would only put back, and says what it's there for", () => { const r = takeOut(COATS, "p2"); expect(r.idea).toBe(COATS); expect(r.says).toBe("The post has to stay, to bring it up to 1700 mm."); });
});
describe("a plan with a piece changed", () => {
  let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
  const only = (p: Plan) => { const { made: _, tune: __, locked: ___, ...rest } = p; return rest; };
  it("keeps the settings that go on top of it", () => {
    const p = plan(COATS, { tall: 1500, "n-p3": 4 }), a = sizePiece(p, "p1", STEP); expect(a.plan).not.toBe(p); expect(a.plan.tune).toEqual({ tall: 1500, "n-p3": 4 }); expect(a.plan.made!.W).toEqual(COATS.W); expect(a.plan.made!.parts[2].count).toBe(6); expect(ideaOf(a.plan).parts[2].count).toBe(4); expect(ideaOf(a.plan).W[2]).toBe(1500); expect(piecesOf(a.plan).get("p3")!.n).toBe(4); expect(only(a.plan)).toEqual(only(p));
    const o = dropPiece(a.plan, "p3"); expect(o.plan.tune).toEqual({ tall: 1500 }); expect(o.plan.locked).toEqual(["tall"]); expect(knobs(o.plan).some((x) => x.key === "n-p3")).toBe(false); expect(turn(o.plan, { tall: 1600 }).made).toBe(o.plan.made);
  });
  it("is the very same plan when nothing could be done", () => { const p = plan(COATS), r = dropPiece(p, "p2"); expect(r.plan).toBe(p); expect(r.says).toContain("has to stay"); const q = { ...plan(COATS), way: "bookcase", made: undefined }; expect(sizePiece(q, "p1", STEP)).toEqual({ plan: q, says: "This one is changed by its settings, not piece by piece." }); expect(onIdea(p, (i) => ({ idea: i, says: "No." }))).toEqual({ plan: p, says: "No." }); });
  it("comes back the same from a file and from a link", () => { let p = plan(COATS); for (const f of [(x: Plan) => sizePiece(x, "p1", STEP), (x: Plan) => stuffPiece(x, "p2", "hardwood"), (x: Plan) => dropPiece(x, "p4"), (x: Plan) => addPiece(x, { name: "umbrella tray", on: "base", side: "top" })]) { const t = f(p); expect(t.plan, t.says).not.toBe(p); p = t.plan; } expect(p.made!.next).toBe(6); expect(samePlan(p, sanitizePlan(JSON.parse(JSON.stringify(p)))!)).toBe(true); const there = decodePlan(encodePlan(p))!; expect(samePlan(p, there)).toBe(true); expect([...piecesOf(there)].map(([i, s]) => [i, s.size])).toEqual([...piecesOf(p)].map(([i, s]) => [i, s.size])); });
  it("builds, and every part of it knows its piece", () => {
    const p = plan(COATS); for (const t of [{ plan: p, says: "as it was" }, sizePiece(p, "p1", STEP), stuffPiece(p, "p3", "wood"), dropPiece(p, "p4"), addPiece(p, { name: "umbrella tray", on: "base", side: "top" })]) { const b = build(k, e, t.plan), have = new Set(b.m.items.flatMap((i) => i.piece ?? [])); expect(crowded(k, b), t.says).toEqual([]); expect(shattered(k, b), t.says).toEqual([]); expect([...have].sort(), t.says).toEqual([...piecesOf(t.plan).keys()].filter((x) => have.has(x)).sort()); expect(have.has("p1")).toBe(true); }
    expect(othersFor(p, "p1")).toContain("plywood"); expect(othersFor(p, "p1")).not.toContain("wood"); expect(othersFor(p, "p99")).toEqual([]);
  });
});
