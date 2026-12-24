// Does anything hard ever end up inside something else: in the drawing, or while it does its jobs with any one thing a bit wrong?
// The simulator only feels what the blocks told it can touch. Without this, parts could go straight through each other and nobody would know.
import { bumps, crowded, film, travels } from "../lab/clash";
import { finding, type Finding } from "../lab/finding";
import { assemble } from "../machine/model";
import type { How, Stood } from "./ready";
import { rig, type Draft } from "./rig";
import { run } from "./runs";
import type { Off } from "./solve";
import { isNo, type Gear, type Job, type JoinId } from "./types";

/** Joints where one piece is meant to be inside the other: a screw in its wood, a plug in its socket. */
const INTO = new Set<JoinId>(["screw", "woodscrew", "insert", "press", "plug", "grub", "knot"]);
/** What somebody would call it in the middle of a sentence. */
const plain = (s: Stood) => { const n = s.piece.name.split(/[:,]/)[0].trim(); return /^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n; };
export type Clear = { finding: Finding; bad: string[]; runs: number };

/** Follows every part through every job, as drawn and with each thing that could be a bit wrong. `l` has every piece in the simulator's own order, and `how` every joint between them. Soft things may touch whatever they like. */
export function* clear(g: Gear, draft: (o: Off) => Draft, jobs: Job[], offs: Off[], l: Stood[], how: Iterable<How>): Generator<string, Clear> {
  yield "Looking whether two parts are in the same place"; const N = l.length, at = new Map(l.map((x, i) => [x.name, i])), key = (a: number, c: number) => Math.min(a, c) * N + Math.max(a, c), meant = new Set<number>(), whose = (i: number) => l[i].thing ?? l[i].member!, bad = new Map<string, { deep: number; says: string }>(); let runs = 0;
  for (const h of how) if (INTO.has(h.j.how)) for (const p of h.parts.length ? h.parts : h.holds) for (const q of h.holds) if (p !== q) meant.add(key(at.get(p)!, at.get(q)!));
  /** Once for every two lots that meet: a stack of plates against one pin is one fault, not eight. */ const note = (h: { a: number; b: number; deep: number }, says: (both: [string, string], deep: string) => string) => { if (meant.has(key(h.a, h.b))) return; const id = [whose(h.a), whose(h.b)].sort().join("|"), had = bad.get(id); if (!had) bad.set(id, { deep: h.deep, says: says([plain(l[h.a]), plain(l[h.b])], `${h.deep.toFixed(1)} mm deep`) }); };
  const build = (o: Off) => { const r = rig(draft(o), o.go); return isNo(r) ? r : { r, b: assemble(g.k, g.e, r.m, { rough: true }) }; }, first = build(offs[0]); if (isNo(first)) return done([first.no]);
  const still = travels(g.k, first.b, { rest: true }).still; for (const h of [...still, ...crowded(g.k, first.b)].sort((p, q) => q.deep - p.deep)) note(h, ([p, q], deep) => `The ${p} and the ${q} are drawn in the same place, ${deep}. It can't be put together like that.`);
  for (const job of jobs) for (const o of offs) {
    yield `Following every part while it ${job.measure}`; const x = build(o); if (isNo(x)) continue; const f = film(x.b), each = Math.max(1, Math.round(f.step / (x.r.m.play.dt * x.r.m.play.every))); let n = 0; runs++;
    run(g, draft(o), job, { ...(o.go ? { go: o.go } : {}), watch: (s) => () => { if (++n % each === 0) f.look(s); } }); for (const h of bumps(g.k, x.b, f.poses, still)) note(h, ([p, q], deep) => `While it ${job.measure}, the ${p} runs into the ${q}, ${deep}${o === offs[0] ? "" : `, when ${o.says}`}.`);
  }
  return done([...bad.values()].sort((p, q) => q.deep - p.deep).map((x) => x.says));
  function done(list: string[]): Clear {
    const same = { id: "clear", name: "Nothing in the way", how: "Every hard part is followed through every run, and shapes that share any space are found.", limits: "Cord, cloth and other soft things may touch what they like." };
    return { bad: list, runs, finding: list.length ? finding({ ...same, value: list.length, limit: 0, unit: "places", better: "less", says: list.join(" ") }) : finding({ ...same, value: 0, limit: 1, unit: "places", better: "less", says: `Nothing runs into anything. Every part was followed through ${runs} runs, each with one thing a bit wrong.` }) };
  }
}
