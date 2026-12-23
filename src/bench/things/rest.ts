// A test for something with no motor in it: it stands there, and people brush past it, knock it, lean on it, load it and drop it.
import { add, times, turned, euler, type Vec } from "../sim/engine";
import type { Built, Item, Machine } from "../machine/model";
import type { Thing } from "../machine/place";
import { wait, type Job, type Play, type Sim, type Skill } from "../machine/play";

export type Resting = {
  /** Where it's tried out. The bench top by default. */ where?: string[];
  /** Fixed to a wall, hung up, worn or held, so it can't fall over. */ held?: boolean; /** Where it's held, m. */ at?: Vec;
  /** Lies flat or rolls about, so there's no falling over to test. */ loose?: boolean;
  /** Kilograms put on it, where in mm, and what they are. */ load?: { kg: number; at: Vec; says: string; /** Seconds. */ for?: number };
  /** What it's tried with first and what the page says. */ hint?: string; far?: number; from?: Vec; things?: Thing[];
  /** Stands on wheels, and this way is ahead: somebody pushes it. */ rolls?: Vec;
  /** Its own jobs, on top of these. */ more?: (s: Sim) => { skills: Record<string, () => Job>; hud?: () => [string, string][]; tick?: (dt: number) => void }; jobs?: Skill[]; self?: string[]; fast?: number;
};
const DEG = 180 / Math.PI;
/** How far something leans before it goes over, in degrees: the nearest edge of what it stands on against how high its weight is. */
export function leans(b: Built): { deg: number; edge: number; high: number } {
  const all = points(b), low = all.reduce((m, p) => Math.min(m, p[2]), Infinity), base = hullOf(all.filter((p) => p[2] < low + 1.2).map((p) => [p[0], p[1]])), c = b.com.map((v) => v * 1000); let edge = Infinity;
  base.forEach((p, i) => { const q = base[(i + 1) % base.length], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(d[0], d[1]); if (l > 1e-6) edge = Math.min(edge, (d[0] * (c[1] - p[1]) - d[1] * (c[0] - p[0])) / l); });
  const high = c[2] - low; if (!Number.isFinite(edge)) edge = 0; return { deg: Math.atan2(edge, high) * DEG, edge, high };
}
/** Every corner of everything on it, where it stands, in millimetres. Things worn, held or put on it by somebody don't count. */
export function points(b: Built, skip: (type: string, it: Item) => boolean = () => false): Vec[] {
  const out: Vec[] = []; b.m.items.forEach((it, n) => { if (it.own || skip(it.type, it)) return; const l = b.rest[it.link], R = times(l.turn, euler(it.turn)), at = add(l.at, turned(l.turn, it.at)); for (const s of b.shapes[n]) for (let i = 0; i < s.positions.length; i += 3) out.push(add(at, turned(R, [s.positions[i], s.positions[i + 1], s.positions[i + 2]]))); }); return out;
}
/** The outline round a cloud of points, anticlockwise. */
export function hullOf(list: [number, number][]): [number, number][] {
  const p = [...new Map(list.map((q) => [`${q[0].toFixed(2)},${q[1].toFixed(2)}`, q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p; const half = (l: typeof p) => { const o: typeof p = []; for (const q of l) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (q[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (q[0] - o[o.length - 2][0]) <= 1e-9) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half([...p].reverse())];
}
/** Little balls where it can touch the ground: right round the bottom, and out at every side for when it's lying down. */
function skin(b: Built, m: Machine, rolls?: boolean) {
  if (m.feet.length || (m.wheels.length && !rolls)) return; const on = new Set(m.wheels.map((w) => w.link)), all = points(b, (_, it) => on.has(it.link)); if (!all.length) return; const low = all.reduce((m, p) => Math.min(m, p[2]), Infinity), base = hullOf(all.filter((p) => p[2] < low + 0.6).map((p) => [p[0], p[1]])), step = Math.max(1, Math.floor(base.length / 12)), r = 1.5, list: Vec[] = base.filter((_, i) => i % step === 0).map(([x, y]): Vec => [x, y, low]);
  for (let i = 0; i < 40; i++) { const z = 1 - (2 * (i + 0.5)) / 40, a = i * 2.39996, s = Math.sqrt(1 - z * z), d: Vec = [s * Math.cos(a), s * Math.sin(a), z]; let best = all[0], far = -Infinity; for (const p of all) { const v = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (v > far) { far = v; best = p; } } list.push(best); }
  const mid = b.com.map((v) => v * 1000), seen: Vec[] = []; for (const p of list) { if (seen.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 3)) continue; seen.push(p); const d = [mid[0] - p[0], mid[1] - p[1]], l = Math.hypot(d[0], d[1]) || 1; m.feet.push({ link: 0, at: [p[0] + (d[0] / l) * Math.min(r, l), p[1] + (d[1] / l) * Math.min(r, l), p[2] + (p[2] > mid[2] ? -r : r)], r, mu: 0.5 }); }
}
/** Gives a finished design somewhere to stand and something to go through. */
export function rest(m: Machine, o: Resting = {}): void {
  const was = m.after; let kg = 1, tall = 100, lean = 90, wide = 100, low = 0; if (o.held) m.hung = true;
  m.after = (b) => { was?.(b); low = b.lo[2]; kg = Math.max(0.01, b.kg); tall = b.hi[2] - b.lo[2]; wide = Math.max(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1]); lean = o.held || o.loose ? 90 : leans(b).deg; if (!o.held) skin(b, m, !!o.rolls); if (!o.held && !o.loose) m.facts.push({ id: "lean", label: "Leans before it falls over", value: Math.round(lean), unit: "°", better: "more" }); };
  const stands = !o.held && !o.loose, jobs: Skill[] = [...(o.load ? [{ id: "load", name: "Load it", says: `put ${o.load.says} on it` }] : []), ...(stands ? [{ id: "brush", name: "Brush past", says: "somebody brushes past it" }, { id: "knock", name: "Knock it", says: "knock it hard enough to tip it over" }] : []), ...(!o.held ? [{ id: "drop", name: "Drop it", says: "let go of it a metre up" }] : []), ...(o.rolls ? [{ id: "push", name: "Push it along", says: "give it a push and see how far it rolls" }] : []), ...(o.jobs ?? [])];
  const play: Play = {
    places: o.where ?? ["bench"], start: () => ({ at: o.at ?? [0, 0, (o.held ? 0.25 : 0) - low / 1000], held: o.held }), dt: 0.001, every: 5, sticks: [], skills: jobs, hint: o.hint ?? (o.load ? "Load it, then knock it." : stands ? "Brush past it, then knock it." : o.held ? "" : "Drop it."), things: o.things, fast: o.fast,
    self: (o.self ?? [...(o.load ? ["load"] : []), ...(stands ? ["brush"] : []), ...(o.rolls ? ["push"] : [])]).map((d) => ({ do: d })), view: { from: o.from ?? [1, -0.95, 0.55], far: o.far ?? 1.15 },
    brain: (s) => {
      const mine = o.more?.(s), home = [...s.w.poses.slice(0, 7)], tilt = () => Math.acos(Math.min(1, Math.max(-1, s.turn[8]))) * DEG; let most = 0, hard = 0, off = false;
      /** A push at some height for a moment. */ function* shoved(n: number, secs: number, says: string): Job { const end = s.w.t + secs; while (s.w.t < end) { s.w.push(0, [0, 0, (tall * 0.9) / 1000], [n, 0, 0]); yield says; } }
      /** Waits, saying how it stands now, not how it stood when the wait began. */ function* watch(secs: number, over: string, fine: string, at = 20): Job { const end = s.w.t + secs; while (s.w.t < end) yield tilt() > at ? over : fine; }
      const up = () => { s.w.put_(0, [...home]); most = 0; };
      return {
        tick(dt) { if (stands) most = Math.max(most, tilt()); hard = Math.max(hard, Math.hypot(...s.feels) / 9.81); mine?.tick?.(dt); },
        hud: () => [...(stands ? [["Leaning", `${tilt().toFixed(0)}°`] as [string, string], ["Goes over at", `${lean.toFixed(0)}°`] as [string, string]] : []), ...(mine?.hud?.() ?? [])],
        down: () => (stands && !off && tilt() > 60 ? "It fell over" : ""), up,
        skills: {
          *load() { const L = o.load!, end = s.w.t + (L.for ?? 2.5); while (s.w.t < end) { const f = Math.min(1, (s.w.t - end + (L.for ?? 2.5)) / 0.6); s.w.push(0, [L.at[0] / 1000, L.at[1] / 1000, L.at[2] / 1000], [0, 0, -9.81 * L.kg * f]); yield `${L.says} on it`; } yield* watch(0.6, "It went over", "It took that"); },
          *brush() { yield* wait(s, 0.4); yield* shoved(Math.min(25, 0.12 * 9.81 * kg), 0.4, "Somebody brushes past"); yield* watch(1.6, "It went over", "Still standing"); },
          *knock() { off = true; yield* wait(s, 0.3); /* Enough speed at the top to lift its weight over the edge, half as much again. */ const h = tall / 1000, w = wide / 2000, need = kg * 9.81 * Math.max(0.002, Math.hypot(w, h / 2) - h / 2), v = Math.sqrt((2 * need) / kg) * 1.5; yield* shoved((kg * v * 0.6) / 0.08, 0.08, "A good knock"); yield* watch(2.2, "Over it goes", "Rocking", 40); yield* watch(0.8, "Standing it up again", "It rocked and stayed up", 40); if (tilt() > 5) up(); off = false; },
          *drop() { off = true; const p = [...home]; p[2] += 1; s.w.put_(0, p); hard = 0; yield* wait(s, 0.05, "Letting go"); yield* wait(s, 1.6, "Falling from a metre up"); yield* wait(s, 1, "It landed"); up(); off = false; },
          *push() { const d = o.rolls!, a = s.w.place(0), far = () => { const p = s.w.place(0); return Math.hypot(p[0] - a[0], p[1] - a[1]); }, end = s.w.t + 0.8, f = Math.min(300, kg * 0.9); while (s.w.t < end) { s.w.push(0, [0, 0, (low + tall * 0.3) / 1000], [d[0] * f, d[1] * f, 0]); yield "Pushing it"; } const stop = s.w.t + 4; while (s.w.t < stop && Math.hypot(...s.w.speed(0)) > 0.02) yield `Rolled ${far().toFixed(1)} m`; yield* wait(s, 0.6, `It rolled ${far().toFixed(1)} m`); up(); },
          ...(mine?.skills ?? {}),
        },
      };
    },
  };
  m.play = play;
}
