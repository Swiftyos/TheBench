// The loop that works a whole design out, with a stand-in for the people who make parts: square bars, thick enough for a sum any book has. What's tested is the loop: that it settles, that the job is really done with everything a bit out, and that it's as cheap as it gets.
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bars, SHOP as shop } from "./coreKit";
import { tools } from "./machineKit";
import { jobsOf, price, solve, spare, thickAt, type Worked } from "../src/bench/core/solve";
import { lay } from "../src/bench/core/lay";
import { prove } from "../src/bench/core/ready";
import { run } from "../src/bench/core/runs";
import { isNo, type Way } from "../src/bench/core/types";

const { k, e } = await tools(), g = { k, e };
describe("a trebuchet, worked out", () => {
  const jobs = jobsOf([{ measure: "throws", want: 5 }]); if (isNo(jobs)) throw new Error(jobs.no); const told: string[] = [], got = solve("trebuchet", jobs, shop, g, { ways: [bars], tell: (s, n) => told.push(`${n} ${s}`) });
  it("comes to an answer, and waiting comes with throwing without being asked", () => { expect(jobs.map((j) => `${j.measure} ${j.set}`)).toEqual(["throws said", "waits rule"]); if (isNo(got)) throw new Error(got.no); expect(got.design.solved.map((s) => s.member.name).sort()).toEqual(["Stand", "Throwing arm"]); });
  const w = got as Worked;
  it("still does the job with every single thing that can come out a bit wrong", () => { const bad = w.seen.filter((s) => s.spare < 0).map((s) => `${s.job.measure} ${s.got.toFixed(2)} when ${s.off.says}`); expect(bad).toEqual([]); expect(w.seen.length).toBeGreaterThan(20); });
  it("settles in a few rounds, and every part holds what the last runs showed", () => { expect(w.design.rounds.length).toBeLessThan(5); for (const s of w.design.solved) expect(bars.prove!(s.made, s.ask, shop, g).every((f) => f.ok), s.member.name).toBe(true); });
  it("doesn't pay for more weight than it needs", () => { const u = w.now.uses.find((x) => x.as === "throw")!, less = { ...w.now, uses: w.now.uses.map((x) => (x === u ? { ...x, sizes: { ...x.sizes, plates: Number(x.sizes.plates) - 1 } } : x)) }, one = run(g, lay("t", less.uses, { made: less.made, dt: w.dt, off: { as: "throw", key: "ball", by: -0.001, says: "" } }), jobs[0]); if (isNo(one)) throw new Error(one.no); expect(spare(jobs[0], one.got)).toBeLessThan(0.02); });
  it("puts the nuts against the wood as thick as it really is", () => { const d = lay("t", w.now.uses, { made: w.now.made }), s = w.now.uses.find((x) => x.as === "throw")!.sizes; for (const [key, ref] of [["up", "left"], ["wide", "mid"]] as const) { const id = ref === "mid" ? "throw.arm" : "base"; expect(Math.abs(thickAt(g, d, id, ["throw.axle", ref])! - Number(s[key]))).toBeLessThan(0.3); } });
  it("says what every part cost and what else was tried", () => { for (const s of w.design.solved) expect(s.tried.length).toBeGreaterThan(0); expect(price(lay("t", w.now.uses, { made: w.now.made }))).toBeGreaterThan(3); });
  it("gets through the gate: needed, held, and it comes apart", () => { const s = prove(w, g); expect(s.open).toEqual([]); expect(s.cuts.every((c) => c.fails)).toBe(true); expect(s.ready).toBe(true); }, 60_000);
  if (process.env.SHOW && process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ now: w.now, dt: w.dt, jobs })); if (process.env.SHOW) console.log(told.join("\n"), JSON.stringify(w.design?.rounds, null, 1), w.now?.uses.map((u) => JSON.stringify(u.sizes)).join("\n"), w.seen?.map((s) => `${s.job.measure} ${s.got.toFixed(3)} ${s.off.says}`).join("\n"));
});
describe("when nothing can make a part", () => {
  const jobs = jobsOf([{ measure: "throws", want: 5 }]); if (isNo(jobs)) throw new Error(jobs.no); const saw = (id: "copingsaw" | "jigsaw", says: string): Way["can"] => (s) => s.tools.includes(id) || { no: "None of the tools you've ticked cuts curves.", would: [{ do: "tool", tool: id, says }] };
  it("names the tool that would really do it, what it costs and what would come of it", () => { const r = solve("trebuchet", jobs, shop, g, { ways: [{ ...bars, can: saw("copingsaw", "A coping saw would do it.") }] }); if (!isNo(r)) throw new Error("It made one"); expect(r.no).toMatch(/^The tools you've ticked can't make the (throwing arm|stand)\.$/); expect(r.buy).toBe("copingsaw"); expect(r.would![0].says).toMatch(/^With a coping saw, about \$\d+, it could be made: bars \d+ mm thick\.$/); }, 60_000);
  it("tries a tool first, and doesn't send anybody shopping for one that doesn't help", () => { const long = { no: "It would be 491 mm long, and the bed takes 246.", would: [{ do: "split" as const, says: "In two pieces it would fit." }] }, r = solve("trebuchet", jobs, shop, g, { ways: [{ ...bars, can: saw("jigsaw", "A jigsaw would do it."), bid: () => long }, { ...bars, id: "print", bid: () => long }] }); if (!isNo(r)) throw new Error("It made one"); expect(r.buy).toBeUndefined(); expect(r.no).toMatch(/can't make the .*\. It would be 491 mm long/); }, 60_000);
});
