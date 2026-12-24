// The drone's end of the radio. It hears sixteen pulse widths and nothing else, the way a real flight controller does, and works everything on the drone from them.
import { layoutOf, modesOf, heldOf, type Able, type Fn, type Frame, type Held, type Link, type Mode, type ModeId, type News } from "../../control/rc";
import { clamp, len, sub, type Vec } from "../../sim/engine";
import type { Eye } from "../eyes";
import type { Arg, Brain, Job, Sim, Want } from "../play";
import type { Guard } from "./dodge";
import type { hoverBrain } from "./hover";

type Hover = ReturnType<typeof hoverBrain>;
/** ArduPilot's own waits: a second without the radio, and ten on the ground with the motors running. */
const LOST = 1;
const IDLE = 10;
/** Degrees a second that the camera is turned by its dials, the same as MNT1_RC_RATE in the settings. */
const DIAL = 60;
/** Metres a second the winch runs at, which is what its power is worked out from, and how much line is on it. */
const REEL = 0.5;
const LINE = 20;
/** Metres a second that parachutes sold for drones come down at with all they're made for. Nominal. */
const SINK = 5;
const CALM: Want = { x: 0, y: 0, z: 0, r: 0, extra: {} };

/** What this drone has on it that can be worked from the ground. */
export function ableOf(s: Sim, gps: boolean, sees: boolean): Able {
  const has = (re: RegExp) => s.b.m.items.some((i) => re.test(i.type));
  const g = eyeOf(s)?.gimbal;
  return {
    gps,
    tilt: !!g && g.tilt[1] > g.tilt[0],
    pan: !!g && g.pan[1] > g.pan[0],
    camera: !!eyeOf(s),
    lights: has(/^ledstrip-/),
    load: has(/^pump-/) ? "spray" : has(/^spreader$/) ? "spread" : s.b.m.grips.length ? "hook" : undefined,
    winch: has(/^winch-/),
    chute: has(/^parachute-/),
    avoid: sees,
  };
}
/** The camera its dials work: one that can be aimed, if there is one. */
export const eyeOf = (s: Sim): Eye | undefined => s.eyes.find((x) => x.sees.kind === "camera" && x.gimbal) ?? s.eyes.find((x) => x.sees.kind === "camera");

export class Pilot implements Link {
  readonly name = "The simulator";
  readonly real = false;
  readonly layout: Fn[];
  readonly modes: Mode[];
  private held: Held = {};
  private heard = Number.NEGATIVE_INFINITY;
  private armed = false;
  private cut = false;
  private mode: ModeId;
  /** Where it was put by something other than the switch, such as losing the radio. The switch has to move to take it back. */ private forced?: ModeId;
  private job?: Job;
  private ground = 0;
  private photos = 0;
  private eye?: Eye;
  private start: { at: Vec; yaw: number };
  private motors: number[];
  // What it carries.
  private load?: "hook" | "spray" | "spread";
  private left = 0;
  private full = 0;
  private flow = 0;
  private spouts: { link: number; at: Vec }[] = [];
  private line = 0;
  private gone = false;
  private own: number;
  private hung = 0;
  private pull = 0;
  private chute?: { t: number; area: number; top: Vec; kg: number };
  constructor(
    private s: Sim,
    private h: Hover,
    private o: { able: Able /** How it's flown when it holds its place, and when it only holds its height. */; steady: Brain["tick"]; loose: Brain["tick"]; home?: (a: Arg) => Job; guard?: Guard },
  ) {
    const { able } = o;
    this.layout = layoutOf(able);
    this.modes = modesOf(able.gps);
    this.mode = able.gps ? "hold" : "height";
    this.start = { at: [...s.at], yaw: s.yaw };
    this.motors = s.b.m.rotors.map((_, i) => i);
    this.eye = eyeOf(s);
    this.load = able.load;
    const items = s.b.m.items;
    const kg = (i: (typeof items)[number]) => i.kg ?? 0;
    this.own = s.b.kg;
    if (this.load === "spray" || this.load === "spread") {
      const what = items.find((i) => i.type === "liquid" || i.type === "feed");
      this.left = this.full = what ? kg(what) : 0;
      // The pumps say how much they move. A litre of what's sprayed is about a kilogram. The spreader's own maker doesn't say, so it's set to empty itself in two and a half minutes.
      const pumps = items.map((i) => /^pump-(\d+)$/.exec(i.type)).reduce((a, x) => a + Number(x?.[1] ?? 0), 0);
      this.flow = this.load === "spray" ? pumps / 60 : this.full / 150;
      this.spouts = items.filter((i) => i.type === "nozzle-disc" || i.type === "spreader").map((i) => ({ link: i.link, at: [i.at[0], i.at[1], i.at[2] - (i.type === "spreader" ? 105 : 75)] as Vec }));
    }
    if (this.load === "hook") {
      this.hung = s.b.links[s.b.m.grips[0].b].kg;
      this.own -= this.hung;
    }
    const c = items.find((i) => i.type.startsWith("parachute-"));
    if (c) this.chute = { t: -1, area: 0, top: [c.at[0] / 1000, c.at[1] / 1000, c.at[2] / 1000 + 0.06], kg: Number(c.type.split("-")[1]) };
  }
  /** Something has been sent to it, so it's flown by radio from now on. */
  get on() {
    return this.heard > Number.NEGATIVE_INFINITY;
  }
  /** The motors have been cut, or the parachute is out. */
  get dead() {
    return this.cut;
  }
  send(f: Frame) {
    const first = !this.on;
    const was = this.held;
    const now = heldOf(this.layout, f, was);
    this.held = now;
    this.heard = this.s.w.t;
    if (first) {
      this.mode = this.asked;
      return;
    }
    const up = (id: keyof Held) => !!now[id] && !was[id];
    if (now.mode !== was.mode) this.forced = undefined;
    if (up("arm") && !this.cutting && !["land", "home", "stop"].includes(this.asked)) {
      this.armed = true;
      this.cut = !!this.chute && this.chute.t >= 0;
      this.ground = 0;
    }
    if (was.arm && !now.arm && !this.h.flying) this.armed = false;
    if (up("stop")) this.kill();
    if (up("photo")) this.photos++;
    if (up("load") && this.load === "hook") this.drop();
    if (this.o.guard) this.o.guard.on = !!now.avoid;
  }
  private get cutting() {
    return !!this.held.stop;
  }
  private get asked(): ModeId {
    return this.modes[this.held.mode ?? 0]?.id ?? this.modes[0].id;
  }
  private kill() {
    this.cut = true;
    this.armed = false;
    const { chute, s } = this;
    if (chute && chute.t < 0 && this.h.flying) {
      chute.t = s.w.t;
      chute.area = (2 * chute.kg * 9.81) / (1.225 * SINK * SINK);
    }
  }
  /** Lets go of what it carries, on the hook or at the end of the line. */
  drop() {
    if (this.gone || this.load !== "hook") return;
    const { s, h } = this;
    this.gone = true;
    s.w.weld(0, false);
    const c = this.cord;
    if (c >= 0) s.w.cut(c);
    s.shows.line = undefined;
    h.carry(s.b.links.map((_, i) => i).filter((i) => i !== s.b.m.grips[0].b));
  }
  private get cord() {
    return (this.s.b.m.cords ?? []).findIndex((c) => c.name === "winch");
  }
  /** Lets the line out and winds it in. All the way in, the load sits up against its hook again. */
  private reel(dt: number) {
    const { s, h } = this;
    const c = this.cord;
    if (c < 0 || this.gone) return;
    const v = this.held.winch ?? 0;
    const g = s.b.m.grips[0];
    const [from, to] = s.b.m.cords![c].at;
    const a = s.point(from[0], from[1]);
    const b = s.point(to[0], to[1]);
    if (!this.line) {
      if (v < 0.05) return;
      this.line = 0.03;
      s.w.weld(0, false);
      h.carry(s.b.links.map((_, i) => i).filter((i) => i !== g.b));
      this.pull = this.hung;
    }
    this.line = clamp(this.line + v * REEL * dt, 0, LINE);
    if (this.line < 0.02 && len(sub(a, b)) < 0.06) {
      this.line = 0;
      s.w.weld(0, true);
      h.carry(s.b.links.map((_, i) => i));
      s.shows.line = undefined;
      return;
    }
    s.w.set("cord", c, 0, Math.max(0.01, this.line));
    // The hook's load cell says what's really hanging from it, so putting the load down doesn't send it up.
    this.pull += (clamp(s.w.cord(c).pull / 9.81, 0, this.hung * 1.5) - this.pull) * Math.min(1, dt / 0.15);
    h.weigh(this.own + this.pull);
    s.shows.line = [a, b];
  }
  /** Runs the pumps or the spreading disc, and gets lighter as it goes. */
  private pour(dt: number) {
    const { s, h } = this;
    const on = !!this.held.load && this.left > 0 && h.flying && !this.cut;
    s.shows.sprays = on ? { from: this.spouts.map((p) => s.point(p.link, p.at)), kind: this.load === "spray" ? "water" : "seed" } : undefined;
    if (!on) return;
    this.left = Math.max(0, this.left - this.flow * dt);
    s.w.set("body", 0, 0, s.b.links[0].kg - (this.full - this.left));
    h.weigh(this.own - (this.full - this.left));
  }
  private works(dt: number) {
    const { s, held, eye } = this;
    if (eye?.gimbal && (held.tilt || held.pan)) eye.aim(-(held.pan ?? 0) * DIAL * dt, (held.tilt ?? 0) * DIAL * dt);
    // What a lens or a sensor with dots to spare can do. Nobody prints one figure for them all, so eight times for the one that's sold as a zoom and four for the rest.
    if (eye && held.zoom) eye.zoom = clamp(eye.zoom * 2 ** (held.zoom * dt), 1, eye.item.type === "cam-heat" ? 8 : 4);
    s.shows.dark = this.on && !held.lights;
    if (this.load === "hook") this.reel(dt);
    else if (this.load) this.pour(dt);
  }
  /** The parachute's drag, from the air going past it. */
  private float() {
    const { s, chute } = this;
    if (!chute || chute.t < 0) return;
    const { w } = s;
    const knot = s.point(0, [chute.top[0] * 1000, chute.top[1] * 1000, chute.top[2] * 1000]);
    const v = sub(w.speed(0), w.airAt(knot));
    const fast = len(v);
    const open = clamp((w.t - chute.t - 0.15) / 0.7, 0, 1);
    const force = Math.min(0.5 * 1.225 * chute.area * open ** 2 * fast * fast, chute.kg * 9.81 * 6);
    const way: Vec = fast > 0.2 ? [-v[0] / fast, -v[1] / fast, -v[2] / fast] : [0, 0, 1];
    if (fast > 0.05) w.push(0, chute.top, [way[0] * force, way[1] * force, way[2] * force]);
    // Half of a canopy's own area is what it drags, near enough, so its drag area says how wide it is: Cd 1.5 for a round one.
    s.shows.chute = { knot, way: way[2] > 0.2 ? way : [way[0], way[1], 0.2], r: Math.sqrt(chute.area / 1.5 / Math.PI), open };
  }
  private rest() {
    for (const i of this.motors) this.s.w.throttle(i, 0);
  }
  tick(dt: number, want: Want) {
    const { s, h, o } = this;
    this.works(dt);
    if (this.cut) {
      this.rest();
      this.float();
      return;
    }
    const lost = s.w.t - this.heard > LOST;
    if (lost && !this.forced && h.flying) {
      if (s.auto) s.stop();
      this.forced = o.able.gps ? "home" : "land";
    }
    // Doing a job by itself, its motors are its own business.
    if (s.auto) {
      this.armed = true;
      this.ground = 0;
      this.job = undefined;
      this.mode = this.asked;
      return o.steady(dt, want);
    }
    if (!this.armed) return this.rest();
    if (!h.flying && (this.ground += dt) > IDLE) {
      this.armed = false;
      return this.rest();
    }
    const c = lost ? {} : this.held;
    const mode = this.forced ?? this.asked;
    const fresh = mode !== this.mode;
    this.mode = mode;
    if (fresh) {
      this.job = undefined;
      if (mode === "stop" || mode === "hold") h.free();
    }
    const w: Want = { x: c.pitch ?? 0, y: -(c.roll ?? 0), z: c.lift ?? 0, r: -(c.yaw ?? 0), extra: {} };
    if (h.flying) this.ground = 0;
    if (mode === "rate" || mode === "hand") return h.fist(dt, { roll: c.roll ?? 0, pitch: c.pitch ?? 0, lift: c.lift ?? 0, yaw: c.yaw ?? 0 }, mode === "rate");
    if (mode === "hold") return o.steady(dt, w);
    if (mode === "height") return o.loose(dt, w);
    if (!h.flying) {
      this.armed = false;
      this.job = undefined;
      return this.rest();
    }
    if (mode === "stop") return h.tick(dt, CALM);
    if (mode === "land") {
      if (!o.able.gps) return o.loose(dt, { ...CALM, z: -0.5 });
      if (fresh) h.land();
      return h.tick(dt, CALM);
    }
    this.job ??= o.home?.({});
    this.job?.next();
    h.tick(dt, CALM);
  }
  news(): News {
    const { s, h } = this;
    const { at } = s;
    const p = s.w.pack(0);
    const v = s.w.speed(0);
    const back: Vec = sub(this.start.at, at);
    const turn = (a: number) => ((((a * 180) / Math.PI) % 360) + 360) % 360;
    return {
      armed: this.armed,
      flying: h.flying && !this.cut,
      mode: this.forced ?? this.mode,
      lost: this.on && s.w.t - this.heard > LOST,
      height: at[2] - this.start.at[2],
      speed: Math.hypot(v[0], v[1]),
      climb: v[2],
      heading: turn(this.start.yaw - s.yaw),
      home: { far: Math.hypot(back[0], back[1]), way: turn(s.yaw - Math.atan2(back[1], back[0])) },
      battery: p.soc,
      volts: p.volts,
      amps: p.amps,
      photos: this.photos,
      filming: !!this.held.film,
      ...(this.cord >= 0 && !this.gone ? { line: this.line } : {}),
      ...(this.full ? { left: this.left } : {}),
    };
  }
}
