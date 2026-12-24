// What somebody does with whatever moves: opens the lid, turns the crank, pulls out the drawer. In the test bench a hand does it, no stronger than what's on the hinge needs, and it lets go again afterwards.
import type { Built } from "../machine/model";
import { wait, type Job, type Sim, type Skill } from "../machine/play";
import { add, cross, dot, sub, turned, unit, type Vec } from "../sim/engine";
import type { Motion } from "./pieces";
import type { Resting } from "./rest";
import type { Thing } from "./thing";

const DEG = Math.PI / 180, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), Up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** Degrees or millimetres to what the simulator counts in: radians or metres. */
export const siOf = (q: Pick<Motion, "joint">) => (q.joint === "hinge" ? DEG : 1e-3);
/** Goes round and round, with no end to come to. */
export const spins = (q: Pick<Motion, "joint" | "lo" | "hi">) => q.joint === "hinge" && q.hi - q.lo >= 359;
/** Those that others ride on come first, because that's how the simulator wants them. One that rides on nothing known rides on the thing itself. */
export function inOrder(list: Motion[]): Motion[] {
  const out: Motion[] = [], by = new Map(list.map((q) => [q.id, q])), go = (q: Motion, from: Set<string>) => { if (out.some((x) => x.id === q.id)) return; const up = q.on && q.on !== q.id && !from.has(q.on) ? by.get(q.on) : undefined; if (up) go(up, new Set([...from, q.id])); out.push(up ? q : { ...q, on: undefined }); }; for (const q of list) go(q, new Set()); return out;
}
/** Where something is that another one moves, for any place of that one. Degrees or millimetres, both. A table for one whole turn goes on for every turn after it. */
export function ledTo(by: NonNullable<Motion["by"]>, at: number): number {
  if ("ratio" in by) return at * by.ratio; const t = by.table, n = t.length; if (n < 2) return t[0]?.[1] ?? 0; const a = t[0][0], span = t[n - 1][0] - a, turns = span >= 359 ? Math.floor((at - a) / span) : 0, x = at - turns * span, more = turns * (t[n - 1][1] - t[0][1]);
  if (x <= a) return t[0][1] + more; if (x >= a + span) return t[n - 1][1] + more; let i = 1; while (t[i][0] < x) i++; const [p, f] = t[i - 1], [q, g] = t[i]; return f + ((g - f) * (x - p)) / Math.max(1e-9, q - p) + more;
}
/** Everything the test bench needs to work the joints of a design. `links` says which link each motion got. */
export function hands(k: Thing, all: Motion[], links: Map<string, { n: number }>): Pick<Resting, "jobs" | "more" | "self"> {
  if (!all.length) return {}; const n = (q: { id: string }) => links.get(q.id)!.n, has = (q: Motion) => q.by && q.by.id !== q.id && links.has(q.by.id), free = all.filter((q) => !has(q)), led: Motion[] = []; for (let more = true; more; ) { more = false; for (const q of all) if (has(q) && !led.includes(q) && (free.some((f) => f.id === q.by!.id) || led.some((f) => f.id === q.by!.id))) { led.push(q); more = true; } }
  const leads = new Set(led.map((q) => q.by!.id)), grip = new Map<string, number>(); for (const q of free) k.drive(q.id, n(q), { mode: spins(q) ? "speed" : "angle", kp: 1, kd: 0.1, max: 1e-6, open: true });
  // Cranks and what they move only ever go together, so nothing may look at one of them alone. It gets its real limits back once it runs.
  for (const q of all) if (leads.has(q.id) || led.includes(q)) Object.assign(k.m.links[n(q)], { lo: -5e-5, hi: 5e-5, span: spins(q) ? [-1e9, 1e9] : [q.lo * siOf(q), q.hi * siOf(q)] });
  if (led.length) k.m.leads = led.map((q) => ({ link: n(q), by: links.get(q.by!.id)!.n, ...("ratio" in q.by! ? { ratio: q.by.ratio } : { table: q.by!.table }) }));
  const was = k.m.after; k.m.after = (b: Built) => {
    was?.(b); for (const q of free) {
      // How hard it is to turn or lift: all that's on it, however far out it sits.
      const i = n(q), L = b.m.links[i], P = b.rest[i], u = unit(turned(P.turn, L.axis)), on = b.m.links.map((_, j) => { for (let x = j, g = 0; x >= 0 && g < 40; x = b.m.links[x].parent, g++) if (x === i) return true; return false; }), turn = q.joint === "hinge"; let kg = 0, I = 1e-6, moment: Vec = [0, 0, 0];
      b.links.forEach((l, j) => { if (!on[j] || !(l.kg > 0)) return; const c = sub(add(b.rest[j].at, turned(b.rest[j].turn, l.com.map((v) => v * 1000) as Vec)), P.at).map((v) => v / 1000) as Vec, h = dot(c, u); kg += l.kg; I += l.kg * (dot(c, c) - h * h) + Math.max(...l.spin.slice(0, 3)); moment = add(moment, c.map((v) => v * l.kg) as Vec); });
      const G = 9.81 * Math.hypot(...cross(moment, u)), d = b.m.drives.find((x) => x.name === q.id)!, w = 2 * Math.PI * 2.5; if (turn) { d.kp = I * w * w + 8 * G; d.kd = spins(q) ? Math.max(0.01, I * 25) : 1.8 * Math.sqrt(d.kp * (I + L.armature)); grip.set(q.id, 3 * G + 30 * I + 0.15); if (q.stays) L.friction = Math.max(L.friction, 1.4 * G + 0.01); } else { d.kp = kg * w * w + 40; d.kd = 1.8 * Math.sqrt(d.kp * (kg + L.armature)); grip.set(q.id, kg * 9.81 * 2 + 15); if (q.stays) L.friction = Math.max(L.friction, 1.4 * kg * 9.81); }
    }
  };
  // Two doors opened with the same words are one job.
  const acts = new Map<string, Motion[]>(); for (const q of free) acts.set(q.says, [...(acts.get(q.says) ?? []), q]); const jobs = [...acts].map(([says, l]): Skill & { l: Motion[] } => ({ id: `do-${l[0].id}`, name: says, says: low(says), l }));
  return {
    jobs: jobs.map(({ l: _, ...j }) => j), self: jobs.slice(0, 5).map((j) => j.id),
    more: (s: Sim) => {
      const hold = (l: Motion[], on: boolean) => { for (const q of l) s.w.set("motor", s.motor(q.id), 2, on ? (grip.get(q.id) ?? 1) : 1e-6); }, limits = (q: Motion, lo: number, hi: number) => { s.w.set("body", n(q), 2, lo); s.w.set("body", n(q), 3, hi); }; for (const q of led) limits(q, -1e9, 1e9); for (const q of free) if (leads.has(q.id)) limits(q, spins(q) ? -1e9 : q.lo * siOf(q), spins(q) ? 1e9 : q.hi * siOf(q));
      /** Takes them all to a share of the way, gently. */ function* go(l: Motion[], ends: number[], says: string): Job { const from = l.map((q) => s.joint(q.id).q), secs = clamp(Math.max(...l.map((q, i) => Math.abs(ends[i] * siOf(q) - from[i]) / (q.joint === "hinge" ? 1.7 : 0.35))), 0.6, 4), t0 = s.w.t; while (s.w.t < t0 + secs) { const f = (s.w.t - t0) / secs, e = f * f * (3 - 2 * f); l.forEach((q, i) => s.drive(q.id, from[i] + (ends[i] * siOf(q) - from[i]) * e)); yield says; } l.forEach((q, i) => s.drive(q.id, ends[i] * siOf(q))); }
      const skills: Record<string, () => Job> = {}; for (const { id, name, l } of jobs) skills[id] = function* () {
        const round = l.filter(spins), rest = l.filter((q) => !spins(q)); hold(l, true); if (rest.length) { const far = rest.map((q) => (Math.abs(q.hi) >= Math.abs(q.lo) ? q.hi : q.lo)), back = rest.map((q) => (Math.abs(q.hi) >= Math.abs(q.lo) ? q.lo : q.hi)); yield* go(rest, far, name); yield* wait(s, 0.7, name); if (back.some((v) => Math.abs(v) > 0.5)) { yield* go(rest, back, name); yield* wait(s, 0.4, name); } }
        if (round.length) { for (const q of round) s.drive(q.id, 5); yield* wait(s, 3.2, name); for (const q of round) s.drive(q.id, 0); }
        if (rest.length) yield* go(rest, rest.map(() => 0), "And back again"); hold(l, false); yield* wait(s, 0.8, round.length ? "Letting it run on" : "Let go");
      };
      const show = free.filter((q, i) => free.findIndex((x) => x.p.name === q.p.name) === i).slice(0, 2);
      return {
        skills, hud: () => show.map((q): [string, string] => { const v = s.joint(q.id).q / siOf(q); return [Up(q.p.name), spins(q) ? `${(Math.abs(v) / 360).toFixed(1)} turns` : `${v.toFixed(0)}${q.joint === "hinge" ? "°" : " mm"}`]; }),
        tick() { if (!led.length) return; const now = new Map<string, [number, number]>(free.map((q) => { const j = s.joint(q.id); return [q.id, [j.q / siOf(q), j.v / siOf(q)]]; })); for (const q of led) { const [at, v] = now.get(q.by!.id)!, p = ledTo(q.by!, at), w = (ledTo(q.by!, at + v * 1e-3) - p) / 1e-3; now.set(q.id, [p, w]); s.w.put_(n(q), [p * siOf(q)], true); if (w) s.w.launch(n(q), [w * siOf(q)]); } },
      };
    },
  };
}
