// Asking for something new of a drone that's already there: a new job can need another kind of drone, and it has to say so.
import { beforeAll, describe, expect, it } from "vitest";
import { quick } from "../src/bench/studio/checks";
import { change } from "../src/bench/studio/change";
import { build, knobs, measures, type Plan } from "../src/bench/studio/plan";
import { made } from "./droneGoals";
import { tools } from "./machineKit";
let t: Awaited<ReturnType<typeof tools>>, plain: Plan; beforeAll(async () => { t = await tools(); plain = (await made(t, "a hobby drone")).p; }, 120000);
const ask = async (words: string) => { const g = change({ kernel: t.k, e: t.e, mind: { name: "silent", ask: async () => ({}) } } as never, plain, words); let r = await g.next(); while (!r.done) r = await g.next(); const p = r.value!; expect(p, words).toBeTruthy(); const b = build(t.k, t.e, p); return { p, b, set: Object.fromEntries(knobs(p).map((k) => [k.key, k.now])), stops: quick(p, b, measures(b)).filter((c) => c.state === "stop").map((c) => c.says), kind: p.log.slice(plain.log.length).filter((l) => l.what === "Kind of drone") }; };
describe("changing a drone", () => {
  it("starts with the usual four 5 inch propellers, not more small ones", () => { expect(Object.fromEntries(knobs(plain).map((k) => [k.key, k.now]))).toMatchObject({ frame: "flat-plate", prop: "5", rotors: "4" }); });
  it.each([["make it carry 10 kg", { frame: "big-arms", kit: "cargo-box", payload: 10000 }], ["make it spray 20 litres of weed killer", { frame: "big-arms", kit: "spray-tank", payload: 20000 }], ["put a thermal camera on it", { frame: "folding", eye: "cam-heat" }], ["make it fold", { frame: "folding" }], ["give it propeller guards", { frame: "guarded" }]] as const)("%s", async (words, want) => { const d = await ask(words); expect(d.set).toMatchObject(want); expect(d.stops).toEqual([]); expect(d.kind).toHaveLength(1); }, 120000);
  it("says why when a setting has nowhere else to go, and never asks the model to pick from nothing", async () => {
    const folds = (await made(t, "a folding camera drone for filming mountain biking")).p, sizes: number[] = [], said: string[] = []; expect(Object.fromEntries(knobs(folds).map((k) => [k.key, k.now]))).toMatchObject({ frame: "folding", rotors: "4" });
    const mind = { name: "script", ask: async (q: { id: string; schema: object }) => { const pick = (q.schema as { properties: { pick?: { enum?: string[] } } }).properties.pick?.enum; if (pick) sizes.push(pick.length); return { because: "", pick: q.id === "what" ? "rotors" : "" }; } };
    const g = change({ kernel: t.k, e: t.e, improve: false, mind } as never, folds, "give it six arms instead of four"); let r = await g.next(); while (!r.done) { if (r.value.kind === "refused") said.push(r.value.says); r = await g.next(); }
    expect(r.value).toBeNull(); expect(said).toEqual([expect.stringMatching(/^Propellers can only be four on this one\. With the frame ".+" it could also be six/)]); expect(sizes.length).toBeGreaterThan(0); expect(Math.min(...sizes)).toBeGreaterThan(0);
  }, 120000);
  it("leaves the kind alone when only the colour changes", async () => { const d = await ask("make it orange"); expect(d.set).toMatchObject({ frame: "flat-plate", prop: "5", rotors: "4" }); expect(d.kind).toEqual([]); }, 120000);
});
