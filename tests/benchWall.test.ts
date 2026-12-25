// The wall of things people make: finding one by what somebody calls it, and opening it as a design that can be saved, shared and changed.
import { describe, expect, it } from "vitest";
import things from "../src/bench/draw/things.json";
import { decodePlan, encodePlan, samePlan } from "../src/bench/studio/keep";
import type { KnownThing } from "../src/bench/studio/known";
import { knownPlan } from "../src/bench/studio/redraw";
import type { Listed } from "../src/bench/studio/work";
import { find } from "../src/bench/ui/find";

const all = things as KnownThing[], one = (id: string, name: string, also: string[] = [], works = "", kind = "gadgets"): Listed => ({ id, name, also, works, kind });
describe("finding one", () => {
  const few = [one("greeting-card", "Greeting card", ["birthday card"]), one("toy-car", "Toy car", ["racer"], "A little car that rolls.", "play"), one("birdhouse", "Birdhouse", ["nest box", "bird box"], "A home for small birds.", "animals"), one("wings", "Wings", ["bird wings"], "", "costumes"), one("desk-lamp", "Desk lamp", ["reading light"], "Lights up a desk.", "lights")], names = (q: string) => find(few, q).map((k) => k.name);
  it("shows everything when nothing's typed", () => expect(names("  ")).toHaveLength(few.length));
  it("puts a whole word before the beginning of one", () => expect(names("car")).toEqual(["Toy car", "Greeting card"]));
  it("puts its own name before its other names", () => expect(names("bird")).toEqual(["Birdhouse", "Wings"]));
  it("knows it by its other names, and in the plural", () => { expect(names("nest boxes")[0]).toBe("Birdhouse"); expect(names("Reading Lights")[0]).toBe("Desk lamp"); });
  it("leaves out the small words of a sentence", () => expect(names("I want to make a lamp for my desk")).toEqual(["Desk lamp"]));
  it("wants every word that matters", () => { expect(names("desk car")).toEqual([]); expect(names("submarine")).toEqual([]); });
  it("finds each of them by its own name before any other", () => { const wrong = all.filter((k) => find(all, k.name)[0].name !== k.name).map((k) => `${k.name}: ${find(all, k.name)[0].name}`); expect(wrong).toEqual([]); }, 60_000);
  it("finds each of them by all of its other names", () => { const wrong = all.flatMap((k) => k.also.filter((n) => !find(all, n).includes(k)).map((n) => `${k.name}: ${n}`)); expect(wrong).toEqual([]); }, 60_000);
});
describe("opening one", () => {
  it("makes a design that's the same after it has been saved or sent", () => { const wrong: string[] = []; for (const k of all) { try { const p = knownPlan(k), back = decodePlan(encodePlan(p)); if (!back || !samePlan(back, p)) wrong.push(`${k.id}: comes back different`); if (p.name !== k.name.slice(0, 40)) wrong.push(`${k.id}: is called ${p.name}`); } catch (x) { wrong.push(`${k.id}: ${x instanceof Error ? x.message : x}`); } } expect(wrong).toEqual([]); }, 120_000);
  it("says where it came from", () => { const p = knownPlan(all[0]); expect(p.log).toHaveLength(1); expect(p.log[0]).toMatchObject({ who: "you", what: "Started from", pick: all[0].name }); expect(p.blurb.length).toBeGreaterThan(10); });
});
