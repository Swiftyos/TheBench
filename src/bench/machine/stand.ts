// Being the person with the controller. They walk about on their own two feet, look round, and drive the machine from wherever they're standing. They bump into whatever the machine would. Metres, z up.
import { add, type Vec } from "../sim/engine";
import { person, type Place, type Thing } from "./place";
import type { Sim } from "./play";

/** How fast people walk and jog, m/s. */ const WALK = 1.4,
  JOG = 3.4;
/** How wide somebody is, the highest step they'd take without thinking, and how far their eyes are off the ground, m. */
const HALF = 0.22,
  STEP = 0.32,
  EYES = 1.58;
/** Twelve ways round. */ const ROUND = Array.from({ length: 12 }, (_, i): Vec => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6), 0]);
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Whoever has the controller in this place, if anybody has. */
export const pilotOf = (p: Place): Thing | undefined => p.things.find((t) => t.doing === "flies");
/** Whether there's anywhere for somebody to stand. A bench top is too small. */
export const roomFor = (p: Place) => Math.min(...p.size) >= 3 && p.ground !== "bench";
/** Somebody to be, in a place with nobody in it. They wait under the ground until a spot has been found for them. */
export const somebody = (): Thing => person("you", "you", [0, 0, -50], 0, "#ceff35");

export class You {
  /** Where their feet are. */ at: Vec;
  /** Which way their body faces, and which way they're looking, radians, against the world. */ way: number;
  readonly look: { way: number; up: number };
  /** Speed over the ground, m/s. */ going: [number, number] = [0, 0];
  /** What the keys are asking for: ahead and turning left, -1 to 1, and whether to hurry. */ readonly push = { ahead: 0, turn: 0, fast: false };
  /** Keeps their eyes on the machine, the way anybody flying one does. */ watching = true;
  /** False if there was nowhere to stand. */ readonly here: boolean;
  /** Nothing here was moved until somebody asked for it. */ moved = false;
  private solids: { i: number; off: Vec }[];
  constructor(
    private s: Sim,
    readonly thing: Thing,
    /** The first of the solid shapes that are theirs. */ first: number,
  ) {
    this.solids = thing.hits.map((h, k) => ({ i: first + k, off: (h.at ?? [0, 0, 0]).map((x) => x / 1000) as Vec }));
    this.at = [...thing.at];
    this.way = thing.yaw ?? 0;
    this.here = thing.at[2] > -40 || this.apart(() => this.settle());
    const d = this.toward();
    if (thing.at[2] < -40 && this.here) {
      this.way = d.way;
      thing.at = [...this.at];
      thing.yaw = d.way;
    }
    this.look = { way: d.way, up: d.up };
  }
  /** Where their eyes are, give or take the way they stand. */
  get eyes(): Vec {
    return add(this.at, [0, 0, EYES]);
  }
  /** Does something with their own shape out of the way, so they don't bump into themselves. */
  private apart<T>(f: () => T): T {
    const all = (on: number) => {
      for (const { i } of this.solids) this.s.w.set("solid", i, 3, on);
    };
    all(0);
    try {
      return f();
    } finally {
      all(1);
    }
  }
  private toward() {
    const e = this.eyes,
      m = this.s.at,
      x = m[0] - e[0],
      y = m[1] - e[1],
      flat = Math.hypot(x, y);
    return { way: Math.atan2(y, x), up: Math.atan2(m[2] - e[2], Math.max(0.2, flat)), flat };
  }
  /** Finds somewhere clear near the machine, behind it if there's room. */
  private settle(): boolean {
    const m = this.s.at,
      back = this.s.yaw + Math.PI;
    for (const far of [2.6, 3.4, 1.9, 4.6, 1.4, 6.5])
      for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const p: Vec = [m[0] + Math.cos(back + a) * far, m[1] + Math.sin(back + a) * far, 0],
          z = this.ground([p[0], p[1], m[2]], 1.2);
        if (z === undefined || !this.inside(p) || !this.dry(z)) continue;
        p[2] = z;
        // Room all round, from the knee up. A ray that starts inside something comes straight back.
        const clear = [0.4, 1, 1.6].every((h) =>
          this.s.w
            .rays(
              add(p, [0, 0, h]),
              Array.from({ length: 8 }, (_, i): Vec => [Math.cos(i * 0.785), Math.sin(i * 0.785), 0]),
              0.5,
            )
            .every((r) => r.hit < -1 || r.d > 0.42),
        );
        if (clear) {
          this.put(p);
          return true;
        }
      }
    return false;
  }
  private inside(p: Vec) {
    const [w, d] = this.s.place.size;
    return Math.abs(p[0]) < w / 2 - 0.3 && Math.abs(p[1]) < d / 2 - 0.3;
  }
  /** They'll paddle up to the knee and no further. */
  private dry(z: number) {
    const w = this.s.place.water;
    return w === undefined || z > w - 0.4;
  }
  /** Height of whatever's underfoot, if it's within a step up or a drop of `down`. */
  private ground(p: Vec, down: number): number | undefined {
    const r = this.s.w.rays([p[0], p[1], p[2] + STEP + 0.02], [[0, 0, -1]], STEP + down)[0];
    return r.hit > -2 && r.d > 1e-3 ? p[2] + STEP + 0.02 - r.d : undefined;
  }
  private put(p: Vec) {
    this.at = p;
    this.moved = true;
    // Their solid shape goes with them, so the machine can bump into them and its sensors see them.
    for (const { i, off } of this.solids) off.forEach((o, k) => this.s.w.set("solid", i, k, p[k] + o));
  }
  /** How near the nearest thing is to somebody standing here, out to arm's length. */
  private room(p: Vec): number {
    let least = 0.6;
    for (const h of [0.42, 0.95, 1.5]) for (const r of this.s.w.rays(add(p, [0, 0, h]), ROUND, 0.6)) if (r.hit > -2) least = Math.min(least, r.d);
    return least;
  }
  /** Whether anything's in the way of going along `way` for `far` metres. */
  private stopped(way: number, far: number): boolean {
    const c = Math.cos(way),
      s = Math.sin(way);
    for (const h of [0.42, 0.95, 1.5])
      for (const q of [-0.19, 0, 0.19]) {
        const from: Vec = [this.at[0] + c * HALF - s * q, this.at[1] + s * HALF + c * q, this.at[2] + h],
          r = this.s.w.rays(from, [[c, s, 0]], far + 0.06)[0];
        if (r.hit > -2 && r.d < far + 0.05) return true;
      }
    return false;
  }
  /** Looks round by some radians, by hand. */
  turn(left: number, up: number) {
    this.watching = false;
    this.look.way = near(this.look.way + left);
    this.look.up = clamp(this.look.up + up, -1.35, 1.35);
  }
  step(dt: number) {
    const { push, look } = this;
    if (push.turn) this.turn(push.turn * 1.9 * dt, 0);
    if (this.watching) {
      const to = this.toward(),
        k = 1 - Math.exp(-dt * 9); /* Straight overhead there's no telling which way to face. */
      if (to.flat > 0.5) look.way = near(look.way + near(to.way - look.way) * k);
      look.up += (clamp(to.up, -1.35, 1.35) - look.up) * k;
    }
    // Heads turn first. The body comes round when it has to.
    const gap = near(look.way - this.way);
    if (push.ahead || Math.abs(gap) > 0.75) this.way = near(this.way + clamp(gap, -4.5 * dt, 4.5 * dt));
    const fast = push.ahead * (push.ahead < 0 ? 0.7 : 1) * (push.fast ? JOG : WALK),
      was = this.going;
    let to: [number, number] = [0, 0];
    if (fast)
      this.apart(() => {
        const ahead = fast > 0 ? look.way : look.way + Math.PI,
          far = Math.abs(fast) * dt;
        const now = this.room(this.at);
        // Against a wall they slide along it.
        for (const a of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) {
          const way = ahead + a,
            v = Math.abs(fast) * Math.cos(a),
            p: Vec = [this.at[0] + Math.cos(way) * far * Math.cos(a), this.at[1] + Math.sin(way) * far * Math.cos(a), this.at[2]];
          if (!this.inside(p) || this.stopped(way, far * Math.cos(a))) continue;
          const z = this.ground(p, 0.6);
          if (z === undefined || !this.dry(z)) continue;
          // Never any closer to a wall than their own width, though they can always back away from one.
          const then = this.room([p[0], p[1], z]);
          if (then < HALF && then <= now) continue;
          p[2] = this.at[2] + clamp(z - this.at[2], -3 * dt, 2.5 * dt);
          this.put(p);
          to = [Math.cos(way) * v, Math.sin(way) * v];
          break;
        }
      });
    const k = 1 - Math.exp(-dt * 10);
    this.going = [was[0] + (to[0] - was[0]) * k, was[1] + (to[1] - was[1]) * k];
  }
}
