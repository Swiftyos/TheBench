// Keeps something that flies from hitting things, with nothing to go on but what its own sensors see. It never looks at the map, so where it has no sensor it's as blind as the real one would be.
import { add, clamp, dot, len, mul, sub, turned, unturned, wrapAngle, type Mat, type Vec } from "../../sim/engine";
import type { Eye } from "../eyes";
import type { Sim } from "../play";
import { reach } from "../weather";

type Look = { eye: Eye; far: number /** How far off it sees something dull. */; sure: number; dirs(): Vec[]; covers(d: Vec): boolean };
const DEG = Math.PI / 180,
  /** Side by side, metres. What it saw is kept as one spot in each box this big. */ BOX = 0.25,
  /** Seconds it remembers something it can't see any more. */ KEEPS = 6,
  EVERY = 0.1;
/** The sensors that are there for seeing what's in the way. The camera on the gimbal is for pictures. */
const watches = (e: Eye) => !e.gimbal && !(e.item.type.startsWith("cam-") && e.item.type !== "cam-pair");

export class Guard {
  /** What it's seen lately: where, and when. */ private seen = new Map<string, { p: Vec; t: number }>();
  private looks: Look[];
  private due = 0;
  private turnedTo = 0;
  private wobble = 0;
  private held = 0;
  private get brake() {
    return clamp(this.full - this.held, this.most * 0.4, this.most);
  }
  private dice = 1; /** What it settled on when it last looked: the way to go, how fast that way is safe, which way to face, and what's close by. */
  private plan?: { want: Vec; way: Vec; top: number; face?: number };
  private spots: Vec[] = [];
  private fresh = false; /** What it last asked for, and when. */
  private last?: { v: Vec; t: number };
  private sights = new Map<Look, { from: Vec; R: Mat }>();
  /** Half its width, and how far it reaches up and down from the middle, metres. */ readonly wide: number;
  readonly up: number;
  readonly down: number;
  private mid: Vec;
  /** Metres to the nearest thing it knows of. */ near = Infinity; /** It's going round something, or stopping for it. */
  busy = false; /** Whoever is flying it wants it to stop short of things. */
  on = true;
  constructor(
    private s: Sim,
    /** How hard it can pull up, m/s². */ private most: number,
    /** The hardest it can push when it leans as far as it's let, m/s². Holding against the wind uses some of that up. */ private full = most * 1.7,
  ) {
    const { lo, hi } = s.b,
      w = s.o.weather;
    this.mid = [(lo[0] + hi[0]) / 2000, (lo[1] + hi[1]) / 2000, 0];
    this.wide = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2000;
    this.up = hi[2] / 1000;
    this.down = -lo[2] / 1000;
    this.looks = s.eyes.filter(watches).map((eye) => this.look(eye, reach(eye.sees, /radar/.test(eye.item.type), w)));
  }
  get sees() {
    return this.looks.length > 0;
  }
  private any() {
    this.dice = (this.dice * 16807) % 2147483647;
    return this.dice / 2147483647;
  }
  /** A real one takes in thousands of points at once. This takes a scattering, somewhere different every time, and remembers them. */
  private look(eye: Eye, far: number): Look {
    const { kind, wide, tall, rise } = eye.sees,
      sure = this.s.senses.reach(eye, far);
    if (kind === "scan") {
      const [a, b] = rise ?? [-1, 1],
        n = wide >= 300 ? 60 : Math.max(9, Math.round(wide / 5));
      return {
        eye,
        far,
        sure,
        covers: (d) => {
          const e = Math.asin(clamp(d[2], -1, 1)) / DEG;
          return e >= a - 2 && e <= b + 2 && Math.abs(Math.atan2(d[1], d[0])) / DEG <= wide / 2;
        },
        dirs: () =>
          Array.from({ length: n * 3 }, (_, i): Vec => {
            const h = (((i % n) + this.any()) / n - 0.5) * wide * DEG,
              e = (a + ((Math.floor(i / n) + this.any()) / 3) * (b - a)) * DEG;
            return [Math.cos(h) * Math.cos(e), Math.sin(h) * Math.cos(e), Math.sin(e)];
          }),
      };
    }
    const tx = Math.tan(Math.min(80, wide / 2) * DEG),
      ty = Math.tan(Math.min(80, tall / 2) * DEG),
      nx = clamp(Math.round(wide / 9), 2, 14),
      ny = clamp(Math.round(tall / 10), 2, 10);
    return {
      eye,
      far,
      sure,
      covers: (d) => d[0] > 0.05 && Math.abs(d[1] / d[0]) <= tx && Math.abs(d[2] / d[0]) <= ty,
      dirs: () =>
        Array.from({ length: nx * ny }, (_, i): Vec => {
          const x = (((i % nx) + this.any()) / nx) * 2 - 1,
            y = ((Math.floor(i / nx) + this.any()) / ny) * 2 - 1,
            q = Math.hypot(1, x * tx, y * ty);
          return [1 / q, (x * tx) / q, (y * ty) / q];
        }),
    };
  }
  /** Is there a sensor facing this way? */
  covers(way: Vec): boolean {
    return this.looks.some((l) => l.covers(unturned(this.sights.get(l)!.R, way)));
  }
  /** How far off it can see something this way, m. */
  private sight(way: Vec): number {
    return Math.max(0, ...this.looks.filter((l) => l.covers(unturned(this.sights.get(l)!.R, way))).map((l) => l.sure));
  }
  private middle(): Vec {
    return add(this.s.at, turned(this.s.turn, this.mid));
  }
  /** Where a spot is from it, with its own size taken off: how far away that is, and which way. */
  private gap(d: Vec): { d: number; n: Vec } {
    const h = Math.hypot(d[0], d[1]),
      out = Math.max(0, h - this.wide),
      z = d[2] > this.up ? d[2] - this.up : d[2] < -this.down ? d[2] + this.down : 0,
      g = Math.hypot(out, z);
    return { d: g, n: g > 1e-6 ? [((d[0] / (h || 1)) * out) / g, ((d[1] / (h || 1)) * out) / g, z / g] : [d[0] / (h || 1), d[1] / (h || 1), 0] };
  }
  /** Takes a look round, ten times a second. */
  watch(dt: number) {
    if ((this.due -= dt) > 0) return;
    this.due = EVERY;
    this.fresh = true;
    const { s } = this,
      t = s.w.t,
      at = this.middle();
    for (const l of this.looks) {
      const stand = l.eye.stand(s),
        { from, R } = stand;
      this.sights.set(l, stand);
      const dirs = l.dirs().map((d) => turned(R, d)),
        hits = s.senses.look(l.eye, from, dirs, l.far);
      hits.forEach((h, i) => {
        if (!(h.d < l.far * 0.999)) return;
        const p = add(from, mul(dirs[i], h.d)),
          r = sub(p, at); /* What it carries isn't in its way. Nor is flat ground it's only looking down on. */
        if (h.hit >= 0 && h.hit < s.own) return;
        if (h.hit === -1 && r[2] < -this.down) return;
        this.seen.set(p.map((v) => Math.round(v / BOX)).join(), { p, t });
      });
    }
    let near = Infinity;
    this.spots = [];
    for (const [k, q] of this.seen) {
      if (t - q.t > KEEPS) {
        this.seen.delete(k);
        continue;
      }
      const g = this.gap(sub(q.p, at)).d;
      near = Math.min(near, g);
      if (g < 14) this.spots.push(q.p);
    }
    this.near = near;
  }
  /** The fastest it can go and still pull up in this much room, allowing for how long it takes to notice and lean back. */
  private pace(room: number) {
    const a = this.brake * 0.6,
      late = 0.5;
    return room <= 0 ? 0 : a * (Math.sqrt(late * late + (2 * room) / a) - late);
  }
  /** Room it keeps. More when it's being thrown about. */
  get room() {
    return 0.4 + 0.15 * this.wide + clamp(this.wobble * 0.5, 0, 1.2);
  }
  /** Turns the speed it's asked for into one that won't end in something. `far` is how much further it has to go, and with `round` it finds a way past instead of stopping. Returns which way to face too, so it doesn't go where it can't see. */
  steer(v: Vec, dt: number, o: { round?: boolean; far?: number; floor?: number } = {}): { v: Vec; face?: number } {
    const { s } = this;
    this.watch(dt);
    const fast = len(v);
    this.wobble += (len(sub(s.w.speed(0), v)) - this.wobble) * Math.min(1, dt / 1.5);
    this.held += (9.81 * Math.tan(Math.acos(clamp(s.turn[8], 0.5, 1))) - this.held) * Math.min(1, dt / 3);
    this.busy = false;
    if (!this.looks.length) return { v };
    const at = this.middle(),
      keep = this.room,
      yaw = s.yaw;
    let out = v,
      face: number | undefined;
    const old = this.plan;
    if (fast > 0.05 && !this.fresh && old && dot(old.want, v) > 0.97 * fast) {
      out = mul(old.way, Math.min(fast, old.top));
      face = old.face;
      this.busy = dot(old.way, old.want) < 0.99 || old.top < fast * 0.8;
    } else if (fast > 0.05) {
      this.fresh = false;
      const spots = this.spots.map((p) => sub(p, at));
      const want = mul(v, 1 / fast),
        ahead = Math.min(o.far ?? Infinity, 3 + (fast * fast) / (2 * this.brake) + fast) /** Room to go this way before it would touch something. */,
        free = (c: Vec) => {
          let f = ahead + 1;
          for (const d of spots) {
            const along = dot(d, c);
            if (along <= 0 || along > f + this.wide + keep + 1) continue;
            const g = this.gap(sub(d, mul(c, along)));
            if (g.d < keep) f = Math.min(f, Math.max(0, along - this.wide * Math.hypot(c[0], c[1]) - (c[2] > 0 ? this.up : this.down) * Math.abs(c[2]) - keep));
          }
          return f;
        };
      let way = want,
        open = free(want);
      if (o.round && open < ahead) {
        this.busy = true;
        const b = Math.atan2(want[1], want[0]),
          e = Math.asin(clamp(want[2], -1, 1));
        let best = Infinity;
        for (const up of [0, 25, 50, 90])
          for (let k = 0; k < (up === 90 ? 1 : 24); k++) {
            const h = b + k * 15 * DEG,
              z = Math.min(Math.PI / 2, e + up * DEG),
              c: Vec = [Math.cos(h) * Math.cos(z), Math.sin(h) * Math.cos(z), Math.sin(z)],
              f = free(c);
            if (f < Math.min(ahead, 2.5)) continue;
            const off = Math.acos(clamp(dot(c, want), -1, 1)),
              swap = Math.abs(wrapAngle(h - this.turnedTo)),
              cost = off + (up ? 0.25 : 0) + 0.35 * Math.min(swap, 1.5) + (this.covers(c) ? 0 : 0.6) + Math.max(0, 1 - f / ahead);
            if (cost < best) {
              best = cost;
              way = c;
              open = f;
            }
          }
        if (best === Infinity) {
          way = want;
          open = free(want);
        } else this.turnedTo = Math.atan2(way[1], way[0]);
      } else if (o.round) this.turnedTo = Math.atan2(want[1], want[0]);
      // It never goes faster than it could stop within what it can see, and it goes gently where it can't see at all.
      const flat = Math.hypot(way[0], way[1]) > 0.3,
        seen = this.sight(way),
        turn = Math.abs(wrapAngle(Math.atan2(way[1], way[0]) - yaw));
      let top = this.pace(open);
      if (flat || way[2] > 0.5) top = Math.min(top, seen ? Math.max(0.5, this.pace(seen - this.wide - keep)) : flat && turn > 0.5 ? 0.5 : 1);
      if (o.round && flat) face = Math.atan2(way[1], way[0]);
      if (top < fast * 0.8) this.busy = true;
      out = mul(way, Math.min(fast, top));
      this.plan = { want, way, top, face };
    }
    // Nothing with weight changes speed at once. Asked to, it would throw itself on its side. Getting out of the way may be brisker.
    const t = s.w.t,
      was = this.last && t - this.last.t < 0.2 ? this.last.v : s.w.speed(0),
      ease = (to: Vec, a: number): Vec => {
        const d = sub(to, was),
          most = a * dt;
        return len(d) > most ? add(was, mul(d, most / len(d))) : to;
      };
    out = ease(out, this.brake);
    // Whatever it was asked, it doesn't close on anything faster than it could stop, and it backs away from anything too near.
    for (const p of this.spots) {
      const g = this.gap(sub(p, at));
      if (g.d > keep + 4) continue;
      const most = g.d < keep * 0.8 ? -clamp((keep * 0.8 - g.d) * 1.6, 0, 1.2) : this.pace(g.d - keep * 0.8),
        now = dot(out, g.n);
      if (now > most) {
        out = sub(out, mul(g.n, now - most));
        this.busy = true;
      }
    }
    if (o.floor !== undefined && at[2] - this.down < o.floor && out[2] < 0) out = [out[0], out[1], 0];
    out = ease(out, this.brake * 2.5);
    this.last = { v: out, t };
    return { v: out, face };
  }
}
