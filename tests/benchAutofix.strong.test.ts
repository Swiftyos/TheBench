// The fix button, for what isn't strong enough, falls over, or isn't what was asked for. A cure counts only when it's in the parts, in what the builder is told to buy and cut, and in the link.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { insideOf } from "../src/bench/machine/inside";
import { papersOf } from "../src/bench/machine/papers";
import { crowded } from "../src/bench/lab/clash";
import { upOf } from "../src/bench/lab/strength";
import { cleanReshape } from "../src/bench/machine/reshape";
import { READY } from "../src/bench/ready";
import { dot, type Engine } from "../src/bench/sim/engine";
import library from "../src/bench/draw/things.json";
import { autofix, issuesOf, MENDERS } from "../src/bench/studio/autofix";
import { strong } from "../src/bench/studio/checks";
import { decodePlan, encodePlan } from "../src/bench/studio/keep";
import { round } from "../src/bench/studio/menders/asked";
import type { Case, Issue, Mender, Remedy } from "../src/bench/studio/menders/kinds";
import { prints } from "../src/bench/studio/menders/prints";
import { thicker } from "../src/bench/studio/menders/thicker";
import { build, knobs, measures, type Must, type Plan, turn } from "../src/bench/studio/plan";
import { printed } from "../src/bench/studio/prints";
import { knownPlan } from "../src/bench/studio/redraw";
import { SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";
import { find as machine } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
}, 60000);
const plan = (way: string, tune: Plan["tune"] = {}, o: Partial<Plan> = {}): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "", ...o });
const caseOf = (p: Plan): Case => ({ k, e, plan: p, made: build(k, e, p) });
const drawn = (id: string, tune: Plan["tune"]) => {
  const p = turn(knownPlan((library as unknown as (Parameters<typeof knownPlan>[0] & { id: string })[]).find((x) => x.id === id)!), tune);
  return { ...p, locked: Object.keys(tune) };
};
/** What the builder reads: the parts list, the shopping and the steps. */
const told = (c: Case) => {
  const p = papersOf(c.made, { kernel: k, engine: e, ask: c.plan.ask });
  return { lists: JSON.stringify(p.docs().registers), guide: p.guide().md };
};
const sameInLink = (p: Plan) => {
  const back = decodePlan(encodePlan(p))!;
  expect(back.tune).toEqual(p.tune);
  expect(back.prints).toEqual(p.prints);
  expect(back.brief.musts).toEqual(p.brief.musts);
  expect(build(k, e, back).kg).toBeCloseTo(build(k, e, p).kg, 6);
};
/** The first real suggestion, past the places where the search only stops for breath. */
function* take(l: Iterable<Remedy | null>, like = /./): Generator<Remedy> {
  for (const r of l)
    if (r && like.test(r.says)) {
      yield r;
      return;
    }
}
const wind = { wide: 4000, deep: 3600, tall: 1000 };

describe("a market stall the wind can lift", () => {
  it("is made a little smaller, in the parts, the cutting list and the link", async () => {
    const was = caseOf(plan("stall", wind)),
      lift = issuesOf(was).find((i) => i.id === "lift")!,
      r = await autofix(was, { only: [lift.key] });
    expect(r.left).toEqual([]);
    expect(r.did).toHaveLength(1);
    const then = caseOf(r.plan);
    expect(issuesOf(then).some((i) => i.key === lift.key)).toBe(false);
    // The least that's enough, not half the size.
    const wide = Number(knobs(r.plan).find((x) => x.key === "wide")!.now);
    expect(wide).toBeLessThan(4000);
    expect(wide).toBeGreaterThan(3500);
    expect(r.did[0].fix.says).toContain(`${wide.toLocaleString("en-GB")} mm, not 4,000 mm`);
    const [a, b] = [told(was), told(then)];
    expect(a.lists).toContain("× 4000 mm");
    expect(b.lists).not.toContain("× 4000 mm");
    expect(b.lists).toContain(`× ${wide} mm`);
    sameInLink(r.plan);
  }, 240000);
  it("stays as wide as they set it. Anything else is only offered, and each offer works", async () => {
    const was = caseOf(plan("stall", wind, { locked: Object.keys(wind) })),
      lift = issuesOf(was).find((i) => i.id === "lift")!,
      r = await autofix(was, { only: [lift.key] });
    expect(r.did).toEqual([]);
    expect(r.plan).toBe(was.plan);
    expect(r.left[0].near.length).toBeGreaterThan(0);
    for (const n of r.left[0].near) {
      expect(n.less).toMatch(/\d.*, not /);
      expect(issuesOf(caseOf(n.plan)).some((i) => i.key === lift.key)).toBe(false);
    }
  }, 240000);
});

describe("a number they gave that it misses", () => {
  const must = (m: Partial<Must>): Must => ({ id: "kg", label: "Weighs", op: "<=", value: 1, unit: "kg", words: "at most that", ...m });
  it("is met by turning what nobody asked for", async () => {
    const usual = caseOf(plan("rack")),
      kg = measures(usual.made).find((m) => m.id === "kg")!.value,
      was: Case = { ...usual, plan: { ...usual.plan, brief: { ...usual.plan.brief, musts: [must({ value: Number((kg * 0.85).toPrecision(2)) })] } } },
      r = await autofix(was, { only: ["card|ask-kg"] });
    expect(r.left).toEqual([]);
    expect(r.plan.brief.musts).toEqual(was.plan.brief.musts);
    expect(measures(caseOf(r.plan).made).find((m) => m.id === "kg")!.value).toBeLessThanOrEqual(was.plan.brief.musts[0].value * 1.001);
    sameInLink(r.plan);
  }, 240000);
  it("comes back as the nearest there is when nothing gets there", async () => {
    const usual = caseOf(plan("hook", { kg: 8 }, { locked: knobs(plan("hook")).map((x) => x.key) })),
      was: Case = { ...usual, plan: { ...usual.plan, brief: { ...usual.plan.brief, musts: [must({ value: 0.001 })] } } },
      r = await autofix(was, { only: ["card|ask-kg"] });
    expect(r.did).toEqual([]);
    const [near] = r.left[0].near;
    expect(near.says).toMatch(/^Weighs: .+, not 1 g/);
    expect(near.less).toMatch(/^weighs .+, not 1 g/);
    // It says a number the design really keeps to.
    const to = near.plan.brief.musts[0].value;
    expect(measures(caseOf(near.plan).made).find((m) => m.id === "kg")!.value).toBeLessThanOrEqual(to);
    sameInLink(near.plan);
  }, 240000);
  it("is met by making it for that much, when it's what it's made for", async () => {
    const usual = caseOf(plan("hook")),
      was: Case = { ...usual, plan: { ...usual.plan, brief: { ...usual.plan.brief, musts: [must({ id: "holds", label: "Carries", op: ">=", value: 10, words: "holds 10 kg" })] } } },
      r = await autofix(was, { only: ["card|ask-holds"] });
    expect(r.left).toEqual([]);
    expect(r.did[0].fix.less).toBeUndefined();
    // It isn't only a bigger number: there's more of it.
    expect(r.made.kg).toBeGreaterThan(usual.made.kg);
    expect(measures(r.made).find((m) => m.id === "holds")!.value).toBeGreaterThanOrEqual(10);
    sameInLink(r.plan);
  }, 240000);
  it("is rounded so that it's still kept", () => {
    expect(round(8.374, ">=")).toBeLessThanOrEqual(8.374);
    expect(round(8.374, ">=")).toBeGreaterThan(8.3);
    expect(round(8.374, "<=")).toBeGreaterThanOrEqual(8.374);
    expect(round(1234, "<=")).toBe(1240);
    expect(round(0, "<=")).toBe(0);
  });
});

describe("something drawn that falls over", () => {
  const small = { "s-width": 175, "s-tread": 95, "s-board": 9, "s-steps": 1 },
    stool = (locked: string[]) => {
      const was = caseOf({ ...drawn("step-stool", small), locked });
      return { was, tilt: issuesOf(was).find((x) => x.id === "stand-tilt")! };
    };
  it("is made to stand wider, and the cutting list says so", async () => {
    const { was, tilt } = stool(["s-width", "s-board", "s-steps"]),
      r = await autofix(was, { only: [tilt.key] });
    expect(r.left).toEqual([]);
    expect(r.did[0].fix.says).toMatch(/^Make the side \d+ mm deep, not 95 mm$/);
    const deep = /(\d+) mm deep/.exec(r.did[0].fix.says)![1],
      side = (c: Case) => /"part":"Side"[^}]*?"size":"([^"]*)"/.exec(told(c).lists)![1];
    expect(side(was)).toBe("431 × 95 × 9 mm");
    expect(side(caseOf(r.plan))).toBe(`431 × ${deep} × 9 mm`);
    for (const x of was.plan.locked) expect(r.plan.tune[x]).toBe(was.plan.tune[x]);
    sameInLink(r.plan);
  }, 240000);
  it("keeps the depth they set by hand, though the finding asks for another. That's only offered", () => {
    const { was, tilt } = stool(Object.keys(small));
    let asks = 0;
    for (const m of MENDERS.filter((x) => x.knows(tilt, was) && x.id !== "asked"))
      for (const x of m.tries(tilt, was)) {
        if (!x) continue;
        const kept = was.plan.locked.every((q) => x.plan.tune[q] === was.plan.tune[q]);
        if (!kept) asks++;
        expect(kept || !!x.less, `${m.id}: ${x.says}`).toBe(true);
        // A stool made of paper stands up just as well, and nothing here would know it can't be stood on.
        expect(x.says).not.toMatch(/paper|card|felt|cloth/);
      }
    expect(asks).toBeGreaterThan(0);
  }, 240000);
});

describe("pieces that nothing holds", () => {
  const idea = (o: Partial<Idea> & Pick<Idea, "thing" | "parts" | "W">): Plan => plan(SCRATCH, {}, { ask: `a ${o.thing}`, made: { name: o.thing, ask: `a ${o.thing}`, works: "", way: "stand", of: "wood", where: "floor", ...o } });
  const mend = async (p: Plan, menders = MENDERS) => {
    const was = caseOf(p),
      l = issuesOf(was).filter((i) => i.id.startsWith("hold-"));
    expect(l.length).toBeGreaterThan(0);
    const r = await autofix(was, { only: l.map((i) => i.key), menders });
    expect(r.left).toEqual([]);
    expect(issuesOf(caseOf(r.plan)).filter((i) => i.id.startsWith("hold-"))).toEqual([]);
    sameInLink(r.plan);
    expect(decodePlan(encodePlan(r.plan))!.made!.parts).toEqual(r.plan.made!.parts);
    return { was, r };
  };
  it("are stuck on, with the glue on the shopping list and in the steps", async () => {
    const { was, r } = await mend(
      idea({ thing: "coat stand", W: [300, 300, 1900], parts: [{ name: "base" }, { name: "post", on: "base", side: "top" }, { name: "hook", count: 6, on: "post", side: "all four sides" }] }),
      // Two of these hooks are screwed on, so the first cure is to screw them all on. This is the next one along.
      MENDERS.filter((m) => m.id !== "held"),
    );
    expect(r.did[0].fix.says).toBe("Stick the 6 hooks on with epoxy");
    expect(told(was).guide).not.toMatch(/Mix the epoxy/);
    const now = told(caseOf(r.plan));
    expect(now.guide).toMatch(/hooks?.{0,400}Mix the epoxy/s);
    expect(now.lists).toMatch(/epoxy/i);
  }, 240000);
  it("are moved up to what they should touch, or given something solid to stand on", async () => {
    const tray = await mend(idea({ thing: "bird feeder", way: "hanging", W: [250, 250, 300], where: "hung", bears: { kg: 1, says: "seed" }, parts: [{ name: "tray" }, { name: "roof", on: "post", side: "top" }, { name: "post", count: 4, on: "tray", side: "top" }, { name: "rope", on: "roof", side: "top" }] }));
    expect(tray.r.did[0].fix.says).toMatch(/^Move the tray [\d.]+ mm up/);
    expect(tray.r.did[0].fix.looks).toBeDefined();
    const plate = await mend(idea({ thing: "plant stand", of: "steel", W: [250, 250, 900], bears: { kg: 15, says: "a big pot" }, parts: [{ name: "foot ring" }, { name: "post", on: "foot ring", side: "top" }, { name: "plate", on: "post", side: "top" }] }));
    expect(plate.r.did[0].fix.says).toBe("Make the foot ring solid, not open in the middle");
    expect(plate.r.made.kg).toBeGreaterThan(plate.was.made.kg);
  }, 240000);
  it("aren't there in a lamp any more: the holder is a holder, and the shade sits on its carrier", () => {
    for (const stuff of ["paper", "cloth"] as const) {
      const c = caseOf(idea({ thing: "lamp", W: [350, 350, 1500], parts: [{ name: "base" }, { name: "stem", on: "base", side: "top" }, { name: "shade", on: "stem", side: "top", of: stuff }, { name: "bulb", on: "shade", side: "inside" }] }));
      expect(issuesOf(c, { run: false }).filter((i) => i.id.startsWith("hold-"))).toEqual([]);
    }
  }, 240000);
});

describe("a leg that's printed too thin", () => {
  it("gets more walls and more filling, on the sheet as well", () => {
    const p = READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan,
      was = caseOf(printed(p, "shin", 2, 0.15)),
      bad = strong(e, was.made).find((c) => c.group === "strength" && c.state !== "ok" && c.id.startsWith("strength-"))!,
      issue: Issue = { key: `card|${bad.id}`, on: "card", id: bad.id, name: bad.name, says: bad.says, bad: bad.over, finding: bad.finding, check: bad };
    expect(prints.knows(issue, was)).toBe(true);
    const [r] = take(prints.tries(issue, was)),
      then = caseOf(r.plan),
      shin = then.made.m.items.find((x) => /^shin/.test(x.type))!;
    expect(r.says).toMatch(/^Print the .+ with .*walls/);
    expect(strong(e, then.made).find((c) => c.id === bad.id)?.state).toBe("ok");
    expect(then.plan.tune).toEqual(was.plan.tune);
    expect(insideOf(shin).walls).toBeGreaterThan(2);
    expect(shin.note).toMatch(/walls/);
    expect(then.made.kg).toBeGreaterThan(was.made.kg);
    sameInLink(r.plan);
  }, 240000);
});

describe("a part that prints full and still isn't enough", () => {
  it("gets thicker all round, keeps its holes, and says so on its drawing", () => {
    const p = READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan,
      was = caseOf(printed(p, "shin", 2, 0.15)),
      bad = strong(e, was.made).find((c) => c.group === "strength" && c.state !== "ok" && c.id.startsWith("strength-"))!,
      issue: Issue = { key: `card|${bad.id}`, on: "card", id: bad.id, name: bad.name, says: bad.says, bad: bad.over, finding: bad.finding, check: bad };
    expect(thicker.knows(issue, was)).toBe(true);
    const [r] = take(thicker.tries(issue, was), /thicker/),
      then = caseOf(r.plan),
      find = (c: Case) => c.made.m.items.findIndex((x) => /^shin/.test(x.type)),
      size = (c: Case) => {
        const q = c.made.shapes[find(c)].flatMap((s) => [...s.positions]);
        return [0, 1, 2].map((a) => Math.max(...q.filter((_, n) => n % 3 === a)) - Math.min(...q.filter((_, n) => n % 3 === a)));
      };
    expect(r.says).toMatch(/thicker all round/);
    expect(r.plan.reshape?.[0]).toMatchObject({ do: "thicken" });
    // Wider than it was, and still clear of everything round it.
    expect(Math.max(...size(then).map((v, a) => v - size(was)[a]))).toBeGreaterThan(0.7);
    expect(crowded(k, then.made)).toEqual(crowded(k, was.made));
    expect(then.made.m.items[find(then)].note).toMatch(/mm thicker all round than it was first drawn/);
    expect(Object.values(told(then)).join()).toMatch(/thicker all round/);
    expect(decodePlan(encodePlan(r.plan))!.reshape).toEqual(r.plan.reshape);
  }, 240000);
});

describe("a robot on six legs", () => {
  it("hangs each leg from a block that takes a shove sideways", () => {
    // It carries a tray, so it's a heavy one. The blocks used to be 2.2 times too weak for that.
    const c = caseOf(machine("rob", "bug-tray")),
      l = strong(e, c.made).filter((x) => x.id.startsWith("strength-hip-block"));
    expect(l.length).toBeGreaterThan(1);
    for (const x of l) expect(x.finding!.margin, x.says).toBeGreaterThan(1);
    expect(crowded(k, c.made)).toEqual([]);
  }, 240000);
  it("can have a part laid another way on the printer, and its sheet, its file and its link all know", () => {
    const p = machine("kit", "bug"),
      was = caseOf(p),
      then = caseOf({ ...p, reshape: [{ do: "lay", on: "hip-block", lay: "front" }] }),
      up = (c: Case) => {
        const n = c.made.m.items.findIndex((x) => x.type === "hip-block");
        return upOf(e, c.made.m.items[n], c.made.shapes[n][0]);
      };
    expect(then.made.m.items.find((x) => x.type === "hip-block")!.note).toMatch(/Print it on its front, so the pull runs along its layers/);
    expect(dot(up(then), up(was))).toBeLessThan(0.5);
    expect(Object.values(told(then)).join()).toMatch(/on its front/);
    expect(decodePlan(encodePlan(then.plan))!.reshape).toEqual(then.plan.reshape);
    expect(cleanReshape([{ do: "lay", on: "hip-block", lay: "sideways" }])).toBeUndefined();
  }, 240000);
});

describe("a cure that isn't one", () => {
  const says = (what: string, to: (p: Plan) => Plan): Mender => ({ id: what, knows: () => true, tries: (_, c) => [{ key: what, says: what, plan: to(c.plan) }] });
  it("is refused when the issue is still there, and when something else goes wrong", async () => {
    const was = caseOf(plan("stall", wind, { brief: { musts: [{ id: "wide", label: "Width", op: ">=", value: 3990, unit: "mm", words: "4 m wide" }], goals: [], loose: [] } })),
      key = issuesOf(was).find((i) => i.id === "lift")!.key,
      r = await autofix(was, { only: [key], menders: [says("Paint it", (p) => ({ ...p, name: "Painted" })), says("Make it tiny", (p) => turn(p, { wide: 1000 }))] });
    expect(r.did).toEqual([]);
    expect(r.plan).toBe(was.plan);
    expect(r.left[0].why.join("\n")).toMatch(/Paint it: it's still there/);
    expect(r.left[0].why.join("\n")).toMatch(/Make it tiny: then You said "4 m wide"/);
  }, 240000);
});
