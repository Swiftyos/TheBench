// The toolbox other models use, with things that get worked out from their job: started from plain words, changed the same way, sent to somebody else, and never fiddled with by hand.
import { describe, expect, it } from "vitest";
import { kit } from "../src/bench/mcp/kit";
import { stale } from "../src/bench/core/kept";
import { isNo, type Made, type Way } from "../src/bench/core/types";
import type { Plan } from "../src/bench/studio/plan";
import { memory, toolbox } from "../src/bench/studio/tools";
import type { Said } from "../src/bench/tools/tool";
import { bars } from "./coreKit";

/** The stand-in bars, saying what they're cut from and with what. */
const sawn: Way = { ...bars, bid: (a, s, g) => { const l = bars.bid(a, s, g); return isNo(l) ? l : l.map((m): Made => ({ ...m, tools: [{ tool: "handsaw" }], pieces: m.pieces.map((p) => ({ ...p, stuff: "pine", blank: { way: "stick", w: 15, t: 15, long: 300, ends: [0, 0], holes: [] } })) })); } };
const shop = (store = memory(), ways = [sawn]) => ({ store, tools: toolbox(async () => ({ ...(await kit()), store, ways, site: "https://example.test/bench.html" })) }), mine = shop();
const call = (name: string, args: Record<string, unknown>, at = mine) => Promise.resolve(at.tools.find((t) => t.name === name)!.run(args, {})) as Promise<Said & { data: any }>, SLOW = 300000, kept = (id: string, at = mine) => at.store.read(id) as Plan;

describe("something with a job", () => {
  it("is worked out from plain words, for the tools somebody named", async () => {
    const r = await call("start_design", { words: "a trebuchet that throws 5 m", thing: "trebuchet", works: "A falling weight swings an arm.", how: "rigid", tools: ["hand tools", "a drill"], color: "blue" }); expect(r.failed, r.say).toBeFalsy(); expect(r.data).toMatchObject({ id: "trebuchet", finished: true }); expect(r.pieces?.[0].type).toBe("image"); expect(r.say).toMatch(/It did \d/);
    const p = kept("trebuchet"); expect(stale(p.core!)).toBe(false); expect(p.core!.shop.tools).toContain("drill"); expect(p.core!.shop.tools).toContain("handsaw"); expect(p.core!.shop.tools).not.toContain("printer");
  }, SLOW);
  it("says which tool it has never heard of", async () => { const r = await call("start_design", { words: "a trebuchet", tools: ["flux capacitor"] }); expect(r.failed).toBe(true); expect(r.say).toContain('no tool called "flux capacitor"'); });
  it("can be read, checked, looked at and run", async () => {
    const r = await call("read_design", { id: "trebuchet" }); expect(r.say).toContain("Trebuchet (id: trebuchet)"); expect(r.say).not.toMatch(/undefined|one-off/); const c = await call("check_design", { id: "trebuchet" }); expect(c.failed, c.say).toBeFalsy(); expect(c.data.finished).toBe(true); expect((await call("look_at_design", { id: "trebuchet" })).pieces?.[0].type).toBe("image");
    const go = await call("run_in_simulator", { id: "trebuchet", seconds: 5 }); expect(go.failed, go.say).toBeFalsy(); expect(go.data.log.length).toBeGreaterThan(0);
  }, SLOW);
  it("isn't turned by hand, and says what to send instead", async () => {
    const was = JSON.stringify(kept("trebuchet")); for (const a of [{ set: { height: 200 } }, { kind: "drone" }, { add: ["lights"] }, { must: [{ measure: "kg", is: "at most", value: 1 }] }]) { const r = await call("change_design", { id: "trebuchet", ...a }); expect(r.failed).toBe(true); expect(r.say).toContain('Send change_design "words" instead'); } expect(JSON.stringify(kept("trebuchet"))).toBe(was);
    for (const t of ["find_fixes", "improve_design"]) { const r = await call(t, { id: "trebuchet" }); expect(r.failed).toBeFalsy(); expect(r.say).toContain("worked out from what it has to do"); }
  }, SLOW);
  it("takes a colour without being worked out again, and a new job with it", async () => {
    const was = kept("trebuchet"), red = await call("change_design", { id: "trebuchet", words: "make it red" }); expect(red.failed, red.say).toBeFalsy(); expect(kept("trebuchet").core).toEqual(was.core); const far = await call("change_design", { id: "trebuchet", words: "make it throw 6 m" }); expect(far.failed, far.say).toBeFalsy(); expect(kept("trebuchet").core!.jobs[0].least).toBe(6); expect(far.data.finished, far.say).toBe(true); expect(kept("trebuchet").core!.shop.tools).toEqual(was.core!.shop.tools);
  }, SLOW);
  it("goes to somebody else as a link that only says what it's for, and is worked out again there", async () => {
    const link = (await call("share_design", { id: "trebuchet" })).data.link as string; expect(link.length).toBeLessThan(6000); const theirs = shop(), r = await call("open_shared", { link }, theirs); expect(r.failed, r.say).toBeFalsy(); expect(stale(kept("trebuchet", theirs).core!)).toBe(false); expect(kept("trebuchet", theirs).core!.out).toBe(kept("trebuchet").core!.out);
    /* And where nothing can make it, that's said instead of showing something that was never tried. */ const none: Way = { ...bars, can: () => ({ no: "Nothing here cuts wood." }) }, bare = shop(memory(), [none]), no = await call("open_shared", { link }, bare); expect(no.failed).toBe(true); expect(no.say).toContain("can't make the"); expect(bare.store.list()).toHaveLength(0);
  }, SLOW);
});
