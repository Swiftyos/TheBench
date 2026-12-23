// Parts that one body can have and another can't: never offered as an idea, never left on in silence, and always with the reason.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Extra } from "../src/bench/machine/blocks/interview";
import type { Engine } from "../src/bench/sim/engine";
import { change } from "../src/bench/studio/change";
import { worst } from "../src/bench/studio/checks";
import { hasPart, whyNot, type Plan } from "../src/bench/studio/plan";
import { design, type Bench, type Event } from "../src/bench/studio/studio";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const plan = (sort: string, way: string, extras: Extra[] = []): Plan => ({ v: 1, ask: "a thing", name: "Thing", blurb: "", sort: sort as Plan["sort"], way, extras, works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "THING" }, log: [], brief: { musts: [], goals: [], loose: [] } });
/** Answers each kind of question the same way every time, and anything else not at all. */
const bench = (says: Record<string, Record<string, unknown>> = {}): Bench => ({ kernel: k, e, improve: false, mind: { name: "script", ask: async (q) => { const a = says[q.id]; if (!a) throw new Error(`no answer to ${q.id}`); return a; } } });
const through = async (run: AsyncGenerator<Event, Plan | null>): Promise<{ all: Event[]; plan: Plan | null }> => { const all: Event[] = []; for (;;) { const r = await run.next(); if (r.done) return { all, plan: r.value }; all.push(r.value); } };
const SLOW = 300000;

describe("parts a body can't have", () => {
  it.each([["robot", "two legs", "line", /millimetres off the floor/], ["robot", "six legs", "line", /wheels or tracks/], ["robot", "two legs", "tray", /slide off/], ["robot", "two legs", "solar", /tips it over/], ["robot", "air cushion", "tray", /fans/], ["robot", "balance", "arm", /third wheel/], ["robot", "two legs", "shelves", /no place for it/]] as [string, string, Extra, RegExp][])("%s on %s: no %s, and why", (sort, way, x, why) => expect(whyNot(e, plan(sort, way), x)?.why).toMatch(why));
  it("has nothing against what fits", () => { for (const [sort, way, x] of [["robot", "two wheels", "line"], ["robot", "tracks", "tray"], ["robot", "four legs", "tray"], ["robot", "two legs", "lights"], ["furniture", "cabinet", "doors"], ["aircraft", "drone", "camera"], ["device", "desk box", "screen"]] as [string, string, Extra][]) expect(whyNot(e, plan(sort, way), x), `${way}, ${x}`).toBeUndefined(); });
  it("goes on without it, says so, and never offers another", async () => {
    const { all, plan: p } = await through(design(bench({ extras: { because: "", pick: ["line", "solar", "speaker"] } }), "a droid that brings me drinks on a tray")); expect(p?.way).toBe("two legs"); expect(p!.extras).not.toContain("tray");
    expect(p!.log.find((l) => l.what === "Left off")).toMatchObject({ who: "bench", pick: "tray", because: expect.stringMatching(/slide off/) }); const done = all.findLast((x) => x.kind === "done"); expect(done && worst(done.checks)).not.toBe("stop");
    const ideas = all.flatMap((x) => (x.kind === "ideas" ? x.list.map((i) => i.id) : [])); expect(ideas).toEqual(["speaker"]);
  }, SLOW);
  it("turns one down when it's asked for later, and does the rest of what was asked", async () => {
    const dog = plan("robot", "two legs"), no = await through(change(bench(), dog, "add a tray")); expect(no.plan).toBeNull(); expect(no.all.at(-1)).toMatchObject({ kind: "refused", says: expect.stringMatching(/^Tray can't go on this one\. It rocks/) });
    const both = await through(change(bench(), dog, "add a tray and a speaker")); expect(hasPart(both.plan!, "speaker")).toBe(true); expect(hasPart(both.plan!, "tray")).toBe(false); expect(both.plan!.log.find((l) => l.what === "Left off")?.because).toMatch(/slide off/);
  }, SLOW);
});
