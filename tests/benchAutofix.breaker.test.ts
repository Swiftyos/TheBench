// The fix button, caught out: each kind of thing it once did wrong without saying so.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { wireAmps } from "../src/bench/lab/board/common";
import type { Engine } from "../src/bench/sim/engine";
import { autofix, issuesOf, outLoud } from "../src/bench/studio/autofix";
import { wired } from "../src/bench/studio/checks";
import type { Case, Issue, Mender, Remedy } from "../src/bench/studio/menders/kinds";
import { stop } from "../src/bench/studio/menders/motion";
import { isGiven } from "../src/bench/studio/menders/settings";
import { patience } from "../src/bench/studio/menders/tries";
import { wiring } from "../src/bench/studio/menders/wiring";
import { build, type Plan, turn } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";
import { jobs, planOf } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const thing = (way: string, tune: Plan["tune"] = {}): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "thing", way, extras: [], works: "", tune, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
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
/** The first thing a mender would try. */
const first = (l: Iterable<Remedy | null>): Remedy | undefined => {
  for (const x of l) if (x) return x;
  return undefined;
};
/** A mender with one idea, whatever's wrong. */
const only = (r: (c: Case) => Partial<Remedy>): Mender => ({
  id: "only",
  knows: () => true,
  *tries(_, c) {
    yield { key: "only", says: "Do it", plan: c.plan, ...r(c) };
  },
});
/** The game board has to go through a door: 320 mm wide at most, and it's 423. */
const board = (tune: Plan["tune"] = {}, locked: string[] = []): Plan => ({ ...thing("game", tune), locked, brief: { musts: [{ id: "wide", label: "Width", op: "<=", value: 320, unit: "mm", words: "320 mm" }], goals: [], loose: [] } });

describe("nothing is changed without saying so", () => {
  it("says what looks different, whoever forgot to", async () => {
    const was = caseOf(board()),
      r = await autofix(was, { menders: [only((c) => ({ plan: turn(c.plan, { size: 295 }) }))] });
    expect(r.did.map((d) => d.fix.looks)).toEqual([expect.stringMatching(/mm long, not 400 mm/)]);
    expect(outLoud(r.did[0].fix)).toMatch(/^Do it, which changes how it looks: .*not 400 mm/);
    // And it's left alone where it has to go on looking the same.
    const same = await autofix(was, { same: true, menders: [only((c) => ({ plan: turn(c.plan, { size: 295 }) }))] });
    expect([same.did.length, same.plan]).toEqual([0, was.plan]);
  }, 240000);
  it("never turns a setting somebody locked, only offers to", async () => {
    const r = await autofix(caseOf(board({ size: 400 }, ["size"])), { menders: [only((c) => ({ plan: turn(c.plan, { size: 295 }) }))] });
    expect(r.did).toEqual([]);
    expect(r.left[0].near.map((n) => n.less)).toEqual([expect.stringMatching(/size 295 mm, not 400 mm/)]);
  }, 240000);
});

describe("what a fix turned on the way", () => {
  it("is said, with what it costs, and isn't locked as if they'd set it", async () => {
    // The leg can only get deeper if the whole bench does.
    const was = caseOf(turn(known("bench"), { "s-length": 3000, "s-depth": 100, "s-leg": 81 })),
      r = await autofix(was);
    expect(r.did.map((d) => outLoud(d.fix))).toEqual([expect.stringMatching(/^Make the leg 1\d\d mm deep, not 60 mm, with the seat depth 1\d\d mm, not 100 mm\. Its parts cost \$\d+, not \$\d+/)]);
    expect(r.plan.locked).toEqual([]);
  }, 240000);
  it("says it's heavier, though not by enough to ask first", async () => {
    const plan: Plan = { ...known("bench"), brief: { musts: [{ id: "wide", label: "Width", op: ">=", value: 1400, unit: "mm", words: "1.4 m" }], goals: [], loose: [] } },
      r = await autofix(caseOf(turn(plan, { "s-length": 1200 })), { only: ["card|ask-wide"], menders: [only((c) => ({ plan: turn(c.plan, { "s-length": 1500 }) }))] });
    expect(r.did.map((d) => outLoud(d.fix))).toEqual([expect.stringMatching(/\. It weighs [\d.]+ kg, not [\d.]+ kg$/)]);
  }, 240000);
  it("isn't hidden by electronics that are still to come: a radio that falls over still falls over", () => {
    const l = issuesOf(caseOf(known("portable-radio")));
    expect(l.map((i) => i.key)).toContain("card|works");
  }, 240000);
});

describe("a bigger fuse", () => {
  it("never lets through more than the wire behind it can carry", () => {
    // Every wheeled machine that runs all day has a big battery, and some want a bigger fuse for it.
    let n = 0;
    for (const name of ["rob/hov-b", "rob/vac-b"])
      for (const awg of [16, 20]) {
        const c = caseOf(machine(name)),
          { m } = c.made;
        if (!m.wiring) continue;
        m.wiring.awg = awg;
        for (const x of m.extras) x.name = x.name.replace(/wire, \d+ gauge/, `wire, ${awg} gauge`);
        for (const x of wired(c.made).filter((q) => q.id.startsWith("fuse:") && q.state !== "ok")) {
          const i: Issue = { key: x.id, on: "card", id: x.id, name: x.name, says: x.says, bad: 1, check: x, finding: x.finding },
            r = first(wiring.tries(i, c))!,
            change = r.plan.adjust!.flatMap((a) => (a.do === "wire" ? [a.change] : []))[0],
            amps = Number(/F\d+ ([\d.]+) A/.exec(String(change.do))![1]);
          n++;
          expect(wireAmps(Number(change.awg ?? awg)), `${name}, ${awg} gauge`).toBeGreaterThanOrEqual(amps);
          if (change.awg) expect(r.says).toContain(`${change.awg} gauge wire`);
        }
      }
    expect(n).toBeGreaterThan(1);
  }, 240000);
});

describe("a cure that only looks like one", () => {
  it("is put through its job even while a number is still missed", async () => {
    // Taller and shifted sideways, it meets the pipe it stands on. As long as it's also too short, nothing else would have said so.
    const p: Plan = {
      ...thing("airrocket"),
      brief: {
        musts: [
          { id: "tall", label: "Height", op: ">=", value: 510, unit: "mm", words: "510 mm" },
          { id: "long", label: "Length", op: ">=", value: 1500, unit: "mm", words: "1500 mm" },
        ],
        goals: [],
        loose: [],
      },
    };
    const r = await autofix(caseOf(p), {
      only: ["card|ask-tall"],
      menders: [
        only((c) => ({
          plan: { ...turn(c.plan, { high: 26 }), adjust: [{ do: "move", on: ["tube", "band", "fin", "cap", "foam-ball-40"], by: [2, 0, 0] }] },
          looks: "it's taller",
        })),
      ],
    });
    expect(r.did).toEqual([]);
    expect(r.left[0].why).toEqual([expect.stringMatching(/in the simulator: .*ran into each other/)]);
  }, 240000);
  it("never needs a board that no shop sells", async () => {
    const was = caseOf(known("camp-kitchen-box")),
      go = (t: number) => autofix(was, { only: ["room|clash-still"], menders: [only((c) => ({ plan: turn(c.plan, { "s-ply": t }) }))] }),
      r = await go(11);
    expect(r.did).toEqual([]);
    expect(r.left[0].why).toEqual([expect.stringMatching(/no birch plywood 11 mm thick to buy/)]);
  }, 240000);
});

describe("an offer that's worth nothing", () => {
  it("isn't made: a lid that opens one degree doesn't open", () => {
    const m = { links: [{ name: "base" }, { name: "lid", joint: "hinge", lo: 0, hi: 1.05 }], items: [] },
      issue = (hi: number) => ({ key: "room|clash-lid", on: "room", id: "clash-lid", name: "Room for the lid to move", says: "", bad: 1, finding: { room: [{ joint: "lid", lo: 0, hi }] } }),
      goes = (hi: number) => [...stop(issue(hi) as never, { made: { m }, plan: thing("box") } as never, [null, [0, 1.05]])];
    expect(goes(0.02)).toEqual([]);
    expect(goes(0.8)).toMatchObject([{ less: "the lid goes 46° in all, not 60°" }]);
  });
  it("isn't made by changing who or what it's for", () => {
    const k = (name: string, says: string) => ({ key: "case.x", id: "x", name, says, unit: "mm", min: 0, max: 100, step: 1, now: 50, locked: false }) as never;
    for (const [name, says] of [
      ["Size of things", "longest side of what it carries"],
      ["Wearer's height", "sets the size of the frame, belt and straps"],
      ["Driver's height", "sets the length, the seat and the pedals"],
      ["Print height", "tallest thing it can print"],
      ["Tank edge", "how thick the glass or its rim is where it clips on"],
    ])
      expect(isGiven(k(name, says), new Set()), name).toBe(true);
    for (const [name, says] of [
      ["Belt width", "side to side"],
      ["Wheel size", "across the wheel"],
      ["Pole", "height of its top"],
    ])
      expect(isGiven(k(name, says), new Set()), name).toBe(false);
  });
});

describe("how long the button takes", () => {
  it("is never minutes, however slow each search is", async () => {
    const slow = {
        ...only(() => ({})),
        *tries() {
          const late = patience(60000, 1000);
          while (!late()) {
            const t = Date.now();
            while (Date.now() - t < 50);
            yield null;
          }
        },
      } as unknown as Mender,
      t0 = Date.now(),
      p: Plan = { ...thing("box"), brief: { musts: [{ id: "tall", label: "Height", op: ">=", value: 5000, unit: "mm", words: "5 m" }], goals: [], loose: [] } },
      r = await autofix(caseOf(p), { only: ["card|ask-tall"], menders: [slow], wall: 2000 });
    expect(Date.now() - t0).toBeLessThan(12000);
    expect(r.did).toEqual([]);
    expect(r.left[0].why).toContain("There was no time left to look any further");
  }, 60000);
});
