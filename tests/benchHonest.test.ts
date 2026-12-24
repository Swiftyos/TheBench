// The Test view says what it's really running. What it says has to be true, so each claim is held against the design itself.
import { describe, expect, it } from "vitest";
import { FAMILIES } from "../src/bench/machine"; import { settle, type Family, type Set } from "../src/bench/machine/family"; import { honest } from "../src/bench/machine/honest"; import { Sim } from "../src/bench/machine/play"; import { THINGS } from "../src/bench/things"; import { firmware, onStage } from "../src/bench/things/electric"; import { make, robot, tools } from "./machineKit";

const thing = (id: string) => THINGS.find((t) => t.id === id)!, drawn = async (f: Family, set: Set = f.ready[0].set) => { const { e } = await tools(); return f.build(settle(f, set), { color: "#ff501d", accent: "#ceff35", label: "TEST" }, e); };
describe("what the test view says it's running", () => {
  it("says a thing runs its own program only when that program is what's run", async () => {
    expect(typeof firmware).toBe("function"); expect(typeof onStage).toBe("function");
    for (const f of THINGS) { const m = await drawn(f), h = honest(m); expect(h.runs === "program", f.id).toBe(m.play.runs !== undefined); if (h.runs !== "program") continue; const file = m.code[m.play.runs!]; expect(file, f.id).toContain("def step(t"); expect(h.says, f.id).toContain(m.play.runs!); }
    expect(honest(await drawn(thing("lamp"))).runs).toBe("program");
  }, 120_000);
  it("never says a robot's own program is running, and says when it hasn't got one", async () => {
    await tools(); const dog = robot("four legs", []).m, h = honest(dog); expect(h.runs).toBe("standin"); expect(Object.keys(dog.code)).toEqual([]); expect(h.says).toContain("doesn't have a program of its own yet"); expect(h.rows.find((r) => r[0] === "In control")![1]).toContain("exactly where the machine is");
  }, 60_000);
  it("says a drone's real autopilot isn't running", async () => { await tools(); expect(honest(make(FAMILIES.drone).m).says).toContain("ArduPilot, and that isn't running here"); }, 60_000);
  it("doesn't tell a thing with a handle that it lacks a program", async () => { const h = honest(await drawn(thing("mechanism"))); expect(h.runs).toBe("mechanics"); expect(h.says).toContain("no computer"); expect(h.rows.find((r) => r[0] === "In control")![1]).toContain("your hand"); }, 60_000);
  it("says so when nothing's being worked out", async () => { const h = honest(await drawn(thing("hook"))); expect(h.runs).toBe("show"); expect(h.rows).toEqual([]); }, 60_000);
  it("owns up to what a script moves about", async () => {
    const { e } = await tools(), b = make(thing("bottle")), s = new Sim(e, b), row = () => honest(b.m, s).rows.find((r) => r[0] === "Not worked out")?.[1] ?? ""; expect(row()).toBe(""); const home = [...s.w.poses.slice(0, 7)];
    s.w.put_(0, home); expect(row()).toBe(""); for (let i = 0; i < 12; i++) s.w.put_(0, home); expect(row()).toContain("the whole thing"); s.free();
  }, 60_000);
});
