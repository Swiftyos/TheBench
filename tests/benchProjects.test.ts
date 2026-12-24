import { describe, expect, it } from "vitest";
import { STARTERS } from "../src/bench/design";
import { ago, chip, copy, isReady, load, machine, nameOf, project, READY, rechip, rename, store, update, type Project } from "../src/bench/projects";
import { sanitize } from "../src/bench/spec";
import { READY as MADE } from "../src/bench/ready";
import { isChip } from "../src/bench/studio/chips";
import { decodeChip, decodePlan, encodeChip, encodePlan, sameBuild, sameChip, samePlan, sanitizeChip, sanitizePlan } from "../src/bench/studio/keep";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { build, knobs, known, turn, type Plan } from "../src/bench/studio/plan";
import { studies, study } from "../src/bench/studio/study";
import { mend } from "../src/bench/studio/work";
import { cleanMix, mixPlan, needMix } from "../src/bench/things/any/mix-idea";
import { hintOf, mixHint } from "../src/bench/ui/hint";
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

/** Designs get better, so the example is the first of these that still has something to put right. First come three that take seconds: a table whose drawers are too long for their runners, a bench so low that its rails run into each other, and a desk too wide for its wings. */
const QUICK: Partial<Plan>[] = [{ sort: "furniture", way: "table", tune: { "body.drawers": 3 } }, { sort: "furniture", way: "bench", tune: { "body.tall": 250 } }, { sort: "furniture", way: "lifting desk", tune: { "box.wide": 1200 } }];
const FAULTY: Partial<Plan>[] = [{ sort: "bedmachine", way: "printer", extras: ["lights", "camera", "screen"] }, { sort: "device", way: "handheld", extras: ["screen", "gamepad"] }, { sort: "boat", way: "boat", extras: ["camera"] }, { sort: "robot", way: "two wheels", extras: ["camera", "lights"] }];
describe("putting a finding right", () => {
  it("finds a nearby change that really does, judged by the study that found it, and never changes what the thing is for", async () => {
    const { k, e } = await tools(), looked: string[] = [];
    for (const [plan, only] of [...QUICK.map((p): [Plan, string] => [planOf(p), "fit"]), ...[...FAULTY.map(planOf), ...MADE.flatMap((r) => (isChip(r.plan) ? [] : [r.plan]))].map((p): [Plan, string?] => [p])]) {
      const made = build(k, e, plan); for (const s of studies(made).filter((x) => (only ? x.id === only : !x.advice && x.takes <= 3))) {
        const bad = study(e, made, s.id, () => {}, k).findings.find((f) => !f.ok); if (!bad) continue; const said: number[] = [], l = await mend({ kernel: k, e }, plan, made, s.id, bad.id, (share) => said.push(share), { wall: 40000, most: 1 }); looked.push(`${plan.name} ${bad.id}: ${l[0]?.cures ? "cured" : "not"}`); if (!l[0]?.cures) continue;
        expect(l).toHaveLength(1); expect(l[0].key).not.toMatch(/shows|job|tint|sockets|melts|look/); expect(l[0].plan.tune[l[0].key]).toBe(l[0].to); expect(said.every((v, i) => v >= (said[i - 1] ?? 0))).toBe(true);
        const after = build(k, e, l[0].plan), now = study(e, after, s.id, () => {}, k).findings.find((f) => f.id === bad.id); expect(!now || now.ok).toBe(true); expect(await mend({ kernel: k, e }, l[0].plan, after, s.id, bad.id)).toEqual([]); return;
      }
    }
    throw new Error(`Nothing here has a fault a nearby change puts right, so this needs another example. ${looked.join(", ") || "No faults at all."}`);
  }, 600000);
});

describe("telling designs apart", () => {
  it("doesn't mind what order the settings come in, and minds everything else", () => {
    for (const r of MADE) { const x = r.plan; if (isChip(x)) { const y = decodeChip(encodeChip(x))!, back = { ...x, set: Object.fromEntries(Object.entries(x.set).reverse()) } as typeof x; expect(sameChip(x, back), r.id).toBe(true); expect(sameChip(y, decodeChip(encodeChip(back))!), r.id).toBe(true); expect(sameChip(x, { ...x, name: "Other" })).toBe(false); continue; }
      const y = sanitizePlan(x)!, back = { ...y, tune: Object.fromEntries(Object.entries(y.tune).reverse()), look: Object.fromEntries(Object.entries(y.look).reverse()) as typeof y.look }; expect(samePlan(y, back), r.id).toBe(true); expect(samePlan(y, decodePlan(encodePlan(back))!), r.id).toBe(true); expect(samePlan(y, { ...y, look: { ...y.look, color: "#123456" } })).toBe(false); expect(samePlan(y, { ...y, extras: [...y.extras, "gps"] })).toBe(false); const [k] = Object.keys(y.tune); if (k) expect(samePlan(y, { ...y, tune: { ...y.tune, [k]: "something else" } })).toBe(false); }
  });
});

describe("designs from a newer Bench", () => {
  it("keep everything they came with, open or shared, and are never turned into something else", () => {
    const raw = { ...planOf({ sort: "robot", way: "two wheels" }), way: "hoverboard", tune: { "anti.gravity": 3, lift: "field", quiet: true, bad: { a: 1 }, __proto__: 1 }, locked: ["lift", "nowhere"] }, p = sanitizePlan(raw)!; expect([p.way, p.tune, p.locked]).toEqual(["hoverboard", { "anti.gravity": 3, lift: "field", quiet: true }, ["lift"]]);
    const s = shelf(); store([machine(p, 1)], s); expect(load(s)[0].plan).toEqual(p); expect(knobs(p)).toEqual([]); expect(() => build(null as never, null as never, p)).toThrow(/doesn't know how to build "hoverboard"/);
  });
});

describe("a mixture", () => {
  const dough = (water = 325): Plan => mixPlan("bread dough for one loaf", cleanMix({ name: "Bread dough", ask: "bread dough for one loaf", thing: "bread dough", use: "eat", much: { n: 1 }, parts: [{ name: "dough", by: ["kneaded", "risen", "baked"], form: "loaf", in: [{ id: "i1", what: "bread flour", g: 500 }, { id: "i2", what: "water", g: water }, { id: "i3", what: "salt", g: 10 }, { id: "i4", what: "yeast", g: 7 }] }] })!);
  // This one has to come first: once the tables are here, they're here.
  it("keeps its settings when it's opened before what it's worked out from has loaded", async () => {
    const p: Plan = { ...dough(), tune: { n: 3 }, locked: ["n"] }, back = decodePlan(encodePlan(p))!; expect(knobs(back)).toEqual([]); expect(back.tune).toEqual({ n: 3 }); expect(back.locked).toEqual(["n"]); expect(samePlan(back, p)).toBe(true);
    await needMix(); expect(knobs(back).find((k) => k.key === "n")).toMatchObject({ now: 3, locked: true }); expect(decodePlan(encodePlan({ ...p, tune: { n: 3, nonsense: 4 } }))!.tune).toEqual({ n: 3 });
  });
  it("comes back from the list, a file and a link with everything that goes in it", () => {
    const p = dough(), s = shelf(); expect(known(p)).toBe(true); expect(store([{ ...machine(p), id: "m1" }], s)).toBe(true); expect(load(s)[0].plan!.mix).toEqual(p.mix); const back = decodePlan(encodePlan(p))!; expect(back.mix).toEqual(p.mix); expect(samePlan(p, back)).toBe(true);
  });
  it("is another one as soon as what goes in it changes", () => { expect(samePlan(dough(), dough(350))).toBe(false); expect(sameBuild(dough(), dough(350))).toBe(false); expect(sameBuild(dough(), dough())).toBe(true); });
  it("suggests something that can be said to it, or what to leave out of one that mustn't be made", () => { expect(mixHint(knobs(dough()))).toBe("Make 2, or use less yeast"); expect(mixHint([], "Bleach with vinegar gives off a gas that burns lungs.", ["bleach", "vinegar", "water"])).toBe("Leave out the vinegar"); });
  it("isn't opened with nothing in it, and brings in nothing that doesn't belong", () => { expect(known(sanitizePlan({ ...dough(), mix: { parts: [] } })!)).toBe(false); const odd = sanitizePlan({ ...dough(), mix: { ...dough().mix, evil: "<script>", parts: [{ name: "dough", evil: 1, in: [{ what: "flour", g: -5, evil: 2 }] }] } })!; expect(JSON.stringify(odd.mix)).not.toMatch(/evil|-5/); });
});

describe("what the box suggests", () => {
  it("is something a person would say, for every everyday thing", () => {
    const all = Object.keys(SORTS.thing.ways).map((way): [string, string] => [way, hintOf(knobs(planOf({ sort: "thing", way })), true)]), odd = all.filter(([, h]) => !/^Make (?:[^,]|,(?=\d))+, or (make|give|have) it [^,]+$/.test(h) || /\b(how many|kind|what|undefined|NaN)\b|\ba (?!uk|uni|us[ei]|eu)[aeiou]|\ba (stands|hangs|sits)\b|\bhow$|^Make 1,|^Make the how/i.test(h) || h.length > 96); expect(all.length).toBeGreaterThan(20); expect(odd).toEqual([]);
    expect(Object.fromEntries(all)).toMatchObject({ bottle: "Make it hold 1,000 ml, or give it double walls", bag: "Make it hold 20 l, or make it a messenger bag", origami: "Make the paper size 200 mm, or make it a paper boat that floats", meter: "Make it read how stale the air is, or make it blue", shade: "Make the shade width 500 mm, or make it one that stands on a table" });
    const rest = Object.entries(SORTS).flatMap(([sort, S]) => (sort === "thing" ? [] : Object.keys(S.ways).map((way) => `${way}: ${hintOf(knobs(planOf({ sort: sort as Plan["sort"], way })), false)}`))); expect(rest.filter((h) => !/: Make (?:[^,]|,(?=\d))+, or make it blue$/.test(h) || /\b(undefined|NaN)\b|Make the how/.test(h))).toEqual([]);
  });
});
