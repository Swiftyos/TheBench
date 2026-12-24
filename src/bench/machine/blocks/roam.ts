// Jobs for anything that travels: going places, following, patrolling, cleaning, mowing, fetching, reading a line.
import { clamp, wrapAngle, type Vec } from "../../sim/engine";
import { goTo, near, wait, type Job, type Sim, type Specks } from "../play";
import { bitOf, thing, type Thing } from "../place";
import { box, join } from "../solid";
import type { Kit } from "./kit";

/** Dirt, grass or snow spread over the floor, for things that clear it. */
export function scatter(s: Sim, n: number, w: number, d: number, o: { color: string; size: number; tall?: boolean; z?: number }): Specks {
  const at = new Float32Array(n * 3); let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < n; i++) for (let t = 0; t < 12; t++) { const x = (rnd() - 0.5) * w, y = (rnd() - 0.5) * d; at.set([x, y, o.z ?? 0.004], i * 3); if (!s.blocked([x, y, 0], 0.02)) break; }
  const k: Specks = { at, on: new Uint8Array(n).fill(1), color: o.color, size: o.size, changed: 1, tall: o.tall }; s.specks.push(k); return k;
}
/** Clears specks in a patch beside the machine. Returns how many went. */
export function clear(s: Sim, k: Specks, x: number, wide: number, long = 0.03): number { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), p = s.at; let gone = 0; for (let i = 0; i < k.on.length; i++) { if (!k.on[i]) continue; const dx = k.at[i * 3] - p[0], dy = k.at[i * 3 + 1] - p[1], u = dx * c + dy * n, v = -dx * n + dy * c; if (Math.abs(u - x) < long && Math.abs(v) < wide / 2) { k.on[i] = 0; gone++; } } if (gone) k.changed++; return gone; }
/** A black line on the floor for line followers: a rounded loop. */
export const LOOP = (t: number): [number, number] => { const a = t * 2 * Math.PI; return [0.95 * Math.cos(a) * (1 + 0.22 * Math.cos(3 * a)), 0.8 * Math.sin(a) * (1 + 0.16 * Math.cos(2 * a))]; };
export const lineThing = (): Thing => thing("line", "the line", [0, 0, 0], [bitOf(join(...Array.from({ length: 96 }, (_, i) => { const p = LOOP(i / 96), q = LOOP((i + 1) / 96), a = Math.atan2(q[1] - p[1], q[0] - p[0]), l = Math.hypot(q[0] - p[0], q[1] - p[1]) * 1000; return { ...box(l + 8, 20, 1.5), at: [((p[0] + q[0]) / 2) * 1000, ((p[1] + q[1]) / 2) * 1000, 1] as Vec, turn: [0, 0, (a * 180) / Math.PI] as Vec }; })), "#1b1c1e")], []);
export const onLine = (x: number, y: number) => { let best = 9; for (let i = 0; i < 160; i++) { const p = LOOP(i / 160); best = Math.min(best, Math.hypot(p[0] - x, p[1] - y)); } return best < 0.012; };

/** Drives straight along a line to a spot, over whatever is on it. It takes one run-up when it's stopped. Gives back whether it got there. */
function* straight(s: Sim, to: Vec, fast: number, says: string): Generator<string | void, boolean, void> {
  const from = s.at, long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1e-6, d = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]; let best = Infinity, since = s.w.t, tries = 0, back = 0; const end = s.w.t + 40 + long * 8;
  for (;;) {
    const p = s.at, on = (p[0] - from[0]) * d[0] + (p[1] - from[1]) * d[1], left = long - on; if (left < 0.12) { s.want.x = 0; s.want.r = 0; return Math.abs((p[1] - from[1]) * d[0] - (p[0] - from[0]) * d[1]) < 0.9; } if (s.turn[8] < 0.3 || s.w.t > end || s.broke) { s.want.x = 0; s.want.r = 0; return false; }
    if (left < best - 0.04) { best = left; since = s.w.t; } else if (s.w.t > back && s.w.t - since > 5) { if (tries++) { s.want.x = 0; s.want.r = 0; return false; } back = s.w.t + 1.4; since = back; best = Infinity; }
    if (s.w.t < back) { s.want.x = -0.7; s.want.r = 0; yield "Backing up for another go"; continue; }
    /* It aims for a point a little way ahead on the line, so being knocked sideways doesn't take it round the end. */ const at = Math.min(long + 0.4, on + 0.7), g = s.toward([from[0] + d[0] * at, from[1] + d[1] * at, 0]); s.want.r = clamp(g.turn * 1.6, -1, 1); s.want.x = fast * clamp(1.25 - Math.abs(g.turn) * 1.3, 0, 1); yield says;
  }
}
/** Tries the place's course: one thing after another, easiest first, until something is too much for it. */
export function* tackle(s: Sim, o: { fast: number; dodge: number }, say: (t: string) => void): Job {
  const all = s.place.course ?? []; let past = ""; if (!all.length) { say("there isn't one here"); yield* wait(s, 1.5, "There's no course here"); return; } say("just started");
  for (const leg of all) { for (const p of leg.by ?? []) yield* goTo(s, p, { near: 0.4, fast: o.fast, dodge: o.dodge, says: `Going round to ${leg.name}` }); let ok = false; if (leg.by && s.toward(leg.by[leg.by.length - 1]).far > 1) ok = false; else if (leg.round) { yield* goTo(s, leg.to, { near: 0.5, fast: o.fast * 0.8, dodge: o.dodge, says: `Picking a way through ${leg.name}` }); ok = s.toward(leg.to).far < 0.8; } else ok = yield* straight(s, leg.to, o.fast * 0.8, `Trying ${leg.name}`);
    if (!ok) { say(`${past ? `past ${past}, ` : ""}${s.turn[8] < 0.3 ? "tipped over on" : "stopped by"} ${leg.name}`); yield* wait(s, 1.5, `Stopped by ${leg.name}`); return; } past = leg.name; say(`past ${past}`); }
  say("got past everything"); yield* wait(s, 1.5, "Got past everything");
}

/** Gives a travelling machine its places and its jobs. Called once by whatever moves it. */
export function roam(k: Kit) {
  if (k.gear.roams) return; k.gear.roams = true; const outdoors = k.o.lives === "outside" || k.has("mower") || k.has("wheels") && k.sets[k.of("wheels")[0].id].plan === "tracks", legs = k.gear.legs as number | undefined;
  if (!k.places.length) k.places = k.has("line") ? ["bench"] : [...(outdoors ? ["garden", "flat", "field"] : ["flat", "garden"]), "rocks", "steps", "rough"]; if (k.has("line")) { k.things.push(lineThing()); k.start = () => { const a = LOOP(0), b = LOOP(0.01); return { at: [a[0], a[1], 0], yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }; }
  const quick = k.gear.slides ? 0.4 : 1, dodge = k.gear.slides ? 0.8 : legs ? 0.4 : 0.32, far = Math.max(0.18, (k.gear.size[0] as number) / 1000);
  k.skill({ id: "goto", name: "Go to", says: "travel to a named place or thing", needs: "spot" }); k.skill({ id: "patrol", name: "Patrol", says: "go round every place in turn, keeping watch" });
  if (!k.has("line")) k.skill({ id: "course", name: "Try the course", says: "go straight at each obstacle in turn, easiest first, and find out how far it gets (rocks, steps or rough ground)" });
  k.act((s) => { let note = ""; return { hud: () => (note ? [["Course", note]] : []) as [string, string][], skills: {
    course: () => tackle(s, { fast: quick, dodge }, (t) => { note = t; }),
    *goto(a) { yield* goTo(s, a.at ?? [0, 0, 0], { near: a.thing && s.place.things.some((t) => t.id === a.thing) ? far + 0.35 : 0.25, fast: quick, dodge, says: `Going to ${name(s, a.thing)}` }); yield* wait(s, 0.6, "There"); },
    *patrol() { for (const [, p] of Object.entries(s.place.spots).slice(0, 5)) { yield* goTo(s, p.at, { near: 0.35, fast: quick * 0.9, dodge, says: `Patrolling: ${p.name}` }); yield* look(s, 1.6); } },
  } }; });
  if (!k.has("line", "brush", "mower")) k.self.push({ do: "patrol" }, { do: "goto", at: outdoors ? "home" : "dock" });
}
export const name = (s: Sim, id?: string) => (id && (s.place.spots[id]?.name ?? s.place.things.find((t) => t.id === id)?.name)) || "the spot";
/** Turns this way and that, as if looking around. */
export function* look(s: Sim, seconds: number, says = "Looking around"): Job { const end = s.w.t + seconds, y0 = s.yaw; while (s.w.t < end) { s.want.x = 0; s.want.r = clamp(wrapAngle(y0 + 0.7 * Math.sin(((end - s.w.t) / seconds) * Math.PI * 2) - s.yaw) * 2, -0.6, 0.6); yield says; } s.want.r = 0; }
/** Turns on the spot to face something. */
export function* face(s: Sim, to: Vec, says: string, close = 0.08): Job { const end = s.w.t + 6; while (s.w.t < end) { const g = s.toward(to); if (Math.abs(g.turn) < close) break; s.want.x = 0; s.want.r = clamp(g.turn * 1.8, -0.8, 0.8); yield says; } s.want.r = 0; }
export { near };
