// The controller in somebody's hands: keys, a gamepad or a real radio plugged in by USB, and the buttons on the screen, all worked into one set of controls.
import { frameOf, type Held, type Id, type Link, type ModeId } from "./rc";

/** What a key or a button can do. The sticks each have two ways to go. */
export type Act = "forward" | "back" | "left" | "right" | "up" | "down" | "turnLeft" | "turnRight" | "tiltUp" | "tiltDown" | "panLeft" | "panRight" | "closer" | "wider" | "out" | "in" | "takeoff" | "home" | "pause" | "arm" | "photo" | "film" | "lights" | "load" | "avoid" | "slower" | "faster" | "mode" | "stop";
type Way = { name: string /** What it moves, and which way. */; to?: [Id, number]; key: string /** The gamepad button, by its number in the W3C's standard layout. */; pad?: number };
export const ACTS: Record<Act, Way> = {
  forward: { name: "Forward", to: ["pitch", 1], key: "w" },
  back: { name: "Back", to: ["pitch", -1], key: "s" },
  left: { name: "Slide left", to: ["roll", -1], key: "q" },
  right: { name: "Slide right", to: ["roll", 1], key: "e" },
  up: { name: "Up", to: ["lift", 1], key: "r" },
  down: { name: "Down", to: ["lift", -1], key: "f" },
  turnLeft: { name: "Turn left", to: ["yaw", -1], key: "a" },
  turnRight: { name: "Turn right", to: ["yaw", 1], key: "d" },
  tiltUp: { name: "Camera up", to: ["tilt", 1], key: "i", pad: 12 },
  tiltDown: { name: "Camera down", to: ["tilt", -1], key: "k", pad: 13 },
  panLeft: { name: "Camera left", to: ["pan", -1], key: "j", pad: 14 },
  panRight: { name: "Camera right", to: ["pan", 1], key: "l", pad: 15 },
  closer: { name: "Zoom in", to: ["zoom", 1], key: "=", pad: 7 },
  wider: { name: "Zoom out", to: ["zoom", -1], key: "-", pad: 6 },
  out: { name: "Winch out", to: ["winch", 1], key: "=", pad: 7 },
  in: { name: "Winch in", to: ["winch", -1], key: "-", pad: 6 },
  takeoff: { name: "Take off or land", key: "t", pad: 0 },
  home: { name: "Come home", key: "h", pad: 3 },
  pause: { name: "Stop here", key: " ", pad: 1 },
  arm: { name: "Motors on or off", key: "m", pad: 9 },
  photo: { name: "Photo", key: "p", pad: 5 },
  film: { name: "Film", key: "v", pad: 4 },
  lights: { name: "Lights", key: "n", pad: 10 },
  load: { name: "Payload", key: "g", pad: 2 },
  avoid: { name: "Keep clear", key: "o", pad: 11 },
  slower: { name: "Slower", key: "[" },
  faster: { name: "Faster", key: "]" },
  mode: { name: "Next way of flying", key: "u", pad: 8 },
  stop: { name: "Cut the motors", key: "x" },
};
export type Axis = "roll" | "pitch" | "lift" | "yaw";
/** Which stick does what. The name is the one radio makers use, and most people fly mode 2. */
export type StickMode = 1 | 2 | 3 | 4;
/** What each hand does in each mode: left across, left up, right across, right up. */
export const HANDS: Record<StickMode, [Axis, Axis, Axis, Axis]> = { 1: ["yaw", "pitch", "roll", "lift"], 2: ["yaw", "lift", "roll", "pitch"], 3: ["roll", "pitch", "yaw", "lift"], 4: ["roll", "lift", "yaw", "pitch"] };
/** One axis of something plugged in: which it is, and whether it runs backwards. */
export type Wire = { axis: number; flip: boolean };
export type Setup = {
  keys: Partial<Record<Act, string>>;
  pads: Partial<Record<Act, number>>;
  mode: StickMode;
  /** For a radio whose axes come in an order of their own, worked out by moving each stick when asked. By the name of the thing plugged in. */ wires: Record<string, Partial<Record<Axis, Wire>>>;
};
export const PLAIN: Setup = { keys: {}, pads: {}, mode: 2, wires: {} };
/** Ways of flying that end by themselves, or that nobody steers in. */
const DONE: ModeId[] = ["stop", "land", "home"];
const SHELF = "bench.controls";
type Shelf = Pick<Storage, "getItem" | "setItem">;
const record = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Takes only what makes sense out of what was saved. */
export function loadSetup(from: Shelf): Setup {
  try {
    const s = record(JSON.parse(from.getItem(SHELF) ?? "{}"));
    const known = <T>(x: unknown, ok: (v: unknown) => v is T) => Object.fromEntries(Object.entries(record(x)).filter(([k, v]) => k in ACTS && ok(v))) as Partial<Record<Act, T>>;
    const wires: Setup["wires"] = {};
    for (const [name, w] of Object.entries(record(s.wires))) {
      const l = Object.entries(record(w)).filter(([k, v]) => ["roll", "pitch", "lift", "yaw"].includes(k) && Number.isInteger(record(v).axis));
      wires[name] = Object.fromEntries(l.map(([k, v]) => [k, { axis: Number(record(v).axis), flip: record(v).flip === true }]));
    }
    return { keys: known(s.keys, (v): v is string => typeof v === "string" && v.length > 0), pads: known(s.pads, (v): v is number => Number.isInteger(v)), mode: [1, 2, 3, 4].includes(s.mode as number) ? (s.mode as StickMode) : 2, wires };
  } catch {
    return { ...PLAIN };
  }
}
export function storeSetup(s: Setup, to: Shelf) {
  try {
    to.setItem(SHELF, JSON.stringify(s));
  } catch {
    /* It lasts until the page is closed. */
  }
}
export const keyOf = (s: Setup, a: Act) => s.keys[a] ?? ACTS[a].key;
export const padOf = (s: Setup, a: Act) => s.pads[a] ?? ACTS[a].pad;
/** What a key is called on the keyboard. */
export const keyName = (k: string) => ({ " ": "Space", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→", "-": "−", "=": "+" })[k] ?? (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));
/** The arrow keys do what W, A, S and D do, unless they've been given something else. */
const ARROWS: Record<string, Act> = { arrowup: "forward", arrowdown: "back", arrowleft: "turnLeft", arrowright: "turnRight" };
/** Which of these a drone can do. */
export function actsOf(link: Link): Act[] {
  const has = (id: Id) => link.layout.some((f) => f.id === id);
  const needs: Partial<Record<Act, boolean>> = { home: link.modes.some((m) => m.id === "home"), pause: link.modes.some((m) => m.id === "stop"), photo: has("photo"), film: has("film"), lights: has("lights"), load: has("load"), avoid: has("avoid") };
  return (Object.keys(ACTS) as Act[]).filter((a) => {
    const to = ACTS[a].to;
    return to ? has(to[0]) : (needs[a] ?? true);
  });
}

/** What's needed of a gamepad. The browser's own fits. */
export type Pad = { id: string; mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] };
/** Sticks never come back to quite the middle. */
const SLACK = 0.06;
const eased = (v: number) => (Math.abs(v) < SLACK ? 0 : (Math.sign(v) * (Math.min(1, Math.abs(v)) - SLACK)) / (1 - SLACK));
/** Where the four sticks of something plugged in are. A gamepad's own layout is known. A radio's isn't, so until its sticks have been found it's taken to send roll, pitch, lift and yaw in that order, the way most do. */
export function sticksOf(p: Pad, s: Setup): Record<Axis, number> {
  const w = s.wires[p.id];
  const hands = HANDS[s.mode];
  // On a gamepad pushing a stick away from you reads -1.
  const usual = p.mapping === "standard" ? (Object.fromEntries(hands.map((h, i) => [h, { axis: i, flip: i % 2 === 1 }])) as Record<Axis, Wire>) : { roll: { axis: 0, flip: false }, pitch: { axis: 1, flip: false }, lift: { axis: 2, flip: false }, yaw: { axis: 3, flip: false } };
  const read = (a: Axis) => {
    const x = w?.[a] ?? usual[a];
    return eased((p.axes[x.axis] ?? 0) * (x.flip ? -1 : 1));
  };
  return { roll: read("roll"), pitch: read("pitch"), lift: read("lift"), yaw: read("yaw") };
}

/** How far the sticks reach at each speed. It's done here, at the controller's end, so it works the same on anything. */
export const SPEEDS: { name: string; go: number; turn: number }[] = [
  { name: "Slow", go: 0.3, turn: 0.5 },
  { name: "Normal", go: 0.65, turn: 0.8 },
  { name: "Fast", go: 1, turn: 1 },
];
/** Cutting the motors in the air takes two presses this close together, seconds. */
const SURE = 1.5;

/** Holds every control where somebody has put it, and hands it to a drone. */
export class Deck {
  /** Keys that are down, and what's held on the screen, by control: -1 to 1. */ readonly down = new Set<string>();
  readonly touch: Partial<Record<Id, number>> = {};
  /** The switches, and which way of flying. */ readonly set: Held;
  /** Every control as it went out last, for drawing. */ now: Held = {};
  /** Which of the three speeds. */ speed = 1;
  /** Seconds left to press "cut the motors" again. */ asking = 0;
  /** Called when somebody takes over from whatever it was doing by itself. */ takes?: () => void;
  /** The last ordinary way of flying, to go back to. */ private rest: ModeId;
  private was = new Set<number>();
  private pressed: Partial<Record<Id, number>> = {};
  /** Seconds the lift stick is still held up for, after "take off". */ private rising = 0;
  /** Seconds left of flicking the motors' switch off and on again. It has to go off first, because a flight controller only listens to it moving. */ private flick = 0;
  constructor(
    readonly link: Link,
    public setup: Setup,
  ) {
    this.rest = link.modes.some((m) => m.id === "hold") ? "hold" : "height";
    this.set = { mode: this.at(this.rest), avoid: 1, lights: 1, arm: 0, film: 0, load: 0, stop: 0 };
    // Everything at rest first, so that whatever moves next is heard moving.
    link.send(frameOf(link.layout, this.set));
  }
  private at(m: ModeId) {
    return Math.max(
      0,
      this.link.modes.findIndex((x) => x.id === m),
    );
  }
  private has(id: Id) {
    return this.link.layout.some((f) => f.id === id);
  }
  get mode(): ModeId {
    return this.link.modes[this.set.mode ?? 0].id;
  }
  /** Picks a way of flying. One that ends by itself, such as landing, gives way to the last ordinary one as soon as a stick is moved. */
  fly(m: ModeId) {
    if (!this.link.modes.some((x) => x.id === m)) return;
    if (!DONE.includes(m)) this.rest = m;
    this.set.mode = this.at(m);
  }
  flip(id: Id) {
    if (this.has(id)) this.set[id] = this.set[id] ? 0 : 1;
  }
  /** Starts the motors. */
  private start() {
    if (this.flick > 0) return;
    this.set.stop = 0;
    this.flick = this.set.arm ? 0.3 : 0.15;
    if (DONE.includes(this.mode)) this.fly(this.rest);
  }
  /** Somebody chose a way of flying themselves. */
  pick(m: ModeId) {
    this.takes?.();
    this.fly(m);
  }
  /** It's about to do a job by itself, so nothing here may be telling it to land or stay put. */
  ready() {
    if (DONE.includes(this.mode)) this.fly(this.rest);
    if (!this.link.real && !this.link.news().armed) this.start();
  }
  /** Does one of the things a button can. */
  act(a: Act) {
    if (["takeoff", "home", "pause", "mode", "stop"].includes(a)) this.takes?.();
    const n = this.link.news();
    if (a === "takeoff") {
      if (n.flying) this.fly("land");
      else {
        this.fly(this.rest);
        // A real one starts its motors only when its own switch is moved.
        if (!n.armed && !this.link.real) this.start();
        this.rising = 1.3;
      }
    } else if (a === "home") this.fly("home");
    else if (a === "pause") this.fly(this.mode === "stop" ? this.rest : "stop");
    else if (a === "arm") {
      if (!n.armed) this.start();
      else if (!n.flying) this.set.arm = 0;
    } else if (a === "stop") {
      if (n.flying && this.asking <= 0) this.asking = SURE;
      else {
        this.asking = this.rising = this.flick = 0;
        this.set.stop = 1;
        this.set.arm = 0;
      }
    } else if (a === "photo") {
      if (this.has(a)) this.pressed[a] = 0.25;
    } else if (a === "slower" || a === "faster") this.speed = Math.min(SPEEDS.length - 1, Math.max(0, this.speed + (a === "faster" ? 1 : -1)));
    else if (a === "mode") {
      const l = this.link.modes.filter((m) => !DONE.includes(m.id));
      this.fly(l[(l.findIndex((m) => m.id === this.rest) + 1) % l.length].id);
    } else if (a === "film" || a === "lights" || a === "load" || a === "avoid") this.flip(a);
  }
  /** A key went down. Says whether it meant anything. */
  key(k: string): boolean {
    const acts = this.doing(k);
    if (!acts.length) return false;
    if (!this.down.has(k)) for (const a of acts) if (!ACTS[a].to) this.act(a);
    this.down.add(k);
    return true;
  }
  private doing(k: string): Act[] {
    const l = actsOf(this.link).filter((a) => keyOf(this.setup, a) === k);
    return l.length || !(k in ARROWS) ? l : [ARROWS[k]];
  }
  /** Works out every control for the next moment and sends it. Says whether somebody is moving a stick. */
  step(dt: number, pad?: Pad | null): boolean {
    const s: Held = {};
    const lean = (id: Id, v: number) => {
      s[id] = Math.min(1, Math.max(-1, (s[id] ?? 0) + v));
    };
    for (const k of this.down)
      for (const a of this.doing(k)) {
        const to = ACTS[a].to;
        if (to) lean(...to);
      }
    for (const [id, v] of Object.entries(this.touch)) lean(id as Id, v);
    if (pad) {
      for (const [id, v] of Object.entries(sticksOf(pad, this.setup))) lean(id as Id, v);
      for (const a of actsOf(this.link)) {
        const n = padOf(this.setup, a);
        const b = n === undefined ? undefined : pad.buttons[n];
        if (!b) continue;
        const to = ACTS[a].to;
        if (to) lean(to[0], to[1] * (b.pressed ? b.value || 1 : 0));
        else if (b.pressed && !this.was.has(n!)) this.act(a);
      }
      this.was = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : [])));
    } else this.was.clear();
    const moved = !!(s.roll || s.pitch || s.lift || s.yaw);
    const n = this.link.news();
    if (moved) {
      this.rising = 0;
      if (DONE.includes(this.mode)) this.fly(this.rest);
      // On the ground, pushing up starts the motors by itself. That's only done here, never on a real one.
      if (!this.link.real && !n.armed && !this.set.stop && (s.lift ?? 0) > 0.3) this.start();
    }
    const { go, turn } = SPEEDS[this.speed];
    for (const id of ["roll", "pitch"] as const) if (s[id]) s[id]! *= go;
    if (s.yaw) s.yaw *= turn;
    if (this.rising > 0) {
      if (n.armed) this.rising -= dt;
      s.lift = 1;
    }
    this.asking = Math.max(0, this.asking - dt);
    if (this.flick > 0) {
      this.flick -= dt;
      this.set.arm = this.flick > 0.15 ? 0 : 1;
    }
    const out: Held = { ...this.set, ...s };
    for (const [id, left] of Object.entries(this.pressed) as [Id, number][]) {
      out[id] = 1;
      if (left > dt) this.pressed[id] = left - dt;
      else delete this.pressed[id];
    }
    this.now = out;
    this.link.send(frameOf(this.link.layout, out));
    return moved;
  }
}
