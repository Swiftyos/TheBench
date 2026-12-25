// The fix button for things that move, run hot or carry a current: each kind of cure on a real design, in the part itself and in what the builder gets.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { clashes, recorded } from "../src/bench/lab/clash";
import { type Adjust, cleanAdjust, wontWire } from "../src/bench/machine/adjust";
import { papersOf } from "../src/bench/machine/papers";
import type { Engine } from "../src/bench/sim/engine";
import { trial } from "../src/bench/studio/checks";
import { autofix, issuesOf } from "../src/bench/studio/autofix";
import { decodePlan, encodePlan, sameBuild, samePlan } from "../src/bench/studio/keep";
import type { Case, Issue, Mender } from "../src/bench/studio/menders/kinds";
import { heat, hottest } from "../src/bench/studio/menders/heat";
import { room, stands, steady } from "../src/bench/studio/menders/motion";
import { wiring } from "../src/bench/studio/menders/wiring";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";
import { study } from "../src/bench/studio/study";
import { jobs, planOf } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const thing = (way: string): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
/** A machine from the lists in tests/jobs, with some of its settings changed. */
const machine = (name: string, tune: Plan["tune"] = {}): Plan => {
  const [list, job] = name.split("/"),
    p = planOf(jobs(list).find((j) => j.name === job)!);
  return { ...p, tune: { ...p.tune, ...tune } };
};
const caseOf = (plan: Plan): Case => ({ k, e, plan, made: build(k, e, plan) });
const known = (id: string): Plan => {
  const lib: { id: string; name: string; works: string; prog: string }[] = JSON.parse(readFileSync(new URL("../src/bench/draw/things.json", import.meta.url), "utf8"));
  return knownPlan(lib.find((x) => x.id === id)!);
};
const device = (way: string, extras: string[], tune: Plan["tune"] = {}): Plan => planOf({ name: "Test", ask: "an electronic device", sort: "device", way, extras, tune } as never);
/** Everything the builder is given, as one text, and the drawing of one kind of part. */
const given = (b: Made) => {
  const p = papersOf(b as never, { kernel: k, engine: e, ask: "a test", date: "2026-12-24" }),
    of = (path: RegExp) =>
      p
        .files()
        .filter((f) => path.test(f.path))
        .map((f) => {
          const x: unknown = f.make();
          return typeof x === "string" ? x : new TextDecoder().decode(x as Uint8Array);
        })
        .join("\n");
  return {
    of,
    circuit: () =>
      p
        .circuit()
        .flatMap((d) => d.draw().words.map((w) => w.s))
        .join("\n"),
    drawing: (type: string) =>
      p
        .drawings()
        .find((d) => d.part === type)!
        .draw().svg,
  };
};
const steps = (b: Made) => b.m.steps.map((s) => `${s.title}. ${s.text}`).join("\n");
/** Presses the button with one mender behind it. The loop takes a cure only when the issue is gone and every check says there's nothing new, so what's left to look at is that it did, and that it lasts in a link. */
async function cured(was: Case, kind: RegExp, mender: Mender) {
  const r = await autofix(was, { menders: [mender] });
  expect(
    r.did.map((d) => d.issue.id),
    "the design has the issue to start with",
  ).toContainEqual(expect.stringMatching(kind));
  expect(r.left.filter((l) => kind.test(l.issue.id)).map((l) => [l.issue.says, l.why])).toEqual([]);
  expect(decodePlan(encodePlan(r.plan))?.adjust).toEqual(r.plan.adjust);
  return { r, now: { ...was, plan: r.plan, made: r.made } };
}
/** One issue, found by the one study that looks for it. */
const found = (c: Case, on: string, kind: RegExp): Issue | undefined =>
  study(c.e, c.made, on, () => {}, c.k)
    .findings.filter((f) => !f.ok && !f.advice && kind.test(f.id))
    .map((f) => ({ key: `${on}|${f.id}`, on, id: f.id, name: f.name, says: f.says, bad: 1, finding: f }))[0];

/** The first few of what a mender would try. It thinks of the next only when it's asked for it. */
function* first<T>(l: Iterable<T | null>, n: number): Generator<T> {
  for (const x of l) {
    if (x === null) continue;
    yield x;
    if (--n <= 0) return;
  }
}

describe("a circuit that asks too much", () => {
  it("gets a bigger fuse, bought and told about", async () => {
    const was = caseOf(machine("rob/hov-b")),
      { r, now } = await cured(was, /^fuse:/, wiring),
      amps = /(\d+) A/.exec(String(Object.values((r.plan.adjust![0] as Extract<Adjust, { do: "wire" }>).change)[0]))![1],
      name = `${amps} A fuse`;
    expect(now.made.m.comps.find((c) => c.kind === "F")!.value).toBe(`${amps} A`);
    expect(now.made.m.items.filter((i) => /^fuse/.test(i.type)).map((i) => i.name)).toEqual([`Blade fuse holder with ${name}`]);
    expect(now.made.m.wiring!.fuse).toBe(Number(amps));
    expect(now.made.kit!.why.find((w) => w.what === "Fuse")!.pick).toBe(`${amps} A`);
    expect(steps(now.made)).toContain(`Fit a ${name}`);
    const papers = given(now.made);
    expect(papers.circuit()).toContain(`${amps} A`);
    expect(papers.of(/\.(csv|html)$/)).toContain(name);
  }, 240000);
  it("gets a converter with a rating for a fan that can't bear the battery's volts", async () => {
    const was = caseOf(machine("rob/vac-b", { minutes: 1440 })),
      { now } = await cured(was, /^volts:/, wiring),
      bought = now.made.m.extras.filter((x) => !was.made.m.extras.some((y) => y.name === x.name));
    expect(bought.map((x) => x.name)).toEqual([expect.stringMatching(/^\d+ V \d+ A step-down converter/)]);
    expect(steps(now.made)).toMatch(/Add the \d+ V \d+ A step-down converter/);
    const added = now.made.m.comps.filter((x) => !was.made.m.comps.some((y) => y.ref === x.ref));
    expect(added.map((x) => x.kind)).toEqual(["REG"]);
    expect(given(now.made).circuit()).toContain(added[0].ref);
  }, 240000);
  it("never offers what nobody could buy", () => {
    const { m } = caseOf(machine("rob/hov-b")).made;
    expect(wontWire(m, { do: "set F1 20 A" })).toBeUndefined();
    // It doesn't say how many amps it carries, so nobody could tell which to buy.
    expect(wontWire(m, { do: "add REG 9 V step-down converter IN+=VSW IN-=GND OUT+=VSW_9V OUT-=GND" })).toMatch(/no .* on the shelf/);
    expect(wontWire(m, { do: "set F99 20 A" })).toBeTruthy();
  }, 60000);
});

describe("a joint that swings past the mark", () => {
  it("is held firmly enough, with less swing", () => {
    const was = caseOf(machine("arms/arm-x", { "arm.reach": 800 })),
      i = found(was, "steady", /^loop:/)!,
      r = [...first(steady.tries(i, was), 1)][0],
      now = caseOf(r.plan),
      set = r.plan.adjust!.filter((x) => x.do === "gains");
    expect(found(now, "steady", /^loop:/)).toBeUndefined();
    expect(set.length).toBeGreaterThan(0);
    for (const x of set) {
      const [a, b] = [was, now].map((c) => c.made.m.drives.find((d) => d.name === x.on)!);
      expect([b.kp, b.kd]).toEqual([x.kp, x.kd]);
      expect(b.kd).toBeGreaterThan(a.kd);
    }
    expect(steps(now.made)).toContain(`set its P to ${Math.round(set[0].kp)} N·m`);
  }, 240000);
});

describe("parts that run into each other", () => {
  it("get a notch, in the part, its drawing and the steps", async () => {
    const was = caseOf(known("cabinet")),
      { r, now } = await cured(was, /^(works|clash)/, room),
      cut = r.plan.adjust!.find((x) => x.do === "clear")!,
      n = now.made.m.items.findIndex((i) => i.type === cut.on);
    expect(now.made.bulk[n].volume).toBeLessThan(was.made.bulk[n].volume);
    expect(now.made.m.items[n].note).toMatch(/It has a notch, [\d.]+ × [\d.]+ × [\d.]+ mm/);
    expect(steps(now.made)).toMatch(/Cut a notch, .* The side 2 swings past there/);
    expect(given(now.made).drawing(cut.on)).not.toBe(given(was.made).drawing("door-stile"));
    // It still shuts and opens all the way: a lid that goes half-way isn't mended.
    expect(now.made.m.links.map((l) => [l.lo, l.hi])).toEqual(was.made.m.links.map((l) => [l.lo, l.hi]));
  }, 240000);
  it("move apart, on a longer spacer with longer bolts", async () => {
    const was = caseOf(thing("dronedock")),
      { r, now } = await cured(was, /^(works|clash)/, room),
      far = r.plan.adjust!.find((x) => x.do === "move")!,
      long = (c: Case, type: string) => {
        const b = c.made.bulk[c.made.m.items.findIndex((i) => i.type === type)];
        return Math.min(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]);
      };
    expect(far.grow).toBeTruthy();
    expect(long(now, far.grow!)).toBeGreaterThan(long(was, far.grow!));
    expect(steps(now.made)).toContain(`${Math.hypot(...far.by)} mm further forward`);
    expect(now.made.m.extras.map((x) => x.name)).toContainEqual(expect.stringMatching(/^M5 × \d+ mm bolt/));
    expect(given(now.made).of(/\.csv$/)).toMatch(/M5 × \d+ mm bolt/);
    expect(r.did[0].fix.looks).toBeTruthy();
  }, 240000);
});

describe("too hot inside, and falling over", () => {
  it("offers what would work when no box is big enough", () => {
    const c = caseOf(device("wall panel", ["screen", "ai", "computer", "speaker", "microphone", "camera", "lights", "clock"], { "screen.inch": 22 })),
      i = issuesOf(c, { run: false }).find((x) => heat.knows(x, c))!,
      tries = [...first(heat.tries(i, c), 1)];
    expect(tries.length).toBe(1);
    expect(hottest(c.made)).toBeGreaterThan(1);
    for (const t of tries) expect([t.less, hottest(build(k, e, t.plan)) < 1]).toEqual([expect.stringMatching(/\w/), true]);
  }, 240000);
  it("makes room for a fan, and says how to fit it", () => {
    const c = caseOf(machine("rob/duck-x")),
      now = c.made;
    expect(issuesOf(c, { run: false }).some((x) => heat.knows(x, c))).toBe(false);
    expect(study(e, now, "heat", () => {}, k).findings.filter((f) => !f.ok)).toEqual([]);
    expect(now.m.items.some((x) => /mm fan$/.test(x.name))).toBe(true);
    expect(steps(now)).toContain("Fit the fan");
  }, 240000);
  it("finds a size that stays on its feet", () => {
    const c = caseOf(machine("rob/duck-b")),
      check = trial(e, c.made).check,
      i: Issue = { key: "card|works", on: "card", id: "works", name: check.name, says: check.says, bad: 1, check };
    expect([check.state, stands.knows(i, c)]).toEqual(["stop", true]);
    const [r] = first(stands.tries(i, c), 1);
    expect(r.looks).toMatch(/mm/);
    expect(trial(e, build(k, e, r.plan)).check.state).toBe("ok");
  }, 240000);
});

describe("a cure that isn't one", () => {
  const wrong = (says: string, ...adjust: Adjust[]): Mender => ({
    id: "wrong",
    knows: () => true,
    *tries(_, c) {
      yield { key: "wrong", says, plan: { ...c.plan, adjust } };
    },
  });
  it("is refused when the issue stays, or when it brings another", async () => {
    const was = caseOf(known("cabinet")),
      hit = found(was, "room", /^clash-run/)!,
      [right] = first(room.tries(hit, was), 1),
      // A notch in a part that hits nothing changes nothing.
      idle: Mender = {
        ...wrong("Cut the door stile", { do: "clear", on: "door-stile-2", by: "door-stile", mm: 0.4 }),
        *tries(i, c) {
          yield* wrong("Cut the door stile", { do: "clear", on: "door-stile-2", by: "door-stile", mm: 0.4 }).tries(i, c);
          // The right notch, but moving the stile leaves it holding nothing.
          yield* wrong("Cut it, and move the door stile", ...right.plan.adjust!, { do: "move", on: ["door-stile-2"], by: [50, 0, 0] }).tries(i, c);
        },
      },
      r = await autofix(was, { only: [hit.key], menders: [idle] });
    expect([r.did.length, r.plan.adjust]).toEqual([0, undefined]);
    expect(r.left[0].why).toEqual(["Cut the door stile: it's still there", expect.stringMatching(/^Cut it, and move the door stile: then .*door stiles touch nothing/)]);
  }, 240000);
  it("never keeps a lid from shutting without asking", () => {
    const was = caseOf(known("bread-box")),
      i = found(was, "room", /^clash-m0/)!,
      stops = [...room.tries(i, was)].flatMap((t) => (t?.plan.adjust?.some((x) => x.do === "stop") ? [t] : []));
    // That would stop the hit too, but then it isn't a lid.
    for (const t of stops) expect(t.less, t.says).toMatch(/goes \d+° in all, not \d+°/);
  }, 240000);
});

describe("what's kept", () => {
  const good: Adjust[] = [
    { do: "gains", on: "hip-lean-l", kp: 25, kd: 1.8 },
    { do: "stop", on: "lid", lo: -0.7, hi: 1.4 },
    { do: "move", on: ["gps-rtk"], by: [45, 0, 0], grow: "mast-block", past: "lid-frame-a" },
    { do: "clear", on: "sleeve", by: "lid", mm: 0.4, span: [{ joint: "hip-lean-ar", lo: -0.2, hi: -0.1 }] },
    { do: "wire", change: { do: "set F1 20 A" } },
  ];
  it("comes back out of a link, and makes it another build", () => {
    const p: Plan = { ...thing("slotply"), adjust: good },
      back = decodePlan(encodePlan(p))!;
    expect(back.adjust).toEqual(good);
    expect([samePlan(p, back), samePlan(p, thing("slotply")), sameBuild(p, thing("slotply"))]).toEqual([true, false, false]);
  });
  it("takes nothing it doesn't know", () => {
    expect(
      cleanAdjust([{ do: "melt", on: "lid" }, { do: "clear", on: "<b>", by: "lid", mm: 1 }, { do: "clear", on: "lid", by: "base", mm: 900 }, { do: "stop", on: "lid", lo: 2, hi: 1 }, { do: "gains", on: "x", kp: -1, kd: 0 }, { do: "move", on: ["a"], by: [1, 2] }, { do: "wire", change: { do: "burn F1" } }, null, 7]),
    ).toBeUndefined();
  });
});

describe("checks that cried wolf", () => {
  it("a rocket slides off its pipe without touching it", () => {
    const { made } = caseOf(thing("airrocket"));
    expect(
      clashes(k, made, recorded(e, made))
        .filter((f) => !f.ok)
        .map((f) => f.says),
    ).toEqual([]);
  }, 120000);
  it("a machine lying in a heap isn't told that its parts are too close", () => {
    // It's down after 1.15 s, and the first two parts to touch do so at 1.40 s, on the floor.
    const { made } = caseOf(machine("rob/duck-b"));
    expect(trial(e, made, { starts: 1 }).check).toMatchObject({ state: "stop", says: expect.stringContaining("fell over") });
    expect(
      clashes(k, made, recorded(e, made))
        .filter((f) => !f.ok)
        .map((f) => f.says),
    ).toEqual([]);
  }, 120000);
  it("a hand on a crank has no motor to hum", () => {
    const { made } = caseOf(thing("mechanism"));
    expect(made.m.comps).toEqual([]);
    expect(made.m.drives.every((d) => d.open)).toBe(true);
  }, 120000);
  it("a lock's gears stay in mesh when a hand turns the knob or the bolt jams", () => {
    const { made } = caseOf(machine("house/lock"));
    expect(
      clashes(k, made, recorded(e, made, 40))
        .filter((f) => !f.ok)
        .map((f) => f.says),
    ).toEqual([]);
  }, 120000);
});
