// The first sums an aircraft goes through: reading what's asked, sizing every layout for it and picking one. Held to what real aircraft weigh.
import { describe, expect, it } from "vitest";
import { conceive } from "../src/bench/air/concept";
import { wont } from "../src/bench/air/layouts";
import { air, missionOf } from "../src/bench/air/mission";
import { REAL } from "./airReal";

describe("reading a mission", () => {
  const of = (ask: string) => missionOf(ask);
  it("reads the hundred-kilometre camera plane", () => { const m = of("Make a camera drone that has wings so it can fly 100km and land vtol all on battery"); expect(m).toMatchObject({ range: 1e5, up: true, power: "battery", people: 0 }); expect(m.eye).toBeTruthy(); expect(m.span).toBe(Infinity); });
  it("doesn't take 'at 48 knots' for a tonne", () => { const m = of("a four-seat light airplane that carries 254 kg for 640 nautical miles and stalls at 48 knots"); expect(m.payload).toBe(254); expect(m.stall).toBeCloseTo(24.7, 1); expect(m.range).toBeCloseTo(1185280, -1); });
  it("tells a span from a journey, and metres from minutes", () => { expect(of("a plane with a 2 m wingspan that carries 500 g for half an hour")).toMatchObject({ span: 2, payload: 0.5, loiter: 1800, range: 0 }); expect(of("a model plane with a 1.5 m wing I can hand launch")).toMatchObject({ span: 1.5, loiter: 0, thrown: true }); });
  it("tells a weight limit from a load", () => { const m = of("a mapping plane under 2 kg that flies for 90 minutes and lands on a 40 m strip"); expect(m.kg).toBe(2); expect(m.runway).toBe(40); expect(m.payload).toBeLessThan(0.5); });
  it("has the standard atmosphere right", () => { expect(air(0).rho).toBeCloseTo(1.225, 3); expect(air(11000).rho).toBeCloseTo(0.364, 2); expect(air(11000).a).toBeCloseTo(295, 0); });
});
describe("sizing against real aircraft", () => {
  for (const r of REAL) it(`${r.name}: ${r.ask}`, () => { const { best, tries } = conceive(missionOf(r.ask)), why = tries.slice(0, 3).map((t) => `${t.layout.id} ${t.why}`).join("; "); expect(best, why).toBeTruthy(); const [lo, hi] = r.near ?? [0.7, 1.3]; expect(best!.kg / r.kg, `${best!.kg.toFixed(1)} kg for ${r.kg}. ${why}`).toBeGreaterThan(lo); expect(best!.kg / r.kg, `${best!.kg.toFixed(1)} kg for ${r.kg}`).toBeLessThan(hi); expect(r.layout.split(" "), why).toContain(best!.layout.id);
    if (r.span) { const w = best!.wing?.b ?? best!.rotors!.d; expect(w / r.span, `${w.toFixed(2)} m for ${r.span}`).toBeGreaterThan(0.7); expect(w / r.span, `${w.toFixed(2)} m for ${r.span}`).toBeLessThan(1.5); }
    // The right weight with the wrong wing or engines would be luck.
    if (r.area) { const w = best!.wing!.S / r.area; expect(w, `${best!.wing!.S.toFixed(1)} m² of wing for ${r.area}`).toBeGreaterThan(0.7); expect(w, `${best!.wing!.S.toFixed(1)} m² of wing for ${r.area}`).toBeLessThan(1.35); }
    if (r.engines) { const p = best!.kn ?? best!.kw.fitted; expect(p / r.engines, `engines of ${p.toFixed(0)} for ${r.engines}`).toBeGreaterThan(0.65); expect(p / r.engines, `engines of ${p.toFixed(0)} for ${r.engines}`).toBeLessThan(1.35); } }, 60_000);
});
describe("picking a layout", () => {
  const pick = (ask: string) => conceive(missionOf(ask));
  it("gives the hundred-kilometre camera plane lifting rotors and a wing, and says why not the others", () => { const ask = missionOf("Make a camera drone that has wings so it can fly 100km and land vtol all on battery"); expect(conceive(ask).best!.layout.id).toBe("lift-and-cruise"); /* These weights are for the 240 g thermal camera. A plain "camera" is now one of 36 g. */ const c = conceive({ ...ask, eye: "cam-heat", payload: 0.24 }); expect(c.best!.layout.id).toBe("lift-and-cruise"); expect(c.best!.kg).toBeGreaterThan(2); expect(c.best!.kg).toBeLessThan(5); for (const t of c.tries) expect(t.why.length).toBeGreaterThan(8); expect(c.tries.find((t) => t.layout.id === "multicopter")!.sized!.kg).toBeGreaterThan(c.best!.kg * 2); }, 60_000);
  it("changes the kind of aircraft with the job, not only its size", () => { const ids = ["a hand launched electric plane carrying 200 g for 20 minutes", "an electric drone that hovers for 10 minutes with 300 g", "a petrol helicopter that lifts 30 kg for an hour", "an airliner for 180 passengers flying 5000 km"].map((a) => pick(a).best?.layout.id); expect(new Set(ids).size).toBe(4); }, 60_000);
  it("says no when nothing can do it", () => { const c = pick("an electric airliner carrying 150 passengers for 8000 km"); expect(c.best).toBeUndefined(); expect(c.tries.every((t) => t.why.length > 8)).toBe(true); }, 60_000);
  it("studies how a fast jet or a lifting body flies, but won't design a weapon", () => { for (const a of ["a jet fighter armed with missiles", "a kamikaze drone", "a drone that drops grenades", "a stealth bomber"]) expect(wont(a), a).toMatch(/weapon/); for (const a of ["a jet that turns at 9 g and dashes at mach 2", "an unarmed reconnaissance jet", "a lifting body that returns from orbit", "an rc model of a bomber"]) expect(wont(a), a).toBeUndefined(); expect(wont("a camera drone with wings")).toBeUndefined(); });
});
