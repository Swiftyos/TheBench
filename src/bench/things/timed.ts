// Things that take minutes or days, played back in seconds: baking, rising, setting, drying, growing.
import type { Job, Sim, Skill } from "../machine/play";
import type { Resting } from "./rest";
export type Phase = { says: string; minutes: number; /** Lines to show, given how far through it is, 0 to 1. */ show?: (f: number) => [string, string][] };
/** "2 h 40 min", "3 days". */
export const lasts = (min: number) => (min < 90 ? `${Math.round(min)} min` : min < 2880 ? `${Math.floor(min / 60)} h${Math.round(min % 60) ? ` ${Math.round(min % 60)} min` : ""}` : min < 86400 ? `${Math.round(min / 1440)} days` : `${Math.round(min / 10080)} weeks`);
/** Spread this into `done({ … })`. Long waits are squeezed most, so every part gets a look-in. */
export function timeline(phases: Phase[], o: { name?: string; says?: string; secs?: number } = {}): Pick<Resting, "jobs" | "more" | "self" | "loose"> {
  const secs = o.secs ?? Math.min(18, 3 + phases.length * 2.5), w = phases.map((p) => Math.sqrt(Math.max(1, p.minutes))), all = w.reduce((a, b) => a + b, 0), jobs: Skill[] = [{ id: "make", name: o.name ?? "Make it", says: o.says ?? "watch it being made, speeded up" }];
  return { jobs, self: ["make"], loose: true, more: (s: Sim) => { let hud: [string, string][] = []; return { hud: () => hud, skills: { *make(): Job { let gone = 0; for (const [i, p] of phases.entries()) { const long = (secs * w[i]) / all, t0 = s.w.t; while (s.w.t < t0 + long) { const f = Math.min(1, (s.w.t - t0) / long); hud = [["Time gone", lasts(gone + p.minutes * f)], ...(p.show?.(f) ?? [])]; yield p.says; } gone += p.minutes; } hud = [["All done after", lasts(gone)]]; yield "Finished"; } } }; } };
}
