// The controller: what every key, stick and button turns into, and what goes out over the radio.
import { describe, expect, it } from "vitest";
import { ACTS, actsOf, Deck, loadSetup, type Pad, PLAIN, type Setup, sticksOf, storeSetup } from "../src/bench/control/deck";
import { type Able, type Frame, frameOf, type Held, heldOf, layoutOf, type Link, modesOf, type News, settingsOf } from "../src/bench/control/rc";

const ALL: Able = { gps: true, tilt: true, pan: true, camera: true, lights: true, load: "hook", chute: true, avoid: true };
const KINDS: Able[] = [ALL, { gps: false }, { ...ALL, winch: true }, { gps: true, load: "spray", avoid: true }, { gps: true, load: "spread", lights: true }];
/** A drone that only writes down what it hears. */
class Ear implements Link {
  name = "ear";
  heard: Frame[] = [];
  layout;
  modes;
  constructor(
    able: Able,
    public now: Partial<News> = {},
    readonly real = false,
  ) {
    this.layout = layoutOf(able);
    this.modes = modesOf(able.gps);
  }
  send(f: Frame) {
    this.heard.push(f);
  }
  news(): News {
    return { armed: false, flying: false, mode: "hold", lost: false, height: 0, speed: 0, climb: 0, heading: 0, home: { far: 0, way: 0 }, battery: 1, volts: 12, amps: 0, photos: 0, filming: false, ...this.now };
  }
  get last(): Held {
    return heldOf(this.layout, this.heard.at(-1)!);
  }
}
const pad = (o: Partial<Pad> & { on?: number[] } = {}): Pad => ({ id: "a pad", mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: !!o.on?.includes(i), value: o.on?.includes(i) ? 1 : 0 })), ...o });

describe("the sixteen channels", () => {
  it("come in ArduPilot's order, with every control on one of its own", () => {
    for (const a of KINDS) {
      const l = layoutOf(a);
      expect(l.slice(0, 5).map((f) => f.id)).toEqual(["roll", "pitch", "lift", "yaw", "mode"]);
      expect(new Set(l.map((f) => f.ch)).size).toBe(l.length);
      expect(Math.max(...l.map((f) => f.ch))).toBeLessThanOrEqual(16);
    }
  });
  it("sit in the middle with nothing touched, and pitch goes short to go forward", () => {
    const l = layoutOf(ALL);
    expect(frameOf(l, {}).slice(0, 4)).toEqual([1500, 1500, 1500, 1500]);
    expect(frameOf(l, { roll: 1, pitch: 1, lift: 1, yaw: -1 }).slice(0, 4)).toEqual([2000, 1000, 2000, 1000]);
  });
  it("say the same thing at both ends", () => {
    for (const a of KINDS) {
      const l = layoutOf(a);
      for (const f of l)
        for (const v of f.kind === "stick" ? [-1, -0.4, 0, 0.75, 1] : f.kind === "steps" ? f.steps!.map((_, i) => i) : [0, 1]) {
          expect(heldOf(l, frameOf(l, { [f.id]: v }))[f.id], `${f.id} ${v}`).toBeCloseTo(v, 2);
        }
    }
  });
  it("leave a switch where it was half way across, and ignore a number no radio sends", () => {
    const l = layoutOf(ALL);
    const f = frameOf(l, {});
    f[7] = 1500;
    f[0] = 65535;
    expect(heldOf(l, f, { arm: 1, roll: 0.3 })).toMatchObject({ arm: 1, roll: 0.3 });
  });
  it("hold on to the load while the switch is high, as ArduPilot's gripper does", () => {
    const l = layoutOf(ALL);
    expect(frameOf(l, { load: 0 })[11]).toBe(2000);
    expect(frameOf(l, { load: 1 })[11]).toBe(1000);
  });
  it("match the settings the real flight controller is given", () => {
    const s = settingsOf({ ...ALL, winch: true });
    expect(s).toMatchObject({ FLTMODE_CH: 5, FLTMODE1: 0, FLTMODE3: 5, FLTMODE5: 9, FLTMODE6: 6, RC6_OPTION: 213, RC8_OPTION: 153, RC12_OPTION: 19, RC13_OPTION: 45, RC14_OPTION: 40, RC16_OPTION: 22 });
    // Its lights are wired straight to the battery's 5 V, so nothing switches them.
    expect(s).not.toHaveProperty("RC11_OPTION");
    expect(settingsOf({ gps: false })).toMatchObject({ FLTMODE1: 1, FLTMODE6: 2, RC16_OPTION: 31 });
  });
});

describe("the controls in somebody's hands", () => {
  const deck = (able = ALL, now: Partial<News> = {}, real = false, setup: Setup = PLAIN) => {
    const e = new Ear(able, now, real);
    return { e, d: new Deck(e, setup) };
  };
  it("have a key for everything the drone can do, and no key twice", () => {
    for (const a of KINDS) {
      const e = new Ear(a);
      const acts = actsOf(e);
      expect(new Set(acts.map((x) => ACTS[x].key)).size).toBe(acts.length);
      const pads = acts.flatMap((x) => ACTS[x].pad ?? []);
      expect(new Set(pads).size).toBe(pads.length);
    }
  });
  it("move the sticks from the keys", () => {
    const { e, d } = deck();
    d.act("faster");
    d.key("w");
    d.key("d");
    expect(d.step(0.02)).toBe(true);
    expect(e.last).toMatchObject({ pitch: 1, yaw: 1, roll: 0, lift: 0 });
    d.down.clear();
    expect(d.step(0.02)).toBe(false);
    expect(e.last.pitch).toBe(0);
  });
  it("go gently on slow", () => {
    const { e, d } = deck();
    d.act("slower");
    d.key("w");
    d.step(0.02);
    expect(e.last.pitch).toBeCloseTo(0.3, 2);
  });
  it("read a gamepad both ways round", () => {
    // Left stick up, right stick right.
    const p = pad({ axes: [0, -1, 1, 0] });
    expect(sticksOf(p, PLAIN)).toMatchObject({ lift: 1, roll: 1, pitch: 0, yaw: 0 });
    expect(sticksOf(p, { ...PLAIN, mode: 1 })).toMatchObject({ pitch: 1, roll: 1, lift: 0, yaw: 0 });
  });
  it("read a real radio plugged in by USB, once its sticks have been found", () => {
    const p = pad({ id: "a radio", mapping: "", axes: [0.5, -1, 0, 0, 0, 1] });
    expect(sticksOf(p, PLAIN)).toMatchObject({ pitch: -1 });
    expect(sticksOf(p, { ...PLAIN, wires: { "a radio": { lift: { axis: 5, flip: false }, pitch: { axis: 1, flip: true } } } })).toMatchObject({ lift: 1, pitch: 1 });
  });
  it("press a button once however long it's held", () => {
    const { e, d } = deck();
    for (let i = 0; i < 9; i++) d.step(0.02, pad({ on: [4] }));
    expect(e.last.film).toBe(1);
    d.step(0.02, pad());
    d.step(0.02, pad({ on: [4] }));
    expect(e.last.film).toBe(0);
  });
  it("start the motors with the lift stick here, and never on a real one", () => {
    const go = (real: boolean) => {
      const { e, d } = deck(ALL, {}, real);
      d.key("r");
      for (let i = 0; i < 30; i++) d.step(0.02);
      return e.heard.some((f) => f[7] === 2000);
    };
    expect(go(false)).toBe(true);
    expect(go(true)).toBe(false);
  });
  it("take two presses to cut the motors in the air", () => {
    const { e, d } = deck(ALL, { flying: true, armed: true });
    d.act("stop");
    d.step(0.02);
    expect(e.last.stop).toBe(0);
    for (let i = 0; i < 100; i++) d.step(0.02);
    d.act("stop");
    d.step(0.02);
    expect(e.last.stop).toBe(0);
    d.act("stop");
    d.step(0.02);
    expect(e.last.stop).toBe(1);
  });
  it("can't switch the motors off in the air by accident", () => {
    const { e, d } = deck(ALL, { flying: true, armed: true });
    d.set.arm = 1;
    d.act("arm");
    d.step(0.02);
    expect(e.last.arm).toBe(1);
  });
  it("take over from landing as soon as a stick moves", () => {
    const { d } = deck(ALL, { flying: true, armed: true });
    d.act("takeoff");
    expect(d.mode).toBe("land");
    d.key("w");
    d.step(0.02);
    expect(d.mode).toBe("hold");
  });
  it("come back as they were left, and shrug off nonsense", () => {
    const m = new Map<string, string>();
    const shelf = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const mine: Setup = { keys: { photo: "c" }, pads: { photo: 3 }, mode: 1, wires: { x: { roll: { axis: 2, flip: true } } } };
    storeSetup(mine, shelf);
    expect(loadSetup(shelf)).toEqual(mine);
    m.set("bench.controls", '{"keys":{"photo":7,"nothing":"q"},"mode":9,"wires":[1]}');
    expect(loadSetup(shelf)).toEqual(PLAIN);
    m.set("bench.controls", "{");
    expect(loadSetup(shelf)).toEqual(PLAIN);
  });
});

describe("when it flies itself", () => {
  const at = (now: Partial<News>) => {
    const ear = new Ear(ALL, now),
      deck = new Deck(ear, { ...PLAIN });
    return { ear, deck };
  };
  it("a hand on the controls takes over", () => {
    const { deck } = at({ armed: true, flying: true });
    let n = 0;
    deck.takes = () => void n++;
    for (const a of ["home", "pause", "takeoff"] as const) deck.act(a);
    deck.pick("hold");
    expect(n).toBe(4);
    deck.act("photo");
    expect(n).toBe(4);
  });
  it("stops landing before it starts a job", () => {
    const { deck } = at({ armed: true, flying: true });
    deck.act("home");
    deck.ready();
    expect(["home", "land", "stop"]).not.toContain(deck.mode);
  });
});
