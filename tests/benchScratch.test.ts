// A design made from scratch goes through everything a ready-made kind does: settings, building, saving, links and undo.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import type { Engine } from "../src/bench/sim/engine";
import { decodePlan, encodePlan, sameBuild, samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { build, familyOf, fromScratch, knobs, known, measures, turn, wayWords, type Plan } from "../src/bench/studio/plan";
import { cleanIdea, SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";
import { ledTo, inOrder, spins } from "../src/bench/things/hands";
import type { Motion } from "../src/bench/things/pieces";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const idea: Idea = { name: "Perch", ask: "a coat stand for a small hall", thing: "coat stand", works: "hooks round a post hold coats", way: "stand", of: "wood", W: [420, 420, 1700], where: "floor", bears: { kg: 12, says: "six wet coats", guess: true }, parts: [{ name: "base" }, { name: "post", on: "base", side: "top" }, { name: "hook", count: 6, on: "post", side: "all four sides" }, { name: "ball", on: "post", side: "top" }] };
const plan = (made: Idea): Plan => ({ v: 1, ask: made.ask, name: made.name, blurb: "", sort: "thing", way: SCRATCH, extras: [], works: made.works, tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, made, brief: { musts: [], goals: [], loose: [] }, log: [] });
describe("a design made from scratch", () => {
  it("has settings, and they do what they say", () => {
    const p = plan(idea), ks = knobs(p); expect(known(p)).toBe(true); expect(fromScratch(p)).toBe(true); expect(wayWords(p)).toBe("coat stand"); expect(ks.map((x) => x.key)).toEqual(["tall", "wide", "deep", "of", "load", "n-p3"]); expect(ks.find((x) => x.key === "n-p3")!.now).toBe(6);
    const a = build(k, e, p), b = build(k, e, turn(p, { tall: 1400, "n-p3": 4, of: "steel" })); expect(crowded(k, a)).toEqual([]); expect(shattered(k, a)).toEqual([]); expect(a.hi[2] - a.lo[2]).toBeGreaterThan(1600); expect(b.hi[2] - b.lo[2]).toBeLessThan(1500); const hooks = (m: typeof a) => m.m.items.filter((i) => i.piece === "p3").length; expect(hooks(a)).toBe(6); expect(hooks(b)).toBe(4); expect(b.m.items.some((i) => i.mat === "steel")).toBe(true);
    expect(a.m.name).toBe("Perch"); expect(a.m.items.every((i) => i.piece || i.how === "buy")).toBe(true); expect(a.m.bears).toMatchObject({ kg: 12, guess: true }); expect(a.m.use?.ask).toBe(idea.ask); expect(measures(a).find((m) => m.id === "price")!.value).toBeGreaterThan(5);
  });
  it("comes back the same from a file and from a link", () => {
    const p = plan({ ...idea, parts: [...idea.parts, { name: "umbrella tray", on: "base", side: "top", size: [null, 180, 40], of: "steel", color: "#223344" }] }), back = sanitizePlan(JSON.parse(JSON.stringify(p)))!, link = decodePlan(encodePlan(p))!; expect(samePlan(p, back)).toBe(true); expect(samePlan(p, link)).toBe(true); expect(encodePlan(p).length).toBeLessThan(1200); expect(familyOf(link)!.name).toBe("Coat stand");
    const other = { ...p, made: { ...p.made!, W: [420, 420, 1500] as Idea["W"] } }; expect(samePlan(p, other)).toBe(false); expect(sameBuild(p, other)).toBe(false);
  });
  it("throws out what makes no sense in a file somebody sent", () => {
    expect(cleanIdea(null)).toBeUndefined(); expect(cleanIdea({ ...idea, parts: [] })).toBeUndefined(); expect(cleanIdea({ ...idea, W: [1, "x", 3] })).toBeUndefined(); expect(cleanIdea({ ...idea, of: "__proto__" })).toBeUndefined();
    const c = cleanIdea({ ...idea, way: "constructor", W: [1e9, 5, 5], bears: { kg: Infinity, says: 4 }, parts: [{ name: "a".repeat(400), count: 1e9, side: "nowhere", id: "<b>", size: [1, null, "2"], shape: "toString", color: "red" }, 7, { name: "" }] })!; expect(c.way).toBe("case"); expect(c.W[0]).toBe(8000); expect(c.bears).toBeUndefined(); expect(c.parts).toEqual([{ name: "a".repeat(48), count: 60, size: [1, null, null] }]);
    const p = sanitizePlan({ ...plan(idea), made: { parts: "no" } })!; expect(known(p)).toBe(false); expect(() => build(k, e, p)).toThrow(/doesn't know how to build/);
  });
});
describe("things that move", () => {
  const p = { id: "x", name: "x" } as Motion["p"], q = (id: string, o: Partial<Motion> = {}): Motion => ({ id, p, joint: "hinge", at: [0, 0, 0], axis: [0, 0, 1], lo: 0, hi: 90, says: "", ...o });
  it("come in an order the simulator takes, whatever they ride on", () => { expect(inOrder([q("c", { on: "b" }), q("b", { on: "a" }), q("a")]).map((x) => x.id)).toEqual(["a", "b", "c"]); expect(inOrder([q("a", { on: "b" }), q("b", { on: "a" })]).length).toBe(2); expect(inOrder([q("a", { on: "nobody" })])[0].on).toBeUndefined(); });
  it("follow each other by a ratio or a table, turn after turn", () => { expect(ledTo({ id: "a", ratio: -2 }, 30)).toBe(-60); const t = { id: "a", table: [[0, 0], [180, 40], [360, 0]] as [number, number][] }; expect(ledTo(t, 90)).toBe(20); expect(ledTo(t, 450)).toBe(20); expect(ledTo(t, -90)).toBe(20); const g = { id: "a", table: [[0, 0], [360, 360]] as [number, number][] }; expect(ledTo(g, 720)).toBeCloseTo(720); expect(ledTo(g, 540)).toBeCloseTo(540); expect(spins(q("a", { hi: 360 }))).toBe(true); });
});
