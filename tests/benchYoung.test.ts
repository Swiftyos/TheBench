// A child on something with a motor: it's made for how big they are, and it goes no faster than suits them.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { autofix, issuesOf } from "../src/bench/studio/autofix";
import { change } from "../src/bench/studio/change";
import { quick, strong } from "../src/bench/studio/checks";
import { decodePlan, encodePlan } from "../src/bench/studio/keep";
import { build, knobs, measures, turn, type Plan } from "../src/bench/studio/plan";
import { agesIn, fitTo, mostAt, rideOf, sizeAt, UNSAID } from "../src/bench/studio/young";
import { tools } from "./machineKit";

let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const ride = (way: string, ask: string): Plan => ({ v: 1, ask, name: "Test", blurb: "", sort: "ride", way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [], by: "" });
const made = (p: Plan) => {
  const b = build(k, e, p);
  return { b, checks: quick(p, b, measures(b)) };
};
const fitted = (p: Plan, ages: number[]) => fitTo(p, ages).reduce<Plan>((q, s) => turn(q, { [s.key]: s.to }), { ...p, brief: { ...p.brief, ages } });

describe("how old they are", () => {
  it.each<[string, number[]]>([
    ["a go-kart for my 9 year old", [9]],
    ["a go kart for my nine-year-old son", [9]],
    ["electric kart for my boys, 7 and 10 years old", [7, 10]],
    ["a scooter for my daughter, she's 12", [12]],
    ["an electric scooter, my son is 11 and weighs 40 kg", [11]],
    ["a kart for kids aged 6 to 9", [6, 9]],
    ["a go-kart for my 8yo", [8]],
    ["a kids go-kart", [UNSAID]],
    ["a go-kart for the grandkids", [UNSAID]],
    ["a go-kart for me, I'm 45 years old", []],
    ["a motor for my 9 year old bike", []],
    ["a go-kart that my son can push, he is 9 kg over", []],
    ["a go-kart 9 feet long", []],
    ["a go-kart for a big kid like me", []],
    ["a kart that does 30 km/h", []],
  ])("%s", (words, ages) => expect(agesIn(words)).toEqual(ages));
  it("gives sizes from the growth tables, and never less for somebody older", () => {
    expect(sizeAt(10)).toEqual({ mm: 1390, kg: 47 });
    for (let a = 7; a < 18; a++) expect(sizeAt(a).kg).toBeGreaterThanOrEqual(sizeAt(a - 1).kg);
    expect([5, 6, 9, 10, 13, 14, 15, 16].map(mostAt)).toEqual([0, 16, 16, 24, 24, 32, 32, null]);
  });
});

describe("what they ride", () => {
  it.each([6, 9, 10, 13, 15])(
    "a kart for a child of %i is slow enough, fits them and holds",
    (age) => {
      const p = fitted(ride("kart", `a go-kart for my ${age} year old`), [age]),
        { b, checks } = made(p);
      expect(rideOf(p)!.speed.now).toBe(mostAt(age));
      expect(checks.filter((c) => c.state === "stop").map((c) => c.says)).toEqual([]);
      expect(checks.map((c) => c.id)).toContain("young-watch");
      expect(
        strong(e, b)
          .filter((c) => c.state === "stop")
          .map((c) => c.says),
      ).toEqual([]);
    },
    60000,
  );
  it("is stopped when it's too fast for them, and the button slows it down", async () => {
    const p = ride("kart", "a go-kart for my 9 year old"),
      { b, checks } = made(p);
    expect(checks.find((c) => c.id === "young-fast")).toMatchObject({ state: "stop" });
    const r = await autofix({ k, e, plan: p, made: b }, { only: ["card|young-fast"] });
    expect(r.did.map((d) => d.fix.says)).toEqual(["Hold it to 16 km/h"]);
    expect(issuesOf({ k, e, plan: r.plan, made: r.made }).map((i) => i.id)).not.toContain("young-fast");
    // They set the speed themselves, so it's only offered.
    const own = turn({ ...p, locked: [rideOf(p)!.speed.key] }, { [rideOf(p)!.speed.key]: 30 }),
      s = await autofix({ k, e, plan: own, made: build(k, e, own) }, { only: ["card|young-fast"] });
    expect(s.did).toEqual([]);
    expect(s.left[0].near).toHaveLength(1);
    expect(s.left[0].near[0].less).toMatch(/top speed 16 km\/h, not 30/);
  }, 240000);
  it("isn't made at all for a child under six, or for one who can't reach", () => {
    expect(made(ride("kart", "a go-kart for my 4 year old")).checks.find((c) => c.id === "young")).toMatchObject({ state: "stop", open: true });
    expect(made(ride("bicycle", "an electric bike for my 6 year old")).checks.find((c) => c.id === "young-small")).toMatchObject({ state: "stop", open: true });
  });
  it("comes with the doctors' warning when it's a scooter", () => {
    for (const way of ["scooter", "skateboard"]) expect(made(ride(way, `an electric ${way} for my 12 year old`)).checks.find((c) => c.id === "young-watch")?.says).toMatch(/nobody under 16/);
    expect(made(ride("scooter", "an electric scooter to get to work")).checks.some((c) => c.id.startsWith("young"))).toBe(false);
  });
  it("goes as fast as somebody says in plain words, and says so when that's too fast", async () => {
    const hear = async (p: Plan, words: string) => {
      let end: { state: string; plan: Plan; ids: string[] } | undefined;
      for await (const x of change({ kernel: k, e, improve: false, mind: { name: "none", ask: async () => ({}) } } as never, p, words)) if (x.kind === "done") end = { state: x.state, plan: x.plan, ids: x.checks.filter((c) => c.state === "stop").map((c) => c.id) };
      return end;
    };
    const child = await hear(fitted(ride("kart", "a go-kart for my 9 year old"), [9]), "make it go 40 km/h");
    expect(child?.state).toBe("stop");
    expect(child?.ids).toEqual(["young-fast"]);
    expect(rideOf(child!.plan)!.speed.now).toBe(40);
    // Somebody grown up has it now.
    const grown = await hear(fitted(ride("kart", "a go-kart for my 9 year old"), [9]), "it's for me now, make it go 40 km/h");
    expect(grown?.plan.brief.ages).toEqual([]);
    expect(grown?.ids).not.toContain("young-fast");
  }, 400000);
  it("asks how old a son or a niece is, and fits it to them once it's told", async () => {
    const asked = (words: string) => made(ride("skateboard", words)).checks.find((c) => c.id === "young-ask");
    expect(asked("a skateboard for my son")?.name).toBe("How old is your son?");
    expect(asked("a skateboard for my nieces")?.name).toBe("How old are your nieces?");
    for (const words of ["a skateboard for my 25 year old son", "a skateboard for my grown-up daughter", "a skateboard for my 12 year old son", "a skateboard for me"]) expect(asked(words), words).toBeUndefined();
    const hear = async (words: string) => {
      for await (const x of change({ kernel: k, e, improve: false, mind: { name: "none", ask: async () => ({}) } } as never, ride("kart", "a go-kart for my son"), words)) if (x.kind === "done") return x;
    };
    for (const words of ["my son is 9", "he's 9"]) {
      const now = await hear(words);
      expect(now?.plan.brief.ages, words).toEqual([9]);
      expect(rideOf(now!.plan)!.speed.now).toBe(16);
      expect(now!.checks.map((c) => c.id)).not.toContain("young-ask");
    }
    const grown = await hear("he's 25");
    expect(grown?.plan.brief.ages).toEqual([]);
    expect(grown?.checks.map((c) => c.id)).not.toContain("young-ask");
  }, 400000);
  it("remembers who it's for in a link", () => {
    const p = fitted(ride("kart", "a go-kart"), [9]);
    const back = decodePlan(encodePlan(p));
    expect(back?.brief.ages).toEqual([9]);
    expect(knobs(p).length).toBeGreaterThan(0);
  });
});
