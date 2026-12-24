// What a drone can be told from a radio controller, as the sixteen numbers a real one sends. Each is the width of a pulse in millionths of a second: 1000 at one end, 1500 in the middle and 2000 at the other.
// The simulated drone hears nothing but these numbers. So whatever can send them to a real flight controller can fly the real drone from the same screen. Nothing in here knows about the simulator.
// Channel order and switch numbers are ArduPilot's own: ardupilot.org/copter/docs/common-rcmap.html and common-auxiliary-functions.html. Mode numbers are from mavlink.io, COPTER_MODE.

/** One moment of the sticks, dials and switches: sixteen pulse widths, channel 1 first. */
export type Frame = number[];
export const CHANNELS = 16;
export const LOW = 1000;
export const MID = 1500;
export const HIGH = 2000;

export type Id = "roll" | "pitch" | "lift" | "yaw" | "mode" | "tilt" | "pan" | "arm" | "photo" | "film" | "lights" | "load" | "winch" | "zoom" | "avoid" | "stop";
export type ModeId = "rate" | "hand" | "height" | "hold" | "stop" | "land" | "home";
/** A way of flying that the flight controller knows. `ap` is the number ArduPilot has for it. */
export type Mode = { id: ModeId; name: string; says: string; ap: number };
/** One thing that can be told. `stick` runs from -1 to 1 and springs back. `switch` is 0 or 1, and `press` is a switch that lets go again. `steps` is one of a few places. */
export type Fn = {
  id: Id;
  ch: number;
  name: string;
  says: string;
  kind: "stick" | "steps" | "switch" | "press";
  steps?: string[] /** Its pulse is long when it's off. ArduPilot's gripper holds on while the switch is high and lets go when it drops. */;
  upside?: boolean /** What ArduPilot's RCx_OPTION is set to. The first five channels have none, because it knows those already. */;
  option?: number;
};
/** What a drone has that can be worked from the ground. */
export type Able = { gps: boolean; tilt?: boolean; pan?: boolean; camera?: boolean; lights?: boolean; load?: "hook" | "spray" | "spread"; winch?: boolean; chute?: boolean; avoid?: boolean };

const MODE: Record<ModeId, Mode> = {
  rate: { id: "rate", name: "By rate", says: "The sticks set how fast it turns over, and it never levels itself. For racing and tricks", ap: 1 },
  hand: { id: "hand", name: "By hand", says: "The sticks lean it and set the push. It levels itself, and holds nothing else", ap: 0 },
  height: { id: "height", name: "Hold height", says: "It keeps its height and drifts with the wind", ap: 2 },
  hold: { id: "hold", name: "Hold position", says: "Let go and it stops where it is", ap: 5 },
  stop: { id: "stop", name: "Stop here", says: "It stops and stays put, whatever the sticks say", ap: 17 },
  land: { id: "land", name: "Land", says: "Comes down where it is", ap: 9 },
  home: { id: "home", name: "Come home", says: "Flies back to where it took off, and lands", ap: 6 },
};
/** The ways it can be flown, in the order of the six places on the mode switch. Holding a position takes GPS. */
export const modesOf = (gps: boolean): Mode[] => (gps ? ["hand", "height", "hold", "stop", "land", "home"] : ["rate", "hand", "height", "land"]).map((id) => MODE[id as ModeId]);
/** Where ArduPilot likes each of the six places to be, so none is near the edge of the next. */
const PLACES = [1165, 1295, 1425, 1555, 1685, 1815];

const LOADS = {
  hook: { name: "Let go", says: "Opens the hook and drops what it carries", option: 19, upside: true },
  spray: { name: "Spray", says: "Starts and stops the pumps", option: 15 },
  spread: { name: "Spread", says: "Starts and stops the spreading disc", option: 15 },
};
/** Everything one drone can be told, and the channel each is on. A channel means the same thing on every drone that uses it. */
export function layoutOf(a: Able): Fn[] {
  const l: Fn[] = [
    { id: "roll", ch: 1, name: "Sideways", says: "Leans left and right", kind: "stick" },
    { id: "pitch", ch: 2, name: "Forward", says: "Leans forward and back", kind: "stick" },
    { id: "lift", ch: 3, name: "Up and down", says: "In the middle it keeps its height", kind: "stick" },
    { id: "yaw", ch: 4, name: "Turn", says: "Turns on the spot", kind: "stick" },
    { id: "mode", ch: 5, name: "Flying", says: "How much it does for you", kind: "steps", steps: modesOf(a.gps).map((m) => m.name) },
  ];
  const add = (on: unknown, f: Fn) => {
    if (on) l.push(f);
  };
  add(a.tilt, { id: "tilt", ch: 6, name: "Camera up and down", says: "Tilts the camera", kind: "stick", option: 213 });
  add(a.pan, { id: "pan", ch: 7, name: "Turn the camera", says: "Turns the camera without turning the drone", kind: "stick", option: 214 });
  l.push({ id: "arm", ch: 8, name: "Motors", says: "Starts and stops them. In the air it does nothing here, because it would fall", kind: "switch", option: 153 });
  add(a.camera, { id: "photo", ch: 9, name: "Photo", says: "Takes a picture", kind: "press", option: 9 });
  add(a.camera, { id: "film", ch: 10, name: "Film", says: "Starts and stops filming", kind: "switch", option: 166 });
  add(a.lights, { id: "lights", ch: 11, name: "Lights", says: "The red and green lights", kind: "switch", option: 28 });
  if (a.load) l.push({ id: "load", ch: 12, kind: "switch", ...LOADS[a.load] });
  // A drone with a winch hangs its load from it and one without may have a lens to zoom, so the two share a dial.
  add(a.winch, { id: "winch", ch: 13, name: "Winch", says: "Lets the line out and winds it in", kind: "stick", option: 45 });
  add(a.camera && !a.winch, { id: "zoom", ch: 13, name: "Zoom", says: "Closer and wider", kind: "stick", option: 167 });
  add(a.avoid, { id: "avoid", ch: 14, name: "Keep clear", says: "Stops short of what its sensors see", kind: "switch", option: 40 });
  l.push({ id: "stop", ch: 16, name: a.chute ? "Parachute" : "Cut the motors", says: a.chute ? "Stops the motors and fires the parachute" : "Stops every motor at once, even in the air. It falls", kind: "switch", option: a.chute ? 22 : 31 });
  return l;
}

/** Where every control is, by name. Sticks are -1 to 1, switches 0 or 1, and steps count from 0. */
export type Held = Partial<Record<Id, number>>;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Pulling a pitch stick back makes its pulse longer, so forward is short. */
const BACKWARDS: Id[] = ["pitch"];
const placeOf = (f: Fn, i: number) => {
  const n = f.steps!.length;
  return f.id === "mode" ? PLACES[clamp(Math.round(i), 0, n - 1)] : LOW + (clamp(Math.round(i), 0, n - 1) * (HIGH - LOW)) / (n - 1);
};
/** Turns the controls into the sixteen numbers. A channel nothing is on stays in the middle. */
export function frameOf(layout: readonly Fn[], held: Held): Frame {
  const f: Frame = new Array(CHANNELS).fill(MID);
  for (const x of layout) {
    const v = held[x.id] ?? 0;
    f[x.ch - 1] = Math.round(x.kind === "stick" ? MID + (BACKWARDS.includes(x.id) ? -1 : 1) * 500 * clamp(v, -1, 1) : x.kind === "steps" ? placeOf(x, v) : !!v !== !!x.upside ? HIGH : LOW);
  }
  return f;
}
/** And back again, at the drone's end. A switch goes on above 1800 and off below 1200, as ArduPilot's do, and in between it stays as it `was`. A number that no radio could send leaves its control as it was. */
export function heldOf(layout: readonly Fn[], f: Frame, was: Held = {}): Held {
  const h: Held = {};
  for (const x of layout) {
    const p = f[x.ch - 1];
    if (!(p >= 800 && p <= 2200)) h[x.id] = was[x.id] ?? 0;
    else if (x.kind === "stick") h[x.id] = clamp((BACKWARDS.includes(x.id) ? MID - p : p - MID) / 500, -1, 1);
    else if (x.kind === "steps") h[x.id] = x.steps!.map((_, i) => Math.abs(placeOf(x, i) - p)).reduce((b, d, i, l) => (d < l[b] ? i : b), 0);
    else h[x.id] = p > 1800 ? (x.upside ? 0 : 1) : p < 1200 ? (x.upside ? 1 : 0) : (was[x.id] ?? 0);
  }
  return h;
}

/** The lines that make a real flight controller hear the same channels. The lights aren't among them: they're wired straight to 5 V, so on the real one they're on whenever the battery is. A place with no mode of its own holds its height, which is safe wherever the switch is left. */
export function settingsOf(a: Able): Record<string, number> {
  const modes = modesOf(a.gps);
  return {
    FLTMODE_CH: 5,
    ...Object.fromEntries(PLACES.map((_, i) => [`FLTMODE${i + 1}`, (modes[i] ?? MODE.height).ap])),
    ...Object.fromEntries(layoutOf(a).flatMap((f) => (f.option === undefined || f.id === "lights" ? [] : [[`RC${f.ch}_OPTION`, f.option]]))),
  };
}

/** What comes back from the drone. */
export type News = {
  armed: boolean;
  flying: boolean;
  mode: ModeId;
  /** It's stopped hearing the controller and is looking after itself. */ lost: boolean;
  /** Metres above where it took off, metres a second, and metres a second upwards. */ height: number;
  speed: number;
  climb: number;
  /** Degrees clockwise from the way it faced at the start. */ heading: number;
  /** Metres to where it took off, and which way that is from its nose, degrees clockwise. */ home: { far: number; way: number };
  /** 0 to 1, volts and amps. */ battery: number;
  volts: number;
  amps: number;
  /** Photos taken so far, and whether it's filming. */ photos: number;
  filming: boolean;
  /** Metres of winch line out. */ line?: number;
  /** Kilograms left in the tank. */ left?: number;
};
/** Whatever carries the numbers to a drone and brings its news back. The simulator is one. A radio plugged into the computer would be another, with `real` set. */
export interface Link {
  readonly name: string;
  readonly real: boolean;
  readonly layout: readonly Fn[];
  readonly modes: readonly Mode[];
  send(f: Frame): void;
  news(): News;
}
