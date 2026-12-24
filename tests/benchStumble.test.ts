// A walking machine that meets something it can't get past. It should stop and step back, and not end up on its side.
import { describe, expect, it } from "vitest";
import { Stumble } from "../src/bench/machine/blocks/stumble";
import { READY } from "../src/bench/ready";
import { Sim } from "../src/bench/machine/play";
import { build, type Plan } from "../src/bench/studio/plan";
import { robot, tools } from "./machineKit";

const dog = async () => { const { k, e } = await tools(); return { e, b: build(k, e, READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan) }; };
/** Turns to face `deg`, then walks straight on, whatever is there. */
const walk = (s: Sim, deg: number, seconds: number) => { const yaw = deg / 57.29578; let blocked = false; s.go(0.6); for (let t = 0; t < seconds; t += 0.05) { const off = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)), turning = t < 6 && Math.abs(off) > 0.08; s.want.r = turning ? Math.max(-1, Math.min(1, off * 2)) : 0; s.want.x = turning ? 0 : 1; s.go(0.05); blocked ||= s.brain.hud!().some(([, v]) => v === "blocked"); if (s.brain.down!()) break; } return { fell: s.brain.down!(), blocked }; };

describe("a robot dog in a room", () => {
  const way = (list: number[]) => async () => { const { e, b } = await dog(); for (const deg of list) { const s = new Sim(e, b, "flat"), r = walk(s, deg, 17); expect(r.fell, `${deg}°`).toBe(""); expect(r.blocked, `${deg}° should have met something`).toBe(true); s.free(); } };
  it("stays up when it walks into a wall, head on or at a slant", way([0, 22, 30, 225, 330]), 240_000);
  it("stays up when it walks into the legs of a table or a chair", way([124, 304, 338]), 240_000);
  it("walks as far and as fast as ever when nothing's in the way, and goes again once it's turned round", async () => {
    const { e, b } = await dog(), s = new Sim(e, b, "garden"); s.go(1); s.want.x = 1; s.go(12); expect(s.brain.hud!().some(([, v]) => v === "blocked")).toBe(false); expect(s.at[0]).toBeGreaterThan(4); s.free();
    const f = new Sim(e, b, "flat"); expect(walk(f, 0, 13).blocked).toBe(true); f.want.x = -1; const from = f.at[0]; f.go(4); expect(from - f.at[0]).toBeGreaterThan(0.8); expect(f.brain.down!()).toBe(""); f.free();
  }, 240_000);
});

// Slow starters, long striders and anything on two legs once took their own ordinary walking for being blocked.
describe("a walker with nothing in its way", () => {
  const plain: Stumble["tick"] = (dt, now, to) => { const c = (v: number, t: number, m: number) => v + Math.max(-m, Math.min(m, t - v)); return { a: c(now.a, to.a, dt * 0.5), y: c(now.y, to.y, dt * 0.4), r: c(now.r, to.r, dt * 2.5) }; };
  it.each([["two legs", {}], ["six legs", {}], ["four legs", { "legs.tall": 130 }], ["four legs", { "legs.tall": 260 }], ["four legs", { "body.shape": "drum", "body.long": 180, "body.wide": 180 }]] as [string, Record<string, string | number>][])("goes just as it would without minding: %s %o", async (way, tune) => {
    const { e } = await tools(), b = robot(way, [], tune), mine = Stumble.prototype.tick, far = (tick: Stumble["tick"], x: number, r: number) => { Stumble.prototype.tick = tick; try { const s = new Sim(e, b, "garden"); s.go(1); s.want.x = x; s.want.r = r; const from = [...s.at]; for (let i = 0; i < 6; i++) { s.go(1); expect(s.brain.hud!().some(([, v]) => v === "blocked")).toBe(false); } const d = Math.hypot(s.at[0] - from[0], s.at[1] - from[1]); expect(s.brain.down!()).toBe(""); s.free(); return d; } finally { Stumble.prototype.tick = mine; } };
    for (const [x, r] of [[1, 0], [1, 0.6]]) { const was = far(plain, x, r); expect(was).toBeGreaterThan(0.2); expect(far(mine, x, r)).toBeCloseTo(was, 2); }
  }, 240_000);
});
