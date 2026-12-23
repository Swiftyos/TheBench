import { describe, expect, it } from "vitest";
import { STARTERS } from "../src/bench/design";
import { ago, chip, copy, isReady, load, machine, nameOf, project, READY, rechip, rename, store, update, type Project } from "../src/bench/projects";
import { sanitize } from "../src/bench/spec";
import { sanitizeChip, sanitizePlan } from "../src/bench/studio/keep";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { build, knobs, type Plan } from "../src/bench/studio/plan";
import { study } from "../src/bench/studio/study";
import { mend } from "../src/bench/studio/work";
import { hintOf } from "../src/bench/ui/hint";
import { tools } from "./machineKit";

const shelf = (init: Record<string, string> = {}, full = Infinity) => { const m = new Map(Object.entries(init)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > full) throw new Error("full"); m.set(k, v); }, m }; };
const lamp = sanitize({ name: "Lamp", parts: ["knob", "lights"], rules: [{ if: "knob.level", do: "lights.amber", to: 100, follow: true }] });

describe("the project list", () => {
  it("starts empty and keeps what you make", () => {
    const s = shelf(); expect(load(s)).toEqual([]);
    const p = project(lamp); expect(store([p], s)).toBe(true); expect(load(s)).toEqual([p]);
  });
  it("brings over builds from the old single-build Bench, without the ones that came with it", () => {
    const s = shelf({ "palware.bench.1": JSON.stringify({ current: STARTERS[1].spec, saved: [lamp, lamp, { ...lamp, name: "Other" }] }) });
    expect(load(s).map((p) => p.spec!.name)).toEqual(["Lamp", "Other"]); expect(s.m.has("palware.bench.1")).toBe(true);
  });
  it("leaves a ready-made design alone until you change it, then makes it yours", () => {
    const r = READY[1]; expect(update([], r.id, r.spec)).toEqual({ projects: [], open: r.id });
    const next = update([], r.id, { ...r.spec, name: "Mine" }); expect(next.projects).toHaveLength(1); expect(isReady(next.open)).toBe(false); expect(next.projects[0].spec!.name).toBe("Mine"); expect(READY[1].spec.name).toBe(STARTERS[1].spec.name);
  });
  it("moves a changed project to the top and forgets its old picture", () => {
    const a = { ...project(lamp, 1), pic: "data:image/png;base64,AA" }, b = project({ ...lamp, name: "B" }, 2);
    const out = update([b, a], a.id, { ...lamp, blurb: "New" }); expect(out.projects.map((p) => p.id)).toEqual([a.id, b.id]); expect(out.projects[0].pic).toBeUndefined(); expect(out.projects[0].at).toBeGreaterThan(1);
  });
  it("survives damaged storage, and drops pictures before it drops projects", () => {
    expect(load(shelf({ "palware.bench.2": "{" }))).toEqual([]); expect(load(shelf({ "palware.bench.2": '{"projects":[null,{"spec":{"name":"X"}},7]}' })).map((p) => p.spec!.name)).toEqual(["X"]);
    const s = shelf({}, 3000); expect(store([{ ...project(lamp), pic: "data:image/png;base64," + "A".repeat(5000) }], s)).toBe(true); expect(load(s)[0].spec!.name).toBe("Lamp"); expect(store([project(lamp)], shelf({}, 10))).toBe(false);
  });
  it("says when", () => { const now = new Date(2026, 5, 20, 1).getTime(); expect([ago(now, now), ago(now - 2 * 3600e3, now), ago(now - 5 * 864e5, now)]).toEqual(["today", "yesterday", "5 days ago"]); });
});

const planOf = (x: Partial<Plan>) => sanitizePlan({ v: 1, ask: "something", name: "Test", blurb: "", sort: "device", way: "handheld", extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [], ...x })!;
describe("machines and chips in the list", () => {
  const bottle = planOf({ sort: "thing", way: "bottle", name: "Flask", look: { color: "#ece5cf", accent: "#ff501d", label: "FLASK" } }), pic = "data:image/webp;base64,AA", tiny = sanitizeChip({ v: 1, ask: "a chip", name: "Tiny", blurb: "", chip: "sound", set: {}, locked: [], look: { color: "#202020", accent: "#ceff35", label: "TINY" }, log: [] })!;
  it("are renamed, front and all, and copied under a name nothing else has", () => {
    const p = { ...machine(bottle), pic }, r = rename(p, "  Hot   stuff "); expect(nameOf(r)).toBe("Hot stuff"); expect(r.plan!.look.label).toBe("HOT STUFF"); expect(r.id).toBe(p.id); expect(rename(p, "   ")).toMatchObject({ plan: bottle });
    const a = copy(p, [p]), b = copy(a, [p, a]); expect([nameOf(a), nameOf(b)]).toEqual(["Flask copy", "Flask copy 2"]); expect(new Set([p.id, a.id, b.id]).size).toBe(3); expect(a.pic).toBe(pic);
  });
  it("only move up the list when they've changed, and get the picture they were missing", () => {
    const old: Project = machine(planOf({ name: "Old" }), 5), p: Project = machine(bottle, 1), seen = update([old, p], p.id, { plan: { ...bottle, blurb: "Read again" }, pic }); expect(seen.projects.map((x) => x.id)).toEqual([old.id, p.id]); expect(seen.projects[1].pic).toBe(pic); expect(seen.projects[1].at).toBe(1);
    const next = update(seen.projects, p.id, { plan: { ...bottle, tune: { ml: 500 } } }); expect(next.projects.map((x) => x.id)).toEqual([p.id, old.id]); expect(next.projects[0].pic).toBeUndefined();
    const mine = update([], "ready:flask", { plan: { ...bottle, tune: { ml: 500 } }, pic }); expect(mine.projects).toHaveLength(1); expect(isReady(mine.open)).toBe(false); expect(update([old], "nobody", { plan: bottle }).projects).toEqual([old]);
  });
  it("works the same for a chip", () => {
    const c: Project = chip(tiny, 1), old: Project = machine(bottle, 5), same = rechip([old, c], c.id, { ...tiny }, pic); expect(same.projects.map((x) => x.id)).toEqual([old.id, c.id]); expect(same.projects[1].pic).toBe(pic); const next = rechip([old, c], c.id, { ...tiny, name: "Loud" }); expect(next.projects.map((x) => x.id)).toEqual([c.id, old.id]); expect(rechip([], "ready:tiny", tiny, pic).projects[0].pic).toBe(pic);
  });
  it("come back the same after a reload, and damaged ones are left out", () => {
    const s = shelf(), l = [{ ...machine(bottle, 3), pic }, chip(tiny, 2), project(lamp, 1)]; store(l, s); expect(load(s).map((p) => [p.id, nameOf(p), p.at])).toEqual(l.map((p) => [p.id, nameOf(p), p.at])); expect(load(shelf({ "palware.bench.2": JSON.stringify({ projects: [{ id: "x", plan: { sort: "nothing" } }, l[1]] }) })).map(nameOf)).toEqual(["Tiny"]);
  });
});

describe("putting a finding right", () => {
  it("finds a nearby change that really does, judged by the study that found it, and never changes what the thing is for", async () => {
    const { k, e } = await tools(), plan = planOf({ sort: "bedmachine", way: "printer", extras: ["lights", "camera", "screen"] }), made = build(k, e, plan), hot = study(e, made, "heat", () => {}, k).findings.find((f) => !f.ok); if (!hot) throw new Error("The printer runs cool now, so this needs another machine with something to put right."); const said: number[] = [];
    const l = await mend({ kernel: k, e }, plan, made, "heat", hot.id, (share) => said.push(share), { wall: 60000, most: 1 }); expect(l).toHaveLength(1); expect(l[0].cures).toBe(true); expect(l[0].key).not.toMatch(/shows|job|tint|sockets|melts|look/); expect(l[0].plan.tune[l[0].key]).toBe(l[0].to); expect(said.every((v, i) => v >= (said[i - 1] ?? 0))).toBe(true);
    expect(study(e, build(k, e, l[0].plan), "heat", () => {}, k).findings.find((f) => f.id === hot.id)!.ok).toBe(true); expect(await mend({ kernel: k, e }, l[0].plan, build(k, e, l[0].plan), "heat", hot.id)).toEqual([]);
  }, 120000);
});

describe("designs from a newer Bench", () => {
  it("keep everything they came with, open or shared, and are never turned into something else", () => {
    const raw = { ...planOf({ sort: "robot", way: "two wheels" }), way: "hoverboard", tune: { "anti.gravity": 3, lift: "field", quiet: true, bad: { a: 1 }, __proto__: 1 }, locked: ["lift", "nowhere"] }, p = sanitizePlan(raw)!; expect([p.way, p.tune, p.locked]).toEqual(["hoverboard", { "anti.gravity": 3, lift: "field", quiet: true }, ["lift"]]);
    const s = shelf(); store([machine(p, 1)], s); expect(load(s)[0].plan).toEqual(p); expect(knobs(p)).toEqual([]); expect(() => build(null as never, null as never, p)).toThrow(/doesn't know how to build "hoverboard"/);
  });
});

describe("what the box suggests", () => {
  it("is something a person would say, for every everyday thing", () => {
    const all = Object.keys(SORTS.thing.ways).map((way): [string, string] => [way, hintOf(knobs(planOf({ sort: "thing", way })), true)]), odd = all.filter(([, h]) => !/^Make (?:[^,]|,(?=\d))+, or (make|give) it [^,]+$/.test(h) || /\b(how many|kind|what|undefined|NaN)\b|\ba [aeiou]/i.test(h) || h.length > 96); expect(all.length).toBeGreaterThan(20); expect(odd).toEqual([]);
    expect(Object.fromEntries(all)).toMatchObject({ bottle: "Make it hold 1,000 ml, or give it double walls", bag: "Make it hold 20 l, or make it a messenger bag", origami: "Make the paper size 200 mm, or make it a paper boat that floats" });
  });
});
