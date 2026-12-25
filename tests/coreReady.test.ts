// The gate a design has to get through before it's called ready: what every nut and pin is for, what falls off, and whether it comes apart. Then the same design with something wrong in it, which has to be stopped.
import { describe, expect, it } from "vitest";
import { once } from "./coreKit";
import { clear } from "../src/bench/core/clear";
import { lay } from "../src/bench/core/lay";
import { looseIn, piecesOf, prove, reachOf, tiesOf } from "../src/bench/core/ready";
import type { Draft } from "../src/bench/core/rig";
import { AS_DRAWN, offs, type Off } from "../src/bench/core/solve";
import type { Piece } from "../src/bench/core/types";
import { box } from "../src/bench/machine/solid";
import { apart, type Tie } from "../src/bench/sim/apart";
import { add, EYE } from "../src/bench/sim/engine";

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
describe("room to move", () => {
  const { made } = w.now, base = d.members.find((m) => m.own?.length)!.id, axle = d.things.find((t) => /axle/.test(t.thing.id))!.pose.at, end = <T,>(run: Generator<unknown, T>): T => { for (;;) { const r = run.next(); if (r.done) return r.value; } };
  /** The same design with a bar across its stand, this far above the axle. */ const barred = (up: number, front = 0) => { const bar: Piece = { id: "bar", name: "Bar across the top", bits: [{ s: box(10, 80, 10), c: "#c9a26b" }], pose: { at: add(axle, [front, 0, up]), turn: EYE }, kg: 0.01, price: 0, how: "stick" }, with1 = { ...made, [base]: { ...made[base]!, pieces: [...made[base]!.pieces, bar] } }, draft = (o: Off) => lay("t", w.now.uses, { made: with1, ...(o.slip ? { off: o.slip } : {}) }), x = draft(AS_DRAWN); return end(clear(g, draft, w.design.jobs, [AS_DRAWN], piecesOf(x), all.how.values())); };
  it("sees the arm go through a bar that nothing in the simulator knew about", () => { const r = barred(60); expect(r.bad.join(" ")).toMatch(/While it throws, the .* runs into the (bar across the top|throwing arm)/i); expect(r.finding.ok).toBe(false); });
  it("leaves a bar alone that nothing ever reaches", () => { const r = barred(-200, 0); expect(r.bad).toEqual([]); expect(r.finding.ok).toBe(true); expect(r.runs).toBe(w.design.jobs.length); });
  it("says when two parts are drawn in the same place", () => { expect(barred(0).bad.join(" ")).toMatch(/drawn in the same place/); });
  it("pulls the pin right out before the weight swings back past it", () => { const r = end(clear(g, (o) => lay("t", w.now.uses, { made, ...(o.slip ? { off: o.slip } : {}) }), w.design.jobs, offs(w.now.uses), list, all.how.values())); expect(r.bad).toEqual([]); expect(r.runs).toBeGreaterThan(20); }, 60_000);
});
describe("the whole proof", () => {
  const s = prove(w, g);
  it("misses each thing that's taken away", () => { expect(s.cuts.map((c) => c.piece).sort()).toEqual(["Axle", "Falling weight", "Finger", "Pin", "Sling"]); expect(s.cuts.filter((c) => c.fails === null)).toEqual([]); });
  it("calls it ready", () => { expect(s.open).toEqual([]); expect(s.jobs.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); expect(s.ready).toBe(true); });
  if (process.env.SHOW) console.log(JSON.stringify(s, null, 1));
});
