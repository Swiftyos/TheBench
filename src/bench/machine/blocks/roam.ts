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

/** Gives a travelling machine its places and its jobs. Called once by whatever moves it. */
export function roam(k: Kit) {
  if (k.gear.roams) return; k.gear.roams = true; const outdoors = k.o.lives === "outside" || k.has("mower") || k.has("wheels") && k.sets[k.of("wheels")[0].id].plan === "tracks", legs = k.gear.legs as number | undefined;
  if (!k.places.length) k.places = k.has("line") ? ["bench"] : outdoors ? ["garden", "flat", "field"] : ["flat", "garden"]; if (k.has("line")) { k.things.push(lineThing()); k.start = () => { const a = LOOP(0), b = LOOP(0.01); return { at: [a[0], a[1], 0], yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }; }
  const quick = k.gear.slides ? 0.4 : 1, dodge = k.gear.slides ? 0.8 : legs ? 0.4 : 0.32, far = Math.max(0.18, (k.gear.size[0] as number) / 1000);
  k.skill({ id: "goto", name: "Go to", says: "travel to a named place or thing", needs: "spot" }); k.skill({ id: "patrol", name: "Patrol", says: "go round every place in turn, keeping watch" });
  k.act((s) => ({ skills: {
    *goto(a) { yield* goTo(s, a.at ?? [0, 0, 0], { near: a.thing && s.place.things.some((t) => t.id === a.thing) ? far + 0.35 : 0.25, fast: quick, dodge, says: `Going to ${name(s, a.thing)}` }); yield* wait(s, 0.6, "There"); },
    *patrol() { for (const [, p] of Object.entries(s.place.spots).slice(0, 5)) { yield* goTo(s, p.at, { near: 0.35, fast: quick * 0.9, dodge, says: `Patrolling: ${p.name}` }); yield* look(s, 1.6); } },
  } }));
  if (!k.has("line", "brush", "mower")) k.self.push({ do: "patrol" }, { do: "goto", at: outdoors ? "home" : "dock" });
}
export const name = (s: Sim, id?: string) => (id && (s.place.spots[id]?.name ?? s.place.things.find((t) => t.id === id)?.name)) || "the spot";
/** Turns this way and that, as if looking around. */
export function* look(s: Sim, seconds: number, says = "Looking around"): Job { const end = s.w.t + seconds, y0 = s.yaw; while (s.w.t < end) { s.want.x = 0; s.want.r = clamp(wrapAngle(y0 + 0.7 * Math.sin(((end - s.w.t) / seconds) * Math.PI * 2) - s.yaw) * 2, -0.6, 0.6); yield says; } s.want.r = 0; }
/** Turns on the spot to face something. */
export function* face(s: Sim, to: Vec, says: string, close = 0.08): Job { const end = s.w.t + 6; while (s.w.t < end) { const g = s.toward(to); if (Math.abs(g.turn) < close) break; s.want.x = 0; s.want.r = clamp(g.turn * 1.8, -0.8, 0.8); yield says; } s.want.r = 0; }
export { near };
