// The whole way from jobs to something somebody can build: work it out, prove it, write down how it's made, and pack all of that up so it can be kept.
// It takes from a few seconds to a few minutes, so it goes a step at a time and says what it's busy with. This half is only for whoever does the working out: opening a design that's done needs family.ts and nothing more.
import { assemble } from "../machine/model";
import { TOOL_IDS, TOOLS, type ToolId } from "../materials/tools";
import { guide } from "./guide";
import { keyOf, type Done, type Kept, type Went } from "./kept";
import { lay } from "./lay";
import { proving, type How } from "./ready";
import { rig } from "./rig";
import { takes, theirs } from "./takes";
import { AS_DRAWN, solving, type Now, type Worked } from "./solve";
import { spotsOf } from "./spots";
import { isNo, type Gear, type No, type Solved, type Way } from "./types";

/** What it's busy with, and the design so far when there's something new to look at. */
export type Busy = { says: string; round: number; so?: Done };
/** The tools that make its parts and put it together, each with the sizes it takes. In the order of the list they were ticked on. */
export function toolsOf(solved: Pick<Solved, "made">[], how: Map<string, How>, by: { tool: ToolId; sizes?: number[] }[] = []): string[] {
  const all = new Map<ToolId, Set<number>>(), put = (t: ToolId, sizes: (number | undefined)[]) => { const s = all.get(t) ?? new Set<number>(); for (const v of sizes) if (v) s.add(Math.round(v * 10) / 10); all.set(t, s); }; for (const s of solved) for (const t of s.made.tools ?? []) put(t.tool, t.sizes ?? []); for (const t of by) put(t.tool, t.sizes ?? []); for (const { j } of how.values()) if (j.undo === "tool" && j.tool) put(j.tool, [j.size]);
  return TOOL_IDS.filter((t) => all.has(t)).map((t) => { const s = [...all.get(t)!].sort((a, b) => a - b); return `${TOOLS[t].name}${s.length ? `: ${s.length > 1 ? `${s.slice(0, -1).join(", ")} and ${s.at(-1)}` : s[0]} mm` : ""}`; });
}
/** The design so far, for somebody to look at. Nothing in it has been proved. */
const half = (wish: string, k: Kept, now: Now, dt = 1e-3): Done => ({ v: 1, key: keyOf(k), dt, uses: now.uses, made: Object.fromEntries(Object.entries(now.made).filter(([, m]) => m)) as Done["made"], spots: spotsOf(lay(wish, now.uses, { made: now.made })), steps: [], tools: [], called: {}, tried: {}, rounds: [] });

/** How each job went, with whatever hurt it most. */
export const wentOf = (w: Worked): Went[] => w.design.jobs.flatMap((j) => { const l = w.seen.filter((s) => s.job.id === j.id), drawn = l.find((s) => s.off.says === AS_DRAWN.says); if (!drawn) return []; const worst = l.reduce((a, s) => (s.spare < a.spare ? s : a)); return [{ job: j.id, got: drawn.got, worst: worst.got, when: worst.off.says }]; });

/** Works out everything about a design. `wish` is what it's called. */
export function* working(wish: string, k: Kept, g: Gear, o: { ways: Way[] }): Generator<Busy, Done | No> {
  const run = solving(wish, k.jobs, k.shop, g, { ways: o.ways, picks: k.picks }); let w: Worked | undefined, round = 0;
  while (!w) { const r = run.next(); if (!r.done) { round = r.value.round; yield { says: r.value.says, round, ...(r.value.now ? { so: half(wish, k, r.value.now) } : {}) }; continue; } if (isNo(r.value)) return r.value; w = r.value; }
  const so = half(wish, k, w.now, w.dt), test = proving(w, g); let p; for (;;) { const r = test.next(); if (r.done) { p = r.value; break; } yield { says: r.value, round }; }
  yield { says: "Writing down how to build it", round };
  const { design: d } = w, went = wentOf(w), x = lay(wish, w.now.uses, { made: w.now.made, dt: w.dt }), r = rig(x); if (isNo(r)) return r; const { undone: { tied }, jobs, open, cuts, ready, runs } = p, tried = d.jobs.flatMap((job) => { const q = went.find((v) => v.job === job.id); return q ? [{ job, got: q.got, worst: q.worst }] : []; });
  // The guide is written from the order it comes apart in, backwards. If it doesn't come apart there's no order, and so no guide.
  const steps = p.apart.stuck ? [] : guide({ d: x, b: assemble(g.k, g.e, r.m, { rough: true }), order: p.apart.order, how: tied.how, solved: d.solved, uses: w.now.uses, tried });
  return { ...so, proof: { ready, jobs, open, cuts, went, runs: runs + w.seen.length }, steps, tools: toolsOf(d.solved, tied.how, theirs(takes(x), k.shop)), called: Object.fromEntries(d.solved.map((s) => [s.member.id, s.member.name])), tried: Object.fromEntries(d.solved.map((s) => [s.member.id, s.tried])), rounds: d.rounds };
}
