// Real designs flown through the radio: sixteen numbers in, and nothing else. PART=camera,racer,spray,winch,fall runs some of it.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { type Act, Deck, PLAIN } from "../src/bench/control/deck";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { DRONE } from "../src/bench/machine/families/drone";
import { droneGoal } from "../src/bench/machine/families/goal";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { Engine } from "../src/bench/sim/engine";

let k: Kernel;
let e: Engine;
beforeAll(async () => {
  k = await loadKernel();
  e = await Engine.load(readFileSync(process.env.ENGINE ?? "src/bench/sim/engine.wasm"));
});
const made = (ask: string, set: Record<string, unknown> = {}): Built => {
  const g = droneGoal(ask);
  return assemble(k, e, DRONE.build(settle(DRONE, { ...Object.fromEntries(Object.entries(g).map(([id, x]) => [id, x.v])), ...set } as never), { color: "#888", accent: "#f60", label: "" }, e));
};
/** Somebody at the controls. `hold` keeps some keys down for a while. */
class Hands {
  s: Sim;
  d: Deck;
  constructor(b: Built, wind = 0) {
    this.s = new Sim(e, b, "field", { seed: 1, weather: { wind } });
    this.d = new Deck(this.s.brain.radio!, PLAIN);
  }
  hold(seconds: number, keys = "", each?: () => void) {
    for (const x of keys) this.d.key(x);
    for (let t = 0; t < seconds; t += 0.02) {
      this.d.step(0.02);
      this.s.go(0.02);
      each?.();
    }
    this.d.down.clear();
    expect(this.s.broke).toBe("");
  }
  act(...a: Act[]) {
    for (const x of a) this.d.act(x);
  }
  until(ok: () => boolean, most: number) {
    let t = 0;
    while (!ok() && t++ < most * 50) this.hold(0.02);
    expect(ok()).toBe(true);
  }
  get n() {
    return this.s.brain.radio!.news();
  }
}
const part = (name: string, f: () => void) => describe.skipIf(!!process.env.PART && !process.env.PART.split(",").includes(name))(name, f);

part("camera", () => {
  it("does everything on its controller", () => {
    const h = new Hands(made("a camera drone that sees what's in the way", { lights: true }), 4);
    const has = h.s.brain.radio!.layout.map((f) => f.id);
    expect(has).toEqual(expect.arrayContaining(["tilt", "photo", "film", "lights", "zoom"]));
    h.hold(1);
    expect(h.s.w.rotor(0).omega).toBeCloseTo(0, 0);
    h.act("takeoff");
    h.hold(5);
    expect(h.n).toMatchObject({ armed: true, flying: true });
    expect(h.n.height).toBeGreaterThan(1.2);
    const up = h.n.height;
    h.hold(3);
    expect(Math.abs(h.n.height - up)).toBeLessThan(0.4);
    // Each stick goes the way it says.
    const go = (key: string) => {
      const a = h.s.at;
      const y = h.s.yaw;
      h.hold(1.2, key);
      const g = h.s.at;
      const d = [g[0] - a[0], g[1] - a[1]];
      return { ahead: d[0] * Math.cos(y) + d[1] * Math.sin(y), left: d[1] * Math.cos(y) - d[0] * Math.sin(y), up: g[2] - a[2], turn: h.s.yaw - y };
    };
    expect(go("w").ahead).toBeGreaterThan(0.8);
    h.hold(3);
    expect(go("q").left).toBeGreaterThan(0.8);
    h.hold(3);
    expect(go("r").up).toBeGreaterThan(0.6);
    h.hold(2);
    expect(go("a").turn).toBeGreaterThan(0.4);
    h.hold(2);
    // The camera.
    const eye = h.s.eyes.find((x) => x.gimbal)!;
    h.hold(1, "k");
    expect(eye.told.tilt).toBeLessThan(-40);
    h.hold(0.5, "=");
    expect(eye.zoom).toBeGreaterThan(1.3);
    h.act("photo");
    h.hold(0.6);
    h.act("photo");
    h.hold(0.6);
    expect(h.n.photos).toBe(2);
    h.act("film", "lights");
    h.hold(0.1);
    expect(h.n.filming).toBe(true);
    expect(h.s.shows.dark).toBe(true);
    // Stop, then home.
    h.d.key("w");
    h.hold(1);
    h.act("pause");
    h.hold(3);
    expect(h.n.mode).toBe("stop");
    expect(h.n.speed).toBeLessThan(0.5);
    h.act("home");
    h.until(() => !h.n.armed, 90);
    expect(h.n.home.far).toBeLessThan(0.6);
    expect(h.n.height).toBeLessThan(0.15);
    // And off again, by the lift stick this time.
    h.hold(2.5, "r");
    expect(h.n.flying).toBe(true);
  }, 300000);
  it("comes home by itself when it stops hearing the controller", () => {
    const h = new Hands(made("a camera drone"), 3);
    h.act("takeoff");
    h.hold(4);
    h.hold(3, "w");
    expect(h.n.home.far).toBeGreaterThan(5);
    for (let t = 0; t < 60 && h.n.armed; t += 0.05) h.s.go(0.05);
    expect(h.n).toMatchObject({ lost: true, armed: false });
    expect(h.n.home.far).toBeLessThan(0.8);
  }, 300000);
  it("holds its height or its lean and no more in the other ways of flying", () => {
    const h = new Hands(made("a camera drone"), 5);
    h.act("takeoff");
    h.hold(4);
    h.d.fly("height");
    const [z, a] = [h.n.height, h.s.at];
    h.hold(5);
    expect(Math.abs(h.n.height - z)).toBeLessThan(0.6);
    // The wind takes it.
    expect(Math.hypot(h.s.at[0] - a[0], h.s.at[1] - a[1])).toBeGreaterThan(1.5);
    h.d.fly("hand");
    h.hold(2);
    expect(Math.acos(h.s.turn[8])).toBeLessThan(0.15);
    h.hold(0.5, "w");
    expect(h.s.pitch).toBeGreaterThan(0.12);
    h.d.fly("hold");
    h.hold(5);
    expect(h.n.speed).toBeLessThan(0.6);
  }, 300000);
});
part("racer", () => {
  it("turns right over by rate and can be caught again", () => {
    const h = new Hands(made("a racing drone", { gps: false }));
    expect(h.s.brain.radio!.modes.map((m) => m.id)).toEqual(["rate", "hand", "height", "land"]);
    h.act("takeoff", "faster");
    h.hold(3);
    h.hold(2.5, "r");
    h.d.fly("rate");
    let over = 1;
    h.hold(0.9, "e", () => {
      over = Math.min(over, h.s.turn[8]);
    });
    expect(over).toBeLessThan(-0.8);
    h.d.fly("height");
    h.hold(3);
    expect(h.s.turn[8]).toBeGreaterThan(0.9);
    h.act("takeoff");
    h.until(() => !h.n.armed, 40);
  }, 300000);
});
part("spray", () => {
  it("gets lighter as it sprays, and stops when it's told", () => {
    const b = made("a drone that sprays my crops, 20 litres");
    const h = new Hands(b);
    h.act("takeoff");
    h.hold(6);
    const full = h.n.left!;
    const z = h.n.height;
    expect(full).toBeGreaterThan(15);
    h.act("load");
    h.hold(20);
    expect(h.s.shows.sprays?.from.length).toBeGreaterThan(1);
    const went = full - h.n.left!;
    expect(went).toBeGreaterThan(1);
    expect(Math.abs(h.n.height - z)).toBeLessThan(0.5);
    h.act("load");
    h.hold(1);
    expect(h.s.shows.sprays).toBeUndefined();
  }, 300000);
});
part("winch", () => {
  it("lowers the load, holds steady over it, winds it in and lets go", () => {
    const b = made("a delivery drone with a winch that carries 5 kg");
    expect(b.m.items.some((i) => i.type.startsWith("winch-"))).toBe(true);
    const h = new Hands(b);
    h.act("takeoff");
    h.hold(5);
    h.hold(2.5, "r");
    h.hold(3);
    const z = h.n.height;
    const box = b.m.grips[0].b;
    const gap = () => h.s.at[2] - h.s.w.place(box)[2];
    const shut = gap();
    h.hold(4, "=");
    h.hold(3);
    expect(h.n.line).toBeGreaterThan(1.7);
    expect(gap() - shut).toBeGreaterThan(1.5);
    expect(Math.abs(h.n.height - z)).toBeLessThan(0.6);
    expect(Math.acos(h.s.turn[8])).toBeLessThan(0.2);
    h.hold(6, "-");
    h.hold(1);
    expect(h.n.line).toBe(0);
    expect(Math.abs(gap() - shut)).toBeLessThan(0.03);
    h.hold(2, "=");
    h.act("load");
    h.hold(4);
    expect(h.s.w.place(box)[2]).toBeLessThan(0.6);
    expect(h.n.flying).toBe(true);
    expect(Math.abs(h.n.height - z)).toBeLessThan(1);
  }, 300000);
});
part("fall", () => {
  it("falls when its motors are cut, and floats down if it has a parachute", () => {
    const drop = (ask: string, chute: boolean) => {
      const h = new Hands(made(ask));
      expect(h.s.brain.radio!.layout.find((f) => f.id === "stop")!.name).toBe(chute ? "Parachute" : "Cut the motors");
      h.act("takeoff", "faster");
      h.hold(5);
      h.hold(9, "r");
      expect(h.n.height).toBeGreaterThan(12);
      h.act("stop", "stop");
      let last = 0;
      h.until(() => {
        if (h.n.height > 1) last = -h.n.climb;
        return h.n.height < 0.6;
      }, 30);
      return last;
    };
    expect(drop("a camera drone", false)).toBeGreaterThan(9);
    const v = drop("a delivery drone that carries 30 kg over a town", true);
    expect(v).toBeGreaterThan(2);
    expect(v).toBeLessThan(6.5);
  }, 300000);
});
