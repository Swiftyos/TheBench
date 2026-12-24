// What gets asked and what doesn't. A small model changes a right answer as easily as a wrong one, so anything their words have settled isn't put to it.
import { describe, expect, it } from "vitest";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { knobs, workedOut, type Plan } from "../src/bench/studio/plan";
import { choices } from "../src/bench/studio/talk";
const box = (ask: string, extras: Extra[], way = "desk box"): Plan => ({ v: 1, ask, name: "", blurb: "", sort: "device", way, extras, works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [] }), open = (p: Plan) => choices(knobs(p), workedOut(p)).map((k) => k.key), now = (p: Plan, key: string) => knobs(p).find((k) => k.key === key)?.now;
describe("choices", () => {
  it("lays a block of keys flat and doesn't ask", () => { const p = box("a macro keyboard with 9 keys", ["keys"]); expect(now(p, "body.pose")).toBe("pad"); expect(open(p)).not.toContain("body.pose"); });
  it("knows what a thermometer shows", () => { const p = box("a desk thermometer with a screen", ["screen", "weather"]); expect(now(p, "body.job")).toBe("air"); expect(open(p)).not.toContain("body.job"); expect(open(p)).not.toContain("screen.shows"); });
  it("leaves a cyberdeck's screen as the computer it is", () => { const p = box("a cyberdeck", [], "folding case"); expect(now(p, "body.job")).toBe("term"); expect(open(p).filter((k) => /job|shows/.test(k))).toEqual([]); });
  it("doesn't ask what's on a screen that isn't there", () => { expect(open(box("a reaction buzzer for quiz night", ["speaker", "buttons"]))).not.toContain("body.job"); });
  it("still asks when nothing gave it away", () => { expect(open(box("a box with a screen that tells me about the trains", ["screen"])).some((k) => /job|shows/.test(k))).toBe(true); });
  it("still asks what colour a light is", () => { expect(open(box("a cat detector that flashes a light", ["lights", "motion"]))).toContain("lights.tint"); });
});
