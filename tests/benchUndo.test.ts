// Going back: earlier versions are kept with a project, and a fix never changes what somebody chose the design for.
import { describe, expect, it } from "vitest";
import { keepPast, mark, past, PAST } from "../src/bench/past";
import { READY } from "../src/bench/ready";
import { sanitizePlan } from "../src/bench/studio/keep";
import { knobs, turn, type Plan } from "../src/bench/studio/plan";
import { alters, drawn, may } from "../src/bench/studio/style";
import { near } from "../src/bench/studio/fixes";
import { news } from "../src/bench/ui/versions";

const box = (room = Infinity) => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > room) throw new Error("full"); m.set(k, v); } }; };
const dog = READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan, clean = (x: unknown) => sanitizePlan(x);
const step = (p: Plan, set: Record<string, string | number>, pick: string): Plan => ({ ...turn(p, set), log: [...p.log, { who: "you", what: "hip height", pick, because: "" }] });

describe("earlier versions", () => {
  const a = sanitizePlan(dog)!, b = step(a, { "legs.tall": 200 }, "200 mm"), c = step(b, { "legs.tall": 180 }, "180 mm");
  it("come back with the project, on the version that was showing", () => { const s = box(); keepPast(s, "one", { l: [a, b, c], n: 1 }); const p = past(s, "one", b, clean)!; expect(p.n).toBe(1); expect(p.l.length).toBe(3); expect(p.l[1]).toBe(b); expect(mark(p.l[0])).toBe(mark(a)); expect(mark(p.l[2])).toBe(mark(c)); expect(p.l[2].log.length).toBe(c.log.length); });
  it("are found under another name, as in the Mac app", () => { const s = box(); keepPast(s, "4f1c", { l: [a, b], n: 1 }); expect(past(s, "pip", b, clean)?.n).toBe(1); expect(past(s, "pip", c, clean)).toBeNull(); expect(past(s, null, a, clean)).toBeNull(); });
  it("count somebody else's change as one more", () => { const s = box(); keepPast(s, "one", { l: [a, b], n: 1 }); const p = past(s, "one", c, clean)!; expect(p.l.map(mark)).toEqual([a, b, c].map(mark)); expect(p.n).toBe(2); });
  it("aren't kept for one that never changed, and never stop a design being saved", () => { const s = box(); keepPast(s, "one", { l: [a], n: 0 }); expect(JSON.parse(s.m.get(PAST)!)).toEqual([]); const full = box(100); expect(() => keepPast(full, "one", { l: [a, b], n: 1 })).not.toThrow(); });
  it("stay small, and the oldest go first", () => { const s = box(), l = Array.from({ length: 60 }, (_, i) => step(a, { "legs.tall": 150 + i }, `${150 + i} mm`)); keepPast(s, "one", { l, n: 59 }); const p = past(s, "one", l[59], clean)!; expect(p.l.length).toBe(30); expect(p.n).toBe(29); expect(s.m.get(PAST)!.length).toBeLessThan(40000); for (let i = 0; i < 400; i++) keepPast(s, `p${i}`, { l: l.slice(0, 20), n: 3 }); expect(s.m.get(PAST)!.length).toBeLessThan(700000); expect(past(s, "p399", l[3], clean)).not.toBeNull(); });
  it("say what each one did", () => { expect(news(a, b)).toBe("Hip height: 200 mm"); expect(news(a, c)).toBe("Hip height: 200 mm, and 1 more"); expect(news(undefined, undefined)).toBe(""); });
  it("survive nonsense in the browser's storage", () => { for (const bad of ["", "{", "null", "[1,2]", '[{"id":"one","is":"x","z":"!!"}]']) { const s = box(); s.m.set(PAST, bad); expect(past(s, "one", a, clean)).toBeNull(); keepPast(s, "one", { l: [a, b], n: 1 }); expect(past(s, "one", b, clean)?.n).toBe(1); } });
});

describe("a fix", () => {
  it("never swaps a drawn robot's body for another", () => { const ks = knobs(dog), own = drawn(dog, ks), shape = ks.find((k) => k.key === "body.shape")!; expect(own).toBe(true); for (const v of near(shape)) expect(may(shape, v, own)).toBe("no"); });
  it("only changes another's shape when nothing else helps, and says so", () => { const ks = knobs({ ...dog, sort: "robot", way: "wheels", tune: {}, extras: [] } as Plan), k = ks.find((x) => x.key === "body.shape"); if (!k) return; const to = near(k)[0]; expect(may(k, to, drawn({ ...dog, way: "wheels" } as Plan, ks))).toBe("last"); expect(alters(k, to)).toMatch(/^shape from .+ to .+/); });
  it("may change a servo, and a plastic for another plastic, but not plastic for plywood", () => { const ks = knobs(dog), servo = ks.find((k) => k.key === "legs.servo")!, of = ks.find((k) => k.key === "body.of")!; expect(may(servo, near(servo)[0], true)).toBe("yes"); expect(may({ ...of, now: "petg" }, "asa", true)).toBe("yes"); if ("pick" in of && of.pick.ply) { expect(may({ ...of, now: "petg" }, "ply", true)).toBe("no"); expect(may({ ...of, now: "petg" }, "ply")).toBe("last"); } });
});
