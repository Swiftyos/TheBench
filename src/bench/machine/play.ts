// A machine running in a place. The brain turns "go forward a bit" into motor commands; skills string those together into jobs.
import { pilotOf, roomFor, somebody, You } from "./stand";
import { eyesOf, type Eye } from "./eyes";
import { add, clamp, dot, rollOf, pitchOf, sub, Tape, turned, unturned, wrapAngle, World, yawOf, type Engine, type Mat, type Vec } from "../sim/engine";
import { record, type Built } from "./model";
import { PLACES, recordPlace, type Place, type Thing } from "./place";
import { Senses } from "./senses";
import type { Link } from "../control/rc";
import { airIn, chill, weatherOf, type Weather } from "./weather";

/** Where the sticks are, -1 to 1: ahead, left, up, turn left. Machines with more to move use `extra`. */
export type Want = { x: number; y: number; z: number; r: number; extra: Record<string, number> };
export type Stick = { id: string; name: string; keys: [string, string]; at: "x" | "y" | "z" | "r" | string; /** Stays where you leave it. */ stays?: boolean };
export type Brain = { /** Where a controller plugs in, for something flown with one. Nothing listens to it until something has been sent. */ radio?: Link; tick(dt: number, want: Want): void; /** A few live numbers for the screen. */ hud?(): [string, string][]; skills?: Record<string, (arg: Arg) => Job>; /** Paints a screen on the machine. */ paint?: Record<string, (c: CanvasRenderingContext2D, w: number, h: number) => void>; /** What to look at, if not the machine. */ eye?(): Vec; /** Says so when it has fallen over, and how to set it back on its feet. */ down?(): string; up?(): void };
/** Things that show and that nothing bumps into: a parachute, a line, what's being sprayed, and whether its coloured lights are on. */
export type Shows = { chute?: { knot: Vec; way: Vec; r: number; open: number }; line?: [Vec, Vec]; sprays?: { from: Vec[]; kind: "water" | "seed" }; dark?: boolean };
export type Job = Generator<string | void, void, void>;
export type Arg = { at?: Vec; thing?: string; n?: number; text?: string };
export type Skill = { id: string; name: string; says: string; needs?: "spot" | "thing" | "number"; unit?: string; min?: number; max?: number; usual?: number };
export type Task = { do: string; at?: string; n?: number };
export type Play = {
  places: string[]; start(p: Place): { at: Vec; yaw?: number; held?: boolean }; dt: number; every: number; sticks: Stick[]; skills: Skill[]; hint: string;
  /** Things only this machine's test needs, such as blocks to sort. */ things?: Thing[]; /** It flies, so the wind where it is has real swirls in it, even when nobody has said what the weather is. */ blown?: boolean; /** What "let it run itself" does. */ self: Task[]; brain(s: Sim): Brain; view?: { far?: number; from?: Vec; follow?: boolean };
  /** Its own program, when that's what is really running here, such as main.py. */ runs?: string; /** The computer in it, or nothing if it has none. Left out when nobody has said. */ computer?: string;
  /** How fast time runs, for slow jobs such as printing. */ fast?: number; water?: number; ready?(s: Sim): void };
/** Little things scattered about, such as dirt or grass. */
export type Specks = { at: Float32Array; on: Uint8Array; color: string; size: number; changed: number; tall?: boolean };

/** Where a robot on wheels turns about when it turns on the spot, in metres ahead of its middle, with its weight balancing at `x`. Wheels with more weight on them slide less, so the point sits nearer to those. Worked out by balancing the sideways drag of every wheel, with the turn as fast as the drag allows. */
export function pivot(b: Built, x: number): number {
  const ws = b.m.wheels.map((w) => add(b.rest[w.link].at, w.at)).map((q) => ({ x: q[0] / 1000, y: Math.abs(q[1]) / 1000 })); if (!ws.length) return 0; const lo = Math.min(...ws.map((w) => w.x)), hi = Math.max(...ws.map((w) => w.x)); if (hi - lo < 0.01) return lo;
  const mid = (lo + hi) / 2, lean = ws.reduce((a, w) => a + (w.x - mid) ** 2, 0) / ws.length, load = ws.map((w) => Math.max(0, 1 + ((x - mid) * (w.x - mid)) / lean)), side = (p: number, r: number) => ws.reduce((a, w, i) => a + (load[i] * r * (w.x - p)) / Math.hypot(r * (w.x - p), (1 - r) * w.y, 1e-4), 0);
  const at = (r: number) => { let a = lo, c = hi; for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (side(m, r) > 0) a = m; else c = m; } return (a + c) / 2; }, twist = (r: number) => { const p = at(r); return ws.reduce((a, w, i) => a + (load[i] * ((1 - r) * w.y * w.y - r * (w.x - p) ** 2)) / Math.hypot(r * (w.x - p), (1 - r) * w.y, 1e-4), 0); };
  let a = 0, c = 1; for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (twist(m) > 0) a = m; else c = m; } return at((a + c) / 2);
}
/** Metres ahead of its middle that it balances at, standing as it was built. */
const poise = (b: Built) => b.links.reduce((a, l, i) => a + l.kg * (b.rest[i].at[0] / 1000 + turned(b.rest[i].turn, l.com)[0]), 0) / b.kg;

export class Sim {
  /** Where it turns about when it turns on the spot, metres ahead of its middle. */ readonly hub: number;
  /** How many of the solid shapes are the machine's own, and what it carries. They come first. */ readonly own: number;
  readonly w: World; readonly place: Place; readonly things: Record<string, number>; readonly brain: Brain; readonly want: Want = { x: 0, y: 0, z: 0, r: 0, extra: {} };
  /** Whoever has the controller, if there's somebody to be. */ you?: You;
  lamps: Record<string, string> = {}; shows: Shows = {}; specks: Specks[] = []; trail: Vec[] = []; marks: { at: Vec; c: string; r?: number }[] = []; moved: Record<string, { at: Vec; yaw: number }> = {}; doing = ""; said = ""; broke = ""; clock = 9 * 3600; /** What it sees with. */ readonly eyes: Eye[]; /** What those get back from what everything here is made of. */ readonly senses: Senses;
  /** What a gauge bolted to it would feel: ahead, left, up, in m/s². Standing still reads 9.8 up. */ feels: Vec = [0, 0, 9.80665];
  /** A joint somebody has hold of: it stays where their hand puts it. */ handled: { joint: number; q: number } | null = null;
  private due = 0; private queue: { task: Task; job?: Job }[] = []; private links: Record<string, number>; private motors: Record<string, number>; auto = false; steps = 0; /** How many looks it was touching something at. A knock is often over in less time than there is between two frames. */ bumps = 0; private welds: Record<string, Record<string, number>> = {}; private holds: Record<string, string> = {};
  constructor(readonly e: Engine, readonly b: Built, place?: string | Place, readonly o: { seed?: number; weather?: Weather; /** What time of day it is out of doors. Left out, it's what the place is. */ light?: "day" | "dusk" | "night"; /** Put somebody here to be, if there's nobody with a controller already. */ you?: boolean } = {}) {
    const p = b.m.play, at = typeof place === "object" ? place : (PLACES[place && p.places.includes(place) ? place : p.places[0]] ?? PLACES.bench)(); const usual = p.blown && at.sky !== "indoors" ? { wind: Math.hypot(...(at.wind ?? [0, 0, 0])) } : undefined, sky: Weather | undefined = o.weather ?? usual; this.o = { ...o, weather: sky }; this.place = { ...at, ...(sky ? airIn(sky, at) : {}), ...(at.sky === "indoors" ? {} : { sky: o.light ?? at.sky, fog: sky?.fog, rain: sky?.rain }), things: [...at.things, ...(p.things ?? []), ...(o.you && !pilotOf(at) && roomFor(at) ? [somebody()] : [])] };
    const t = new Tape(); record(e, sky?.temp === undefined ? b : { ...b, m: { ...b.m, packs: b.m.packs.map((x) => chill(x, sky.temp)) } }, t, p.start(this.place)); this.own = t.n.solids; this.things = recordPlace(this.place, t, { water: p.water, weather: sky });
    for (const h of b.m.hands) { this.welds[h.name] = {}; for (const [id, body] of Object.entries(this.things)) if (this.place.things.find((x) => x.id === id)?.kg) this.welds[h.name][id] = t.weld(h.link, body, [h.at[0] / 1000, h.at[1] / 1000, h.at[2] / 1000], [0, 0, 0]); }
    this.hub = b.m.wheels.length ? pivot(b, poise(b)) : 0; this.w = new World(e, t); if (o.seed) this.w.seed(o.seed);
    this.links = Object.fromEntries(b.m.links.map((l, i) => [l.name, i])); this.motors = Object.fromEntries(b.m.drives.map((d, i) => [d.name, i]));
    this.eyes = eyesOf(b.m.items); this.senses = new Senses(this); p.ready?.(this); this.brain = p.brain(this);
    { const who = roomFor(this.place) ? pilotOf(this.place) : undefined; if (who) { let first = this.own; for (const x of this.place.things) { if (x === who) break; first += x.hits.length; } const you = new You(this, who, first); if (you.here) this.you = you; else this.place.things = this.place.things.filter((x) => x !== who); } }
  }
  link(name: string): number { const i = this.links[name]; if (i === undefined) throw new Error(`No link called ${name}`); return i; }
  motor(name: string): number { const i = this.motors[name]; if (i === undefined) throw new Error(`No motor called ${name}`); return i; }
  /** Sets a motor's target: radians, metres or speed, whichever that motor works in. */
  drive(name: string, v: number) { this.w.motor(this.motor(name), v); }
  joint(name: string) { return this.w.joint(this.motor(name)); }
  /** The time to draw it at. The clock goes in steps, and this runs on smoothly between them. */ get now() { return this.w.t + this.due; }
  get at(): Vec { return this.w.place(0); } get turn(): Mat { return this.w.turn(0); } get yaw() { return yawOf(this.turn); } get roll() { return rollOf(this.turn); } get pitch() { return pitchOf(this.turn); }
  /** Speed and spin as the machine feels them: ahead, left, up. */
  get going(): Vec { return unturned(this.turn, this.w.speed(0)); } get spin(): Vec { return unturned(this.turn, this.w.spin(0)); }
  point(link: number | string, mm: Vec): Vec { const i = typeof link === "string" ? this.link(link) : link, p = this.w.place(i), q = turned(this.w.turn(i), [mm[0] / 1000, mm[1] / 1000, mm[2] / 1000]); return [p[0] + q[0], p[1] + q[1], p[2] + q[2]]; }
  thingAt(id: string): Vec { if (this.you?.moved && this.you.thing.id === id) return this.you.at; const i = this.things[id]; if (i !== undefined) return this.w.place(i); const t = this.place.things.find((t) => t.id === id); if (!t) throw new Error(`Nothing here called ${id}`); return this.moved[id]?.at ?? t.at; }
  /** Closes a hand on whatever loose thing is in reach. Returns what it got. */
  grab(hand: string, want?: string): string | undefined { const h = this.b.m.hands.find((x) => x.name === hand)!, at = this.point(h.link, h.at); let best: string | undefined, far = h.reach / 1000; for (const id of Object.keys(this.welds[hand])) { if (want && id !== want) continue; const p = this.thingAt(id), d = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]); if (d < far) { far = d; best = id; } } if (best) { this.drop(hand); this.w.weld(this.welds[hand][best], true); this.holds[hand] = best; } return best; }
  drop(hand: string) { const id = this.holds[hand]; if (id) { this.w.weld(this.welds[hand][id], false); delete this.holds[hand]; } }
  held(hand: string): string | undefined { return this.holds[hand]; }
  /** Moves something that has its own script, such as the cat. */
  shift(id: string, at: Vec, yaw = 0) { this.moved[id] = { at, yaw }; }
  /** Top of the tallest thing near a straight line between two places, so flyers can go over it. */
  tall(a: Vec, b: Vec, wide = 1.5): number {
    let top = 0; const d = [b[0] - a[0], b[1] - a[1]], len = d[0] ** 2 + d[1] ** 2 || 1e-9;
    for (const t of this.place.things) for (const h of t.hits) { const p = this.thingAt(t.id), c = h.at ?? [0, 0, 0], [half, up] = h.box ? [Math.hypot(h.box[0], h.box[1]) / 2, h.box[2] / 2] : h.rod ? [h.rod[0], h.rod[1] / 2] : [h.ball!, h.ball!], k = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / len, 0, 1); if (Math.hypot(p[0] - a[0] - d[0] * k, p[1] - a[1] - d[1] * k) < wide + (half + Math.hypot(c[0], c[1])) / 1000) top = Math.max(top, p[2] + (c[2] + up) / 1000); }
    return top;
  }
  /** Is there anything standing on the floor within `r` of this spot? */
  blocked(p: Vec, r: number, high = 0.3): boolean {
    for (const t of this.place.things) { if (!t.hits.length || t.kg || t.moves) continue; const c = Math.cos(t.yaw ?? 0), n = Math.sin(t.yaw ?? 0), at = this.thingAt(t.id), dx = p[0] - at[0], dy = p[1] - at[1], x = dx * c + dy * n, y = -dx * n + dy * c; for (const h of t.hits) { const q = h.at ?? [0, 0, 0], a = -((h.turn?.[2] ?? 0) * Math.PI) / 180, u0 = x - q[0] / 1000, v0 = y - q[1] / 1000, u = u0 * Math.cos(a) - v0 * Math.sin(a), v = u0 * Math.sin(a) + v0 * Math.cos(a), half = h.box ? h.box[2] / 2 : h.rod ? h.rod[1] / 2 : h.ball!; if (at[2] + (q[2] - half) / 1000 > high) continue; const d = h.box ? Math.hypot(Math.max(0, Math.abs(u) - h.box[0] / 2000), Math.max(0, Math.abs(v) - h.box[1] / 2000)) : Math.hypot(u, v) - (h.rod ? h.rod[0] : h.ball!) / 1000; if (d < r) return true; } } return false;
  }
  toward(p: Vec) { const d = sub(p, this.at); return { far: Math.hypot(d[0], d[1]), turn: wrapAngle(Math.atan2(d[1], d[0]) - this.yaw) }; }
  /** Finds the place or thing a task means. */
  find(id: string | undefined): Arg { if (!id) return {}; const s = this.place.spots[id]; if (s) return { at: s.at, thing: id }; if (this.place.things.some((t) => t.id === id)) return { at: this.thingAt(id), thing: id }; return {}; }
  /** Lines up jobs to do one after another. */
  run(tasks: Task[]) { this.stop(); this.queue = tasks.filter((t) => this.brain.skills?.[t.do]).map((task) => ({ task })); this.auto = this.queue.length > 0; }
  stop() { this.queue = []; this.auto = false; this.doing = ""; Object.assign(this.want, { x: 0, y: 0, z: 0, r: 0 }); }
  get left() { return this.queue.length; }
  private think() {
    const q = this.queue[0]; if (!q) { if (this.auto) this.stop(); return; }
    q.job ??= this.brain.skills![q.task.do]({ ...this.find(q.task.at), n: q.task.n }); const r = q.job.next(); if (typeof r.value === "string") this.doing = r.value; if (r.done) { this.queue.shift(); Object.assign(this.want, { x: 0, y: 0, z: 0, r: 0 }); }
  }
  /** Runs for some seconds of its own time. */
  go(seconds: number) {
    if (this.broke) return; const { dt, every } = this.b.m.play, step = dt * every; this.due = Math.min(this.due + seconds, 0.25 + seconds);
    try { while (this.due >= step) { this.due -= step; this.clock += step; if (this.auto) this.think(); this.brain.tick(step, this.want); if (this.handled) this.w.put_(this.handled.joint, [this.handled.q]); const was = this.w.speed(0); this.w.step(dt, every); if (this.w.touching) this.bumps++; const now = this.w.speed(0); this.feels = unturned(this.turn, [(now[0] - was[0]) / step, (now[1] - was[1]) / step, (now[2] - was[2]) / step + 9.80665]); this.steps++; for (const x of this.eyes) x.step(this, step); if (!Number.isFinite(this.at[0])) throw new Error("The simulation fell over."); } } catch (e) { this.broke = e instanceof Error ? e.message : "The simulation stopped."; }
  }
  free() { this.w.free(); }
}

// ---- things every brain needs ----
export class Pid { private i = 0; private was: number | null = null; private d = 0; constructor(private kp: number, private ki = 0, private kd = 0, private most = 1e9, private soft = 0.02) {} step(err: number, dt: number, rate?: number): number { this.i = clamp(this.i + err * dt * this.ki, -this.most, this.most); const raw = rate !== undefined ? -rate : this.was === null ? 0 : (err - this.was) / dt; this.d += (raw - this.d) * Math.min(1, dt / this.soft); this.was = err; return clamp(this.kp * err + this.i + this.kd * this.d, -this.most, this.most); } reset() { this.i = 0; this.was = null; this.d = 0; } }
export function* wait(s: Sim, seconds: number, says?: string): Job { const end = s.w.t + seconds; while (s.w.t < end) yield says; }
/** Moves toward a target no faster than `rate`. */
export const creep = (now: number, to: number, most: number) => now + clamp(to - now, -most, most);
export const near = (a: Vec, b: Vec, r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;
export const time = (s: number) => { const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; };
export const S = { x: (name = "Forward"): Stick => ({ id: "x", name, keys: ["w", "s"], at: "x" }), y: (name = "Left"): Stick => ({ id: "y", name, keys: ["q", "e"], at: "y" }), z: (name = "Up"): Stick => ({ id: "z", name, keys: ["r", "f"], at: "z" }), r: (name = "Turn left"): Stick => ({ id: "r", name, keys: ["a", "d"], at: "r" }), more: (id: string, name: string, keys: [string, string], stays = true): Stick => ({ id, name, keys, at: id, stays }) };
export { clamp, dot, wrapAngle, weatherOf };
/** Drives anything that steers like a trolley to a spot. Returns when it's there. */
export function* goTo(s: Sim, to: Vec, o: { near?: number; fast?: number; says?: string; turn?: number; dodge?: number; skip?: string } = {}): Job {
  const { near: close = 0.25, fast = 1, turn = 1.6 } = o, start = s.w.t; let stuck = s.at, since = s.w.t, back = 0, over = false;
  while (true) {
    const mid = s.toward(to); if (mid.far < close || s.w.t - start > 120) break;
    // It steers by the point it turns about. Its middle swings round that point, so steering by the middle it could circle a spot close by for ever. Once that point is on the spot it goes straight on until its middle is there too.
    const d = sub(to, add(s.at, [s.hub * Math.cos(s.yaw), s.hub * Math.sin(s.yaw), 0])), g = { far: Math.hypot(d[0], d[1]), turn: wrapAngle(Math.atan2(d[1], d[0]) - s.yaw) }; over ||= g.far < 0.02;
    if (over) { const way = Math.sign(s.hub), left = way * mid.far * Math.cos(mid.turn); if (left < 0.005) break; s.want.r = 0; s.want.x = way * clamp(left / 0.3, 0.25, 0.5); yield o.says; continue; }
    let aim = g.turn, slow = 1;
    if (o.dodge) { const from: Vec = [s.at[0], s.at[1], Math.max(0.05, s.at[2])], fan = [-1.2, -0.8, -0.45, -0.2, 0, 0.2, 0.45, 0.8, 1.2], hits = s.w.rays(from, fan.map((a): Vec => [Math.cos(s.yaw + a), Math.sin(s.yaw + a), 0]), 1.5, 0), room = Math.min(g.far + 0.1, o.dodge); let best = Infinity; fan.forEach((a, i) => { const free = Math.min(...hits.slice(Math.max(0, i - 1), i + 2).map((h) => h.d)), c = Math.abs(wrapAngle(a - clamp(g.turn, -1.2, 1.2))) + (free < room ? (room - free) * 6 : 0); if (c < best) { best = c; aim = Math.abs(g.turn) > 1.4 ? g.turn : a; } }); slow = clamp((Math.min(...hits.slice(3, 6).map((h) => h.d)) - 0.12) / o.dodge, 0.1, 1); }
    if (!near(s.at, stuck, 0.05)) { stuck = s.at; since = s.w.t; } else if (s.w.t - since > 3) { back = s.w.t + 0.8; since = s.w.t; }
    if (s.w.t < back) { s.want.x = -0.6; s.want.r = 0.5; } else { s.want.r = clamp(aim * turn, -1, 1); s.want.x = fast * slow * clamp(1.2 - Math.abs(aim) * 1.3, 0, 1) * clamp(g.far / 0.6, 0.25, 1); }
    yield o.says;
  }
  s.want.x = 0; s.want.r = 0;
}
