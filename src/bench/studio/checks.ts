// The guardrail. A design isn't finished until everything here is met, whoever made the choices.
import type { Kernel } from "../geometry";
import { sound } from "../lab/any";
import { checkBoard, STRANGERS, strangers } from "../lab/board";
import { bumps, film, jointName, plain } from "../lab/clash";
import { boxed } from "../lab/heat";
import { strength } from "../lab/strength";
import type { Finding } from "../lab/finding";
import { atRest, whole } from "../lab/whole";
import { Sim, type Task } from "../machine/play";
import type { Engine } from "../sim/engine";
import { UNWIRED } from "../things/any/live";
import { cannot, miss, mustSays, per } from "./brief";
import { UNDONE, undone } from "./leftout";
import { measures, say, type Made, type Measure, type Must, type Plan } from "./plan";
import { looseSays, unplaced } from "./shown";
import { youngCheck } from "./young";

/** A note is something to know, such as the law or a hot nozzle. It says nothing against the design. */
export type State = "ok" | "note" | "warn" | "stop";
/** Warnings about the design itself. Every other warning a design carries is care to take. */
const FAULT = /^(About|Reaches|Wobbles|Tight|The motor will get hot|Not much lift|It'll need|Heavy for|Longer than|Could tip|The lid needs|The trays need|No room for|The computer is out of pins)/;
export type Check = { id: string; group: "asked" | "rules" | "strength" | "wiring" | "works"; name: string; state: State; says: string; /** How far over, as a share of the limit. 0 or less is fine. */ over: number; finding?: Finding; /** Seconds into the run when it went wrong. */ at?: number; /** Parts that ran into each other, by their keys, the first to do it first. */ pairs?: [string, string][]; /** Short of it, but only because the same thing gets counted two ways, or because this way of building it never could. No change of size would help, so none is tried. */ near?: boolean; /** A whole piece of the design is still missing, so nothing it has could be changed to mend this. */ open?: true };
/** The number a promise is about, in the promise's own unit: 1.2 kg asked for and 1,250 g carried are the same sort of thing. */
const measured = (m: Must, ms: Measure[]): number | undefined => { const x = m.of?.map((id) => ms.find((y) => y.id === id)).find((y) => y); return x && x.value * per(x.unit, m.unit); };
/** What a design comes to now, for something it's held to: what's measured, or else the setting. The setting for a rider's weight isn't what the thing itself weighs. */
export function heldNow(m: Pick<Must, "id" | "label" | "by">, p: Pick<Plan, "tune">, ms: Measure[]): number | undefined {
  const own = typeof p.tune[m.id] === "number" ? (p.tune[m.id] as number) : undefined, by = (id: string) => ms.find((x) => x.id === id)?.value; if (m.by) return (m.by === "set" ? own : by(m.by)) ?? own; return m.id === "kg" && !/weigh/i.test(m.label) && own !== undefined ? own : by(m.id) ?? by(m.id.split(".").pop()!) ?? own;
}
/** Looks worth checking at once: what was asked for, and what the rules say. Cheap enough to run on every try. */
export function quick(p: Plan, b: Made, ms: Measure[] = measures(b)): Check[] {
  const now = (id: string) => ms.find((m) => m.id === id)?.value, out: Check[] = [];
  for (const m of p.brief.musts) { const key = m.id.split(".").pop()!, v = measured(m, ms) ?? heldNow(m, p, ms); if (v === undefined) continue; const over = miss(m, v), quoted = key === "minutes" ? now("quoted") : undefined; if (over > 0.001 && quoted !== undefined && m.op === ">=" && quoted >= m.value * 0.97) { out.push({ id: `ask-${m.id}`, group: "asked", name: `You said "${m.words}"`, state: "warn", over: 0, near: true, says: `${say(v, m.unit)} hovering, with a fifth of the battery left to land on. Makers count until it's flat, flying along slowly, and that way it's about ${say(quoted, m.unit)}.` }); continue; } out.push({ id: `ask-${m.id}`, group: "asked", name: `You said "${m.words}"`, state: over <= 0.001 ? "ok" : over < 0.06 ? "warn" : "stop", over, says: over <= 0.001 ? `${m.label}: ${say(v, m.unit)}. That's met.` : `${m.label}: ${say(v, m.unit)}, but it should be ${mustSays(m).slice(m.label.length + 1)}.` }); }
  for (const [i, c] of cannot(p).entries()) out.push({ id: `cannot-${i}`, group: "asked", name: `You asked for it to ${c.what}`, state: "warn", over: 0, near: true, says: `This one can't. ${c.why}` });
  /* A number that nobody could place is said out loud, unless it can be seen in the design all the same. */ for (const [i, x] of unplaced(p, b).entries()) out.push({ id: `loose-${i}`, group: "asked", name: `You said "${x.raw}"`, state: "warn", over: 0, near: true, says: looseSays(x.s) });
  out.push(...youngCheck(p, ms));
  const not = undone(p); if (not) out.push({ id: "undone", group: "asked", name: UNDONE, state: "stop", over: 0.5, says: not, open: true });
  if (b.m.only) out.push({ id: "only", group: "rules", name: "Simulator only", state: "note", says: b.m.only, over: 0 });
  for (const n of b.m.notes) if (n.level !== "ok" && !(b.m.only && n.title === "Simulator only")) out.push({ id: `note-${n.title}`, group: "rules", name: n.title, state: n.level === "warn" && !FAULT.test(n.title) ? "note" : n.level, says: n.detail, over: n.level === "stop" ? 0.5 : 0, ...(n.title === UNWIRED ? { open: true as const } : {}) });
  return out;
}
const from = (f: Finding, group: Check["group"]): Check => ({ id: f.id, group, name: f.name, state: f.ok ? "ok" : f.margin > 0.85 ? "warn" : "stop", says: f.says, over: 1 / Math.max(1e-6, f.margin) - 1, finding: f });
const seen = new Map<string, Check[]>();
/** Every rail, wire and signal with the whole machine flat out. The same parts give the same answer, so each set is worked out once. */
export function wired(b: Made): Check[] {
  if (!b.m.comps.length) return []; const key = JSON.stringify([b.m.comps, b.m.wiring?.awg]), had = seen.get(key); if (had) return had;
  const out = checkBoard(b.m.comps as never, { awg: b.m.wiring?.awg }).map((f) => from(f, "wiring")), odd = strangers(b.m.comps as never, { awg: b.m.wiring?.awg }); if (odd) out.push({ id: "wiring:strangers", group: "wiring", name: STRANGERS, state: "note", over: 0, says: odd }); if (seen.size > 60) seen.delete(seen.keys().next().value!); seen.set(key, out); return out;
}
/** The solid modeller a machine was built with, for the checks that cut one part with another. */
const kernelOf = (b: Made) => (b as Made & { kernel?: Kernel }).kernel;
/** Is it put together properly? A part drawn inside another, in loose bits, or held by nothing always stops a design. Each counts the same however bad it is, or the search would chase tenths of a millimetre. */
const together = (b: Made): Check[] => whole(b, kernelOf(b)).map((f) => (f.ok ? { ...from(f, "rules"), over: 0 } : { ...from(f, "strength"), state: "stop", over: 0.5 }));
/** Does anything shut in a case get too hot? However little over its limit it is, that's a stop. */
const warm = (e: Engine, b: Made): Check[] => b.m.tests.flatMap((t): Check[] => { if (t.kind !== "warm") return []; const f = boxed(e, t).finding; return [f.ok ? { ...from(f, "rules"), over: 0 } : { ...from(f, "strength"), state: "stop" }]; });
/** Is a design made from scratch safe for what it's for, and does it stay up? A wooden grate under a fire stops it, however well the rest holds. */
const harmless = (b: Made): Check[] => (sound(b).filter((f) => !f.advice).map((f) => (f.ok ? { ...from(f, "rules"), over: 0 } : { ...from(f, "strength"), state: "stop", over: 0.5 })));
/** Is it a fault in how it's put together, cooled or meant to be used? Those take no stress study to look at again. */
export const misfit = (c: Check) => c.group !== "asked" && /^(same|bits|slack|idle|loose|bare|heat|safe|hold|stand)-/.test(c.id);
/** Everything that takes sums: what holds, how it goes together, how hot it gets, and what the wiring can take. `solid` false leaves out the slow ones, and "fit" only the stress studies, which are the slowest by far. */
export const strong = (e: Engine, b: Made, solid: boolean | "fit" = true): Check[] => [...(b.m.finds?.(b, e) ?? []).filter((f) => !f.advice).map((f) => from(f, "strength")), /* One that was worked out from its jobs has been proved with the pushes it really gets, so nothing here has to guess at them. */ ...(b.m.proof ? (solid ? wired(b) : []) : [...strength(e, b, solid === true).map((f) => from(f, "strength")), ...harmless(b), ...(solid ? [...together(b), ...warm(e, b), ...wired(b)] : [])])];

export type Trial = { check: Check; went: number; seconds: number; end: string };
/** Runs it for real in the simulator, doing its own job, and says how that went. */
export function trial(e: Engine, b: Made, o: { tasks?: Task[]; place?: string; seconds?: number; wall?: number; /** How many times to try, each from a different start. Machines on legs get four: one lucky run proves nothing. */ starts?: number } = {}): Trial {
  /* This one has done its real jobs in the simulator already, with every part missing in turn and everything a bit out. Watching it stand there for twenty seconds adds nothing to that. */ if (b.m.proof && !o.tasks) return proved(b.m.proof);
  const starts = o.starts ?? (b.m.legs ? 4 : 1), wall = (o.wall ?? 9000) / starts, one = run(e, b, { ...o, wall }, 0); if (starts < 2 || one.check.state === "stop") return one; let done = 1;
  for (let i = 1; i < starts; i++) { const r = run(e, b, { ...o, wall }, i); done++; if (r.check.state === "stop") return { ...r, check: { ...r.check, says: `It was fine in ${done - 1} of ${done} tries. In the other, ${r.check.says.charAt(0).toLowerCase()}${r.check.says.slice(1)}` } }; }
  return { ...one, check: { ...one.check, says: `${one.check.says} Then ${done - 1} more from different starts, with no falls.` } };
}
const proved = (p: NonNullable<Made["m"]["proof"]>): Trial => ({ went: 0, seconds: 0, end: "", check: { id: "works", group: "works", name: "Doing its job in the simulator", state: p.works ? "ok" : "stop", over: p.works ? 0 : 0.5, says: p.runs ? `${p.says.join(" ")} It was run ${p.runs} times.` : "It hasn't been tried yet. Its parts still have to be worked out." } });
/** Seconds of a run it takes to tell whether something moves. */ const SHOWS = 8;
const soon = (t: number) => (t < 1 ? "in the first second" : t < 1.5 ? "after a second" : `after ${t.toFixed(0)} seconds`);
function run(e: Engine, b: Made, o: { tasks?: Task[]; place?: string; seconds?: number; wall?: number }, start0: number): Trial {
  const s = new Sim(e, b, o.place, start0 ? { seed: start0 + 1 } : undefined), tasks = o.tasks ?? b.m.play.self, most = o.seconds ?? 20, t0 = Date.now(), pause = (start0 * 0.83) % 3, k = start0 ? undefined : kernelOf(b); let kept: ReturnType<typeof film> | undefined, went = 0, was = [...s.at], fell = false, said = "", busy = 0;
  try {
    while (s.w.t < pause && !s.broke) s.go(0.05); was = [...s.at];
    s.run(tasks); if (k) kept = film(b); const start = s.w.t, wall = o.wall ?? 9000, /* a busy Mac gets longer, so a run is never cut off before it shows anything */ late = () => { const t = Date.now() - t0; return t > wall * 4 || (t > wall && s.w.t - start >= SHOWS); }; while (s.w.t - start < most && !s.broke && !late()) { if (kept) for (let i = 0; i < 10; i++) { s.go(kept.step); kept.look(s); } else s.go(0.05); const at = s.at; went += Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]); was = [...at]; if (s.doing) { said = s.doing; busy++; } if (s.brain.down?.()) { fell = true; break; } if (!at.every(Number.isFinite)) { s.broke = "It flew apart"; break; } }
    const secs = s.w.t - start, hits = k && kept && !s.broke && !fell && b.m.links.length > 1 ? bumps(k, b, kept.poses, atRest(k, b)).sort((p, q) => p.first - q.first) : [], hit = hits.at(0); if (hit) { const [p, q] = [plain(b.m.items[hit.a]), plain(b.m.items[hit.b])], t = kept!.when[hit.first] - start, j = [hit.a, hit.b].map((i) => b.m.items[i].link).find((l) => b.m.links[l].parent >= 0 && b.m.links[l].joint !== "free");
      return { went, seconds: secs, end: "Parts hit each other", check: { id: "works", group: "works", name: "Doing its job in the simulator", state: "stop", over: 1 / (1 + t / 10) + 0.2, at: t, says: `${p === q ? `Two of the same, the ${p}s,` : `The ${p} and the ${q}`} ran into each other ${soon(t)}, ${Math.max(0.1, hit.deep).toFixed(1)} mm deep${j === undefined ? "" : `, as the ${jointName(b.m.links[j].name)} moved`}. Give them more room, or stop it going that far.`, pairs: hits.map((h): [string, string] => [b.m.items[h.a].key, b.m.items[h.b].key]) } }; }
    const bad = s.broke || (fell ? (b.m.strips.length ? "It flew into the ground" : "It fell over") : ""), moves = !!(b.m.legs || b.m.wheels.length || b.m.rotors.length || b.m.jets.length), idle = !bad && moves && tasks.length > 0 && went < 0.05 && busy > 0 && secs >= Math.min(SHOWS, most) - 0.1 && !b.m.play.start?.toString().includes("held");
    return { went, seconds: secs, end: bad || said, check: { id: "works", group: "works", name: "Doing its job in the simulator", state: bad ? "stop" : idle ? "warn" : "ok", over: bad ? 1 / (1 + secs / 10) + 0.2 : 0, at: bad ? secs : undefined, says: bad ? `${bad} ${soon(secs)}${said ? `, while it was busy with: ${said.toLowerCase()}` : ""}.` : idle ? "It was told to move and hardly did." : `Ran for ${secs.toFixed(0)} seconds${went > 0.2 ? `, moved ${went.toFixed(1)} m` : ""}${said ? `. Last thing it did: ${said.charAt(0).toLowerCase()}${said.slice(1)}` : ""}.` } };
  } finally { s.free(); }
}
/** Numbers somebody set themselves that it misses, however little. It works, but it isn't what they asked for, and whoever shows it has to say so. */
export const missed = (list: Check[]): Check[] => list.filter((c) => c.group === "asked" && c.state === "warn" && c.over > 0 && !c.near);
export const worst = (list: Check[]): State => (list.some((c) => c.state === "stop") ? "stop" : list.some((c) => c.state === "warn") ? "warn" : "ok");
/** The same, for the parts of it that are there. What's still missing is said, and the rest can be tried and mended all the same. */
export const sofar = (list: Check[]): State => worst(list.filter((c) => !c.open));
/** One number for how far off a design is. 0 means nothing fails. */
export const off = (list: Check[]) => list.reduce((a, c) => a + (c.open ? 0 : c.state === "stop" ? Math.max(0.05, c.over) : c.group === "asked" || c.group === "strength" ? Math.max(0, c.over) : 0), 0);
