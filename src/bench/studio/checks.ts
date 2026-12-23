// The guardrail. A design isn't finished until everything here is met, whoever made the choices.
import { checkBoard } from "../lab/board";
import { strength } from "../lab/strength";
import type { Finding } from "../lab/finding";
import { Sim, type Task } from "../machine/play";
import type { Engine } from "../sim/engine";
import { miss, mustSays } from "./brief";
import { measures, say, type Made, type Measure, type Plan } from "./plan";

/** A note is something to know, such as the law or a hot nozzle. It says nothing against the design. */
export type State = "ok" | "note" | "warn" | "stop";
/** Warnings about the design itself. Every other warning a design carries is care to take. */
const FAULT = /^(About|Reaches|Wobbles|Tight|The motor will get hot|Not much lift|It'll need|Heavy for|Longer than|Could tip)/;
export type Check = { id: string; group: "asked" | "rules" | "strength" | "wiring" | "works"; name: string; state: State; says: string; /** How far over, as a share of the limit. 0 or less is fine. */ over: number; finding?: Finding; /** Seconds into the run when it went wrong. */ at?: number; /** Short of it, but only because the same thing gets counted two ways. Not worth spoiling the design over. */ near?: boolean };
/** Looks worth checking at once: what was asked for, and what the rules say. Cheap enough to run on every try. */
export function quick(p: Plan, b: Made, ms: Measure[] = measures(b)): Check[] {
  const now = (id: string) => ms.find((m) => m.id === id)?.value, out: Check[] = [];
  for (const m of p.brief.musts) { const key = m.id.split(".").pop()!, v = now(m.id) ?? now(key) ?? (typeof p.tune[m.id] === "number" ? (p.tune[m.id] as number) : undefined); if (v === undefined) continue; const over = miss(m, v), quoted = key === "minutes" ? now("quoted") : undefined; if (over > 0.001 && quoted !== undefined && m.op === ">=" && quoted >= m.value * 0.97) { out.push({ id: `ask-${m.id}`, group: "asked", name: `You said "${m.words}"`, state: "warn", over: 0, near: true, says: `${say(v, m.unit)} hovering, with a fifth of the battery left to land on. Makers count until it's flat, flying along slowly, and that way it's about ${say(quoted, m.unit)}.` }); continue; } out.push({ id: `ask-${m.id}`, group: "asked", name: `You said "${m.words}"`, state: over <= 0.001 ? "ok" : over < 0.06 ? "warn" : "stop", over, says: over <= 0.001 ? `${m.label}: ${say(v, m.unit)}. That's met.` : `${m.label}: ${say(v, m.unit)}, but it should be ${mustSays(m).slice(m.label.length + 1)}.` }); }
  if (b.m.only) out.push({ id: "only", group: "rules", name: "Simulator only", state: "note", says: b.m.only, over: 0 });
  for (const n of b.m.notes) if (n.level !== "ok" && !(b.m.only && n.title === "Simulator only")) out.push({ id: `note-${n.title}`, group: "rules", name: n.title, state: n.level === "warn" && !FAULT.test(n.title) ? "note" : n.level, says: n.detail, over: n.level === "stop" ? 0.5 : 0 });
  return out;
}
const from = (f: Finding, group: Check["group"]): Check => ({ id: f.id, group, name: f.name, state: f.ok ? "ok" : f.margin > 0.85 ? "warn" : "stop", says: f.says, over: 1 / Math.max(1e-6, f.margin) - 1, finding: f });
const seen = new Map<string, Check[]>();
/** Every rail, wire and signal with the whole machine flat out. The same parts give the same answer, so each set is worked out once. */
export function wired(b: Made): Check[] {
  if (!b.m.comps.length) return []; const key = JSON.stringify([b.m.comps, b.m.wiring?.awg]), had = seen.get(key); if (had) return had;
  const out = checkBoard(b.m.comps as never, { awg: b.m.wiring?.awg }).map((f) => from(f, "wiring")); if (seen.size > 60) seen.delete(seen.keys().next().value!); seen.set(key, out); return out;
}
/** Everything that takes sums: what holds, and what the wiring can take. `solid` false leaves out the slow ones. */
export const strong = (e: Engine, b: Made, solid = true): Check[] => [...(b.m.finds?.(b, e) ?? []).map((f) => from(f, "strength")), ...strength(e, b, solid).map((f) => from(f, "strength")), ...(solid ? wired(b) : [])];

export type Trial = { check: Check; went: number; seconds: number; end: string };
/** Runs it for real in the simulator, doing its own job, and says how that went. */
export function trial(e: Engine, b: Made, o: { tasks?: Task[]; place?: string; seconds?: number; wall?: number; /** How many times to try, each from a different start. Machines on legs get four: one lucky run proves nothing. */ starts?: number } = {}): Trial {
  const starts = o.starts ?? (b.m.legs ? 4 : 1), wall = (o.wall ?? 9000) / starts, one = run(e, b, { ...o, wall }, 0); if (starts < 2 || one.check.state === "stop") return one; let done = 1;
  for (let i = 1; i < starts; i++) { const r = run(e, b, { ...o, wall }, i); done++; if (r.check.state === "stop") return { ...r, check: { ...r.check, says: `It was fine in ${done - 1} of ${done} tries. In the other, ${r.check.says.charAt(0).toLowerCase()}${r.check.says.slice(1)}` } }; }
  return { ...one, check: { ...one.check, says: `${one.check.says} Then ${done - 1} more from different starts, with no falls.` } };
}
function run(e: Engine, b: Made, o: { tasks?: Task[]; place?: string; seconds?: number; wall?: number }, start0: number): Trial {
  const s = new Sim(e, b, o.place, start0 ? { seed: start0 + 1 } : undefined), tasks = o.tasks ?? b.m.play.self, most = o.seconds ?? 20, t0 = Date.now(), pause = (start0 * 0.83) % 3; let went = 0, was = [...s.at], fell = false, said = "", busy = 0;
  try {
    while (s.w.t < pause && !s.broke) s.go(0.05); was = [...s.at];
    s.run(tasks); const start = s.w.t; while (s.w.t - start < most && !s.broke && Date.now() - t0 < (o.wall ?? 9000)) { s.go(0.05); const at = s.at; went += Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]); was = [...at]; if (s.doing) { said = s.doing; busy++; } if (s.brain.down?.()) { fell = true; break; } if (!at.every(Number.isFinite)) { s.broke = "It flew apart"; break; } }
    const secs = s.w.t - start, bad = s.broke || (fell ? "It fell over" : ""), moves = !!(b.m.legs || b.m.wheels.length || b.m.rotors.length || b.m.jets.length), idle = !bad && moves && tasks.length > 0 && went < 0.05 && busy > 0 && !b.m.play.start?.toString().includes("held");
    return { went, seconds: secs, end: bad || said, check: { id: "works", group: "works", name: "Doing its job in the simulator", state: bad ? "stop" : idle ? "warn" : "ok", over: bad ? 1 / (1 + secs / 10) + 0.2 : 0, at: bad ? secs : undefined, says: bad ? `${bad} after ${secs.toFixed(0)} seconds${said ? `, while it was busy with: ${said.toLowerCase()}` : ""}.` : idle ? "It was told to move and hardly did." : `Ran for ${secs.toFixed(0)} seconds${went > 0.2 ? `, moved ${went.toFixed(1)} m` : ""}${said ? `. Last thing it did: ${said.charAt(0).toLowerCase()}${said.slice(1)}` : ""}.` } };
  } finally { s.free(); }
}
export const worst = (list: Check[]): State => (list.some((c) => c.state === "stop") ? "stop" : list.some((c) => c.state === "warn") ? "warn" : "ok");
/** One number for how far off a design is. 0 means nothing fails. */
export const off = (list: Check[]) => list.reduce((a, c) => a + (c.state === "stop" ? Math.max(0.05, c.over) : c.group === "asked" || c.group === "strength" ? Math.max(0, c.over) : 0), 0);
