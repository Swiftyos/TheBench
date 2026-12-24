// Asking for parts on something that flies: which words mean a camera, a computer that knows what it's looking at, lights, or no GPS, and saying so when there's no place for one.
import { describe, expect, it } from "vitest";
import { flown, heard, ruledOut, said } from "../src/bench/machine/blocks/interview";
import { kit } from "../src/bench/mcp/kit";
import { change } from "../src/bench/studio/change";
import { hasPart, knobs, partsFor, turn, withPart, type Plan } from "../src/bench/studio/plan";
import { design, wearable, type Event } from "../src/bench/studio/studio";

const silent = { name: "silent", ask: async () => ({}) }, plan = (way: string, extras: Plan["extras"] = []): Plan => ({ v: 1, ask: way, name: "Test", blurb: "", sort: "aircraft", way, extras, works: "", tune: {}, locked: [], look: { color: "#eee", accent: "#f60", label: "T" }, brief: { musts: [], goals: [], loose: [] }, log: [] });
const run = async (g: AsyncGenerator<Event, Plan | null>) => { let refused = ""; for (;;) { const r = await g.next(); if (r.done) return { plan: r.value, refused }; if (r.value.kind === "refused") refused = r.value.says; } };
const log = (p: Plan | null) => (p?.log ?? []).map((l) => `${l.who} | ${l.what} | ${l.pick} | ${l.because}`).join("\n");

describe("words about something that flies", () => {
  it.each(["a drone that recognises people", "a drone that recognizes my dog", "a plane that spots deer", "a drone that finds lost sheep", "a drone that looks for people in the water", "a drone that counts cars in a car park", "a drone that can identify birds", "a vtol that detects boats", "a drone to find my cat", "a drone that looks out for bears", "a plane for spotting horses", "a drone that can search for a missing person", "a drone that finds people by itself", "a drone that spots birds"])("needs a computer that knows what it sees: %s", (t) => { const x = flown(t, heard(t)); expect(x).toContain("ai"); expect(x).not.toContain("camera"); });
  it.each(["a drone that finds its way home", "a drone with a spot light", "a drone that holds its spot in the wind", "a drone that detects obstacles", "a small plane", "a drone for filming my bike rides", "a drone that watches my garden", "a glider that finds thermals", "a plane with lights so i can find it at night", "a drone that follows me", "a drone that takes photos of birds", "a small drone i can find easily", "a plane bright enough to spot it far away"])("doesn't: %s", (t) => expect(flown(t, heard(t))).not.toContain("ai"));
  it("keeps the camera as well when they ask to film", () => { const t = "a drone with a camera that recognises people"; expect(flown(t, heard(t)).sort()).toEqual(["ai", "camera"]); });
  it.each([["a jetpack i can wear", true], ["a jetpack that carries me", true], ["a full size jetpack", true], ["an iron man jetpack", true], ["a jetpack to fly me to work", true], ["make me a jetpack", false], ["i'd like a jetpack", false], ["a jetpack for my action figure", false], ["a jetpack for my teddy to wear", false], ["a mini jetpack for me", false], ["a model jetpack i can fly in the garden", false]])("a jetpack for a person or not: %s", (t, want) => expect(wearable(t)).toBe(want));
});

describe("what they don't want", () => {
  it.each([["a robot without a camera or lights", ["camera", "lights"]], ["a clock with no screen, buttons or speaker", ["screen", "buttons", "speaker"]], ["a rover without a camera but with lights", ["camera"]], ["a drone, no gps", ["gps"]]] as const)("%s", (t, gone) => { expect([...ruledOut(t)].sort()).toEqual([...gone].sort()); for (const x of gone) expect(heard(t)).not.toContain(x); });
  it("still hears what they do want", () => { expect(heard("a rover without a camera but with lights")).toContain("lights"); expect(heard("a robot with no camera and big lights")).toContain("lights"); });
});
describe("parts on something that flies", () => {
  it("knows what each kind has room for", () => { expect(partsFor(plan("drone")).sort()).toEqual(["ai", "camera", "gps", "lights"]); expect(partsFor(plan("helicopter"))).toEqual(["camera"]); expect(partsFor(plan("rocket"))).toEqual(["camera"]); expect(partsFor(plan("jet"))).toEqual([]); });
  it("keeps the list of parts and the settings saying the same thing", () => {
    const p = plan("drone"), now = (q: Plan, key: string) => knobs(q).find((k) => k.key === key)!.now; expect(hasPart(p, "gps")).toBe(true); expect(hasPart(p, "lights")).toBe(false);
    const lit = turn(p, { lights: true }); expect(lit.extras).toEqual(["lights"]); expect(now(lit, "lights")).toBe(true); const dark = withPart(lit, "lights", false); expect(dark.extras).toEqual([]); expect(now(dark, "lights")).toBe(false);
    const lost = withPart(p, "gps", false); expect(now(lost, "gps")).toBe(false); expect(now(withPart(lost, "gps", true), "gps")).toBe(true); expect(now(turn(lit, { prop: "7" }), "lights")).toBe(true);
  });
  it("fits what was asked for, and leaves out what wasn't wanted", async () => { const { k: kernel, e } = await kit(), ask = "a drone with lights that recognises people, without GPS", r = await run(design({ kernel, e, mind: silent }, ask)); expect(said(ask).way).toBe("drone"); expect(r.plan, r.refused).toBeTruthy(); /* An everyday drone has a camera on it. */ expect(r.plan!.extras.sort()).toEqual(["ai", "camera", "lights"]); expect(r.plan!.tune.gps).toBe(false); expect(log(r.plan)).toMatch(/you \| It must have \| .*lights/); expect(log(r.plan)).toMatch(/you \| GPS \| left out/); }, 240000);
  it.each([["a helicopter with lights", /lights/, /helicopter/], ["a jet with a camera", /sees people|camera/, /jet/]])("says when there's no place for it: %s", async (ask, what, kind) => { const { k: kernel, e } = await kit(), r = await run(design({ kernel, e, mind: silent }, ask)), off = r.plan!.log.find((l) => l.what === "Left off"); expect(off?.pick).toMatch(what); expect(off?.because).toMatch(kind); }, 240000);
  it("takes parts on and off afterwards", async () => {
    const { k: kernel, e } = await kit(), b = { kernel, e, mind: silent }, lit = await run(change(b, plan("drone"), "add lights")); expect(lit.plan?.extras, lit.refused).toContain("lights"); const no = await run(change(b, lit.plan!, "take the lights and the GPS off")); expect(no.plan?.extras, no.refused).not.toContain("lights"); expect(hasPart(no.plan!, "gps")).toBe(false);
    const two = await run(change(b, plan("drone", ["lights", "camera"]), "remove the lights and the camera")); expect(two.plan?.extras, two.refused).toEqual([]); const swap = await run(change(b, plan("drone", ["lights"]), "take the lights off and add a camera")); expect(swap.plan?.extras, swap.refused).toEqual(["camera"]);
    const heli = await run(change(b, plan("helicopter"), "add lights")); expect(heli.plan).toBeNull(); expect(heli.refused).toMatch(/can't fit lights to a radio-control helicopter/);
  }, 240000);
});
