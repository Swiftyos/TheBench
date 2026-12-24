// The gate a design has to get through before it's called ready: what every nut and pin is for, what falls off, and whether it comes apart. Then the same design with something wrong in it, which has to be stopped.
import { describe, expect, it } from "vitest";
import { once } from "./coreKit";
import { lay } from "../src/bench/core/lay";
import { looseIn, piecesOf, prove, reachOf, tiesOf } from "../src/bench/core/ready";
import type { Draft } from "../src/bench/core/rig";
import { apart, type Tie } from "../src/bench/sim/apart";

const w = await once([{ measure: "throws", want: 3 }]), { g } = w, d = lay("t", w.now.uses, { made: w.now.made }), list = piecesOf(d), all = tiesOf(g, d, list);
/** The design without one piece. */
const less = (gone: string): Draft => ({ ...d, things: d.things.map((t) => ({ ...t, thing: { ...t.thing, pieces: t.thing.pieces.filter((p) => p.id !== gone), joins: t.thing.joins?.filter((j) => ![...j.holds, ...j.parts].includes(gone)) } })) });
const falls = (x: Draft) => { const l = piecesOf(x), t = tiesOf(g, x, l); return looseIn(x, l, t.parts, t.ties); };

describe("what holds it together", () => {
  it("has every piece once, each with a name of its own", () => { expect(new Set(list.map((x) => x.name)).size).toBe(list.length); expect(new Set(list.map((x) => x.id)).size).toBe(list.length); });
  it("finds nothing loose, and nothing hanging in the air", () => { expect(all.adrift).toEqual([]); expect(falls(d)).toEqual([]); });
  it("sees that the axle slides out once its end nuts are gone", () => { const x = less("throw.axle-end-left"), y = { ...x, things: less("throw.axle-end-right").things.map((t, i) => ({ ...t, thing: { ...t.thing, pieces: t.thing.pieces.filter((p) => x.things[i].thing.pieces.some((q) => q.id === p.id)), joins: t.thing.joins?.filter((j) => x.things[i].thing.joins?.some((q) => q.id === j.id)) } })) }; expect(falls(y).length).toBeGreaterThan(0); });
  it("sees a plate come off when its nut is missing", () => { expect(falls(less("throw.weight-lock-left")).flat().join(" ")).toMatch(/washer.*plate/i); });
});
describe("taking it apart", () => {
  it("comes all the way apart with what's in an ordinary toolbox", () => { const a = apart(all.parts, all.ties); expect(a.stuck?.says).toBeUndefined(); expect(new Set(a.moves.flatMap((m) => m.parts)).size).toBeGreaterThanOrEqual(all.parts.length - 1); });
  it("says what's stuck when somebody glues a nut on", () => { const glued = all.ties.map((t): Tie => (/end of the axle/.test(t.id) ? { ...t, undo: "never" } : t)), a = apart(all.parts, glued); expect(a.stuck?.says).toMatch(/joined for good/); });
});
describe("tools", () => {
  it("needs room for a 13 mm spanner about as long as a real one", () => { const [t] = reachOf("spanners", 13); expect(t!.swing!.r).toBeGreaterThan(140); expect(t!.swing!.r).toBeLessThan(180); });
  it("can use a key by either end", () => { expect(reachOf("hexkeys", 2.5).map((t) => t!.swing!.r)).toEqual([56, 18]); });
});
describe("the whole proof", () => {
  const s = prove(w, g);
  it("misses each thing that's taken away", () => { expect(s.cuts.map((c) => c.piece).sort()).toEqual(["Axle", "Falling weight", "Finger", "Pin", "Sling"]); expect(s.cuts.filter((c) => c.fails === null)).toEqual([]); });
  it("calls it ready", () => { expect(s.open).toEqual([]); expect(s.jobs.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); expect(s.ready).toBe(true); });
  if (process.env.SHOW) console.log(JSON.stringify(s, null, 1));
});
