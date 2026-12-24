// What a design's cameras and distance sensors see while it's being tried out, and the gimbals that aim them.
// Where to point is worked out here from how the machine is tilted, the way the gimbal's own little computer does it. A drone's gimbal is made of real joints with real motors, in `gimbal.ts`, and this only tells them where to go. One that's a single part, as on a plane, isn't a joint in the engine: its camera is balanced about the point it turns on, so aiming it hardly pushes on whatever carries it.
import { add, euler, flip, mul, times, turned, type Mat, type Vec } from "../sim/engine";
import type { Item } from "./model";
import type { Sim } from "./play";

/** Where it looks from in the part's own millimetres, which way it looks, and which way is up in its picture. `wide` and `tall` are the whole angle it takes in, degrees. `far` is as far as it can measure, metres. */
export type Sees = { kind: "camera" | "scan" | "range"; at: Vec; way: Vec; up: Vec; wide: number; tall: number; far?: number; /** How far below and above level a scanner that turns can see, degrees. */ rise?: [number, number]; gimbal?: Gimbal };
/** `tilt` and `pan` are how far it can be aimed, degrees, up and left being more. A `level` one also keeps its picture level whatever the drone does. `head` is which of the part's pieces turn with the camera, and `arm` which carry it round. `back` is how far behind the camera the arm is held, mm. */
export type Gimbal = { tilt: [number, number]; pan: [number, number]; level: boolean; head: number[]; arm: number[]; back: number; /** The motors that move it, outermost first, when it's made of real joints, and the link they hang from. */ drives?: string[]; on?: number };

const DEG = Math.PI / 180, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const about = { x: (a: number): Mat => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)], y: (a: number): Mat => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)], z: (a: number): Mat => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1] };
/** A turn and a shift: where something in the part's own millimetres has got to. */
export type Shift = { R: Mat; at: Vec };
const STILL: Shift = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], at: [0, 0, 0] };

export class Eye {
  readonly name: string; readonly sees: Sees; /** Where it's been told to point, degrees from straight ahead: left and up are more. */ told = { pan: 0, tilt: 0 }; /** Where it's got to. */ now = { pan: 0, tilt: 0 };
  /** A heat camera has an ordinary one beside it. This says which it's showing. */ heat = true; /** How many times closer it's zoomed in. */ zoom = 1;
  /** How the gimbal's three joints stand, radians: round, over and up. */ private set: Vec = [0, 0, 0]; private face: Mat; private mount: Mat; private sum: Vec = [0, 0, 0]; private was?: Vec;
  constructor(readonly item: Item, name?: string) { const M = euler(item.turn), { way } = item.sees!, /* A range sensor may be screwed on sideways. Its numbers are read out the right way up whichever way that is. */ ups = item.sees!.kind === "range" ? [0, 1, 2].reduce((l, i) => [...l, cross(way, l[i])], [item.sees!.up]) : [item.sees!.up], s = { ...item.sees!, up: ups.reduce((a, b) => (turned(M, b)[2] > turned(M, a)[2] + 0.01 ? b : a)) }; this.sees = s; this.name = name ?? item.name; const left = cross(s.up, s.way); this.face = [s.way[0], left[0], s.up[0], s.way[1], left[1], s.up[1], s.way[2], left[2], s.up[2]]; this.mount = M; }
  get gimbal() { return this.sees.gimbal; }
  /** Moves the aim by some degrees, as far as it goes. */
  aim(pan: number, tilt: number) { const g = this.gimbal; if (g) this.told = { pan: clamp(this.told.pan + pan, ...g.pan), tilt: clamp(this.told.tilt + tilt, ...g.tilt) }; }
  /** Points it at an angle. */
  point(pan: number, tilt: number) { this.told = { pan: 0, tilt: 0 }; this.aim(pan, tilt); }
  step(s: Sim, dt: number) {
    const g = this.gimbal; if (!g) return; const creep = (a: number, b: number) => a + clamp(b - a, -110 * dt, 110 * dt); this.now = { pan: creep(this.now.pan, this.told.pan), tilt: creep(this.now.tilt, this.told.tilt) }; const pan = this.now.pan * DEG, tilt = this.now.tilt * DEG; if (!g.level && !g.drives) { this.set = [pan, 0, tilt]; return; }
    // Which way the camera should face in the world: the way the drone does, turned by the aim, and level. What's left over after the drone's own tilt is for the joints to make up.
    const F = times(s.w.turn(g.on ?? this.item.link), this.mount), ahead = Math.atan2(F[3], F[0]), Q = times(flip(F), times(about.z(ahead + pan), about.y(-tilt))), to: Vec = [clamp(Math.atan2(-Q[1], Q[4]), g.pan[0] * DEG - 0.5, g.pan[1] * DEG + 0.5), clamp(Math.asin(clamp(Q[7], -1, 1)), -0.8, 0.8), clamp(-Math.atan2(-Q[6], Q[8]), g.tilt[0] * DEG - 0.6, g.tilt[1] * DEG + 0.6)];
    if (g.drives) { this.push(s, g.drives, to, dt); return; }
    /* Its little motors are quick, but not instant. */ this.set = this.set.map((a, i) => a + clamp(to[i] - a, -9 * dt, 9 * dt)) as Vec;
  }
  /** Tells real motors where to go. It leads them a little when they have to keep moving, and leans harder on one that's being held off its mark. */
  private push(s: Sim, names: string[], to: Vec, dt: number) { const n = names.length === 3 ? [0, 1, 2] : [2], sign = [1, 1, -1], was = this.was ?? to; names.forEach((name, i) => { const k = n[i], want = to[k] * sign[k], d = s.b.m.drives[s.motor(name)], l = s.b.m.links[d.link], miss = want - s.joint(name).q; this.sum[k] = clamp(this.sum[k] + miss * dt * 12, -0.25, 0.25); s.drive(name, clamp(want + (((to[k] - was[k]) * sign[k]) / dt) * (d.kd / d.kp) + this.sum[k], l.lo - 0.05, l.hi + 0.05)); }); this.was = [...to]; }
  /** Where the gimbal's arm and its camera have turned to, from how they're drawn. */
  get turns(): { arm: Shift; head: Shift } { const g = this.gimbal; if (!g || g.drives) return { arm: STILL, head: STILL }; const [pan, roll, tilt] = this.set, R = times(about.z(pan), about.x(roll)), p: Vec = [-g.back, 0, 0], q = turned(R, p), at: Vec = [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; return { arm: { R, at }, head: { R: times(R, about.y(-tilt)), at } }; }
  /** Where it's looking from, in metres, and which way: ahead, left and up in its picture are the three columns. */
  stand(s: Sim): { from: Vec; R: Mat } { const B = s.w.turn(this.item.link), { head } = this.turns, p = add(this.item.at, turned(this.mount, add(head.at, turned(head.R, this.sees.at)))); return { from: add(s.w.place(this.item.link), turned(B, mul(p, 0.001))), R: times(B, times(this.mount, times(head.R, this.face))) }; }
}
/** Every eye on a design, cameras first. Two the same are numbered. */
export function eyesOf(items: Item[]): Eye[] {
  const l = items.filter((i) => i.sees).sort((a, b) => Number(b.sees!.kind === "camera") - Number(a.sees!.kind === "camera")), many = new Map<string, number>(), n = new Map<string, number>(); for (const i of l) many.set(i.name, (many.get(i.name) ?? 0) + 1);
  return l.map((i) => { const short = i.name.split(",")[0], k = (n.get(i.name) ?? 0) + 1; n.set(i.name, k); return new Eye(i, many.get(i.name)! > 1 ? `${short} ${k}` : short); });
}

const INK = "#eceae2", FAINT = "#ffffff30", HOT = "#d4ff3a";
/** What a distance sensor makes of the place, drawn the way its maker's own program would. A scanner's is a map with the machine in the middle. A small one is a grid of how far off things are. */
export function plot(g: CanvasRenderingContext2D, w: number, h: number, eye: Eye, s: Sim) {
  const { kind, wide, tall, far = 4 } = eye.sees, { from, R } = eye.stand(s), way = (x: number, y: number, z: number) => turned(R, [x, y, z]); g.fillStyle = "#101112"; g.fillRect(0, 0, w, h); g.font = `${Math.round(h / 17)}px sans-serif`; g.lineWidth = 1;
  if (kind === "scan") {
    const n = Math.round(wide), dirs = Array.from({ length: n }, (_, i): Vec => { const a = (i / n - 0.5) * wide * DEG; return way(Math.cos(a), Math.sin(a), 0); }), hits = s.senses.look(eye, from, dirs, far), near = hits.filter((x) => x.d < far * 0.995).map((x) => x.d).sort((a, b) => a - b), /* It zooms to fit most of what it can see. */ most = clamp((near[Math.floor(near.length * 0.9)] ?? far) * 1.15, Math.min(1.5, far), far), k = (h * 0.47) / most, X = w / 2, Y = h / 2, step = [0.5, 1, 2, 5, 10, 20].find((v) => most / v <= 4) ?? 20;
    g.strokeStyle = FAINT; g.fillStyle = "#ffffff80"; for (let r = step; r < most; r += step) { g.beginPath(); g.arc(X, Y, r * k, 0, 7); g.stroke(); g.fillText(`${r} m`, X + 4, Y - r * k - 3); }
    g.fillStyle = HOT; hits.forEach((x, i) => { if (x.d > far * 0.995) return; const a = (i / n - 0.5) * wide * DEG; g.fillRect(X - Math.sin(a) * x.d * k - 1.5, Y - Math.cos(a) * x.d * k - 1.5, 3, 3); }); g.fillStyle = INK; g.beginPath(); g.moveTo(X, Y - 7); g.lineTo(X + 5, Y + 5); g.lineTo(X - 5, Y + 5); g.fill(); return;
  }
  const n = 8, tx = Math.tan((wide * DEG) / 2), ty = Math.tan((tall * DEG) / 2), dirs = Array.from({ length: n * n }, (_, i): Vec => { const x = ((i % n) + 0.5) / n * 2 - 1, y = (Math.floor(i / n) + 0.5) / n * 2 - 1, q = Math.hypot(1, x * tx, y * ty); return way(1 / q, (-x * tx) / q, (-y * ty) / q); }), hits = s.senses.look(eye, from, dirs, far), a = Math.min(w, h) * 0.76, X = (w - a) / 2, Y = h * 0.05; let best = far;
  hits.forEach((x, i) => { const seen = x.d < far * 0.995, k = 1 - x.d / far; if (seen) best = Math.min(best, x.d); g.fillStyle = seen ? `hsl(${70 - k * 60} 90% ${22 + k * 40}%)` : "#1c1d1f"; g.fillRect(X + ((i % n) * a) / n, Y + (Math.floor(i / n) * a) / n, a / n - 1.5, a / n - 1.5); }); g.fillStyle = INK; g.textAlign = "center"; g.fillText(best < far ? `Nearest thing ${best < 1 ? `${Math.round(best * 100)} cm` : `${best.toFixed(1)} m`}` : `Nothing within ${far} m`, w / 2, h * 0.94); g.textAlign = "left";
}

/** Cold to hot, the way most heat cameras draw it: black, purple, orange, white. */
const GLOWS: Vec[] = [[8, 4, 28], [92, 18, 110], [196, 52, 78], [248, 142, 24], [255, 246, 200]];
/** What a heat camera makes of the place. Everything here is as warm as the air unless it's been given a temperature, so what shows is the cold sky and whatever mirrors it. Grey is where nobody prints how a surface glows. */
export function thermal(g: CanvasRenderingContext2D, w: number, h: number, eye: Eye, s: Sim) {
  const nx = 80, ny = Math.round((nx * h) / w), { from, R } = eye.stand(s), tx = Math.tan((eye.sees.wide * DEG) / 2), ty = Math.tan((eye.sees.tall * DEG) / 2), dirs = Array.from({ length: nx * ny }, (_, i): Vec => { const x = (((i % nx) + 0.5) / nx) * 2 - 1, y = ((Math.floor(i / nx) + 0.5) / ny) * 2 - 1, q = Math.hypot(1, x * tx, y * ty); return turned(R, [1 / q, (-x * tx) / q, (-y * ty) / q]); });
  const t = s.senses.heat(eye, from, dirs), known = t.filter((v) => Number.isFinite(v)).sort((a, b) => a - b), lo = known[Math.floor(known.length * 0.02)] ?? 0, hi = Math.max(lo + 4, /* All the way to the warmest, because that may be only somebody far off. */ known[known.length - 1] ?? 0);
  t.forEach((v, i) => { const k = clamp((v - lo) / (hi - lo), 0, 1) * (GLOWS.length - 1), j = Math.min(GLOWS.length - 2, Math.floor(k)); g.fillStyle = Number.isFinite(v) ? `rgb(${GLOWS[j].map((c, n) => Math.round(c + (GLOWS[j + 1][n] - c) * (k - j))).join()})` : "#6b6d70"; g.fillRect(Math.floor(((i % nx) * w) / nx), Math.floor((Math.floor(i / nx) * h) / ny), Math.ceil(w / nx), Math.ceil(h / ny)); });
  g.font = `${Math.round(h / 17)}px sans-serif`; g.fillStyle = INK; g.strokeStyle = "#101112"; g.lineWidth = 4; g.textAlign = "left"; for (const draw of ["strokeText", "fillText"] as const) g[draw](`${Math.round(lo)} to ${Math.round(hi)} °C`, w * 0.03, h * 0.95);
}
