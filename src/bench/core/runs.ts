// Runs a design's jobs in the simulator, the way a person would use the finished thing: stood on its own feet, with nothing put, thrown or let go by the test itself.
import { assemble } from "../machine/model";
import { Sim } from "../machine/play";
import { MEASURES } from "./measures";
import { rig, type Draft, type Rig } from "./rig";
import { isNo, type Gear, type Go, type Job, type No, type Trial } from "./types";

/** The worst number a job can get. */
export const lost = (job: Job) => (MEASURES[job.measure].better === "more" ? -Infinity : Infinity);
/** Does this number do the job, and with how much to spare? 1 is just enough, more is better. */
export const met = (job: Job, got: number): boolean => (job.least === undefined || got >= job.least) && (job.most === undefined || got <= job.most) && Number.isFinite(got);
export type Run = { got: number; /** Why it didn't get there. */ broke?: string; kg: number; /** The most of whatever else the test noted. */ most?: Record<string, number> };
/** Lets whoever wants to look at a run do so, step by step. */
export type Watch = (s: Sim, r: Rig) => (() => void) | void;

export function run(g: Gear, d: Draft, job: Job, o: { go?: Go; watch?: Watch } = {}): Run | No {
  const r = rig(d, o.go); if (isNo(r)) return r; const b = assemble(g.k, g.e, r.m, { rough: true }), s = new Sim(g.e, b), look = o.watch?.(s, r), fine = r.m.play.dt * r.m.play.every;
  const most: Record<string, number> = {}, t: Trial = { s, rig: r, job, note: (what, n) => { if (Number.isFinite(n) && !(n <= most[what])) most[what] = n; }, get: <T,>(id: string) => { const h = r.got<T>(s, id); if (h === undefined) throw new Error(`${id} does nothing in the simulator`); return h; }, act: (id, n) => s.run([{ do: id, n }]),
    until: (most, each, done) => { for (let at = 0; at < most - 1e-9; at += each) { if (look) for (let k = 0; k < Math.max(1, Math.round(each / fine)); k++) { s.go(fine); look(); if (s.broke) break; } else for (let left = each; left > 1e-9; left -= 0.2) s.go(Math.min(0.2, left)); if (s.broke) throw new Error(s.broke); if (done()) return true; } return false; } };
  try { const got = MEASURES[job.measure].run(t); return { got: Number.isNaN(got) ? lost(job) : got, kg: b.kg, ...(Object.keys(most).length ? { most } : {}) }; } catch (e) { return { got: lost(job), broke: e instanceof Error ? e.message : String(e), kg: b.kg }; } finally { s.free(); }
}
