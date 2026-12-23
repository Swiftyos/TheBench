// The parts of refinement that don't need a model: applying edits, repairing slips, describing differences, revisions.
import { describe, expect, it } from "vitest";
import { STARTERS } from "../src/bench/design";
import { apply, compare, doubts, fresh, mend, plain } from "../src/bench/refine";
import { describeRule, history, logged, revision } from "../src/bench/spec";
import { BASES, CHAINS, damage, FRESH, HELD_OUT, TUNED, unsound } from "./benchRefine";

const [basil, dodger, stuffy, flag] = STARTERS.map((s) => s.spec);
const run = (ask: string, now: typeof basil, edits: any[]) => apply(now, mend(ask, now, edits), ask);
describe("changing a design", () => {
  it("changes only the rule it was told to", () => {
    const next = apply(basil, [{ edit: "change_rule", rule: 1, at: 40 }], "start watering at 40%");
    expect(damage(basil, next, ["r1"])).toEqual([]);
    expect(compare(basil, next)).toEqual([{ kind: "rule", was: describeRule(basil.rules[0]), now: describeRule(next.rules[0]) }]);
    expect(basil.rules[0].at).toBe(30);
  });
  it("survives nonsense from the model", () => {
    for (const edits of [[], [{}], [{ edit: "change_rule", rule: 99, at: 4 }], [{ edit: "remove_rule", rule: "x" }], [{ edit: "add_rule", if: "nope", do: "nope" }], [{ edit: "size", of: "???", to: NaN }], [{ edit: "colour", of: "case", to: "plaid" }]] as any[]) expect(unsound(run("hello", dodger, edits), dodger)).toEqual([]);
  });
  it("puts right the slips small models repeat", () => {
    expect(run("wave sooner, from two metres away", flag, [{ edit: "change_rule", rule: 1, at: 20, to: 90 }]).rules[0]).toMatchObject({ at: 200, to: 150 });
    expect(run("water it before it gets that dry, say 45", basil, [{ edit: "change_rule", rule: 1, to: 45 }]).rules[0]).toMatchObject({ at: 45, to: 3 });
    expect(run("wait until it's 15 cm away before it turns", dodger, [{ edit: "add_rule", if: "distance.cm", op: "below", at: 15, do: "wheels.turn", to: 50 }]).rules).toHaveLength(dodger.rules.length);
    expect(run("add a little light that's always on", BASES.bell, [{ edit: "add_rule", if: "button.pressed", op: "above", at: 0.5, do: "lamp.glow", to: 60 }]).rules.map((r) => r.if)).toEqual(["button.pressed", "always"]);
    expect(run("show the temperature instead", stuffy, [{ edit: "add_rule", if: "climate.temperature", op: "above", at: 0, do: "screen.alert", to: 1 }]).screen).toBe("climate.temperature");
    expect(run("make the light blue", BASES.lamp, [{ edit: "colour", of: "accent", to: "blue" }]).rules[0].do).toBe("lights.blue");
    expect(run("the box is too small, my wires don't fit", BASES.bell, [{ edit: "size", of: "walls", to: 3.5 }]).look).toMatchObject({ wall: 2.4, room: 15 });
    const both = run("add a red light when it rings, and keep it lit for ten seconds", BASES.bell, [{ edit: "change_rule", rule: 1, hold: 10 }, { edit: "add_rule", if: "button.pressed", op: "above", at: 0.5, do: "lights.red", to: 100, hold: 10 }]);
    expect(both.rules.map((r) => r.hold)).toEqual([2, 10]);
    expect(run("turn amber above 55, but keep red where it is", stuffy, [{ edit: "change_rule", rule: 2, at: 55, do: "lights.amber" }]).rules.map((r) => `${r.do} ${r.at}`)).toEqual(expect.arrayContaining(["lights.amber 55", "lights.red 65"]));
    const lit = run("turn amber above 55, but keep red where it is", stuffy, [{ edit: "add_rule", if: "climate.humidity", op: "above", at: 55, do: "lights.red", to: 100 }]);
    expect(lit.rules.map((r) => r.do)).toEqual(expect.arrayContaining(["lights.amber", "lights.red", "lights.green"]));
  });
  it("does the obvious ones without a model", () => {
    expect(plain("paint it pink", dodger)?.look.color).toBe("#ff9ec4");
    expect(plain("I'd like it to say THIRSTY on the front", basil)?.look.label).toBe("THIRSTY");
    expect(plain("write ZOOM on the front", dodger)?.name).toBe("Dodger");
    expect(plain("let me carry it around the house", BASES.bell)?.power).toBe("battery");
    expect(plain("call it Fresh Air", stuffy)?.name).toBe("Fresh Air");
    for (const ask of ["turn the light pink", "go red at 70 instead", "make it wave and call it Bob", "say hello when I walk in"]) expect(plain(ask, flag)).toBeNull();
  });
  it("notices an answer that misses the request", () => {
    expect(doubts("go red at 70", stuffy, stuffy).length).toBeGreaterThan(0);
    expect(doubts("go slower", dodger, apply(dodger, [{ edit: "change_rule", rule: 1, to: 90 }], "")).length).toBeGreaterThan(0);
    expect(doubts("go slower", dodger, apply(dodger, [{ edit: "change_rule", rule: 1, to: 30 }], ""))).toEqual([]);
  });
  it("reports trouble a change brings", () => {
    const blind = apply(dodger, [{ edit: "remove_part", part: "distance" }], "take the distance eye out");
    expect(fresh(dodger, blind).map((c) => c.title)).toContain("Drives blind");
    expect(fresh(dodger, dodger)).toEqual([]);
  });
  it("moves on a revision for each change that's kept", () => {
    const b = logged(basil, "Water it longer"), c = logged(b, "Red light");
    expect([basil, b, c].map(revision)).toEqual(["A", "B", "C"]);
    expect(history(c, "2030-01-01").map((h) => h.what)).toEqual(["First draft", "Water it longer", "Red light"]);
    expect(b.log![0].on).toMatch(/^\d{4}-\d\d-\d\d$/);
  });
});
it("grades fairly: every starting point is sound, and none already passes a request it's given", () => {
  for (const [n, s] of Object.entries(BASES)) expect([n, unsound(s)]).toEqual([n, []]);
  for (const a of [...TUNED, ...HELD_OUT, ...FRESH]) if (a.want) expect([a.ask, a.want(BASES[a.on])]).toEqual([a.ask, false]);
  for (const c of CHAINS) expect(c.want.some(([, w]) => !w(BASES[c.on]))).toBe(true);
});
