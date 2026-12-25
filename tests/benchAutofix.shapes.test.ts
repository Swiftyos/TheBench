// The fix button on parts that don't go together: every kind of cure on a real design, that it's really in the part, and that whoever builds it is told what to drill, buy or measure.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { fits } from "../src/bench/lab/stack";
import { papersOf } from "../src/bench/machine/papers";
import { cleanReshape, type Reshape } from "../src/bench/machine/reshape";
import type { Engine } from "../src/bench/sim/engine";
import { autofix, issuesOf, MENDERS } from "../src/bench/studio/autofix";
import { decodePlan, encodePlan } from "../src/bench/studio/keep";
import { fillers } from "../src/bench/studio/menders/fillers";
import type { Case, Issue, Mender, Remedy } from "../src/bench/studio/menders/kinds";
import { build, knobs, type Plan, turn } from "../src/bench/studio/plan";
import { find } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const plain = (way: string): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
/** A ready-made thing, "scope" or "toycar@kind=train", or a machine from the lists, "house/door". */
const planFor = (name: string): Plan => {
  const [id, ...set] = name.split("@");
  if (id.includes("/")) return find(...(id.split("/") as [string, string]));
  return set.reduce((p, s) => {
    const [key, v] = s.split("="),
      knob = knobs(p).find((x) => x.key === key) as { max?: number } | undefined;
    return turn(p, { [key]: v === "max" ? knob!.max! : v });
  }, plain(id));
};
const caseOf = (plan: Plan): Case => ({ k, e, plan, made: build(k, e, plan) });
const steps = (c: Case) => c.made.m.steps.map((s) => `${s.title}: ${s.text}`).join("\n");
const buys = (c: Case) => c.made.m.extras.map((x) => x.name).join("\n");
/** How much stuff there is in every part of a kind, mm³. */
const stuff = (c: Case, type: string) => c.made.m.items.reduce((s, x, i) => (x.type === type || x.kin === type ? s + c.made.bulk[i].volume : s), 0);

/** Runs the button on one kind of issue, and checks what has to hold for every cure. */
async function cured(name: string, kind: RegExp) {
  const was = caseOf(planFor(name)),
    had = issuesOf(was),
    mine = had.filter((i) => kind.test(i.id));
  expect(
    mine.map((i) => i.id),
    "the design has the issue to begin with",
  ).not.toEqual([]);
  const r = await autofix(was, { only: mine.map((i) => i.key), wall: 200000 });
  expect(r.left.map((l) => `${l.issue.says} ${l.why.join(" | ")}`)).toEqual([]);
  // It's built again from the design alone, the way anybody who opens it would.
  const now = caseOf(decodePlan(encodePlan(r.plan))!),
    then = issuesOf(now);
  expect(now.plan.reshape, "a link keeps the change").toEqual(r.plan.reshape);
  expect(then.filter((i) => kind.test(i.id)).map((i) => i.says)).toEqual([]);
  expect(then.filter((i) => !had.some((h) => h.key === i.key)).map((i) => i.says)).toEqual([]);
  return { was, now, did: r.did.map((d) => d.fix.says), shapes: r.plan.reshape! };
}

describe("a bolt through solid wood", () => {
  it("gets a hole, and the drawing, the steps and the shopping list all say so", async () => {
    const { was, now, shapes } = await cured("trestle", /^fit-/),
      hole = shapes.find((x) => x.do === "hole") as Reshape & { do: "hole" };
    expect(hole.mm).toBe(11); // ISO 273 gives 11 for an M10, and wood allows 1 mm more than the bolt.
    expect(stuff(now, hole.on)).toBeLessThan(stuff(was, hole.on) - 1000);
    expect(steps(was)).not.toContain("11 mm");
    expect(steps(now)).toContain("11 mm");
    // A washer on a sloping leg needs a flat, and that needs a flat bit.
    expect(shapes.some((x) => x.do === "seat")).toBe(true);
    expect(steps(now)).toMatch(/a round flat \d+ mm across/);
    expect(buys(now)).toMatch(/Flat drill bit, \d+ mm/);
    const papers = papersOf(now.made, { kernel: k, engine: e }),
      sheet = papers.drawings().find((d) => d.id === `part-${hole.on}`)!;
    expect(sheet.draw().svg).toContain("⌀11");
    expect(papers.guide().md).toContain("11 mm");
    // What's left round the hole was worked out again, and it's strong enough.
    const left = now.made.m.finds!(now.made, e).filter((f) => f.id.startsWith("drilled"));
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((f) => f.ok)).toBe(true);
  }, 240000);

  it("goes in with its head sunk where something else is in the way", async () => {
    const { now, shapes } = await cured("animalhouse@kind=bee", /^fit-/);
    expect(shapes.some((x) => x.do === "flush" || x.do === "sink")).toBe(true);
    expect(steps(now)).toMatch(/a round recess \d+ mm across and \d+ mm deep/);
  }, 240000);

  it("has the holes drilled before the parts are joined", async () => {
    const { now } = await cured("swing@kind=hammock", /^fit-/),
      titles = now.made.m.steps.map((s) => s.title);
    expect(titles.indexOf("Make the holes and openings")).toBeGreaterThan(-1);
    expect(titles.indexOf("Make the holes and openings")).toBeLessThan(titles.indexOf("Bolt in the posts"));
  }, 240000);
});

describe("a gap no saw or laser can hold", () => {
  it("under a lid is taken up with tape", async () => {
    const { now } = await cured("scope", /^fit-lid/);
    expect(steps(now)).toMatch(/strip of cloth tape along the edge of the lid/i);
    expect(buys(now)).toContain("Cloth tape");
  }, 120000);

  it("round a bearing is filled, in every part it sits in", async () => {
    const { now } = await cured("desktoy", /^fit-bearing/);
    // The arms are plywood. Retaining compound sets only between metal faces, so it has to be epoxy.
    expect(buys(now)).toContain("Epoxy glue");
    expect(steps(now)).toMatch(/into the lower arm and upper arm.*epoxy/s);
  }, 120000);

  it("round a drawer is measured before the drawer is cut", async () => {
    const { now } = await cured("house/chest", /^fit-drawer/),
      titles = now.made.m.steps.map((s) => s.title);
    expect(titles).toContain("Measure before you cut the rest");
    expect(steps(now)).toMatch(/cut the drawer [\d.]+ mm narrower than the smallest of the three/);
  }, 120000);

  it("round a shaft is reamed, and a button gets a hole it goes through", async () => {
    const { was, now } = await cured("house/door", /^fit-/);
    expect(buys(now)).toMatch(/Hand reamer, 8 mm, H7/);
    expect(steps(now)).toMatch(/Then turn an 8 mm hand reamer through the clutch hub/);
    expect(stuff(now, "body-cover")).toBeLessThan(stuff(was, "body-cover"));
  }, 120000);
});

it("a loose joint is taken up with thin washers, enough of them and no more", () => {
  const was = caseOf(find("rob", "man-hob")),
    loose = (c: Case) => fits(c.made).filter((f) => !f.ok && /^fit-fork-round/.test(f.id)),
    // The whole robot's other checks take long, and only this one matters here.
    first = loose(was)[0],
    cure = [...fillers.tries({ key: first.id, id: first.id, name: first.name, says: first.says, on: "making", bad: 1, finding: first } as Issue, was)][0]!,
    now = caseOf(cure.plan),
    // The same robot with a tenth of a millimetre written in the steps.
    thin = { ...now, made: { ...now.made, m: { ...now.made.m, steps: now.made.m.steps.map((x) => ({ ...x, text: x.text.replace(/[\d.]+ mm of shim/g, "0.1 mm of shim") })) } } };
  expect(loose(was).length).toBeGreaterThan(1);
  expect(loose(now).map((f) => f.says)).toEqual([]);
  expect(loose(thin).length, "a tenth of a millimetre isn't enough").toBe(loose(was).length);
  expect(steps(now)).toMatch(/Put [\d.]+ mm of shim washers on the pivot screw of the thigh frame, on the side without the servo's horn/);
  expect(buys(now)).toMatch(/Shim washers for M3 screws/);
}, 120000);

describe("two things in one place", () => {
  it("a wheel gets a hollow to turn in", async () => {
    const { was, now, shapes } = await cured("toycar@kind=train", /^fit-/);
    for (const x of shapes) expect(stuff(now, x.on), x.on).toBeLessThan(stuff(was, x.on));
    expect(steps(now)).toMatch(/a round hollow \d+ mm across beside the wheel/);
  }, 120000);

  it("a screw moves out of another one's way, and stays the same screw", async () => {
    const { was, now, shapes } = await cured("benchhelper@high=max", /^(fit|same)-/),
      x = shapes.find((q) => q.do === "away")!,
      at = (c: Case) => c.made.m.items.filter((i) => i.type === x.on).map((i) => i.at.join());
    expect(at(now).length).toBe(at(was).length);
    expect(at(now)).not.toEqual(at(was));
  }, 120000);
});

it("a wall too thin to print gets thicker", async () => {
  const { was, now, shapes } = await cured("arms/beat-x", /^thin$/),
    x = shapes.find((q) => q.do === "thick")!;
  expect(stuff(now, x.on)).toBeGreaterThan(stuff(was, x.on));
}, 240000);

describe("a cure that's no cure", () => {
  const says = (key: string, plan: Plan): Remedy => ({ key, says: key, plan });
  const only = (l: (c: Case) => Remedy[]): Mender[] => [{ id: "test", knows: (i) => i.id.startsWith("fit-no-hole"), tries: (_, c) => l(c) }];
  const holes = (c: Case, mm: number): Plan => ({ ...c.plan, reshape: c.made.m.items.filter((x) => x.how === "saw").map((x): Reshape => ({ do: "hole", on: x.type, by: c.made.m.items.find((q) => /^bolt/.test(q.type))!.type, mm })) });

  it("is refused: a hole the bolt won't go through, and one that takes half the leg away", async () => {
    const was = caseOf(plain("trestle")),
      r = await autofix(was, { menders: only((c) => [says("too small", holes(c, 9)), says("too big", holes(c, 70))]), wall: 200000 });
    expect(r.did).toEqual([]);
    expect(r.plan.reshape).toBeUndefined();
    const why = r.left.flatMap((l) => l.why).join("\n");
    expect(why).toContain("too small: it's still there");
    expect(why).toMatch(/too big: then .*drilled: Its 70 mm holes leave \d+% of its strength/);
  }, 240000);

  it("is only offered when it gives something up", async () => {
    const was = caseOf(plain("trestle")),
      less = "it holds less",
      r = await autofix(was, { menders: MENDERS.map((m) => ({ ...m, tries: (i, c) => [...m.tries(i, c)].flatMap((x) => (x ? [{ ...x, less }] : [])) })), wall: 200000 });
    expect(r.did).toEqual([]);
    expect(r.left.flatMap((l) => l.near.map((n) => n.less))).toContain(less);
    expect(r.plan.reshape).toBeUndefined();
  }, 240000);
});

it("a link can carry every kind of change, and nothing made up", () => {
  const all: Reshape[] = [
    { do: "hole", on: "leg", by: "bolt-m10x90", mm: 11 },
    { do: "sink", on: "leg", by: "bolt-m10x90", mm: 12, head: true },
    { do: "flush", on: "leg", by: "bolt-m10x90", mm: 8 },
    { do: "clear", on: "log", by: "wheel", mm: 3 },
    { do: "seat", on: "leg", by: "bolt-m10x90", mm: 35 },
    { do: "match", on: "ring", by: "body", mm: 2.4 },
    { do: "gap", on: "cover", by: "button-12", mm: 0.2, way: "z" },
    { do: "room", on: "tray", by: "pack", mm: 0.4 },
    { do: "away", on: "wood-screw-5x60", by: "wood-screw-4x40", mm: 3 },
    { do: "hang", on: "link", by: "hanger" },
    { do: "thick", on: "hub", mm: 0.4, side: "out" },
    { do: "fill", on: "arm", by: "bearing-608", with: "compound" },
    { do: "fill", on: "hub", by: "motor", with: "ream", mm: 8 },
    { do: "fill", on: "limb", by: "servo", with: "shim", mm: 1.1 },
  ];
  expect(decodePlan(encodePlan({ ...plain("trestle"), reshape: all }))?.reshape).toEqual(all);
  expect(cleanReshape([{ do: "melt", on: "leg", by: "bolt", mm: 3 }, { do: "hole", on: "leg", by: "bolt", mm: 1e6 }, { do: "hole", on: "<b>", by: "bolt", mm: 5 }, "hole"])).toBeUndefined();
});
