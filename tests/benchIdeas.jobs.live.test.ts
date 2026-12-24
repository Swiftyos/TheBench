// Plain words to jobs, with a real model, on real machines, and then the simulator does them. Needs a model server: BENCH_URL=http://127.0.0.1:9942/v1 OUT=<file> pnpm exec vitest run tests/benchIdeas.jobs.live.test.ts
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { extractJson } from "../src/bench/design";
import type { Task } from "../src/bench/machine/play";
import { Sim } from "../src/bench/machine/play";
import { jobs } from "../src/bench/studio/change";
import { trial } from "../src/bench/studio/checks";
import { build, type Plan } from "../src/bench/studio/plan";
import { LocalModelClient } from "../src/lib/localModel";
import { tools } from "./machineKit";

const env = process.env, plan = (sort: string, way: string, extras: string[], ask: string): Plan => ({ v: 1, ask, name: "Rob", blurb: "", sort, way, extras, works: "", tune: {}, locked: [], look: { color: "#ece5cf", accent: "#ff501d", label: "ROB" }, brief: { musts: [], goals: [], loose: [] }, log: [] }) as unknown as Plan;
/** Words, and the jobs a fair person would accept: any one of these. "none" is an honest "I can't". */
const SETS: [string, Plan, [string, string[]][]][] = [
  ["a robot with a hand", plan("robot", "two wheels", ["grip", "camera"], "a robot that tidies up toys"), [["fetch the ball and bring it here", ["pick ball, place *", "pick ball, goto *"]], ["follow me", ["none"]], ["can you tidy that ball away onto the table", ["pick ball, place table"]], ["go and see what's behind the sofa", ["goto sofa"]], ["make yourself useful", ["patrol", "*"]]]],
  ["a robot vacuum", plan("robot", "two wheels", ["brush", "bump"], "a robot vacuum cleaner"), [["clean the kitchen", ["clean"]], ["there's crumbs all over the floor", ["clean"]], ["go home", ["goto *", "home", "dock"]], ["stay by the door", ["goto door"]]]],
  ["a robot arm with no hand", plan("arm", "jointed arm", [], "a robot arm that waves"), [["put the red block on the blue one", ["none"]], ["wave at the camera", ["wave"]]]],
  ["a robot arm", plan("arm", "jointed arm", ["grip"], "a robot arm with a gripper"), [["put the red block on the blue one", ["pick red*, place blue*"]], ["pile them all up", ["stack"]], ["pass me the blue one", ["pick blue*", "pick blue*, place *", "pick blue*, give"]], ["draw me a star", ["draw 5", "draw"]]]],
  ["a robot dog", plan("robot", "four legs", [], "a robot dog"), [["go and lie down by the sofa", ["goto sofa", "goto sofa, *"]], ["walk to the table and then to the door", ["goto table, goto door", "goto *table*, goto door"]], ["guard the house", ["patrol"]], ["do a little dance", ["*", "none"]]]],
  ["a drone", plan("aircraft", "drone", ["camera"], "a drone with a camera"), [["take off, have a fly round the trees and come back", ["takeoff, circle tree*, home", "circle tree*, home", "takeoff, goto tree*, home", "takeoff, circle tree*, home, land"]], ["go up to 20 metres", ["climb 20", "takeoff, climb 20"]], ["bring it down, it's getting windy", ["land", "home", "home, land"]]]],
  ["curtains", plan("fitting", "curtain rail", [], "automatic curtains"), [["it's getting dark", ["close"]], ["let some light in", ["open"]]]],
  ["a cat feeder", plan("handler", "dropper", ["clock"], "an automatic cat feeder"), [["the cat's hungry", ["*"]], ["give him his dinner", ["*"]]]],
];
const fits = (got: string, want: string) => new RegExp(`^${want.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`).test(got);
it.skipIf(!env.BENCH_URL)("plain words to jobs, with a real model", async () => {
  const base = env.BENCH_URL!, model = (await (await fetch(base + "/models")).json()).data[0].id, c = new LocalModelClient(); await c.load("api", false, {}, { baseUrl: base, model, disableThinking: true }); const { k, e } = await tools(), out: string[] = []; let right = 0, all = 0, asked = 0;
  const mind = { name: model, ask: async (q: { messages: unknown; schema: object }) => { asked++; return extractJson(await c.stream("generate", q.messages as never, { maxNewTokens: 200, schema: q.schema })) as Record<string, unknown>; } };
  /* HELD is a file of other people's ways of saying things, kept back until the rules are written: {"a robot dog": [["words", ["jobs"]]]}. */ const held = env.HELD ? (JSON.parse(readFileSync(env.HELD, "utf8")) as Record<string, [string, string[]][]>) : null;
  for (const [name, p, own] of SETS) { const list = held ? held[name] ?? [] : own; if (!list.length || (env.ONLY && !new RegExp(env.ONLY, "i").test(name))) continue; const b = build(k, e, p), s = new Sim(e, b), place = s.place; s.free(); out.push(`\n## ${name}: ${b.m.play.skills.map((x) => x.id).join(", ")}`);
    for (const [words, want] of list) { const t0 = Date.now(), before = asked, got: Task[] = await jobs({ mind } as never, words, "Rob", b.m.play, place), said = got.map((t) => `${t.do}${t.at ? ` ${t.at}` : ""}${t.n !== undefined ? ` ${t.n}` : ""}`).join(", ") || "none", ok = want.some((w) => fits(said, w)), secs = (Date.now() - t0) / 1000; all++; if (ok) right++;
      const r = got.length ? trial(e, b, { tasks: got, seconds: 40, starts: 1 }) : null; out.push(`${ok ? "ok" : "NO"} | ${words} | ${said}${ok ? "" : ` | WANTED ${want.join(" or ")}`} | ${asked - before} questions, ${secs.toFixed(1)} s${r ? ` | ${r.check.state}: ${r.check.says}` : ""}`); writeFileSync(env.OUT!, `${model}: ${right} of ${all}, ${asked} questions\n${out.join("\n")}\n`); } }
  expect(all).toBeGreaterThan(0);
}, 1200000);
